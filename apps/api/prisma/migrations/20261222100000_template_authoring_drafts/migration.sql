-- Additive: template authoring drafts move from the template-library folder to the database (no existing table changes).
-- CreateEnum
CREATE TYPE "TemplateDraftStatus" AS ENUM ('DRAFT', 'SUBMITTED');

-- CreateTable
CREATE TABLE "TemplateDraft" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "templateId" VARCHAR(80) NOT NULL,
    "version" VARCHAR(40) NOT NULL,
    "manifestText" TEXT NOT NULL,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "aiFiles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "TemplateDraftStatus" NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "submissionId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemplateDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateDraftFile" (
    "draftId" UUID NOT NULL,
    "path" VARCHAR(512) NOT NULL,
    "content" BYTEA NOT NULL,

    CONSTRAINT "TemplateDraftFile_pkey" PRIMARY KEY ("draftId","path")
);

-- CreateIndex
CREATE INDEX "TemplateDraft_ownerId_updatedAt_idx" ON "TemplateDraft"("ownerId", "updatedAt");

-- AddForeignKey
ALTER TABLE "TemplateDraft" ADD CONSTRAINT "TemplateDraft_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateDraftFile" ADD CONSTRAINT "TemplateDraftFile_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "TemplateDraft"("id") ON DELETE CASCADE ON UPDATE CASCADE;

