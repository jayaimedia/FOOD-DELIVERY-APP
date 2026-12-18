ALTER TABLE "Order" ADD COLUMN "scheduledFor" DATETIME;
CREATE INDEX "Order_status_scheduledFor_idx" ON "Order"("status", "scheduledFor");
