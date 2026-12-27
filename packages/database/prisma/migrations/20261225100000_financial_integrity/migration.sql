-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "applicationId" TEXT;

-- CreateTable
CREATE TABLE "FinancialRefund" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "currency" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'REQUESTED',
    "requestedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "reference" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "access" TEXT,
    "enrollmentId" TEXT,
    "enrolledAt" TIMESTAMP(3),

    CONSTRAINT "FinancialRefund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FinancialRefund_requestKey_key" ON "FinancialRefund"("requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialRefund_reference_key" ON "FinancialRefund"("reference");

-- CreateIndex
CREATE INDEX "FinancialRefund_paymentId_state_idx" ON "FinancialRefund"("paymentId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_applicationId_key" ON "Payment"("applicationId");

-- AddForeignKey
ALTER TABLE "FinancialRefund" ADD CONSTRAINT "FinancialRefund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FinancialRefund" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "FinancialRefund" FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "FinancialRefund" FROM anon; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "FinancialRefund" FROM authenticated; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON "FinancialRefund" FROM service_role; END IF;
END $$;
ALTER TABLE "FinancialRefund" ADD CONSTRAINT "refund_valid" CHECK (
 "amount" > 0 AND "state" IN ('REQUESTED','PENDING','CONFIRMED','FAILED','REJECTED')
 AND ("state"='CONFIRMED')=("confirmedAt" IS NOT NULL)
 AND ("state" NOT IN ('PENDING','CONFIRMED') OR ("approvedBy" IS NOT NULL AND "access" IS NOT NULL AND "access" IN ('RETAIN','REVOKE')))
);
