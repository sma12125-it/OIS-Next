-- CreateEnum
CREATE TYPE "ChiefAiMessageRole" AS ENUM ('user', 'assistant');

-- CreateEnum
CREATE TYPE "ChiefAiMessageStatus" AS ENUM ('streaming', 'completed', 'interrupted', 'failed');

-- CreateTable
CREATE TABLE "ChiefAiConversation" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "contextJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChiefAiConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChiefAiMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "role" "ChiefAiMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "status" "ChiefAiMessageStatus" NOT NULL DEFAULT 'completed',
    "provider" TEXT,
    "model" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChiefAiMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChiefAiConversation_updatedAt_idx" ON "ChiefAiConversation"("updatedAt" DESC);

-- CreateIndex
CREATE INDEX "ChiefAiMessage_conversationId_sequence_idx" ON "ChiefAiMessage"("conversationId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "ChiefAiMessage_conversationId_sequence_key" ON "ChiefAiMessage"("conversationId", "sequence");

-- AddForeignKey
ALTER TABLE "ChiefAiMessage" ADD CONSTRAINT "ChiefAiMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ChiefAiConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
