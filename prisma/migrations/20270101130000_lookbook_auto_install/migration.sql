-- Salons that existed before the gallery was released: install it wherever their plan includes it.
-- (New salons and plan changes already install new plan modules by themselves.)
INSERT INTO "TenantModule" ("tenantId", "moduleId", "installed", "installedVersion")
SELECT s."tenantId", m."id", true, m."version"
FROM "Subscription" s
JOIN "PlanModule" pm ON pm."planId" = s."planId" AND pm."moduleId" = 'lookbook'
JOIN "Module" m ON m."id" = pm."moduleId"
ON CONFLICT ("tenantId", "moduleId") DO UPDATE SET "installed" = true;

-- Shown price only: the module comes with the plan and is not sold on its own.
UPDATE "Module" SET "price" = 530000 WHERE "id" = 'lookbook';
