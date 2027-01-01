import { Shell } from "@/components/Shell";
import { ModuleGate } from "@/components/ModuleGate";
import { ExpiryGate, SuspendedNotice } from "@/components/AccountGate";
import { EntitlementsProvider } from "@/lib/entitlements";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <EntitlementsProvider><ExpiryGate><Shell><SuspendedNotice><ModuleGate>{children}</ModuleGate></SuspendedNotice></Shell></ExpiryGate></EntitlementsProvider>;
}
