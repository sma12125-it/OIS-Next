-- CreateTable
CREATE TABLE "DiscoveryProject" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'active',
    "conversationId" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryBusinessGoal" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "title" TEXT NOT NULL DEFAULT '',
    "businessContext" TEXT NOT NULL DEFAULT '',
    "problemStatement" TEXT NOT NULL DEFAULT '',
    "currentState" TEXT NOT NULL DEFAULT '',
    "desiredFutureState" TEXT NOT NULL DEFAULT '',
    "businessValue" TEXT NOT NULL DEFAULT '',
    "expectedOutcomesJson" JSONB NOT NULL DEFAULT '[]',
    "constraintsJson" JSONB NOT NULL DEFAULT '[]',
    "approvedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "approvalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryBusinessGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryStakeholder" (
    "id" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "influenceLevel" TEXT NOT NULL DEFAULT 'medium',
    "interestLevel" TEXT NOT NULL DEFAULT 'medium',
    "needs" TEXT NOT NULL DEFAULT '',
    "concerns" TEXT NOT NULL DEFAULT '',
    "origin" TEXT NOT NULL DEFAULT 'user',
    "certainty" TEXT NOT NULL DEFAULT 'confirmed_fact',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryStakeholder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoverySuccessMetric" (
    "id" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseline" TEXT NOT NULL DEFAULT '',
    "target" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "timeframe" TEXT NOT NULL DEFAULT '',
    "measurementMethod" TEXT NOT NULL DEFAULT '',
    "origin" TEXT NOT NULL DEFAULT 'user',
    "certainty" TEXT NOT NULL DEFAULT 'confirmed_fact',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoverySuccessMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryAssumption" (
    "id" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'operational',
    "impactIfWrong" TEXT NOT NULL DEFAULT '',
    "validated" BOOLEAN NOT NULL DEFAULT false,
    "origin" TEXT NOT NULL DEFAULT 'user',
    "certainty" TEXT NOT NULL DEFAULT 'assumption',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryAssumption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryRisk" (
    "id" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'risk',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "severity" TEXT NOT NULL DEFAULT 'medium',
    "likelihood" TEXT NOT NULL DEFAULT 'medium',
    "mitigation" TEXT NOT NULL DEFAULT '',
    "dependencyOwner" TEXT NOT NULL DEFAULT '',
    "origin" TEXT NOT NULL DEFAULT 'user',
    "certainty" TEXT NOT NULL DEFAULT 'confirmed_fact',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryRisk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryGoalVersion" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "changeSummary" TEXT NOT NULL DEFAULT '',
    "snapshotJson" JSONB NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoveryGoalVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryValidationReport" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "goalVersion" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "aiAssisted" BOOLEAN NOT NULL DEFAULT false,
    "provider" TEXT,
    "model" TEXT,
    "checksJson" JSONB NOT NULL,
    "missingJson" JSONB NOT NULL,
    "conflictsJson" JSONB NOT NULL,
    "suggestionsJson" JSONB NOT NULL,
    "questionsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoveryValidationReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryAiSuggestion" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "fieldKey" TEXT,
    "summary" TEXT NOT NULL,
    "rationale" TEXT NOT NULL DEFAULT '',
    "proposedJson" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryAiSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveryProject_conversationId_key" ON "DiscoveryProject"("conversationId");

-- CreateIndex
CREATE INDEX "DiscoveryProject_status_updatedAt_idx" ON "DiscoveryProject"("status", "updatedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveryBusinessGoal_projectId_key" ON "DiscoveryBusinessGoal"("projectId");

-- CreateIndex
CREATE INDEX "DiscoveryStakeholder_goalId_idx" ON "DiscoveryStakeholder"("goalId");

-- CreateIndex
CREATE INDEX "DiscoverySuccessMetric_goalId_idx" ON "DiscoverySuccessMetric"("goalId");

-- CreateIndex
CREATE INDEX "DiscoveryAssumption_goalId_idx" ON "DiscoveryAssumption"("goalId");

-- CreateIndex
CREATE INDEX "DiscoveryRisk_goalId_idx" ON "DiscoveryRisk"("goalId");

-- CreateIndex
CREATE INDEX "DiscoveryGoalVersion_projectId_version_idx" ON "DiscoveryGoalVersion"("projectId", "version" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveryGoalVersion_projectId_version_key" ON "DiscoveryGoalVersion"("projectId", "version");

-- CreateIndex
CREATE INDEX "DiscoveryValidationReport_projectId_createdAt_idx" ON "DiscoveryValidationReport"("projectId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "DiscoveryAiSuggestion_projectId_status_createdAt_idx" ON "DiscoveryAiSuggestion"("projectId", "status", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "DiscoveryProject" ADD CONSTRAINT "DiscoveryProject_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ChiefAiConversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryBusinessGoal" ADD CONSTRAINT "DiscoveryBusinessGoal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DiscoveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryStakeholder" ADD CONSTRAINT "DiscoveryStakeholder_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "DiscoveryBusinessGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverySuccessMetric" ADD CONSTRAINT "DiscoverySuccessMetric_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "DiscoveryBusinessGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryAssumption" ADD CONSTRAINT "DiscoveryAssumption_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "DiscoveryBusinessGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryRisk" ADD CONSTRAINT "DiscoveryRisk_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "DiscoveryBusinessGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryGoalVersion" ADD CONSTRAINT "DiscoveryGoalVersion_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DiscoveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryGoalVersion" ADD CONSTRAINT "DiscoveryGoalVersion_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "DiscoveryBusinessGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryValidationReport" ADD CONSTRAINT "DiscoveryValidationReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DiscoveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryValidationReport" ADD CONSTRAINT "DiscoveryValidationReport_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "DiscoveryBusinessGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryAiSuggestion" ADD CONSTRAINT "DiscoveryAiSuggestion_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DiscoveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
