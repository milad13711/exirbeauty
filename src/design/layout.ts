// FOUNDATION — which screens are narrow, ordinary or wide. Widths themselves are in foundation.css.
const WIDE = ["/dashboard", "/calendar", "/reports", "/cashier", "/inventory", "/customers", "/services", "/staff", "/salon"];
const NARROW = ["/customers/new", "/support"];
const under = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(p + "/"));

// NARROW wins, so a form under a wide section stays readable.
export const pageWidth = (path: string) => (under(path, NARROW) ? "max-w-[var(--page-narrow)]" : under(path, WIDE) ? "max-w-[var(--page-wide)]" : "max-w-[var(--page)]");
