import { fa, num, shortToman as short, toman } from "@/design/format";

/** Older screens import from here; the rules live in design/format.ts. */
export { fa, num, toman, short };
export const initials = (name: string) => name.trim().split(" ")[0].slice(0, 1);
