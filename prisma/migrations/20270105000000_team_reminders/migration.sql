-- Which plans a support person looks after (empty = all), and the platform team's reminders.
ALTER TABLE "User" ADD COLUMN "supportPlans" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "AdminReminder" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "dueAt" TIMESTAMP(3) NOT NULL,
  "aboutType" TEXT NOT NULL DEFAULT 'other',
  "aboutId" TEXT,
  "aboutLabel" TEXT NOT NULL DEFAULT '',
  "href" TEXT NOT NULL DEFAULT '',
  "assigneeId" TEXT,
  "createdById" TEXT NOT NULL,
  "createdByName" TEXT NOT NULL,
  "sms" BOOLEAN NOT NULL DEFAULT false,
  "notifiedAt" TIMESTAMP(3),
  "doneAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminReminder_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AdminReminder_doneAt_dueAt_idx" ON "AdminReminder"("doneAt", "dueAt");
CREATE INDEX "AdminReminder_aboutType_aboutId_idx" ON "AdminReminder"("aboutType", "aboutId");
