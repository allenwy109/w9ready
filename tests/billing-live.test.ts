import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import BillingSandbox from "../src/app/BillingSandbox";
import { buyerKey, currentReceipt, pollLiveReturn } from "../src/lib/liveCheckout";

const live = "https://billing.aiotfy.com";
const sandbox = "https://billing-sandbox.aiotfy.com";

it.each([
  [undefined, live, ""], [live, undefined, live], [sandbox, undefined, sandbox], [undefined, sandbox, sandbox],
  [live, sandbox, live], [sandbox, live, sandbox], [undefined, undefined, ""],
  ["", sandbox, ""], [live + "/", sandbox, ""], [live + ":443", undefined, ""],
  [live + "@example.org", sandbox, ""], [sandbox + ".example.org", live, ""],
  ["http://billing.aiotfy.com", undefined, ""], [live + "?x", undefined, ""],
])("builds with origin %s and legacy %s", async (origin, legacy, expected) => {
  vi.stubEnv("NEXT_PUBLIC_BILLING_ORIGIN", origin);
  vi.stubEnv("NEXT_PUBLIC_BILLING_SANDBOX", legacy);
  vi.resetModules();
  const { default: config } = await import("../next.config");
  expect(config.env!.NEXT_PUBLIC_BILLING_ORIGIN).toBe(expected);
});

it.each([[live, false], [sandbox, true]] as const)("requires matching sandbox flag for %s", async (api, flag) => {
  const { hubClient } = await import("../src/lib/billingSandbox");
  const call = hubClient(api, "w9ready", vi.fn());
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ sandbox: flag }))
    .mockResolvedValueOnce(Response.json({ sandbox: !flag }))
    .mockResolvedValueOnce(Response.json({})));
  await expect(call("account/history", {})).resolves.toEqual({ sandbox: flag });
  await expect(call("account/history", {})).rejects.toThrow("Invalid billing response");
  await expect(call("account/history", {})).rejects.toThrow("Invalid billing response");
});

// Keep hook state across manual renders without a browser DOM.
const slots: unknown[] = [];
let cursor = 0;
vi.mock("react", async (original) => ({
  ...(await original<typeof React>()),
  useState(initial: unknown) {
    const i = cursor++;
    slots[i] ??= initial;
    return [slots[i], (value: unknown) => (slots[i] = value)];
  },
  useMemo(create: () => unknown) { return (slots[cursor++] ??= create()); },
  useRef(initial: unknown) { return (slots[cursor++] ??= { current: initial }); },
  useEffect(effect: () => void | (() => void), deps: unknown[]) {
    const i = cursor++;
    const prev = slots[i] as unknown[] | undefined;
    slots[i] = deps;
    if (!prev) {
      // Simulate Strict Mode setup, cleanup and setup before the first timer runs.
      const cleanup = effect();
      if (cleanup) cleanup();
      effect();
    } else if (deps.some((v, j) => v !== prev[j])) effect();
  },
}));

afterEach(() => {
  slots.length = 0;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it.each(["delayed webhook", "first lookup 503", "pending then 503", "paid"])(
  "preserves live return results through Strict Mode replay and allows rebuy (%s)", async scenario => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_BILLING_ORIGIN", live);
  vi.stubGlobal("React", React);
  const product = "w9ready";
  const origin = "https://" + product + ".aiotfy.com";
  const location = Object.assign(new URL(origin + "/?billing=return"), { assign: vi.fn() });
  vi.stubGlobal("window", { location, addEventListener: vi.fn() });
  vi.stubGlobal("location", location);
  const replaceState = vi.fn((_, __, href) => { location.href = href; });
  vi.stubGlobal("history", { replaceState });
  const email = "buyer@example.org";
  const receipt = { id: "old", claim: "claim", sku: "single" };
  const key = await buyerKey(product, receipt.sku, email);
  const current = currentReceipt(product);
  const items = new Map([[key, JSON.stringify(receipt)], [current, key]]);
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => items.set(k, v),
    removeItem: (k: string) => items.delete(k),
  });
  const status = scenario === "paid" ? "paid" : "pending";
  const ok = (body: object) => Response.json({ sandbox: false, ...body });
  const lookup = vi.fn(() => ok({ status }));
  const unavailable = new Response(null, { status: 503 });
  if (scenario === "first lookup 503") lookup.mockReturnValueOnce(unavailable);
  if (scenario === "pending then 503") lookup.mockReturnValueOnce(ok({ status })).mockReturnValue(unavailable);
  const storedAtLookup: (string | undefined)[][] = [];
  const checkout = vi.fn(({ id }) => id === receipt.id
    ? Response.json({ error: "checkout_not_open" }, { status: 409 })
    : ok({ id, url: "https://checkout.stripe.com/new" }));
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url === live + "/v1/order-status") {
      storedAtLookup.push([items.get(key), items.get(current)]);
      return lookup();
    }
    if (url === live + "/v1/checkout") return checkout(JSON.parse(String(init.body)));
    if (url.endsWith("/account/history")) return ok({ orders: [] });
    return ok({ token: "verified" });
  });
  function render() {
    cursor = 0;
    return BillingSandbox({ product, origin });
  }
  function find(type: string, tree: React.ReactNode = render()): any {
    for (const child of React.Children.toArray(tree)) {
      if (!React.isValidElement<any>(child)) continue;
      if (child.type === type && (type !== "button" || child.key?.endsWith(receipt.sku))) return child.props;
      const match = find(type, (child.props as React.PropsWithChildren).children ?? null);
      if (match) return match;
    }
  }
  render();
  render();
  await vi.advanceTimersByTimeAsync(0);
  expect(replaceState).toHaveBeenCalledOnce();
  expect(storedAtLookup).toEqual([[undefined, undefined]]);
  if (scenario === "paid") {
    expect(find("span").children).toBe("Payment received. Verify your email to see purchases.");
    return;
  }
  const processing = "Your payment is processing. Check your purchases again shortly.";
  expect(find("span").children).toBe(processing);
  await vi.advanceTimersByTimeAsync(2000);
  expect(find("span").children).toBe(processing);
  await vi.advanceTimersByTimeAsync(7000);
  expect(lookup).toHaveBeenCalledTimes(5);
  expect(find("span").children).toBe(processing);
  expect(items.has(key)).toBe(false);
  expect(items.has(current)).toBe(false);

  find("input").onChange({ target: { value: email } });
  for (let i = 0; i < 2; i++) {
    find("form").onSubmit({ preventDefault() {} });
    await vi.advanceTimersByTimeAsync(0);
  }
  await find("button").onClick();
  expect(lookup).toHaveBeenCalledTimes(5);
  expect(checkout.mock.results[0].value.status).toBe(200);
  expect(checkout).toHaveBeenCalledWith(expect.objectContaining({ email, token: "verified", sku: receipt.sku }));
  expect(location.assign).toHaveBeenCalledWith("https://checkout.stripe.com/new");
  expect(items.get(current)).toBe(key);
});

it("keeps a newer checkout for the same buyer when the old lookup completes", async () => {
  const product = "w9ready";
  const key = await buyerKey(product, "single", "buyer@example.org");
  const current = currentReceipt(product);
  const old = { id: "old", sku: "single", claim: "claim" };
  const newer = JSON.stringify({ ...old, id: "new" });
  const items = new Map([[key, JSON.stringify(old)], [current, key]]);
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => items.get(k) ?? null,
    removeItem: (k: string) => items.delete(k),
  });
  const lookup = vi.fn(async () => {
    items.set(current, key);
    items.set(key, newer);
    return { status: "paid" };
  });
  await pollLiveReturn(product, lookup, () => false, vi.fn());
  expect(lookup).toHaveBeenCalledWith(old);
  expect(items.get(current)).toBe(key);
  expect(items.get(key)).toBe(newer);
});
