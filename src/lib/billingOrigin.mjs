export const liveApi = "https://billing.aiotfy.com";
export const sandboxApi = "https://billing-sandbox.aiotfy.com";

/** @param {string | undefined} value */
export function billingOrigin(value) {
  return value === sandboxApi || value === liveApi ? value : "";
}
