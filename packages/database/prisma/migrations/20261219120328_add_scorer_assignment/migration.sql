-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "assignedScorerId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "createdByOrganizerId" TEXT;

-- CreateIndex
CREATE INDEX "Match_assignedScorerId_idx" ON "Match"("assignedScorerId");

-- CreateIndex
CREATE INDEX "User_createdByOrganizerId_idx" ON "User"("createdByOrganizerId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_createdByOrganizerId_fkey" FOREIGN KEY ("createdByOrganizerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_assignedScorerId_fkey" FOREIGN KEY ("assignedScorerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
