// The sub-path the app is served under ("" at the domain root, "/beauty" on exirerp.ir/beauty).
// Next.js prefixes its own routes and <Link>s; anything written by hand (fetch, <img src>, share links) uses this.
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const withBase = (path: string) => `${BASE}${path}`;
