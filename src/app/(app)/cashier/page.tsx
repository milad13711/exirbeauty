import { LiveCashier } from "@/components/live/LiveCashier";

export default async function Cashier({ searchParams }: { searchParams: Promise<{ appt?: string; sale?: string }> }) {
  const { appt, sale } = await searchParams;
  return <LiveCashier apptId={appt ?? null} saleId={sale ?? null} />;
}
