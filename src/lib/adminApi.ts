// The platform team's API: salons, plans, money, announcements and support.
import type { Audience, SalonRow, SalonState } from "@/server/platform/admin/service";
import type { report, overview, listPayments, income } from "@/server/platform/admin/reports";
import type { salonDetail, listPlans, listAnnouncements } from "@/server/platform/admin/service";
import type { listMessages, history, MessageInput } from "@/server/platform/lifecycle/service";
import type { listTeam, listReminders, MemberInput, About } from "@/server/platform/admin/team";
import { api } from "./api";

/** What a server result looks like after JSON: dates arrive as text. */
type Wire<T> = T extends Date ? string : T extends (infer U)[] ? Wire<U>[] : T extends object ? { [K in keyof T]: Wire<T[K]> } : T;

export type { Audience, SalonState };
export type Salon = Wire<SalonRow>;
export type SalonDetail = Wire<Awaited<ReturnType<typeof salonDetail>>>;
export type PlanAdmin = Wire<Awaited<ReturnType<typeof listPlans>>>[number];
export type Report = Wire<Awaited<ReturnType<typeof report>>>;
export type Overview = Wire<Awaited<ReturnType<typeof overview>>>;
export type PaymentRow = Wire<Awaited<ReturnType<typeof listPayments>>>[number];
export type Announcement = Wire<Awaited<ReturnType<typeof listAnnouncements>>>[number];
export type IncomeRow = Wire<Awaited<ReturnType<typeof income>>>[number];
export type AutoMessage = Wire<Awaited<ReturnType<typeof listMessages>>>[number];
export type AutoSend = Wire<Awaited<ReturnType<typeof history>>>[number];
export type { MessageInput };
export type Member = Wire<Awaited<ReturnType<typeof listTeam>>>[number];
export type Reminder = Wire<Awaited<ReturnType<typeof listReminders>>>[number];
export type ReminderAbout = About;
export type ReminderBody = { title: string; note: string; dueAt: string; sms: boolean; assigneeId: string | null };
export type TicketMessage = { id: string; fromAdmin: boolean; authorName: string; body: string; createdAt: string };
export type Ticket = { id: string; subject: string; status: "OPEN" | "ANSWERED" | "CLOSED"; urgent: boolean; createdAt: string; updatedAt: string; messages: TicketMessage[]; tenant?: { id: string; name: string; subscription?: { plan: { code: string } } | null } };
export type AuditRow = { id: string; at: string; action: string; entity: string; entityId: string | null; actorRole: string | null; actor: string | null; target: string | null };

const seg = encodeURIComponent;
export const adminApi = {
  overview: () => api<Overview>("GET", "/admin/overview"),
  report: (months: number) => api<Report>("GET", `/admin/reports?months=${months}`),
  payments: (status?: string) => api<PaymentRow[]>("GET", `/admin/payments${status ? `?status=${seg(status)}` : ""}`),
  income: (from: string, to: string) => api<IncomeRow[]>("GET", `/admin/income?from=${seg(from)}&to=${seg(to)}`),
  autoMessages: () => api<AutoMessage[]>("GET", "/admin/lifecycle"),
  autoHistory: () => api<AutoSend[]>("GET", "/admin/lifecycle/history"),
  createAuto: (b: MessageInput) => api<unknown>("POST", "/admin/lifecycle", b),
  editAuto: (id: string, b: Partial<MessageInput>) => api<unknown>("PATCH", `/admin/lifecycle/${seg(id)}`, b),
  deleteAuto: (id: string) => api<unknown>("DELETE", `/admin/lifecycle/${seg(id)}`),
  salons: () => api<Salon[]>("GET", "/admin/tenants"),
  salon: (id: string) => api<SalonDetail>("GET", `/admin/tenants/${seg(id)}`),
  editSalon: (id: string, b: { name?: string; city?: string; suspended?: boolean }) => api<unknown>("PATCH", `/admin/tenants/${seg(id)}`, b),
  setSubscription: (id: string, b: { planCode: string; status: "ACTIVE" | "TRIAL" | "CANCELED"; expiresOn: string | null }) => api<unknown>("PUT", `/admin/tenants/${seg(id)}/subscription`, b),
  editUser: (id: string, userId: string, b: { name?: string; phone?: string; active?: boolean }) => api<unknown>("PATCH", `/admin/tenants/${seg(id)}/users/${seg(userId)}`, b),
  grantModule: (id: string, moduleId: string, months: number) => api<unknown>("POST", `/admin/tenants/${seg(id)}/modules/${seg(moduleId)}`, { months }),
  revokeModule: (id: string, moduleId: string) => api<unknown>("DELETE", `/admin/tenants/${seg(id)}/modules/${seg(moduleId)}`),
  addNote: (id: string, body: string) => api<unknown>("POST", `/admin/tenants/${seg(id)}/notes`, { body }),
  plans: () => api<PlanAdmin[]>("GET", "/admin/plans"),
  editPlan: (code: string, b: { title?: string; tagline?: string; priceMonthly?: number; staff?: number; active?: boolean }) => api<unknown>("PATCH", `/admin/plans/${seg(code)}`, b),
  announcements: () => api<Announcement[]>("GET", "/admin/announcements"),
  preview: (a: Audience) => api<{ label: string; salons: number; withPhone: number }>("POST", "/admin/announcements/preview", a),
  announce: (b: { title: string; body: string; href: string; audience: Audience; sms: boolean }) => api<{ id: string; recipients: number }>("POST", "/admin/announcements", b),
  tickets: () => api<Ticket[]>("GET", "/admin/tickets"),
  openTicket: (b: { tenantId: string; subject: string; body: string }) => api<{ id: string }>("POST", "/admin/tickets", b),
  reply: (id: string, body: string) => api<unknown>("POST", `/admin/tickets/${seg(id)}/messages`, { body }),
  ticketStatus: (id: string, status: Ticket["status"]) => api<unknown>("PATCH", `/admin/tickets/${seg(id)}`, { status }),
  audit: () => api<AuditRow[]>("GET", "/admin/audit"),
  team: () => api<Member[]>("GET", "/admin/team"),
  teamNames: () => api<{ id: string; name: string; supportPlans: string[] }[]>("GET", "/admin/team/names"),
  addMember: (b: MemberInput) => api<unknown>("POST", "/admin/team", b),
  editMember: (id: string, b: Partial<MemberInput> & { active?: boolean; resetPassword?: true }) => api<unknown>("PATCH", `/admin/team/${seg(id)}`, b),
  reminders: () => api<Reminder[]>("GET", "/admin/reminders"),
  addReminder: (b: ReminderBody & { about: About }) => api<unknown>("POST", "/admin/reminders", b),
  editReminder: (id: string, b: Partial<ReminderBody> & { done?: boolean }) => api<unknown>("PATCH", `/admin/reminders/${seg(id)}`, b),
  deleteReminder: (id: string) => api<unknown>("DELETE", `/admin/reminders/${seg(id)}`),
};

export const supportApi = {
  list: () => api<Ticket[]>("GET", "/support/tickets"),
  open: (b: { subject: string; body: string; urgent: boolean }) => api<{ id: string }>("POST", "/support/tickets", b),
  reply: (id: string, body: string) => api<unknown>("POST", `/support/tickets/${seg(id)}/messages`, { body }),
};
