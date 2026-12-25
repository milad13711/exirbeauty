-- Four plans (free / artist / team / salon) with new prices, user limits and module distribution; VAT on payments.
ALTER TABLE "Payment" ADD COLUMN "vat" INTEGER NOT NULL DEFAULT 0;

INSERT INTO "Plan" ("id", "code", "title", "tagline", "priceMonthly", "sortOrder", "limits") VALUES
  ('plan_free',   'free',   'رایگان', 'برای همیشه رایگان؛ ثبت نوبت و تعریف خدمات', 0,       0, '{"staff": 1,  "dashboard": true, "leads": true, "directBooking": false}'),
  ('plan_artist', 'artist', 'هنرمند', 'ابزار حرفه‌ای برای کار تک‌نفره',            1470000, 1, '{"staff": 1,  "dashboard": true, "leads": true, "directBooking": true}'),
  ('plan_team',   'team',   'تیم',    'برای تیم‌های کوچک تا ۳ نفر',                2970000, 2, '{"staff": 3,  "dashboard": true, "leads": true, "directBooking": true}'),
  ('plan_salon',  'salon',  'سالن',   'مدیریت کامل سالن و همکاران تا ۱۰ نفر',      4970000, 3, '{"staff": 10, "dashboard": true, "leads": true, "directBooking": true}')
ON CONFLICT ("code") DO UPDATE SET
  "title" = EXCLUDED."title", "tagline" = EXCLUDED."tagline", "priceMonthly" = EXCLUDED."priceMonthly",
  "sortOrder" = EXCLUDED."sortOrder", "limits" = EXCLUDED."limits";

-- Plan → module matrix. On an empty database no modules exist yet, so nothing is inserted and the seed fills it.
DELETE FROM "PlanModule" WHERE "planId" IN (SELECT "id" FROM "Plan" WHERE "code" IN ('free', 'artist', 'team', 'salon'));

INSERT INTO "PlanModule" ("planId", "moduleId")
SELECT p."id", m."id"
FROM (VALUES
  ('calendar', 0), ('services', 0), ('staff', 0), ('customers', 0), ('finder', 0),
  ('cashier', 1), ('sms', 1), ('reports', 1), ('portal', 1), ('reviews', 1), ('content', 1),
  ('loyalty', 2), ('memberships', 2), ('campaigns', 2), ('referral', 2), ('marketplace', 2),
  ('inventory', 3), ('giftcards', 3), ('shop', 3), ('academy', 3), ('ai', 3)
) AS d("moduleId", "minRank")
JOIN "Module" m ON m."id" = d."moduleId"
JOIN (VALUES ('free', 0), ('artist', 1), ('team', 2), ('salon', 3)) AS r("code", "rank") ON r."rank" >= d."minRank"
JOIN "Plan" p ON p."code" = r."code";

-- Salons already subscribed get whatever their plan newly includes installed. Existing choices are left alone.
INSERT INTO "TenantModule" ("tenantId", "moduleId")
SELECT s."tenantId", pm."moduleId"
FROM "Subscription" s
JOIN "PlanModule" pm ON pm."planId" = s."planId"
JOIN "Plan" p ON p."id" = s."planId" AND p."code" = 'salon'
WHERE pm."moduleId" = 'ai'
ON CONFLICT DO NOTHING;

-- Courses included in the artist plan are included in the team plan too.
UPDATE "Course" SET "inPlans" = array_append("inPlans", 'team') WHERE 'artist' = ANY("inPlans") AND NOT ('team' = ANY("inPlans"));
