CREATE INDEX "Order_merchantId_createdAt_idx" ON "Order"("merchantId", "createdAt");
CREATE INDEX "Order_customerId_createdAt_idx" ON "Order"("customerId", "createdAt");
CREATE INDEX "Order_status_actualDeliveryTime_idx" ON "Order"("status", "actualDeliveryTime");
CREATE INDEX "Order_status_total_idx" ON "Order"("status", "total");
