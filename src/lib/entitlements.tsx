"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { crm, type Entitlements, type Me, type ModuleEnt, type TenantProfile } from "./crmApi";
import { useQuery } from "./useQuery";
import { setLiveBrand } from "./liveBrand";

type Ctx = {
  loading: boolean; live: boolean; data: Entitlements | null;
  /** The signed-in user and their salon (null when there's no real session — screens then use the prototype's local data). */
  me: Me | null; tenant: TenantProfile | null;
  /** Free (or lapsed) salon: the panel shows only the four everyday sections. */
  simple: boolean;
  get: (id: string) => ModuleEnt | undefined; isActive: (id: string) => boolean; reload: () => Promise<void>; reloadTenant: () => Promise<void>;
};
const C = createContext<Ctx>({ loading: false, live: false, data: null, me: null, tenant: null, simple: false, get: () => undefined, isActive: () => true, reload: async () => {}, reloadTenant: async () => {} });

/**
 * The signed-in salon's real module state (plan ∪ add-ons, installed, dependencies) from /tenant/modules.
 * `live` is false when there's no session or no salon — screens then fall back to the prototype's local state.
 */
export function EntitlementsProvider({ children }: { children: ReactNode }) {
  const q = useQuery(() => crm.entitlements().catch(() => null), []);
  const tenant = useQuery(() => crm.tenant().catch(() => null), []);
  const me = useQuery(() => crm.me().catch(() => null), []);
  useEffect(() => { setLiveBrand(tenant.data?.brandColor ?? null); }, [tenant.data?.brandColor]);
  const reload = useCallback(async () => { await q.reload(); }, [q.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const reloadTenant = useCallback(async () => { await tenant.reload(); }, [tenant.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo<Ctx>(() => {
    const data = q.data;
    const byId = new Map(data?.modules.map((m) => [m.id, m]));
    const s = tenant.data?.subscription;
    return { simple: !!s && (s.planCode === "free" || s.status === "EXPIRED"), loading: (q.loading && !q.data) || (tenant.loading && !tenant.data), live: !!data, data, me: me.data, tenant: tenant.data, get: (id) => byId.get(id), isActive: (id) => byId.get(id)?.active ?? false, reload, reloadTenant };
  }, [q.data, q.loading, me.data, tenant.data, tenant.loading, reload, reloadTenant]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useEntitlements = () => useContext(C);
