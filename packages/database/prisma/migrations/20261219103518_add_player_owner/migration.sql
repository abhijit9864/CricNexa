-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "ownerId" TEXT;

-- CreateIndex
CREATE INDEX "Player_ownerId_idx" ON "Player"("ownerId");

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
