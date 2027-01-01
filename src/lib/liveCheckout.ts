export const currentReceipt = (product: string) => "billing:live:" + product + ":current";

// Isolate interrupted checkouts by buyer without storing their email.
export async function buyerKey(product: string, sku: string, email: string) {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const buyer = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return `billing:live:${product}:${sku}:${buyer}`;
}

export async function pollLiveReturn(
  product: string,
  lookup: (receipt: { id: string; claim: string; sku: string }) => Promise<{ status: string }>,
  stopped: () => boolean,
  notice: (message: string) => void,
) {
  const current = currentReceipt(product);
  const key = sessionStorage.getItem(current);
  if (!key?.startsWith("billing:live:" + product + ":") || key === current) return;
  const cached = sessionStorage.getItem(key);
  if (!cached) return;
  const { id, claim, sku } = JSON.parse(cached);
  if (![id, claim, sku].every(value => typeof value === "string" && value)) return;
  // The webhook may arrive late. Poll the returned receipt only in memory.
  if (sessionStorage.getItem(key) === cached) {
    sessionStorage.removeItem(key);
    if (sessionStorage.getItem(current) === key) sessionStorage.removeItem(current);
  }
  const processing = "Your payment is processing. Check your purchases again shortly.";
  notice(processing);
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 2000));
    if (stopped()) return;
    let status: string;
    try {
      status = (await lookup({ id, claim, sku })).status;
    } catch {
      // A 401 handler may have replaced the notice during lookup.
      if (stopped()) return;
      notice(processing);
      continue;
    }
    if (stopped()) return;
    if (status === "paid") return notice("Payment received. Verify your email to see purchases.");
    if (status === "suspended") return notice("Payment suspended. Contact support before retrying.");
    if (["expired", "failed", "refunded"].includes(status)) return notice("Checkout ended. Try again.");
  }
}
