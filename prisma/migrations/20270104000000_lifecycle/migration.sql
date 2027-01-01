-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "tag" TEXT;

-- CreateTable
CREATE TABLE "LifecycleMessage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "days" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT NOT NULL DEFAULT '',
    "sms" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LifecycleMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LifecycleSend" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "messageName" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sms" TEXT NOT NULL DEFAULT 'NONE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LifecycleSend_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LifecycleSend_dedupeKey_key" ON "LifecycleSend"("dedupeKey");
CREATE INDEX "LifecycleSend_createdAt_idx" ON "LifecycleSend"("createdAt");
CREATE INDEX "LifecycleSend_tenantId_trigger_createdAt_idx" ON "LifecycleSend"("tenantId", "trigger", "createdAt");

-- Tag the payments already received: the first of its kind for a salon, or a repeat.
UPDATE "Payment" p SET "tag" = CASE
    WHEN x.n = 1 THEN 'FIRST'
    WHEN x."group" <> 'plan' THEN 'REPEAT'
    WHEN x.prev = p."planCode" THEN 'RENEWAL'
    ELSE 'SWITCH' END
FROM (
    SELECT "id", "group",
      row_number() OVER w AS n,
      lag("planCode") OVER w AS prev
    FROM (
        SELECT "id", "tenantId", "planCode", "paidAt",
          CASE WHEN "kind" IN ('PLAN','LISTING_PLAN') THEN 'plan' ELSE "kind"::text END AS "group"
        FROM "Payment" WHERE "status" = 'PAID' AND "tenantId" IS NOT NULL
    ) paid
    WINDOW w AS (PARTITION BY "tenantId", "group" ORDER BY "paidAt")
) x WHERE p."id" = x."id";

-- The starting set of automatic messages; editable in the admin panel.
INSERT INTO "LifecycleMessage" ("id","name","trigger","days","title","body","href","sms") VALUES
('expiring3','سه روز مانده','EXPIRING',3,'{days} روز تا پایان اشتراک','{name} عزیز، اشتراک پلن {plan} سالن {salon} تا {days} روز دیگر تمام می‌شود. برای اینکه کارتان متوقف نشود همین حالا تمدید کنید.','/settings?tab=plan',true),
('expired0','روز پایان','EXPIRED',0,'اشتراک شما تمام شد','{name} عزیز، اشتراک پلن {plan} سالن {salon} تمام شد. اطلاعاتتان محفوظ است و با تمدید، همه‌چیز همان‌جا که بود برمی‌گردد.','/settings?tab=plan',true),
('first','تبریک اولین خرید','FIRST_PURCHASE',0,'به جمع حرفه‌ای‌ها خوش آمدید','{name} عزیز، خرید پلن {plan} برای سالن {salon} مبارک! از امروز امکانات تازه‌تان فعال است.','',true),
('renew','تبریک تمدید','RENEWAL',0,'اشتراک شما تمدید شد','{name} عزیز، ممنون که همراه ما ماندید. پلن {plan} سالن {salon} تا {date} فعال است.','',true),
('extra','تشکر از خرید','EXTRA_PURCHASE',0,'خرید شما ثبت شد','{name} عزیز، خرید شما برای سالن {salon} انجام شد. ممنون از اعتمادتان.','',false),
('free1','رایگان: رزرو آنلاین','TIPS_FREE',7,'مشتری‌ها خودشان نوبت بگیرند','با پلن هنرمند، مشتری از لینک سالن {salon} هر ساعتی نوبت می‌گیرد و شما فقط تأیید می‌کنید.','/settings?tab=plan',false),
('free2','رایگان: برگشت مشتری','TIPS_FREE',10,'مشتری‌ها را برگردانید','پیامک یادآوری و تبریک تولد، صندلی خالی را کمتر می‌کند. نگاهی به پلن‌ها بیندازید.','/settings?tab=plan',false),
('paid1','حرفه‌ای: سابقه مشتری','TIPS_PAID',10,'هر مشتری، یک پرونده','{name} عزیز، بعد از هر خدمت رنگ و مدل استفاده‌شده را در پرونده‌ی مشتری بنویسید؛ دفعه‌ی بعد شگفت‌زده‌اش می‌کنید.','',false),
('paid2','حرفه‌ای: نمونه‌کار','TIPS_PAID',14,'نمونه‌کار تازه دارید؟','یک عکس خوب از کار امروز به گالری سالن اضافه کنید تا مشتری راحت‌تر انتخاب کند.','',false);
