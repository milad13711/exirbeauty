"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "@/components/ui";
import { crm } from "@/lib/crmApi";
import { useQuery } from "@/lib/useQuery";
import { Spinner } from "./ui";

/** Platform-admin screens need a real ADMIN session; signing in happens only on /admin/login (password + phone code). */
export function AdminGate({ children }: { children: ReactNode }) {
  const me = useQuery(() => crm.me().catch(() => null), []);
  if (me.loading && !me.data && !me.error) return <Spinner />;
  if (me.data && (me.data.role === "ADMIN" || me.data.role === "SUPER_ADMIN")) return <>{children}</>;
  return (
    <Card className="mx-auto mt-10 max-w-sm p-6 text-center">
      <h2 className="font-extrabold text-ink">ورود لازم است</h2>
      <Link href="/admin/login" className="mt-3 inline-block text-sm font-bold text-ink underline">ورود مدیر سامانه</Link>
    </Card>
  );
}
