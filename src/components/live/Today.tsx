"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Card } from "@/components/ui";
import { ErrorNote, Spinner } from "./ui";
import { crm, type ApptStatus } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faDate, fmtMin, todayLocal } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const STATUS: Record<ApptStatus, string> = { PENDING: "منتظر تأیید", CONFIRMED: "تأیید شده", IN_SERVICE: "در حال انجام", DONE: "انجام شد", CANCELED: "لغو شد", NO_SHOW: "نیامد" };

/** The free plan's home: one question («who is coming today?») and one action («new appointment»). */
export function Today() {
  const date = todayLocal();
  const q = useQuery(() => crm.appointments({ date }), [date]);
  const list = (q.data ?? []).filter((a) => a.status !== "CANCELED").sort((a, b) => a.startMin - b.startMin);

  return (
    <>
      <h1 className="text-[22px] font-extrabold">امروز</h1>
      <p className="mt-1 text-[13px] text-ink2">{faDate.full(date)}</p>
      <Link href="/calendar?new=1" className="press mt-5 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-rose text-[16px] font-extrabold text-white"><Plus size={20} />نوبت جدید</Link>
      <div className="mt-5">
        {q.loading && !q.data ? <Spinner /> : !q.data ? <ErrorNote message={errorText(q.error)} onRetry={q.reload} /> : list.length === 0 ? (
          <Card className="p-8 text-center text-sm text-ink2">امروز هنوز نوبتی ثبت نشده است.</Card>
        ) : (
          <ul className="space-y-2">
            {list.map((a) => (
              <li key={a.id}>
                <Link href="/calendar" className="press flex items-center gap-4 rounded-2xl border border-line px-4 py-3.5">
                  <b className="font-num w-12 shrink-0 text-[16px]">{fmtMin(a.startMin)}</b>
                  <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{a.customerName}</b><span className="block truncate text-[12.5px] text-ink3">{a.serviceName}</span></span>
                  <span className="shrink-0 text-[12px] text-ink2">{STATUS[a.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
