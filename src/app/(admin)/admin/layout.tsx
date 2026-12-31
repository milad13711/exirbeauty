import { AdminShell } from "@/components/AdminShell";
import { AdminGate } from "@/components/live/AdminGate";
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell><AdminGate>{children}</AdminGate></AdminShell>;
}
