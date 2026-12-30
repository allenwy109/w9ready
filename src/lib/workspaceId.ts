// The Hub accepts UUID-shaped workspace IDs. Commit to the initial material
// within one order so a clean browser can verify a match before relinking.
// This identifier is not authorization. Always require the Hub grant.
export async function workspaceId(order: string, material: string) {
  const input = JSON.stringify(["w9ready:v1", order, material]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  const bytes = new Uint8Array(digest, 0, 16);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
