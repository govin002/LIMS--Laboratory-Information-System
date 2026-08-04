-- CreateTable
CREATE TABLE "api_integration_logs" (
    "id" TEXT NOT NULL,
    "integrationKey" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "httpMethod" TEXT NOT NULL,
    "requestHeaders" JSONB,
    "requestBody" JSONB,
    "responseStatus" INTEGER,
    "responseBody" JSONB,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "errorMessage" TEXT,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_integration_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "api_integration_logs_integrationKey_createdAt_idx" ON "api_integration_logs"("integrationKey", "createdAt");

-- CreateIndex
CREATE INDEX "api_integration_logs_success_idx" ON "api_integration_logs"("success");
