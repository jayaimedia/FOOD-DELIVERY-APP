CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "percent" BOOLEAN NOT NULL,
    "value" REAL NOT NULL,
    "maxDiscount" REAL,
    "minSubtotal" REAL NOT NULL DEFAULT 0,
    "totalUses" INTEGER,
    "expiresAt" DATETIME,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");
ALTER TABLE "Order" ADD COLUMN "couponCode" TEXT;
CREATE INDEX "Order_couponCode_idx" ON "Order"("couponCode");
