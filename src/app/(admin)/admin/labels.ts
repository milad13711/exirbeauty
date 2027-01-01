import type { Tone } from "@/components/ui";

export const PAY_STATUS: Record<string, { label: string; tone: Tone }> = {
  PAID: { label: "موفق", tone: "sage" }, PENDING: { label: "ناتمام", tone: "amber" }, FAILED: { label: "ناموفق", tone: "danger" }, CANCELED: { label: "انصراف", tone: "neutral" },
};
export const PAY_KIND: Record<string, string> = { PLAN: "اشتراک", ADDON: "ماژول", LISTING_PLAN: "سالن‌یاب", SMS_TOPUP: "شارژ پیامک", PANEL_TOPUP: "شارژ پنل اختصاصی", SMS_NUMBER: "شماره‌ی اختصاصی", COURSE: "دوره", STORE_ORDER: "فروشگاه" };
export const SOURCE_LABEL: Record<string, string> = { plan: "در پلن", addon: "جداگانه", core: "پایه" };
export const AUDIT_LABEL: Record<string, string> = {
  "admin.login": "ورود مدیر", "admin.password.setup": "تعیین رمز مدیر", "admin.password.change": "تغییر رمز مدیر",
  "team.add": "افزودن کاربر مدیریت", "team.edit": "ویرایش کاربر مدیریت", "team.password.reset": "بازنشانی رمز کاربر",
  "tenant.signup": "ثبت‌نام سالن", "tenant.create": "ساخت سالن", "tenant.update": "ویرایش مشخصات توسط سالن", "tenant.edit": "ویرایش سالن", "tenant.suspend": "تعلیق سالن", "tenant.restore": "رفع تعلیق",
  "tenant.plan.change": "تغییر پلن", "tenant.subscription.set": "تغییر اشتراک", "tenant.user.edit": "ویرایش کاربر سالن", "user.activate": "فعال کردن کاربر", "user.deactivate": "غیرفعال کردن کاربر", "user.create": "ساخت کاربر",
  "module.install": "نصب ماژول", "module.uninstall": "حذف ماژول", "module.addon": "دادن ماژول", "module.addon.revoke": "پس گرفتن ماژول", "module.edit": "ویرایش ماژول",
  "plan.edit": "ویرایش تعرفه", "plan.modules.set": "تغییر ماژول‌های پلن", "announcement.send": "ارسال اعلان", "sms.provider.change": "تغییر سرویس پیامک", "lifecycle.create": "ساخت پیام خودکار", "lifecycle.edit": "ویرایش پیام خودکار", "lifecycle.delete": "حذف پیام خودکار", "tenant.subscription.free": "انتخاب پلن رایگان توسط سالن",
};

export const PAY_TAG: Record<string, string> = { FIRST: "خرید اول", RENEWAL: "تمدید", SWITCH: "تغییر پلن", REPEAT: "خرید دوباره" };
