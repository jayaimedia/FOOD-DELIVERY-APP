# QuickCart: end-to-end development plan

Food and grocery delivery on **iOS, Android and web**, published to the App Store and Google Play.
Written 2026-12-17.

## 1. Goal

A customer can find a nearby restaurant or grocery store, order, pay, track the delivery live and reorder. The interface is as easy as Zomato or Swiggy, with its own look and smooth animation.

Use those apps as a reference for **layout and flow only**. Do not copy their logo, colours, icons, images or wording.

## 2. Decisions to make first

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | App framework | **Expo (React Native + TypeScript)** for iOS, Android and web | Same language as your backend and web app. Node is installed; Flutter is not. The Flutter code is only a few screens |
| D2 | Payments | **Razorpay** (UPI, cards), plus cash on delivery | Prices are in rupees, and Stripe is invite-only for new Indian businesses |
| D3 | Database | **PostgreSQL** (replace SQLite) | Needed for concurrent orders, search and location queries |
| D4 | Publisher account | **Organisation** account on both stores, if you can register a business | Avoids Google's 12-tester rule for new personal accounts |
| D5 | Launch area | One town, a small set of stores | Delivery quality matters more than coverage |

The alternative to D1 is to stay with Flutter. It animates very well, but its web build is heavier and weaker for search engines, and nothing is shared with the backend.

## 3. Products to build

| Product | Platforms | Users |
|---|---|---|
| Customer app | iOS, Android, web | Customers |
| Partner app | Android first, web | Restaurants and grocery stores |
| Rider app | Android first | Delivery riders |
| Admin panel | Web | Your team |
| API | Server | All of the above |

## 4. Architecture

```
apps/
  customer/   Expo (iOS, Android, web)
  partner/    Expo
  rider/      Expo
  admin/      React + Vite (existing)
  backend/    Fastify + Prisma (existing)
packages/
  api-client/ typed API calls shared by all apps
  ui/         design system
  shared/     types, validation rules (Zod), price maths
```

Services: PostgreSQL, Redis (sessions, queues, rate limits), object storage for images with a CDN, Meilisearch for search, WebSockets for live order updates, Firebase Cloud Messaging and APNs for push, an SMS provider for OTP, a maps provider for address and tracking.

The existing `apps/web` is replaced by the web build of the customer app once it reaches the same screens.

## 5. Design and animation

**Design system:** colour, type, spacing and motion tokens; light and dark themes; buttons, cards, sheets, chips, steppers, skeletons, empty and error states.

**Key screens:** splash, phone OTP, location picker, home (food / grocery switch), search, store page, item sheet, cart, checkout, payment, live tracking, orders, profile, addresses, help.

**Motion** (Reanimated + Gesture Handler): image grows into the store page, collapsing header, sticky category tabs, add-to-cart flight and counter, bottom sheets with drag, skeleton loading, animated order status, light haptics. Respect the "reduce motion" setting.

**"No lag" means these measurable targets**, tested on a low-cost Android phone:

| Measure | Target |
|---|---|
| Scrolling and animation | 60 frames per second |
| Cold start to usable home | under 2.5 s |
| Tap to visible response | under 100 ms |
| API response (95th percentile) | under 300 ms |
| Web largest contentful paint | under 2.5 s |

How: virtualised lists, resized and cached images, animations off the JavaScript thread, optimistic cart updates, cached data shown while refreshing.

## 6. Phases

Each phase ends only when its exit test passes.

### Phase 0: Fix the foundation
- [ ] Put the project under Git; keep `.env` and `dev.db` out of it
- [ ] Correct cart and order route addresses
- [ ] Fix the `UserRole` crash in orders
- [ ] Fix account verification
- [ ] Validate every request; block choosing `ADMIN` or other privileged roles at sign-up
- [ ] Fix restaurant search on the database
- [ ] Fix the merchant ownership check; restrict driver assignment to the order's merchant or an admin
- [ ] Get the backend type check passing
- [ ] Add API tests and run them in CI

**Exit:** sign up, add to cart and place a pickup order by automated test.

### Phase 1: Backend for delivery and grocery
- [ ] Move to PostgreSQL with migrations
- [ ] Store type (restaurant or grocery), item variants, units and weight
- [ ] Stock that reduces safely on order; out-of-stock substitutions
- [ ] Addresses, delivery zones, fees, taxes, coupons
- [ ] Phone OTP login
- [ ] Order states, live updates, notifications
- [ ] Image upload

**Exit:** a delivery order for food and one for groceries complete through the API.

### Phase 2: Design
- [ ] Brand name check, logo, colours, type
- [ ] Clickable prototype of the customer flow
- [ ] Try it with 5 people and fix what confuses them

**Exit:** you approve the prototype.

### Phase 3: Customer app
- [ ] Expo project, design system, navigation
- [ ] Login, location, home, search, store, cart, checkout
- [ ] Orders, tracking, profile, push notifications, deep links
- [ ] Offline and slow-network handling
- [ ] Web build

**Exit:** the full order flow works on a real Android phone, an iPhone and a browser.

### Phase 4: Payments
- [ ] Razorpay checkout with server-side signature verification and webhooks
- [ ] Refunds, failed-payment recovery, cash on delivery
- [ ] Split settlement to stores (Razorpay Route or manual at first)

**Exit:** payment, failure and refund all pass in test mode.

### Phase 5: Partner, rider and admin
- [ ] Partner: accept or reject orders with a loud alert, menu and stock, opening hours, earnings
- [ ] Rider: go online, accept job, navigate, share location, proof of delivery
- [ ] Admin: approve stores and riders, orders, refunds, coupons, reports

**Exit:** one real test order passes through all four apps.

### Phase 6: Hardening and beta
- [ ] Security review, rate limits, secrets management, backups with a restore test
- [ ] Load test at 10 times the expected peak
- [ ] Crash and performance monitoring
- [ ] Check the targets in section 5
- [ ] Closed beta with real stores and customers

**Exit:** no open serious bugs and targets met.

### Phase 7: Publish and run
- [ ] Deploy API, database and web with a domain and HTTPS
- [ ] Submit to both stores
- [ ] Staged rollout; watch crashes and support requests

## 7. Publishing checklist

**Start early, because these involve waiting:** business registration, D-U-N-S number, developer accounts, Razorpay approval, SMS sender registration.

### Google Play
- [ ] Developer account
- [ ] New **personal** accounts only: closed test with at least 12 testers opted in for 14 days continuously ([Google](https://support.google.com/googleplay/android-developer/answer/14151465))
- [ ] Target Android 16 (API 36) or whatever is current at submission ([Google](https://support.google.com/googleplay/android-developer/answer/11926878))
- [ ] Data safety form, content rating, privacy policy, account deletion (in app and on the web)
- [ ] Background location justification for the rider app

### Apple App Store
- [ ] Apple Developer Program membership
- [ ] Build with Xcode 26 and the iOS 26 SDK or newer ([Apple](https://developer.apple.com/news/upcoming-requirements/)); cloud builds (EAS) do this without a Mac
- [ ] In-app account deletion
- [ ] If you add Google or Facebook login, also offer a privacy-preserving option such as Sign in with Apple
- [ ] Privacy labels, permission explanations, demo login for reviewers
- [ ] Test on a real iPhone through TestFlight

### Both
- [ ] Icon, splash, screenshots, description, support contact, terms, refund policy

## 8. Legal and business (confirm with a CA or lawyer)

These are not verified in this plan:
- FSSAI registration for a food delivery marketplace, and FSSAI licences for each food seller
- GST registration and how tax applies to restaurant and grocery orders
- India's Digital Personal Data Protection rules (consent, deletion, breach reporting)
- Seller and rider agreements, and rider insurance

## 9. Running costs to budget

Hosting, database, image storage, maps (often the largest), SMS OTP, payment fees, store accounts, domain, monitoring. Get current prices before launch.

## 10. Out of scope for the first release

Loyalty tiers, subscriptions, wallet, group ordering, scheduled delivery, recommendations, multiple languages, automatic rider dispatch.

## 11. Next step

Confirm D1 to D4, then start Phase 0.
