import { api } from "./api";

export type Profile = { birthDate: string | null; startDate: string | null; instagram: string; nationalId: string; emergencyPhone: string };
export type DocKind = "NATIONAL_CARD" | "PHOTO" | "OTHER";
export type Contract = { id: string; title: string; body: string; hash: string; ownerName: string; signedName: string | null; signature: string | null; signedAt: string | null; createdAt: string };
export type StaffFile = { staffId: string; name: string; profile: Profile; documents: { id: string; kind: DocKind; title: string; createdAt: string }[]; contracts: Contract[] };
export type DayEvent = { date: string; kind: "staff" | "customer" | "anniversary" | "occasion"; id: string; title: string; color: string };
export type Occasion = { id: string; title: string; jm: number; jd: number; jy: number | null; color: string; smsOwner: boolean; smsStaff: boolean; smsCustomers: boolean; message: string };
export type PeopleConfig = { birthdayStaff: boolean; birthdayOwner: boolean };

export const people = {
  me: () => api<StaffFile | null>("GET", "/people/me"),
  file: (staffId: string) => api<StaffFile>("GET", `/people/staff/${staffId}`),
  saveProfile: (staffId: string, b: Profile) => api<StaffFile>("PUT", `/people/staff/${staffId}`, b),
  addDocument: (staffId: string, b: { kind: DocKind; title: string; dataUrl: string }) => api<{ id: string }>("POST", `/people/staff/${staffId}/documents`, b),
  document: (id: string) => api<{ dataUrl: string }>("GET", `/people/documents/${id}`),
  deleteDocument: (id: string) => api<unknown>("DELETE", `/people/documents/${id}`),
  addContract: (staffId: string, b: { title: string; body: string }) => api<{ id: string }>("POST", `/people/staff/${staffId}/contracts`, b),
  deleteContract: (id: string) => api<unknown>("DELETE", `/people/contracts/${id}`),
  sign: (id: string, b: { name: string; signature: string; hash: string; agree: true }) => api<unknown>("POST", `/people/contracts/${id}/sign`, b),
  events: (from: string, to: string) => api<DayEvent[]>("GET", `/people/events?from=${from}&to=${to}`),
  occasions: () => api<Occasion[]>("GET", "/people/occasions"),
  addOccasion: (b: Omit<Occasion, "id">) => api<Occasion>("POST", "/people/occasions", b),
  deleteOccasion: (id: string) => api<unknown>("DELETE", `/people/occasions/${id}`),
  config: () => api<PeopleConfig>("GET", "/people/config"),
  setConfig: (b: PeopleConfig) => api<PeopleConfig>("PUT", "/people/config", b),
};
