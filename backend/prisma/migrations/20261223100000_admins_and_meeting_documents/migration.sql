-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isAdmin" BOOLEAN NOT NULL DEFAULT false;

-- Existing installs: the oldest account becomes the first admin.
UPDATE "User" SET "isAdmin" = true WHERE "id" = (SELECT "id" FROM "User" WHERE "passwordHash" IS NOT NULL ORDER BY "createdAt" LIMIT 1);

-- AlterTable
ALTER TABLE "KnowledgeDocument" ADD COLUMN     "meetingId" TEXT;

-- CreateIndex
CREATE INDEX "KnowledgeDocument_meetingId_idx" ON "KnowledgeDocument"("meetingId");

-- AddForeignKey
ALTER TABLE "KnowledgeDocument" ADD CONSTRAINT "KnowledgeDocument_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;
