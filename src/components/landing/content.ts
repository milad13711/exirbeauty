import {
  BarChart3, Bot, CalendarCheck, Crown, Gift, GraduationCap, Map, Megaphone, MessageSquareText, PenSquare, Repeat, Share2,
  ShoppingBag, Smartphone, Star, Store, Users, Wallet, type LucideIcon,
} from "lucide-react";

export type Feature = { icon: LucideIcon; title: string; desc: string; href: string; module: string };
export type Stage = { key: string; step: string; short: string; title: string; lead: string; features: Feature[] };

/** The product, told along the salon's own sales funnel: get found → get booked → keep them → earn more from each one. */
export const FUNNEL: Stage[] = [
  {
    key: "attract", short: "جذب مشتری", step: "۱", title: "دیده شوید و مشتری جدید بگیرید",
    lead: "مشتری‌های تازه شما را روی نقشه پیدا می‌کنند، نظر واقعی دیگران را می‌بینند و با یک لینک نوبت می‌گیرند.",
    features: [
      { icon: Map, title: "سالن‌یاب و نقشه", desc: "پروفایل عمومی سالن روی نقشه‌ی اکسیر با خدمات و قیمت‌های خودتان", href: "/finder", module: "finder" },
      { icon: Star, title: "نظرسنجی و اعتبار", desc: "نظرسنجی خودکار بعد از هر خدمت؛ نظرهای خوب عمومی، شکایت‌ها خصوصی", href: "/reviews", module: "reviews" },
      { icon: PenSquare, title: "تولید محتوای اینستاگرام", desc: "کپشن و کارت استوری آماده از عکس‌های قبل و بعد", href: "/content", module: "content" },
      { icon: Share2, title: "معرفی دوستان", desc: "هر مشتری یک لینک معرفی دارد؛ دوستش تخفیف می‌گیرد و خودش امتیاز", href: "/referral", module: "referral" },
    ],
  },
  {
    key: "book", short: "نوبت‌گیری", step: "۲", title: "نوبت بگیرید، بدون تلفن و دایرکت",
    lead: "رزرو آنلاین ۲۴ ساعته، تقویم شمسی برای هر متخصص و یادآوری خودکار که غیبت را کم می‌کند.",
    features: [
      { icon: CalendarCheck, title: "تقویم و نوبت‌دهی", desc: "نوبت آنلاین و حضوری، لیست انتظار و جلوگیری از تداخل نوبت", href: "/calendar", module: "calendar" },
      { icon: MessageSquareText, title: "یادآوری پیامکی", desc: "تأیید، یادآوری ۲۴ و ۲ ساعته، تبریک تولد؛ همه خودکار", href: "/sms", module: "sms" },
      { icon: Wallet, title: "صندوق و درآمد", desc: "فاکتور، پرداخت ترکیبی، بدهی مشتری، هزینه‌ها و بستن روز", href: "/cashier", module: "cashier" },
      { icon: Smartphone, title: "اپ مشتری", desc: "مشتری نوبت‌ها، امتیاز و کیف پولش را در اپ اختصاصی سالن می‌بیند", href: "/client-app", module: "portal" },
    ],
  },
  {
    key: "keep", short: "نگهداشت", step: "۳", title: "مشتری را نگه دارید",
    lead: "هر مشتری یک پرونده‌ی زیبایی کامل دارد و با باشگاه مشتریان و کمپین هدفمند دوباره برمی‌گردد.",
    features: [
      { icon: Users, title: "پرونده‌ی زیبایی مشتری", desc: "سابقه‌ی خدمات، فرمول رنگ، حساسیت‌ها و عکس‌های قبل و بعد", href: "/customers", module: "customers" },
      { icon: Crown, title: "باشگاه مشتریان", desc: "سطح‌بندی، امتیاز، کش‌بک و کیف پول مشتری", href: "/loyalty", module: "loyalty" },
      { icon: Megaphone, title: "کمپین هدفمند", desc: "پیامک به مشتریان غیرفعال، متولدین ماه یا خریداران یک خدمت", href: "/campaigns", module: "campaigns" },
      { icon: Repeat, title: "سناریوهای خودکار", desc: "پیام تشکر، دعوت به بازگشت و نظرسنجی بدون دخالت شما", href: "/automation", module: "sms" },
    ],
  },
  {
    key: "grow", short: "رشد درآمد", step: "۴", title: "از هر مشتری درآمد بیشتری بسازید",
    lead: "درآمد تکرارشونده با پکیج، فروش کارت هدیه و محصول، و تصمیم‌گیری با عدد و گزارش.",
    features: [
      { icon: Repeat, title: "پکیج و عضویت ماهانه", desc: "پکیج جلسه‌ای و اشتراک ماهانه با تخفیف اعضا", href: "/memberships", module: "memberships" },
      { icon: Gift, title: "کارت هدیه", desc: "فروش کارت هدیه با کد اختصاصی و خرج‌کردن مرحله‌ای", href: "/gift-cards", module: "giftcards" },
      { icon: ShoppingBag, title: "فروشگاه و پورسانت", desc: "محصول حرفه‌ای را به مشتری معرفی کنید و از هر خرید پورسانت بگیرید", href: "/shop", module: "shop" },
      { icon: BarChart3, title: "گزارش‌ها", desc: "سود هر خدمت، عملکرد متخصص‌ها و خروجی اکسل", href: "/reports", module: "reports" },
      { icon: Bot, title: "مدیر هوشمند", desc: "از داده‌های سالن بپرسید: «کدام خدمت بیشترین سود را دارد؟»", href: "/ai", module: "ai" },
      { icon: GraduationCap, title: "آکادمی", desc: "دوره‌های مدیریت سالن و مهارت برای شما و تیم", href: "/academy", module: "academy" },
    ],
  },
];

export const COMPARE: { title: string; sub: string; exir: 2 | 1 | 0; paper: 2 | 1 | 0; dm: 2 | 1 | 0 }[] = [
  { title: "رزرو آنلاین ۲۴ ساعته", sub: "مشتری خودش زمان خالی را انتخاب می‌کند", exir: 2, paper: 0, dm: 1 },
  { title: "یادآوری خودکار نوبت", sub: "کاهش غیبت و نوبت‌های سوخته", exir: 2, paper: 0, dm: 0 },
  { title: "پرونده‌ی زیبایی مشتری", sub: "فرمول رنگ، حساسیت، عکس قبل و بعد", exir: 2, paper: 1, dm: 1 },
  { title: "باشگاه مشتریان و کیف پول", sub: "امتیاز، کش‌بک و سطح‌بندی", exir: 2, paper: 0, dm: 0 },
  { title: "صندوق، بدهی و پورسانت پرسنل", sub: "محاسبه‌ی خودکار بدون اکسل", exir: 2, paper: 1, dm: 1 },
  { title: "دیده‌شدن روی نقشه‌ی سالن‌یاب", sub: "جذب مشتری جدید از محله", exir: 2, paper: 0, dm: 0 },
  { title: "گزارش سود و عملکرد", sub: "تصمیم با عدد، نه حدس", exir: 2, paper: 0, dm: 1 },
  { title: "امنیت و پشتیبان‌گیری داده", sub: "بدون ترس از گم‌شدن دفتر یا گوشی", exir: 2, paper: 0, dm: 1 },
];

export const FAQ: { q: string; a: string }[] = [
  { q: "پلن رایگان واقعاً رایگان است؟", a: "بله. بدون کارت بانکی و بدون محدودیت زمانی: تقویم و نوبت‌دهی آنلاین، پرونده‌ی مشتری، منوی خدمات و صندوق برای همیشه رایگان است. هر وقت خواستید ارتقا می‌دهید." },
  { q: "قیمت خدمات را چه کسی تعیین می‌کند؟", a: "فقط خود شما. منوی خدمات، قیمت و مدت هر خدمت را خودتان وارد می‌کنید و هر زمان قابل تغییر است." },
  { q: "نیاز به نصب برنامه دارم؟", a: "نه. اکسیر بیوتی روی مرورگر گوشی و کامپیوتر کار می‌کند و می‌توانید آن را مثل یک اپ روی صفحه‌ی گوشی نصب کنید." },
  { q: "پیامک‌ها هزینه دارند؟", a: "ارسال پیامک با اعتبار پیامکی انجام می‌شود که هر وقت لازم بود از داخل پنل شارژ می‌کنید؛ فقط به اندازه‌ی مصرف پرداخت می‌کنید." },
  { q: "اطلاعات مشتریانم امن است؟", a: "داده‌ی هر سالن جدا نگهداری می‌شود، ورود با کد پیامکی است و فقط افرادی که شما تعیین می‌کنید به آن دسترسی دارند." },
  { q: "چطور پلن را ارتقا دهم؟", a: "از «تنظیمات ← اشتراک و پلن» پلن یا ماژول دلخواه را انتخاب و آنلاین پرداخت کنید؛ امکانات بلافاصله فعال می‌شود." },
];

export const PERKS: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Smartphone, title: "مخصوص گوشی", desc: "نصب روی صفحه‌ی گوشی، مثل یک اپ" },
  { icon: CalendarCheck, title: "تقویم شمسی", desc: "تعطیلات رسمی و ساعت کاری ایران" },
  { icon: MessageSquareText, title: "ورود با کد پیامکی", desc: "بدون رمز عبور و دردسر" },
  { icon: Store, title: "فروشگاه اکسیر", desc: "محصولات حرفه‌ای برای سالن و مشتری" },
];
