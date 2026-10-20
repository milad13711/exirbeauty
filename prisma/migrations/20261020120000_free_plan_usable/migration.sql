-- The free plan becomes a real, forever-free starter: booking calendar, customers, services, one specialist and the cashier.
UPDATE "Plan"
SET "tagline" = 'برای همیشه رایگان؛ نوبت‌دهی، مشتری و صندوق',
    "limits"  = '{"staff": 1, "dashboard": true, "leads": true, "directBooking": true}'::jsonb
WHERE "code" = 'free';

INSERT INTO "PlanModule" ("planId", "moduleId")
SELECT p."id", m."id"
FROM "Plan" p
JOIN "Module" m ON m."id" IN ('customers', 'services', 'staff', 'calendar', 'cashier')
WHERE p."code" = 'free'
ON CONFLICT DO NOTHING;
