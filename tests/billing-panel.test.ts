import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.doUnmock("react");
  vi.resetModules();
});

it("opens on cancellation and scrolls each rendered return status into view", async () => {
  const status = { scrollIntoView: vi.fn() };
  const account = { querySelector: (selector: string) => selector === '[role="status"]' ? status : null };
  vi.doMock("react", () => ({
    useRef: () => ({ current: account }),
    useEffect: (effect: () => void) => effect(),
  }));
  vi.stubGlobal("window", { addEventListener: vi.fn() });
  const url = new URL("https://example.org/?billing=cancel&keep=yes#export");
  vi.stubGlobal("location", url);
  vi.stubGlobal("history", { replaceState: vi.fn() });
  const { useBillingPanel } = await import("../src/app/useBillingPanel");
  const open = vi.fn();
  const notify = vi.fn();
  useBillingPanel(true, false, "", open, notify);
  expect(open).toHaveBeenCalledWith(true);
  expect(notify).toHaveBeenCalledWith("Checkout cancelled. You have not been charged.");
  expect(history.replaceState).toHaveBeenCalledWith(undefined, "", new URL("https://example.org/?keep=yes#export"));
  url.search = "?billing=return";
  useBillingPanel(true, true, "Processing", open, notify);
  useBillingPanel(true, true, "Payment received", open, notify);
  expect(status.scrollIntoView).toHaveBeenCalledTimes(2);
});

it("links only the live paid plans to the verification panel", async () => {
  vi.stubGlobal("React", React);
  vi.stubEnv("NEXT_PUBLIC_BILLING_ORIGIN", "https://billing.aiotfy.com");
  const { default: Pricing, metadata } = await import("../src/app/pricing/page");
  const html = renderToStaticMarkup(React.createElement(Pricing));
  expect(html.match(/href="#billing-account"/g)).toHaveLength(2);
  expect(html + JSON.stringify(metadata)).not.toMatch(/coming soon|early access|being configured|planned|checkout.stripe.com/i);
  expect(html).toContain("US$19.00");
  expect(html).toContain("US$39.00");
  expect(html).toContain("1 workspace");
  expect(html).toContain("Unlimited workspaces");
  expect(html.match(/12 months of access/g)).toHaveLength(2);
  expect(html).toContain("10 vendors per file");
  expect(html).toContain("all filtered rows");
});

it.each(["", "https://billing-sandbox.aiotfy.com", "https://example.org"])("hides buy links for %s", async origin => {
  vi.stubEnv("NEXT_PUBLIC_BILLING_ORIGIN", origin);
  const { default: Pricing } = await import("../src/app/pricing/page");
  expect(renderToStaticMarkup(React.createElement(Pricing))).not.toContain("#billing-account");
});

it("opens and centers the panel on pricing navigation, including repeated clicks", async () => {
  const account = { focus: vi.fn(), querySelector: vi.fn(), scrollIntoView: vi.fn() };
  vi.doMock("react", () => ({
    useRef: () => ({ current: account }),
    useEffect: (effect: () => void) => effect(),
  }));
  const url = new URL("https://example.org/pricing/?keep=yes#billing-account");
  const events = new EventTarget();
  vi.stubGlobal("window", events);
  vi.stubGlobal("location", url);
  vi.stubGlobal("history", { replaceState: (_: unknown, __: string, href: string) => {
    url.href = new URL(href, url).href;
  } });
  const { useBillingPanel } = await import("../src/app/useBillingPanel");
  const open = vi.fn();
  useBillingPanel(true, false, "", open, vi.fn());
  expect(open).toHaveBeenCalledWith(true);
  expect(account.focus).toHaveBeenCalledWith({ preventScroll: true });
  expect(url.href).toBe("https://example.org/pricing/?keep=yes");
  useBillingPanel(true, true, "", open, vi.fn());
  expect(account.scrollIntoView).toHaveBeenCalledWith({ block: "center" });
  account.querySelector.mockReturnValueOnce({});
  url.hash = "billing-account";
  events.dispatchEvent(new Event("hashchange"));
  expect(account.scrollIntoView).toHaveBeenCalledTimes(2);
});
