"use client";
// Client for the finder module's API (src/server/modules/finder). Replaces the old localStorage mock.
import type { FinderCat } from "./finder";
import { api, ApiError, errorText } from "./api";

export { ApiError, errorText };

export type FinderPlan = "free" | "artist" | "team" | "salon";

/** Plans that list several specialists. */
export const isMultiStaff = (plan: string) => plan === "team" || plan === "salon";

export const PLAN_INFO: Record<FinderPlan, { title: string; price: string; tagline: string; features: string[]; maxStaff: number }> = {
  free: {
    title: "رایگان", price: "۰ تومان", tagline: "فقط دیده شو",
    features: ["پین روی نقشه‌ی سالن‌یاب", "قابل جست‌وجو بر اساس شهر و خدمت", "دریافت نظر و امتیاز از مشتری‌ها", "بدون داشبورد مدیریتی و بدون رزرو مستقیم"],
    maxStaff: 1,
  },
  artist: {
    title: "هنرمند", price: "ماهانه ۱٬۴۷۰٬۰۰۰ تومان + مالیات", tagline: "برای فعالیت تک‌نفره",
    features: ["همه‌ی امکانات پلن رایگان", "داشبورد اختصاصی مدیریت نوبت و مشتری", "پین ویژه و اولویت نمایش روی نقشه", "رزرو آنلاین، صندوق و پیامک یادآوری"],
    maxStaff: 1,
  },
  team: {
    title: "تیم", price: "ماهانه ۲٬۹۷۰٬۰۰۰ تومان + مالیات", tagline: "برای تیم‌های کوچک",
    features: ["همه‌ی امکانات پلن هنرمند", "تا ۳ متخصص، هرکدام پین جدا روی نقشه", "باشگاه مشتریان، پکیج و کمپین", "رزرو آنلاین برای هر متخصص"],
    maxStaff: 3,
  },
  salon: {
    title: "سالن", price: "ماهانه ۴٬۹۷۰٬۰۰۰ تومان + مالیات", tagline: "برای سالن با چند همکار",
    features: ["همه‌ی امکانات پلن تیم", "تا ۱۰ متخصص، هرکدام پین جدا روی نقشه", "انبار، کارت هدیه و فروشگاه", "آکادمی و مدیر هوشمند"],
    maxStaff: 10,
  },
};

export type ListingStaff = { name: string; cats: FinderCat[] };
export type ListingStatus = "PENDING" | "PUBLISHED" | "REJECTED";

/** Fields an owner edits (same shape the API validates). */
export type ListingInput = { name: string; brand?: string; phone: string; city: string; x: number; y: number; cats: FinderCat[]; bio: string; staff: ListingStaff[] };

export type PublicListing = {
  id: string; name: string; brand: string; phone: string; city: string; x: number; y: number; cats: FinderCat[]; bio: string; plan: FinderPlan;
  /** For a salon with a dashboard, `bookingStaffId` is the id to pass to its public booking page. */
  staff: { id: string; name: string; cats: FinderCat[]; bookingStaffId: string | null }[]; rating: number; reviewCount: number;
  /** Present when the listing has an active salon; `direct` = the plan allows instant online booking. */
  booking: { slug: string; direct: boolean } | null;
};
export type PublicReview = { id: string; name: string; rating: number; text: string; createdAt: string };
export type PublicDetail = PublicListing & { reviews: PublicReview[] };

export type OwnerView = ListingInput & {
  id: string; status: ListingStatus; rejectReason: string | null; plan: FinderPlan; planLimits: { staff?: number; leads?: boolean; directBooking?: boolean };
  pendingEdit: ListingInput | null; leads: { id: string; name: string; phone: string; note: string; createdAt: string }[];
  salon: { slug: string; active: boolean; expiresAt: string | null } | null;
  activation: { priceMonthly: number; vatPercent: number; available: boolean; reason: "FREE_PLAN" | "ALREADY_ACTIVE" | "NOT_PUBLISHED" | null };
};

export type AdminListing = PublicListing & {
  status: ListingStatus; rejectReason: string | null; pendingEdit: ListingInput | null; planTitle: string; leadCount: number; reviewCount: number; updatedAt: string;
};

const code = (c: string) => ({ "x-edit-code": c.trim() });

export const finderApi = {
  list: (q: { city?: string; cat?: string; q?: string } = {}) => api<PublicListing[]>("GET", `/finder/listings?${new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][])}`),
  detail: (id: string) => api<PublicDetail>("GET", `/finder/listings/${id}`),
  create: (body: ListingInput & { plan: FinderPlan }) => api<{ id: string; editCode: string; status: ListingStatus }>("POST", "/finder/listings", body),
  review: (id: string, r: { name: string; rating: number; text: string }) => api<{ id: string }>("POST", `/finder/listings/${id}/reviews`, r),
  lead: (id: string, l: { name: string; phone: string; note: string }) => api<{ id: string }>("POST", `/finder/listings/${id}/leads`, l),
  manage: (id: string, c: string) => api<OwnerView>("GET", `/finder/listings/${encodeURIComponent(id)}/manage`, undefined, code(c)),
  activate: (id: string, c: string, months: number) => api<{ paymentId: string; amount: number; paymentUrl: string }>("POST", `/finder/listings/${id}/activate`, { months }, code(c)),
  edit: (id: string, c: string, body: ListingInput) => api<{ status: ListingStatus; pendingEdit: boolean }>("PUT", `/finder/listings/${id}`, body, code(c)),

  login: (email: string, password: string) => api<{ id: string; name: string; role: string }>("POST", "/auth/login", { email, password }),
  adminList: (status?: ListingStatus) => api<AdminListing[]>("GET", `/admin/finder/listings${status ? `?status=${status}` : ""}`),
  approve: (id: string) => api<{ applied: string }>("POST", `/admin/finder/listings/${id}/approve`, {}),
  reject: (id: string, reason: string) => api<{ rejected: string }>("POST", `/admin/finder/listings/${id}/reject`, { reason }),
  unpublish: (id: string, reason: string) => api<{ ok: true }>("POST", `/admin/finder/listings/${id}/unpublish`, { reason }),
};
