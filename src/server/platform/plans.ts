export type PlanSeed = { code: string; title: string; tagline: string; priceMonthly: number; sortOrder: number; limits: Record<string, number | boolean> };

/** Plan catalog. Module distribution lives in each module manifest (`defaultPlans`) and then in the DB matrix. */
export const DEFAULT_PLANS: PlanSeed[] = [
  { code: "free", title: "رایگان", tagline: "برای همیشه رایگان؛ ثبت نوبت و تعریف خدمات", priceMonthly: 0, sortOrder: 0, limits: { staff: 1, dashboard: true, leads: true, directBooking: false } },
  { code: "artist", title: "هنرمند", tagline: "ابزار حرفه‌ای برای کار تک‌نفره", priceMonthly: 1_470_000, sortOrder: 1, limits: { staff: 1, dashboard: true, leads: true, directBooking: true } },
  { code: "team", title: "تیم", tagline: "برای تیم‌های کوچک تا ۳ نفر", priceMonthly: 2_970_000, sortOrder: 2, limits: { staff: 3, dashboard: true, leads: true, directBooking: true } },
  { code: "salon", title: "سالن", tagline: "مدیریت کامل سالن و همکاران تا ۱۰ نفر", priceMonthly: 4_970_000, sortOrder: 3, limits: { staff: 10, dashboard: true, leads: true, directBooking: true } },
];
