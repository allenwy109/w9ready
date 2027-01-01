"use client";
import { hqEvent } from "./HqControls";
import { sandboxApi } from "../lib/billingOrigin.mjs";
import { buyerKey, currentReceipt, pollLiveReturn } from "../lib/liveCheckout";
import { useBillingPanel } from "./useBillingPanel";
import {useEffect, useMemo, useState} from "react";
import {getAccess, getProject, publish} from "../lib/billingAccess";
import {businessWorkspace, checkWorkspace, hubClient, isBillingOrigin, pollOrder, prepareWorkspace, takeBillingReturn} from "../lib/billingSandbox";

const plans: [string,number,string,number][]=[["single",1900,"Single Business Season Pass · 1 workspace",1],["accountant",3900,"Accountant Multi-Client Pass · unlimited workspaces",0]];
type Order = { workspace_ids:string[];
  id: string; sku: string; status: string; active: boolean; manageable: boolean;
  amount_minor: number; currency: string; created_at: string; paid_until: string | null;
  cancel_at_period_end: boolean;
};

export default function BillingAccount({product, origin}: {product:string; origin:string}) {
  const api=process.env.NEXT_PUBLIC_BILLING_ORIGIN;
  const sandbox = api === sandboxApi;
  const [show,setShow]=useState(false);
  const [email,setEmail]=useState("");
  const [code,setCode]=useState("");
  const [sent,setSent]=useState(false);
  const [token,setToken]=useState("");
  const [orders,setOrders]=useState<Order[]>([]);
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [host,setHost]=useState(false);

  const panel = useBillingPanel(host, show, notice, setShow, setNotice)
  const lastCheckout = 'billing:test:' + product + ':last'
  const call = useMemo(() => hubClient(api || '', product, () => {
    reset()
    setShow(true)
    setNotice('Please verify your email again.')
  }), [api, product])

  useEffect(() => {
    if (location.origin !== origin || !isBillingOrigin(api)) return
    setHost(true)
    let stopped = false
    // Strict Mode replays mount effects. Only the surviving effect consumes the return.
    const timer = setTimeout(() => {
      if (!takeBillingReturn(new URL(location.href), history)) return
      setShow(true)
      if (sandbox) {
        resumeSandbox().catch(e => { if (!stopped) setNotice(e.message) })
      } else {
        void run(() => pollLiveReturn(product, info => call('order-status', info), () => stopped, setNotice))
      }
    }, 0)
    async function resumeSandbox() {
      const last = sessionStorage.getItem(lastCheckout)
      for (const [sku] of plans) {
        if (last && sku !== last) continue
        const key = 'billing:test:' + product + ':' + sku
        const saved = sessionStorage.getItem(key)
        if (!saved || stopped) continue
        const info = JSON.parse(saved)
        setNotice('Checking payment…')
        const state = await pollOrder(async () => (await call('order-status', info)).status, () => stopped)
        if (stopped || sessionStorage.getItem(key) !== saved) return
        if (!finishCheckout(key, state)) setNotice('Payment still pending. Check again from purchases.')
      }
    }
    return () => { stopped = true; clearTimeout(timer) }
  }, [api, origin, product, call, lastCheckout, sandbox])

  async function openOrder(o: Order, existing?: string) {
    const plan = plans.find(([sku]) => sku === o.sku)
    if (!plan) throw Error('Unknown plan.')
    const project = plan[3] ? getProject() : null
    const intended = project === null ? crypto.randomUUID() : await businessWorkspace(o.id, project)
    const workspace = existing ?? intended
    const commitBinding = project === null ? undefined
      : prepareWorkspace(localStorage, workspace, project, existing === undefined && !o.workspace_ids.includes(workspace), intended)
    if (commitBinding === null) return
    const args = {token, id: o.id, sku: o.sku, workspace}
    async function verify(commit?: () => void) {
      const grant = await call('account/activate', args)
      if (grant.sku !== o.sku || grant.workspace !== workspace) throw Error('Invalid access response')
      if (project !== null) {
        if (getProject() !== project) throw Error('Dataset changed. Choose a workspace again.')
        if (commit) commit()
        else checkWorkspace(localStorage, workspace, project)
      }
    }
    await verify(commitBinding)
    publish({
      id: o.id, sku: o.sku, project, verify: () => verify(),
      onDatasetChange() {
        setShow(true)
        setNotice('Dataset changed. Choose or activate a workspace for full exports.')
      },
    })
    setNotice('Workspace active. Return to the workbench.')
    await refresh(token)
  }
  useEffect(() => {
    if (!token) return
    let stopped = false
    const check = async () => {
      const access = getAccess()
      if (!access) return
      try { await access.verify() }
      catch {
        if (!stopped && access === getAccess()) {
          publish(null)
          setNotice('Access expired. Refresh purchases or sign in again.')
        }
      }
    }
    const timer = setInterval(check, 30000)
    window.addEventListener('focus', check)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('focus', check)
      publish(null)
    }
  }, [token])
  if (!host || !isBillingOrigin(api)) return null

  function finishCheckout(key: string, state: string) {
    if (state === 'suspended') {
      setNotice('Payment suspended. Contact support before retrying.')
      return true
    }
    if (!['paid', 'expired', 'failed', 'refunded'].includes(state)) return false
    sessionStorage.removeItem(key)
    setNotice(state === 'paid' ? 'Payment received. Verify your email to see purchases.' : 'Checkout expired. Try again.')
    return true
  }
  async function run(action:()=>Promise<void>){
    setBusy(true);setNotice("");
    try{await action()}catch(e){setNotice(e instanceof Error?e.message:"Please try again.")}finally{setBusy(false)}
  }
  async function checkout(pilot:string){
    if (!sandbox) hqEvent("checkout_click");
    if (!token) throw Error('Verify your email before checkout.')
    const key = sandbox ? "billing:test:"+product+":"+pilot : await buyerKey(product, pilot, email);
    let info=JSON.parse(sessionStorage.getItem(key)||"null");
    if(!info){
      const bytes=crypto.getRandomValues(new Uint8Array(32));
      info={id:crypto.randomUUID(),sku:pilot,claim:btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","")};
      sessionStorage.setItem(key,JSON.stringify(info));
    }else{
      const state=await call("order-status",info).catch(e=>{if(e.message!=="Unknown order")throw e;return {status:"pending"}});
      if (finishCheckout(key, state.status)) return
    }
    const data=await call("checkout", sandbox ? { ...info, token } : { ...info, token, email });
    const url=new URL(data.url);
    if(data.id!==info.id||url.origin!=="https://checkout.stripe.com")throw Error("Invalid checkout.");
    if (sandbox) sessionStorage.setItem(lastCheckout, pilot)
    else sessionStorage.setItem(currentReceipt(product), key);
    if (!sandbox) hqEvent("checkout_open");
    location.assign(url.href);
  }
  async function refresh(key:string){
    const data=await call("account/history",{token:key});
    const current = getAccess()
    if(current&&!data.orders.some((o:Order)=>o.id===current?.id&&o.active))publish(null);
    setOrders(data.orders);
  }
  function reset(){
    publish(null);setOrders([]);setToken("");setSent(false);setCode("");setEmail("");setNotice("");
  }
  return <aside ref={panel} tabIndex={-1} id="billing-account" aria-label={sandbox ? "Sandbox billing" : "Billing"} style={{margin:"20px auto",maxWidth:600,padding:16,color:"#172330",background:"white",border:"1px solid #bbc6d2",borderRadius:12}}>
    <button type="button" aria-expanded={show} onClick={()=>setShow(!show)}>Purchases &amp; subscriptions{sandbox && " · Sandbox"}</button>
    {show&&<div style={{display:"grid",gap:12,paddingTop:12}}>
      {token&&plans.map(([sku,cents,label])=><button key={sku} type="button" disabled={busy} onClick={()=>run(()=>checkout(sku))}>
        {sandbox && "Test "}{label} · US${(cents/100).toFixed(2)} + applicable tax · One-time payment · 12 months of access
      </button>)}
      {!token?<form style={{display:"grid",gap:8}} onSubmit={e=>{e.preventDefault();void run(async()=>{
        if(!sent){await call("account/request",{email});setSent(true);setNotice(sandbox ? "Check your test mailbox. Codes expire in 10 minutes." : "Check your email. Codes expire in 10 minutes.");return}
        const data=await call("account/verify",{email,code});setCode("");setToken(data.token);await refresh(data.token);
      })}}>
        <p>Verify your email to check out or restore purchases.</p>
        <label>Purchase email <input type="email" autoComplete="email" required readOnly={sent} value={email} onChange={e=>setEmail(e.target.value)}/></label>
        {sent&&<label>Verification code <input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" value={code} onChange={e=>setCode(e.target.value)}/></label>}
        <button disabled={busy}>{sent?"Verify email":"Email me a code"}</button>
        {sent&&<button type="button" disabled={busy} onClick={reset}>Start again</button>}
      </form>:<>
        <button type="button" disabled={busy} onClick={()=>run(()=>refresh(token))}>Refresh purchases</button>
        {orders.length===0&&!busy&&!notice&&<p>No purchases found for this product.</p>}
        {orders.map(o=><div key={o.id}>
          <strong>{o.sku} · {o.status}</strong>
          <p>{o.created_at.slice(0,10)} · {o.currency.toUpperCase()} {(o.amount_minor/100).toFixed(2)} before tax · {o.active?"Access active":"Access inactive"}</p>
          {o.paid_until&&<p>{o.cancel_at_period_end?"Ends":"Paid through"} {o.paid_until.slice(0,10)}</p>}
          {o.active&&<div>
            {(o.workspace_ids||[]).map((w,i)=><button type="button" disabled={busy} key={w}
              onClick={()=>run(()=>openOrder(o,w))}>Open workspace {i+1}</button>)}
            {plans.filter(([s])=>s===o.sku).map(([, , ,slots])=>!slots||o.workspace_ids.length<slots?
              <button type="button" key={o.id} disabled={busy} onClick={()=>run(async()=>{
                await openOrder(o)
              })}>{slots?"Activate new ("+(slots-o.workspace_ids.length)+" left)":"Use this plan"}</button>:null)}
          </div>}
          {o.manageable&&<button type="button" disabled={busy} onClick={()=>run(async()=>{
            const data=await call("account/portal",{token,id:o.id});
            const url=new URL(data.url);
            if(url.origin!=="https://billing.stripe.com")throw Error("Invalid portal.");
            location.assign(url.href);
          })}>Manage subscription</button>}
        </div>)}
        <button type="button" disabled={busy} onClick={()=>run(async()=>{try{await call("account/logout",{token})}finally{reset()}})}>Sign out</button>
      </>}
      <span role="status">{busy && (sandbox || !notice) ? "Working…" : notice}</span>
    </div>}
  </aside>;
}
