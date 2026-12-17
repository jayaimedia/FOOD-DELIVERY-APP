# QuickCart Food Delivery API - Complete Documentation

## Overview
- **Base URL**: `http://localhost:3000`
- **API Prefix**: `/api/v1`
- **Documentation**: `http://localhost:3000/docs` (Swagger UI)
- **OpenAPI Spec**: `http://localhost:3000/docs/json`
- **Authentication**: JWT Bearer tokens (15min access, 7d refresh)

---

## 📋 Complete API Endpoints

### 🔐 Authentication Module (`/api/v1/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | ❌ | Register new user |
| POST | `/auth/login` | ❌ | Login with email/password |
| POST | `/auth/refresh` | ❌ | Refresh access token |
| POST | `/auth/logout` | ✅ | Logout (revoke refresh token) |
| POST | `/auth/logout-all` | ✅ | Logout from all devices |
| POST | `/auth/forgot-password` | ❌ | Request password reset |
| POST | `/auth/reset-password` | ❌ | Reset password with token |
| POST | `/auth/verify-email` | ❌ | Verify email with OTP |
| POST | `/auth/verify-phone` | ✅ | Verify phone with OTP |
| POST | `/auth/send-otp` | ✅ | Send OTP (email/phone) |
| POST | `/auth/resend-verification` | ✅ | Resend verification |
| GET | `/auth/me` | ✅ | Get current user profile |
| PATCH | `/auth/me` | ✅ | Update profile |
| POST | `/auth/change-password` | ✅ | Change password |
| POST | `/auth/me/avatar` | ✅ | Upload avatar |

### 🏪 Public Merchant Endpoints (`/api/v1/merchants`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/merchants` | ❌ | Search merchants (with filters) |
| GET | `/merchants/cuisines` | ❌ | Get all cuisine types |
| GET | `/merchants/nearby` | ❌ | Get nearby merchants (GPS) |
| GET | `/merchants/{id}` | ❌ | Get merchant by ID |
| GET | `/merchants/{merchantId}/products` | ❌ | Get merchant products |
| GET | `/merchants/{merchantId}/products/{productId}` | ❌ | Get product details |
| GET | `/merchants/{merchantId}/categories` | ❌ | Get merchant categories |

### 🏪 Merchant Protected Endpoints (`/api/v1/merchant`)

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | `/merchant` | ✅ | MERCHANT | Create merchant profile |
| GET | `/merchant/me` | ✅ | MERCHANT | Get own profile |
| PATCH | `/merchant/me` | ✅ | MERCHANT | Update profile |
| PATCH | `/merchant/me/toggle-status` | ✅ | MERCHANT | Toggle open/closed |
| GET | `/merchant/me/stats` | ✅ | MERCHANT | Get statistics |
| POST | `/merchant/me/categories` | ✅ | MERCHANT | Create category |
| GET | `/merchant/me/categories` | ✅ | MERCHANT | List categories |
| PATCH | `/merchant/me/categories/{categoryId}` | ✅ | MERCHANT | Update category |
| DELETE | `/merchant/me/categories/{categoryId}` | ✅ | MERCHANT | Delete category |
| POST | `/merchant/me/products` | ✅ | MERCHANT | Create product |
| GET | `/merchant/me/products` | ✅ | MERCHANT | List products (with filters) |
| GET | `/merchant/me/products/{productId}` | ✅ | MERCHANT | Get product |
| PATCH | `/merchant/me/products/{productId}` | ✅ | MERCHANT | Update product |
| PATCH | `/merchant/me/products/{productId}/toggle-availability` | ✅ | MERCHANT | Toggle availability |
| DELETE | `/merchant/me/products/{productId}` | ✅ | MERCHANT | Delete product |

### 🛒 Cart Endpoints (`/api/v1/`)

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/` | ✅ | CUSTOMER | Get cart (grouped by merchant) |
| POST | `/` | ✅ | CUSTOMER | Add item to cart |
| PATCH | `/{itemId}` | ✅ | CUSTOMER | Update cart item |
| DELETE | `/{itemId}` | ✅ | CUSTOMER | Remove cart item |
| DELETE | `/` | ✅ | CUSTOMER | Clear cart (optionally by merchant) |
| GET | `/validate` | ✅ | CUSTOMER | Validate cart for checkout |

### 📦 Order Endpoints (`/api/v1/`)

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | `/orders` | ✅ | CUSTOMER | Create order from cart |
| GET | `/orders` | ✅ | ALL | List orders (role-filtered) |
| GET | `/{id}` | ✅ | ALL | Get order details |
| PATCH | `/{id}/status` | ✅ | MERCHANT/DRIVER/CUSTOMER | Update order status |
| POST | `/{id}/assign-driver` | ✅ | MERCHANT/ADMIN | Assign driver |
| POST | `/{id}/driver-location` | ✅ | DRIVER | Update driver GPS |
| POST | `/{id}/rate` | ✅ | CUSTOMER | Rate delivered order |
| POST | `/{id}/cancel` | ✅ | CUSTOMER/MERCHANT | Cancel order |
| GET | `/{id}/track` | ✅ | ALL | Track order (with GPS history) |
| GET | `/stats/overview` | ✅ | ALL | Order statistics |

### 🏥 System Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | ❌ | Health check |
| GET | `/ready` | ❌ | Readiness check |
| GET | `/docs` | ❌ | Swagger UI |
| GET | `/docs/json` | ❌ | OpenAPI 3.0 spec |

---

## 🗃 Database Schema (Prisma)

### Core Models

```prisma
// User & Auth
model User {
  id                String    @id @default(cuid())
  email             String    @unique
  phone             String?   @unique
  passwordHash      String
  firstName         String
  lastName          String
  avatarUrl         String?
  role              String    @default("CUSTOMER")  // CUSTOMER, MERCHANT, DRIVER, ADMIN
  status            String    @default("PENDING_VERIFICATION")  // ACTIVE, INACTIVE, SUSPENDED, PENDING_VERIFICATION
  emailVerified     Boolean   @default(false)
  phoneVerified     Boolean   @default(false)
  dateOfBirth       DateTime?
  gender            String?
  preferredLanguage String    @default("en")
  timezone          String    @default("UTC")
  lastLoginAt       DateTime?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  addresses         Address[]
  paymentMethods    PaymentMethodModel[]
  orders            Order[]           @relation("CustomerOrders")
  driverOrders      Order[]           @relation("DriverOrders")
  merchant          Merchant?
  driverProfile     DriverProfile?
  cart              Cart?
  favorites         Favorite[]
  loyaltyAccount    LoyaltyAccount?
  notifications     Notification[]
  refreshTokens     RefreshToken[]
  otpCodes          OtpCode[]
  reviews           Review[]
}

model RefreshToken {
  id        String   @id @default(cuid())
  token     String   @unique
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())
  revokedAt DateTime?
}

model OtpCode {
  id        String   @id @default(cuid())
  code      String
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      String   // EMAIL_VERIFICATION, PHONE_VERIFICATION, PASSWORD_RESET, LOGIN
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())
}

// Merchant
model Merchant {
  id                String   @id @default(cuid())
  userId            String   @unique
  user              User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name              String
  description       String?
  logoUrl           String?
  coverImageUrl     String?
  cuisineTypes      String   // JSON array: ["Indian", "Chinese"]
  phone             String
  email             String
  address           String
  latitude          Float
  longitude         Float
  deliveryRadius    Float    @default(5.0)
  minOrderAmount    Float    @default(0)
  deliveryFee       Float    @default(0)
  estimatedPrepTime Int      @default(30)
  isOpen            Boolean  @default(true)
  isActive          Boolean  @default(true)
  rating            Float    @default(0)
  reviewCount       Int      @default(0)
  commissionRate    Float    @default(0.15)
  opensAt           String   // "10:00"
  closesAt          String   // "23:00"
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  products          Product[]
  categories        Category[]
  orders            Order[]
  schedules         MerchantSchedule[]
  reviews           Review[]
}

model MerchantSchedule {
  id         String   @id @default(cuid())
  merchantId String
  merchant   Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  dayOfWeek  Int      // 0=Sunday, 6=Saturday
  opensAt    String
  closesAt   String
  isClosed   Boolean  @default(false)
  @@unique([merchantId, dayOfWeek])
}

model Category {
  id          String   @id @default(cuid())
  merchantId  String
  merchant    Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  name        String
  description String?
  imageUrl    String?
  displayOrder Int     @default(0)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  products    Product[]
  @@unique([merchantId, name])
}

// Products
model Product {
  id            String   @id @default(cuid())
  merchantId    String
  merchant      Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  categoryId    String?
  category      Category? @relation(fields: [categoryId], references: [id], onDelete: SetNull)
  name          String
  description   String?
  imageUrl      String?
  price         Float
  originalPrice Float?
  isVegetarian  Boolean  @default(false)
  isVegan       Boolean  @default(false)
  isGlutenFree  Boolean  @default(false)
  isSpicy       Boolean  @default(false)
  allergens     String   // JSON array: ["nuts", "dairy"]
  calories      Int?
  prepTime      Int      @default(10)
  isAvailable   Boolean  @default(true)
  displayOrder  Int      @default(0)
  stockQuantity Int?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  orderItems    OrderItem[]
  cartItems     CartItem[]
  favorites     Favorite[]
  reviews       Review[]
}

// Cart
model Cart {
  id        String     @id @default(cuid())
  userId    String     @unique
  user      User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  items     CartItem[]
}

model CartItem {
  id        String   @id @default(cuid())
  cartId    String
  cart      Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  quantity  Int      @default(1)
  notes     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([cartId, productId])
}

// Orders
model Order {
  id                    String   @id @default(cuid())
  orderNumber           String   @unique
  customerId            String
  customer              User     @relation("CustomerOrders", fields: [customerId], references: [id], onDelete: Restrict)
  merchantId            String
  merchant              Merchant @relation(fields: [merchantId], references: [id], onDelete: Restrict)
  driverId              String?
  driver                User?    @relation("DriverOrders", fields: [driverId], references: [id], onDelete: SetNull)
  deliveryAddressId     String?
  deliveryAddress       Address? @relation("DeliveryAddress", fields: [deliveryAddressId], references: [id], onDelete: SetNull)
  status                String   @default("PENDING")  // PENDING, CONFIRMED, PREPARING, READY_FOR_PICKUP, DRIVER_ASSIGNED, PICKED_UP, IN_TRANSIT, DELIVERED, CANCELLED, REFUNDED
  deliveryType          String   @default("DELIVERY")  // DELIVERY, PICKUP
  subtotal              Float
  deliveryFee           Float    @default(0)
  platformFee           Float    @default(0)
  tax                   Float    @default(0)
  discount              Float    @default(0)
  total                 Float
  paymentStatus         String   @default("PENDING")  // PENDING, PROCESSING, COMPLETED, FAILED, REFUNDED, PARTIALLY_REFUNDED
  paymentMethod         String?  // CARD, CASH, WALLET, UPI
  paymentId             String?  // Stripe payment intent ID
  notes                 String?
  estimatedDeliveryTime DateTime?
  actualDeliveryTime    DateTime?
  cancelledAt           DateTime?
  cancellationReason    String?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  items                 OrderItem[]
  statusHistory         OrderStatusHistory[]
  payment               Payment?
  review                Review?
  driverLocationUpdates DriverLocationUpdate[]
}

model OrderItem {
  id        String  @id @default(cuid())
  orderId   String
  order     Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId String
  product   Product @relation(fields: [productId], references: [id], onDelete: Restrict)
  name      String  // snapshot
  price     Float   // snapshot
  quantity  Int
  notes     String?
  createdAt DateTime @default(now())
}

model OrderStatusHistory {
  id        String   @id @default(cuid())
  orderId   String
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  status    String
  note      String?
  changedBy String?
  createdAt DateTime @default(now())
}

model Payment {
  id              String   @id @default(cuid())
  orderId         String   @unique
  order           Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  amount          Float
  currency        String   @default("INR")
  status          String   @default("PENDING")
  method          String
  provider        String   @default("stripe")
  providerPaymentId String?
  providerResponse String?  // JSON string
  refundedAmount  Float    @default(0)
  refundReason    String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

// Driver
model DriverProfile {
  id              String   @id @default(cuid())
  userId          String   @unique
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  licenseNumber   String   @unique
  vehicleType     String   // BIKE, SCOOTER, BICYCLE, CAR
  vehicleNumber   String
  vehicleModel    String?
  isOnline        Boolean  @default(false)
  isAvailable     Boolean  @default(false)
  currentLat      Float?
  currentLng      Float?
  lastLocationUpdate DateTime?
  rating          Float    @default(5.0)
  totalDeliveries Int      @default(0)
  totalEarnings   Float    @default(0)
  currentShiftStart DateTime?
  bankAccountNumber String?
  bankIfscCode    String?
  bankAccountName String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

model DriverLocationUpdate {
  id        String   @id @default(cuid())
  orderId   String
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  driverId  String
  latitude  Float
  longitude Float
  heading   Float?
  speed     Float?
  createdAt DateTime @default(now())
}

// Reviews & Loyalty
model Review {
  id        String   @id @default(cuid())
  orderId   String   @unique
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  customerId String
  customer  User     @relation(fields: [customerId], references: [id], onDelete: Cascade)
  merchantId String
  merchant  Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  productId String?
  product   Product? @relation(fields: [productId], references: [id], onDelete: SetNull)
  rating    Int      // 1-5
  comment   String?
  images    String   // JSON array
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model LoyaltyAccount {
  id            String   @id @default(cuid())
  userId        String   @unique
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  points        Int      @default(0)
  tier          String   @default("BRONZE")  // BRONZE, SILVER, GOLD, PLATINUM
  totalEarned   Int      @default(0)
  totalRedeemed Int      @default(0)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  transactions  LoyaltyTransaction[]
}

model LoyaltyTransaction {
  id              String   @id @default(cuid())
  accountId       String
  account         LoyaltyAccount @relation(fields: [accountId], references: [id], onDelete: Cascade)
  type            String   // EARN, REDEEM, EXPIRE, ADJUST
  points          Int
  description     String
  orderId         String?
  expiresAt       DateTime?
  createdAt       DateTime @default(now())
}

// Addresses & Payments
model Address {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type          String   @default("HOME")  // HOME, WORK, OTHER
  label         String?
  street        String
  city          String
  state         String
  postalCode    String
  country       String   @default("India")
  latitude      Float?
  longitude     Float?
  isDefault     Boolean  @default(false)
  instructions  String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  orders        Order[]  @relation("DeliveryAddress")
}

model PaymentMethodModel {
  id              String   @id @default(cuid())
  userId          String
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type            String
  provider        String
  providerId      String
  last4           String?
  brand           String?
  expiryMonth     Int?
  expiryYear      Int?
  isDefault       Boolean  @default(false)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

// Notifications
model Notification {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      String   // ORDER_UPDATE, PROMOTION, SYSTEM, REMINDER
  title     String
  message   String
  data      String?  // JSON string
  isRead    Boolean  @default(false)
  readAt    DateTime?
  createdAt DateTime @default(now())
}
```

---

## 🧪 Test Results

### ✅ Verified Working Endpoints

| Endpoint | Method | Status | Response |
|----------|--------|--------|----------|
| `/health` | GET | ✅ 200 | `{"status":"ok","version":"1.0.0","environment":"development"}` |
| `/ready` | GET | ✅ 200 | `{"status":"ready"}` |
| `/docs` | GET | ✅ 200 | Swagger UI HTML |
| `/docs/json` | GET | ✅ 200 | OpenAPI 3.0.3 spec |
| `/api/v1/auth/login` | POST | ✅ 200 | Returns `{user, accessToken, refreshToken, expiresIn}` |

### 📝 Login Test Result
```bash
POST /api/v1/auth/login
Content-Type: application/json
{"email": "customer@quickcart.local", "password": "customer123"}

Response (200):
{
  "user": {
    "id": "cmxpvc37k00017zzsxvqz87ze",
    "email": "customer@quickcart.local",
    "phone": "+919876543211",
    "firstName": "Test",
    "lastName": "Customer",
    "role": "CUSTOMER",
    "status": "ACTIVE",
    "emailVerified": true,
    "phoneVerified": true
  },
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "refreshToken": "a1b2c3d4e5f6...",
  "expiresIn": 900
}
```

### ⏳ Pending Tests
- [ ] `/api/v1/auth/register` - New user registration
- [ ] `/api/v1/auth/refresh` - Token refresh
- [ ] `/api/v1/auth/logout` - Logout
- [ ] `/api/v1/merchants` - Search merchants
- [ ] `/api/v1/merchants/nearby` - GPS-based search
- [ ] `/api/v1/merchants/{id}/products` - Product listing
- [ ] `/api/v1/` - Cart operations
- [ ] `/api/v1/orders` - Order creation & tracking
- [ ] `/api/v1/merchant/me` - Merchant dashboard

---

## 🔧 Configuration

### Environment Variables (`.env`)
```env
# Database
DATABASE_URL="file:./dev.db"

# JWT
JWT_SECRET="dev-super-secret-jwt-key-min-32-chars-long-change-in-production"
JWT_ACCESS_TOKEN_EXPIRY="15m"
JWT_REFRESH_TOKEN_EXPIRY="7d"

# Server
PORT=3000
HOST="0.0.0.0"
NODE_ENV="development"
FRONTEND_URL="http://localhost:5173"
ADMIN_URL="http://localhost:5174"

# Stripe (test keys)
STRIPE_SECRET_KEY="sk_test_doesnotexist"
STRIPE_PUBLISHABLE_KEY="pk_test_doesnotexist"

# Google Maps
GOOGLE_MAPS_API_KEY="YOUR_KEY"

# Mapbox
MAPBOX_ACCESS_TOKEN="YOUR_TOKEN"

# MinIO
MINIO_ENDPOINT="localhost"
MINIO_PORT=9000
MINIO_ACCESS_KEY="quickcart"
MINIO_SECRET_KEY="quickcart_dev_password"
MINIO_BUCKET="quickcart"
MINIO_USE_SSL=false

# Meilisearch
MEILISEARCH_HOST="http://localhost:7700"
MEILISEARCH_API_KEY="quickcart_master_key"

# Email
SMTP_HOST="localhost"
SMTP_PORT=1025
EMAIL_FROM="noreply@quickcart.local"

# Redis
REDIS_URL="redis://localhost:6379"

# Rate Limiting
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW_MS=60000

# Logging
LOG_LEVEL="debug"
```

---

## 🚀 Quick Start

```bash
# 1. Navigate to backend
cd apps/backend

# 2. Install dependencies (already done)
npm install

# 3. Generate Prisma client
npx prisma generate --schema=prisma/schema.dev.prisma

# 4. Run migrations
npx prisma migrate dev --schema=prisma/schema.dev.prisma --name init

# 5. Seed database
npx tsx prisma/seed.dev.ts

# 6. Start server
node --import tsx --experimental-specifier-resolution=node src/index.ts

# 7. Test health
curl http://localhost:3000/health

# 8. Open Swagger UI
open http://localhost:3000/docs
```

---

## 📁 Project Structure

```
quickcart/
├── apps/backend/
│   ├── src/
│   │   ├── index.ts              # Main entry (inline plugins)
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── routes.ts     # 14 endpoints
│   │   │   │   ├── service.ts    # Business logic
│   │   │   │   └── schemas.ts    # Zod validation
│   │   │   ├── merchant/
│   │   │   │   ├── routes.ts     # 20 endpoints
│   │   │   │   ├── service.ts
│   │   │   │   └── schemas.ts
│   │   │   ├── cart/
│   │   │   │   ├── routes.ts     # 6 endpoints
│   │   │   │   ├── service.ts
│   │   │   │   └── schemas.ts
│   │   │   └── order/
│   │   │       ├── routes.ts     # 10 endpoints
│   │   │       ├── service.ts
│   │   │       └── schemas.ts
│   │   └── utils/geo.ts          # Haversine distance
│   ├── prisma/
│   │   ├── schema.dev.prisma     # SQLite-compatible schema
│   │   └── seed.dev.ts           # Test data (5 users, 1 merchant, 20 products)
│   └── dev.db                    # SQLite database
```

---

## 📝 Notes

### SQLite Limitations (Development)
- Arrays stored as JSON strings: `cuisineTypes`, `allergens`, `images`
- Enums stored as strings: `role`, `status`, `deliveryType`, etc.
- No native JSON type - use `String` with manual JSON parse/stringify
- CUID validation via regex `^c[a-z0-9]{24}$` instead of AJV `format: "cuid"`

### Authentication Flow
1. **Register** → Returns access + refresh tokens
2. **Login** → Returns access + refresh tokens
3. **Access Token** (15min) → Used in `Authorization: Bearer <token>`
4. **Refresh Token** (7 days) → Stored in DB, sent to `/auth/refresh`
5. **Logout** → Revokes refresh token
6. **Logout All** → Revokes all user's refresh tokens

### Order Status Flow
```
PENDING → CONFIRMED → PREPARING → READY_FOR_PICKUP → DRIVER_ASSIGNED → PICKED_UP → IN_TRANSIT → DELIVERED
                    ↓
                 CANCELLED (at any stage by customer before READY_FOR_PICKUP)
```

### Role-Based Access
| Role | Permissions |
|------|-------------|
| CUSTOMER | Own cart, orders, profile, ratings |
| MERCHANT | Own merchant profile, products, categories, orders, stats |
| DRIVER | Assigned orders, location updates, earnings |
| ADMIN | All endpoints (future) |

---

*Generated: 2026-12-16 | QuickCart API v1.0.0*