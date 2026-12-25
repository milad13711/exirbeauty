// FOUNDATION — which screens are narrow, ordinary or wide. Widths themselves are in foundation.css.
const WIDE = ["/dashboard", "/calendar", "/reports", "/cashier", "/inventory"];
const NARROW = ["/customers/new", "/settings", "/support"];
const under = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(p + "/"));

export const pageWidth = (path: string) => (under(path, NARROW) ? "max-w-[var(--page-narrow)]" : under(path, WIDE) ? "max-w-[var(--page-wide)]" : "max-w-[var(--page)]");
