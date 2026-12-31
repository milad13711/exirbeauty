/** Value-added tax added on top of subscription prices at payment time. Override with VAT_PERCENT (default 10). */
export function vatPercent(): number {
  const raw = process.env.VAT_PERCENT?.trim();
  const n = raw ? Number(raw) : 10;
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : 10;
}

export function withVat(net: number): { net: number; vat: number; total: number } {
  const vat = Math.round((net * vatPercent()) / 100);
  return { net, vat, total: net + vat };
}
