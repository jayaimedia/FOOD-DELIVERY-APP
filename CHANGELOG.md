# Changelog

## Unreleased

### Screens match the Subframe designs (live 19 Dec)
- Account menu: sea photo header with the name, white rounded list.
- Settings: each group (language, appearance, colour, text size, motion) is its own white card.
- Notifications panel: readable (text was white on white), pale card list.
- Dish detail: photo with rounded lower corners, soft tag chips, bigger price.
- Quick tour: full-screen sea photo, white text, Next pill at the bottom (Back button hidden).
- Location sheet: map strip with a pin above the choices.
- Rider home already matched; no change.

### Phone fixes (live 19 Dec)
- Order cards on home: Track is an arrow icon, no longer cut off.
- Home search: round search icon button; typing shows suggestions below the bar to pick a store, dish or cuisine.
- Checkout: Place order button sits after the order notes instead of floating over them.

### Admin top bar: decorative blob removed (live 19 Dec)
### Sign in and create account sheet matches the Sea Breeze design (live 19 Dec)
- Sea photo crown with "Welcome to OORILO", dark heading below, white fields, big teal button. Only styles changed. Checked on a phone-size screen for the email-code view; password and create-account views use the same style but were not looked at.

### Cart and tracking polish (live 19 Dec)
- Cart quantity buttons are solid teal with white numbers (they looked washed out). "Open route in Maps" no longer runs past the screen edge on phones.

### "Sea Breeze" look: sea-photo top, sea teal actions, cool white ground (live 19 Dec)
- Chosen from three Subframe home designs (project OORILO app redesign, canvas "OORILO new theme"). Home, landing, sign in, cart, tracking, partner, rider and admin overview were designed there; the app uses the same colours, photo crown and cards (layouts of cart, tracking and sign in were not rebuilt one for one).
- Sea photo crowns every customer screen and fades into the page; buttons and ratings are sea teal; coral for food tags. The stepper after Add stays teal with white numbers. Admin top bar wraps on phones (it overlapped before).
- Overlap check run at 5 sizes on customer, partner, rider and admin: no text overlaps left except normal fixed bars.
- (Earlier in this entry, the orange-red colours were replaced by teal.)
- Colours: deep sea teal header, light page, white cards, orange-red actions (Order, Add, Place order, Track, Search). Gold was tried and dropped at the owner's request.
- Header is one plain deep-teal block with no photo and no border lines. Search is a plain white pill with a soft shadow, no band and no border.
- Home store cards: photo with an "Open now" chip and the time on it, name and a green rating block below. Store page: name and details on the photo.
- Landing (Welcome) page: full photo with a deep-teal fade, white heading and an orange-red button, no frosted box. Not checked on screen (it only shows in the phone app).
- Partner menu: compact rows (photo left, details right); 2 columns on tablets, 3 on desktop.
- Admin: deep teal side menu, orange-red buttons, soft white cards.
- Built from the Subframe designs; colours now come from `theme.ts` (used while the owner has not picked another brand colour) and `tokens.css`.
- Not yet rebuilt to match the designs: cart layout, tracking sheet, My orders progress bars, sign-in sheet, partner and rider headers and cards, admin overview cards. Checked on a phone: home only.

### Premium food-app look from the Subframe design (live 19 Dec)
- Designed 9 screens in Subframe (customer home, store menu, cart, tracking, My orders, sign in; partner orders; rider job; admin overview) and brought the look into the app with one new stylesheet per app: `apps/web/src/subframe.css` and a block at the end of `apps/admin/src/App.css`.
- All headings now use the bold rounded sans (Plus Jakarta Sans) instead of the serif. Main buttons (Order, Add, Place order, Track, admin primary) are bright orange-red. Cards are bigger and softer. Rating is a green block. Filter chips are pills with a teal selected state. Bottom bar floats with a teal active tab. Header has a rounded bottom.
- Store page: the name, rating, time and delivery fee sit on the photo, with the heart at the top right.
- Colours stay sea teal (owner choice). No change to features, data or the server.
- Checked locally on a 390 px phone (home, store). Partner, rider and admin were only checked through the shared styles, not on screen after this change.
- Backend tests: 6 fail with "Merchant is not available" (not caused by this change; only CSS and one import changed). Not yet looked into.

### My orders tabs, soft profile cards, notification cards (live 19 Dec)
- My orders: title "My orders", with Active and Past tabs (Active first when there are orders on the way, otherwise Past). Order cards are soft cards without the coloured left edge. Same buttons as before (Track, Cancel, Order again, Details, rating).
- Profile, tracking steps and other single-column pages: cards have no coloured top edge.
- Notifications: each one is a card with a letter badge, title, text and time. The Notify panel and "also alert me when the app is closed" are unchanged.
- New Telugu and Hindi text for Active, Past, "No orders on the way", "No past orders" (needs a native check).
- Checked at phone width in the local preview: My orders and the profile. Not seen: the notification cards (the demo customer has none), Past tab, dark theme, desktop width.

### "On the way" pill and photo admin side menu (live 19 Dec)
- Order tracking: once the order is picked up or on the way, a green pill with the current step ("On the way") sits next to the expected time, as on the design canvas.
- Admin: the side menu is deep teal with the coastal photo behind it, light items and a soft highlight on the chosen one (in `apps/admin/src/App.css`; it uses `/photos/welcome.webp`, and the teal shows alone if the photo is missing).
- Checked on a desktop width in the local preview: the admin side menu. Not seen: the pill (the demo customer has no order on its way), a phone width and the admin on a phone, dark theme.

### Sign in and create account have the photo top (live 19 Dec)
- The sign-in sheet (email code, phone code, password and create account) now has the coastal photo on top under a teal wash, with the title in white over it, as on the design canvas. Only the look changed; every sign-in step works as before.
- Checked at phone width in the local preview (email-code sheet). Not seen: the password and create-account forms, the phone-code form, a desktop width, dark theme.

### Dish detail look and no breadcrumbs (live 19 Dec)
- The dish popup has a big photo on top, rounded content below and an orange-red Add button.
- The "OORILO" name in the top bar shows fully (the "LO" was hard to see on teal).
- The "Home / Bapatla / Stores" breadcrumb line is removed from all pages.

### Match the design canvas (live 19 Dec 2026)
- Partner and rider action buttons (Accept, Mark ready, Accept job and so on) are now orange-red.
- The quick tour has the welcome photo behind it.
- Not built: the dish detail page, photo sign-in top, orange "On the way" pill and photo admin side menu shown on the canvas. The canvas Track and Admin boards were set back to match the app.

### Trending-app patterns: category tiles, sticky search, Add on photo, menu sections, cart sheet, map tracking (live 19 Dec 2026)
- Category tiles on home are a grid of rounded photo squares (Blinkit/Zepto style), the chosen one outlined in the accent colour.
- Search stays under the top bar while scrolling; its hint rotates (biryani, dosa, milk, fruits, coffee) until the customer taps or types.
- Dish cards: the Add button (orange outline) sits on the bottom edge of the dish photo and turns into − 1 + once added.
- Store menu: when a store has two or more categories and no category is picked, the menu shows one titled section per category; the tab bar sticks under the top bar, follows the scroll, and tapping a tab scrolls to that section. Stores with no categories look as before.
- Cart bar now opens a bottom sheet (items with steppers, subtotal, Checkout, View full cart). The progress bar shows how close the subtotal is to the store's own minimum order; nothing is invented (no free-delivery threshold exists in the data).
- Order tracking on phones: the map fills the top half of the screen with a round back button over it, details follow below.
- New Telugu and Hindi text for the hint, the minimum-order lines and "View full cart" (needs a native check).
- Checked in the local preview at phone width: rotating hint, sticky search, Order again rail, Add on the photo, cart sheet (items, minimum order bar, Checkout). Not seen: the category tiles with more than two cuisines (demo has two), the menu sections and tab tracking (demo stores have no categories), the final spacing of the tracking page (last fix built, but the preview's request limit blocked the reload), tablet and desktop, light/dark switch, real devices.
- Deployed 19 Dec 2026 (front end only; no database change).

### Premium pass 2: accent, splash, big photo cards, smooth motion (live 19 Dec 2026)
- New bold accent colour `--hot` (orange-red, in `tokens.css`) on the carousel button, delivery-time and open badges and section title underlines; teal stays the main colour.
- Splash: a short branded opening screen (coastal photo, name, tagline) once per visit, then it fades; the welcome photo slowly zooms. Both are short or still with reduced motion.
- Home: store cards are big photo cards (time on the photo, name and rating below) instead of the small row; new "Order again" rail for stores the customer ordered from before.
- Motion: carousel photo drifts slightly while scrolling, the bottom bar of the phone app slips away while reading down and comes back going up, pages fade in, rails snap, smooth anchor scrolling.
- Search text is cut with "…" instead of crowding the buttons.
- Checked at phone width in the local preview: splash, header, carousel with orange button, rails with real photos, big store cards (no sideways overflow). Not seen: the fix that makes the time pill small (built, but the preview's request limit blocked the reload), the Order again rail (the demo visitor has no past orders), the bottom bar hiding (only in the installed app), tablet and desktop card layout, light/dark switch, real devices.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Real photos, rounder fields, all devices (live 19 Dec 2026)
- Home carousel: the photo now fills the whole slide and runs the full width of the screen (drawings are hidden when a photo is there); text sits on a soft dark fade. Uses the free-licence photos already in `apps/web/public/photos` (credits in `CREDITS.md`); no new photos were downloaded.
- Dishes and stores without an uploaded picture now show a matching stock photo chosen from their name or cuisine (`STOCK` list in `Customer.tsx`); the drawing only shows if that photo also fails. Photos a store uploads still win.
- Text fields (all web screens, partner and rider too): rounder (18 px), soft tinted fill, teal focus ring.
- The customer top bar and the partner/rider header have a coastal photo behind a teal wash, with light text.
- Devices: 16 px text in fields (stops iPhone Safari zooming), notch and home-bar safe spacing, 320 px, tablet and desktop rules, no sticky hover on touch screens.
- Checked in the local preview: phone (390), small phone (320, no sideways overflow), tablet (820) and desktop (1280) for the header, search field and carousel. Not seen: the stock photos on dish and store cards (the preview API would not start after a restart), the admin portal, light/dark switch, and real Android or iPhone devices. Build, type check and lint pass.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Admin portal redesign (live 19 Dec 2026)
- In `apps/admin/src/App.css` (a new block at the end): the top bar is a deep-teal hero with a soft saffron circle and rounded bottom corners; cards, stat tiles and order rows are soft borderless cards; the side menu is pill items with the chosen one filled; buttons are pills and the main one is the teal gradient; inputs are rounder; report table headers are tinted. Styles only; no code or text changed.
- Checked on a desktop width in the local preview (demo admin, dark/light not switched): Overview with stat tiles and latest orders. The big "Delivered value" number was clipped, so the stat numbers now scale down a little (that last fix was built but not looked at again because the test server's request limit blocked the reload). Not looked at: Live, Stores, Users, Orders, Payouts, Offers, Messages, Posters, Appearance, sign-in, phone width. Build, type check and lint pass (lint shows only older warnings).
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Partner and rider portals redesign (live 19 Dec 2026)
- In `apps/web/src/redesign.css` (rules start with `.ops`, so the customer screens are not touched): the header is a deep-teal hero with one saffron circle and rounded bottom corners; orders, stats and job cards are soft cards without borders; the order status filter is pills with the chosen one filled; buttons are pills and the main one is the deep-teal gradient; form fields are rounder; the rider's route steps and bottom action bar use the brand colours. Styles only; no code or text changed.
- Checked on a phone-size screen in the local preview, dark theme only: partner orders (signed in as the demo partner) and the rider's job list (demo rider). Found and fixed two dark-theme problems: the "Partner" label in the header was dark on blue, and the chosen filter pill had unreadable text. The partner Menu tab, the forms, a desktop width and the light theme were not looked at. Build, type check and lint pass.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Order tracking redesign (live 19 Dec 2026)
- In `apps/web/src/redesign.css`: the order number is a small pill above a big serif status headline; the live map is rounded with a soft shadow and the status line above it is a tinted chip; the progress bar and the steps card are soft (steps done are filled teal); the rider card has the avatar, name and a round Call button; the order summary is a soft card with a larger serif total. Styles only; no code or text changed.
- Checked on a phone-size screen in the local preview, with a demo order "Packed and ready" (dark theme only): headline, progress bar, steps, map, distance chip and order summary. The rider card was not seen (that order had no rider yet) and a desktop width and the light theme were not checked. Build, type check and lint pass.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Cart and checkout redesign (live 19 Dec 2026)
- In `apps/web/src/redesign.css`: the cart shows "From <store>" as a pill and one soft card per item (rounded picture, tinted quantity stepper); the bill, delivery-time and address panels on the cart and checkout pages are plain soft cards (the coloured top edge is gone) with serif headings; the coupon box has a dashed teal pill border; the chosen delivery option is outlined in teal; "Continue to checkout" and "Place order" are deep-teal gradient pills. Styles only; no code or text changed.
- Checked on a phone-size screen in the local preview (signed in as the demo customer, two dishes in the cart, then the checkout page) in the dark theme only. The checkout lower half (coupon, bill) was not seen: the preview's request limit blocked the address list. Build, type check and lint pass.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Store menu redesign (live 19 Dec 2026)
- In `apps/web/src/redesign.css`: the store card floats over a rounded cover and reads left to right (open badge, serif name, rating, time and fee on one line); menu sections are pills (the chosen one filled teal); each dish is its own soft card with the picture on the right and a pill Add button or stepper under it; the cart bar is a deep-teal gradient pill. Styles only; no code or text changed.
- Checked on a phone-size screen with the local preview. The preview screenshots showed only the left part of the page, so the right edge was checked with measurements (no sideways overflow), not by eye. Build, type check and lint pass.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Home screen redesign, first step (live 19 Dec 2026)
- New `apps/web/src/redesign.css` (loaded after `premium.css`) restyles the customer home: a softer pill search box, a rounder offer carousel with a saffron circle on drawn slides, centred dots, larger category circles, serif section titles, and on phones the store cards become a picture tile beside the name, rating and delivery details.
- The offer carousel now has Previous and Next arrow buttons on every screen size (they sat on the left and right only for desktop hover before; none were in the page). Texts added in Telugu and Hindi.
- Checked on a phone-size screen with the local preview; build and lint pass. Design drafts live on the Claude Design canvas. The other screens (store, cart, tracking, partner, rider, admin) are not changed yet.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Partner and rider top bar fits small phones (live 19 Dec 2026)
- On a phone about 390 px wide the top bar of the partner and rider screens ran off the right edge ("Quick tour" wrapped and "Sign out" was cut off). The OORILO word is now hidden on phones up to 480 px (the logo and the Partner or Rider tag stay), the buttons stay on one line, and on very small phones (340 px or less) the spacing is tighter. Checked at 320, 360, 390, 430, 480 and 768 px: nothing goes past the screen edge.
- Deployed 19 Dec 2026 (front end and admin only; no database change; pre-deploy backup `oorilo-2026-12-18-1852.db`).

### Live order card on the home screen, bike on the tracking map, smaller fixes (live 18 Dec)
- Home screen: a customer with an order on its way now sees a card at the top (store, order number, current step, progress bar, "Track"). It appears the moment the order is placed, updates by itself at each step and disappears once delivered. Tapping it opens the tracking page.
- Tracking page: once a rider is assigned the map moves to the top, under the status line, so it is seen without scrolling. The rider is now a bike icon.
- Rider position: the rider's phone sent at most one position every 10 seconds and threw away anything newer that came sooner, so the last move could be lost. The newest position is now sent when the 10 seconds are up.
- Breadcrumb: the current-page name was too faint (contrast 2.7, needed 4.5); it is now darker and bolder on every screen.
- Telugu and Hindi added for the card and for the new phone sign-in texts that had none.
- Tested locally with three separate browser windows (customer, store, rider): 19 of 19 checks passed, including the card at every step, the rider job appearing by itself, the map with store, you and bike pins, the distance dropping 2.1 km, 1.5 km, 700 m, 230 m as the rider moved, the card gone after delivery, and the server showing Delivered and paid.
- Layout sweep at 16 screen sizes (small phone to 1920 wide, tablet and landscape) on the customer, store, rider and admin screens: no sideways scrolling anywhere.
- Known, left as is: on the demo data the store is 120 m from the customer, so the "You" and "Store" pins overlap on the map. The map zoom buttons are 30 px, below the 44 px touch size.

## 2026-12-18

### Sign in with a mobile number and an SMS code from Firebase (deployed; Firebase values on the server, console steps still open)
- Customers can enter their mobile number, get a 6-digit SMS from Firebase (Google sends and checks it, so we need no SMS provider or DLT) and sign in. New customers are created from the number; an existing account with that number signs in. Store, rider and admin accounts stay on passwords. A password set on a number before it was proven is cancelled, as with email codes.
- Our server holds no Firebase private key: it only checks Firebase's signed proof (`/auth/phone`). It must be fresh (10 minutes), from the phone method, for this Firebase project and an Indian number.
- Deployed 18 Dec 2026 after a pre-deploy backup. The same day the Firebase web values (project `oorilo-3655c`) were added to the server's private `.env.production` and the compose file now passes them to the API; `/auth/options` returns them, so the phone option shows first on the sign-in sheet. It cannot send an SMS until Phone sign-in is enabled in the Firebase console, so customers who try it see "We could not send the code" for now. Not shown inside the Android app.
- Fix (18 Dec 2026): a second try after a failed one said "reCAPTCHA has already been rendered"; every try now gets a fresh robot check. A failed send now shows Firebase's error code in brackets so the cause can be found.
- Remove the three `FIREBASE_*` values from the server file and restart the API to hide the option again.
- New texts in Telugu and Hindi. The site security rules (`Caddyfile`) now allow Firebase and Google's robot check.
- New customers get a stand-in email `<number>@phone.oorilo.invalid` until they add a real one.
- Tests: 88 backend tests pass (6 new for this), web build passes.

### Email sign-in code is now ON in production (18 Dec 2026)
- Brevo SMTP (smtp-relay.brevo.com, port 587) is set in the server's private `infrastructure/.env.production` (not in the repository); the API was restarted. `/api/v1/auth/options` now shows `emailCode: true`.
- A real test code was sent to the owner's email and arrived; sign-in used it. Sender is a Gmail address, so spam folders may catch codes at first. Free plan limit: 300 emails a day.
- The SMTP key was pasted in chat once: regenerate it in Brevo if it worries you and update the server file.

### Second test pass: notifications and a few texts now follow the chosen language (live 18 Dec)
- Tested the whole order journey in the local preview (sign in with an email code, order, store, rider, delivered) and then the customer, store, rider and admin screens in Telugu and dark mode: no sideways scrolling, no broken layout.
- Found and fixed: bell notifications ("New order", "Order placed", "Your order is on the way"...) and the store's "Opening hours" line stayed in English. The notice texts, the offer-picture form and the new home slides now have Telugu and Hindi (`notice.ts` in web and admin).
- Admin has no dark mode (it stays light); only the language applies there.

### Free sign-in with an email code (code live, commit 1389cde; switched off until a mail account is connected on the server)
- Customers can sign in or create an account with just their email: the app emails a 6-digit code (works 10 minutes), they type it, and they are in. No password, no SMS cost. New customers are made active at once (the code proves the email), then the app asks for a mobile number as it does after Google sign-in.
- Rules: a code can be tried 5 times; one address can ask for a code once a minute and 5 times an hour; the code is kept only as a hash, in memory (a server restart forgets unused codes). Store, rider and admin accounts still use passwords. If a password account was made with an email nobody had proven, signing in with the code cancels that password, so a stranger who registered someone else's email cannot keep access.
- The email is sent through any SMTP account set in the server settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` in `infrastructure/.env.production`, never in the repository). While `SMTP_HOST` is empty the feature is off and the old password sign-in shows as before. A free plan such as Brevo (300 emails a day) is enough for the pilot.
- Needs the `nodemailer` package (new, `apps/backend`). Tested: 3 new tests in `sign-in.test.mjs`, and the sign-in sheet checked in a browser against a local mail catcher. Not tested with a real mail provider.
- New texts have Telugu and Hindi, same native-review note as before.
- Phone SMS codes are not part of this: in India they need a paid DLT registration and about ₹0.10 to ₹0.45 per code.

### Partner, rider and admin screens in Telugu and Hindi (live, commit 68f0d04)
- The partner and rider screens (in the main app) and the admin app are now translated like the customer app: menus, orders, forms, buttons, warnings, payouts, offers, appearance, live map and the quick tours. The partner and rider screens follow the language chosen in Settings. The admin app has a language box in its top bar (same saved choice, same browser).
- Not translated: names and addresses that people type in (stores, dishes, customers), the poster texts (the admin writes those), the long policy and help pages, and server error messages (the admin sees those in English).
- Fixed on the way: the admin "Quick tour" button had white text on a white button, so it looked empty. It now matches the Sign out button.
- The Telugu and Hindi texts (about 750 lines now) were written by Claude and need a native speaker's review. The text files exist twice (`apps/web/src/lang-*.ts` and `apps/admin/src/lang-*.ts`) and must be kept the same.
- Checked in a browser: partner and rider at 390 px and every admin tab in Telugu show no leftover English except data names. Hindi was checked on the customer app only; real phones not tested.

### Telugu, Hindi, dark mode and filter chips (live, commit 9246d70)
- **Settings sheet** (menu, Settings): language, Auto/Light/Dark, an accent colour (Sea teal, Ocean blue, Coral, Violet, Leaf green, Plum), text size (Small, Normal, Large, Extra large), Reduce motion, and Reset to default. The accent replaces the brand colour and tints the page; text size scales the whole app. Saved on the device only, so it does not follow the customer to another phone. The store's own theme from the admin Appearance tab is still the starting point.
- **Language:** the customer app can be switched between English, Telugu and Hindi in the menu (it remembers the choice on the device). Covered: home, search and suggestions, store and menu, cart, checkout, orders and tracking, sign-in, location sheet, quick tour, footer and menu links. Dates follow the language; amounts stay in ₹ with normal digits. Voice search now listens in the chosen language (the separate EN/Telugu voice switch is gone). Texts live in `apps/web/src/lang-te.ts` and `lang-hi.ts`, keyed by the English text; anything missing shows in English. Not translated: store, dish and cuisine names (they come from the stores), the long policy and help pages, and the partner, rider and admin screens. The translations were written by Claude and need a native speaker's review before the pilot.
- **Dark mode:** menu choice Auto (follows the phone), Light or Dark, saved on the device. Night colours are made from the teal brand colour. Checked on home, store, location sheet and search suggestions at 390 px; checkout, tracking, partner, rider and admin in dark are not checked.
- **Filter chips:** small chips above the store list (Open now, Rating 4.0+, Under 30 min, Free delivery, Top rated, Fastest) and above a store's dishes (Veg, Under ₹100, Under ₹200, Spicy, Rating 4.0+), with Clear filters. They filter the stores or dishes already loaded.

### Offer codes can have a picture (live)
- New optional field `Coupon.imageKey` (migration `20261218100000_offer_photo`, adds one empty column; nothing is changed or reset). Approved by the owner.
- Admin, Offers: a "Picture on the home banner" choice of the six saved photos when creating a code.
- New public list `GET /api/v1/offers` (only codes that are on, not ended and have a picture; shows code, kind, value, smallest order, picture; never uses or amounts given).
- Customer home: each such code becomes a banner slide ("20% off - CODE"). No code with a picture means no extra slide, so nothing is made up.
- The stock photos on slides get a stronger teal wash so the text is readable.
- Tests: new offer-picture test; backend 16 files, 85 tests pass.

### Two more home slides (live)
- The home banner now has five slides. New: "Fresh fish and seafood from the coast" (opens the Seafood stores) and "Fruit and vegetables from the market" (opens Grocery), with the saved photos. No offers or prices are shown.

### Banner and offer photos (in use on the home slides, live)
- Six free-licence photos (CC BY or CC BY-SA, Wikimedia Commons) saved in `apps/web/public/photos/banners/`: fruit stall, vegetable stall, thali, snacks, coconut beach and fresh fish. Credits are on `/photo-credits.html` and in `CREDITS.md`. No screen uses them yet.

### More cuisine photos (live, commit 68f0d04)
- Photos for Andhra, Bakery, Beverages, Chinese, Indian and North Indian too (free licence from Wikimedia Commons: CC0,
  CC BY or CC BY-SA), so all eight home circles show real photos. Credits are on `/photo-credits.html`.

### Cuisine photos (live, commit 9246d70)
- Free-licence photos (Wikimedia Commons, CC BY-SA 4.0) for the Seafood (Rohu fish fry, Nellore), South Indian
  (idli sambar) and Tiffin circles on the home screen, with credits added to `/photo-credits.html` and
  `apps/web/public/photos/CREDITS.md`. Other circles keep the drawn art until photos are found.

### Server backup fixes (setup, 18 December, live on the server)
- New reviewed script `infrastructure/backup-oorilo.sh`, installed as `/root/backup-oorilo.sh` (the old one is kept as `/root/backup-oorilo.sh.old`). The cron time is unchanged.
- Each backup is integrity-checked before it is kept, copied under a temporary name and then renamed, and gets a `.sha256` file.
- Retention is by age (14 days), not by count, and `predeploy` backups go to their own folder (newest 10), so deploys no longer push out the nightly copies.
- Settings files beside the database and the server's `env.production` are now saved to `/root/backups/state/`. None of the settings files exist on the live server yet (nothing has been saved), so only `env.production` was copied today.
- Tested once in each mode: integrity ok, hash verified, site 200, no API errors. The database and the app were not changed.

### Off-server backup copy (setup, 18 December)
- Copied the newest server backup (`oorilo-2026-12-18-0804.db`, with the photos folder) to `OORILO-backups` on the owner's computer using `infrastructure/pull-backup.ps1`. Opened a copy of it read-only: integrity check ok, scheduled-orders column present, 2 users and no stores (matches the live site today). No code or server change. Not yet scheduled to repeat.

### Favourites and recent searches (live, commit 9246d70)
- **Favourites:** a heart on every store card and on the store page. Saved stores appear in a "Your favourites" row at the top of the home page. Saved on this phone or browser only (up to 50), so they do not follow the customer to another device yet.
- **Recent searches:** tapping the empty search box lists the last 6 searches (typed, spoken, or a store, dish or cuisine picked), each removable, with Clear. Also kept on the device only.

### Real photos (live, commit 9246d70)
- Free-licence photos from Wikimedia Commons (owner approved): a Machilipatnam dawn beach on the phone welcome
  screen, and biryani, a vegetable stall and Bay of Bengal waves on the three home slides (the drawn art hides when a
  photo shows). Credits are on `/photo-credits.html` (linked in the footer) and in `apps/web/public/photos/CREDITS.md`.
  The mango photo (PAULIX04, CC BY-SA 4.0) is saved and credited on the Photo credits page (live), but no screen uses it yet.

### Breadcrumbs, GPS detect, search box (19 December)
- **Breadcrumbs** on every customer screen (Home / your town / store, Cart / Checkout, My orders / Order tracking). Each earlier step is tappable. On phones the middle steps fold into "...".
- **Detect current location:** the location sheet's first button now reads "Detect current location, Using GPS". It reads the phone's GPS and names the area through OpenStreetMap (for example "Patel Nagar, Bapatla") instead of "My current location". A blocked-permission message explains what to do. On a first visit the sheet opens by itself, once.
- **Search box:** the square box inside the field on focus is gone; one rounded ring surrounds the whole field.
- Nothing yet.

## 2026-12-18 (nineteenth release, live, `d29309c`)

### Search suggestions, quick tour, delivery map
- **Search suggestions:** typing in the home search shows, after a short pause, matching cuisines, stores and dishes (with photo or first letter, price and store), and a "Search for ..." row. Arrow keys, Enter and Esc work; tapping a store or dish opens that store, a cuisine filters the list. New public endpoint `GET /api/v1/search/suggest` (1 to 40 characters, only active stores and available dishes, limited to stores that deliver to the chosen place).
- **Quick tour:** a five-step (customer), four-step (partner and rider) and six-step (admin) walkthrough opens once per device on first use, can be skipped, and reopens from the menu (customer) or the Quick tour button (partner, rider, admin).
- **Delivery map after ordering:** placing an order now goes straight to the tracking page. It shows a plain status line (store accepting, preparing, packed, rider on the way to the store, rider on the way to you), the map with store, you and rider, straight-line distances (store to you, rider to store or to you), when the rider's position last updated, and an Open route in Maps link. A rider now shares location from the moment they accept (before: only after pickup). Distances are straight-line, not by road, and no arrival time is invented.
- Removed the arrow buttons on the home carousels; they scroll or swipe, and the slide dots stay.

### Live updates in all four portals
- Customer, partner, rider and admin screens now update at once when something changes, instead of waiting up to 10 seconds: new and changed orders, rider jobs appearing or taken, rider location on the tracking page and admin Live map, and new notices in the bell. In the local demo an order placed by a customer showed in the admin Live tab in about half a second.
- How: each signed-in page keeps one stream open (`GET /api/v1/events`, Server-Sent Events, sign-in required, up to 5 pages per user). It only says *what* changed ("order", "location", "notice", "jobs"), never private details; the page then reloads through the normal permission-checked endpoints. It reconnects by itself and catches up after a break. The old 10-second refresh stays as a safety net and slows to once a minute while the stream is connected.
- Fix found on the way: a rider's position was only saved when going online, so the admin map and nearby-job search used an old position during a delivery. It is now saved with every location update.
- Server file `infrastructure/Caddyfile`: the stream is excluded from compression and flushed at once. Checked with `caddy validate` on the server before the proxy restarted.
- Limits: one server process only (fine for the pilot; many servers would need a shared channel such as Redis). A phone whose browser is put to sleep still falls back to the normal refresh, and push alerts when the app is closed still need Firebase.
- Tests: 80 pass (new: stream needs sign-in; admin and customer are told when an order is placed).

### Admin Live map
- New **Live** tab in admin: a map of every store with an active order, each delivery drop point, and every online rider (teal = on an order, grey = free), refreshed every 10 seconds. Under it, each active order with status, rider name, phone, vehicle, and how long ago the rider's location was updated (red after 2 minutes). "Show on map" centres the drop point; the order name opens the full order page.
- New admin-only feed `GET /admin/live` (customers, partners and riders get 403; only the customer's first name is included). Test added to the four-roles test.
- Added the `leaflet` map library to the admin app (already used in the customer app), loaded only when the Live tab opens.
- Limits: rider location only exists while a rider is online and sharing it; the map shows nothing for a rider who has not shared. In the local demo the sample store sits near Hyderabad and the drops near Bapatla, so the demo map is zoomed out.

### Voice search and more rider detail for admin
- A microphone button in the home search box (English, or Telugu with the EN/తె switch). It uses the phone browser's own speech recognition, so nothing is recorded by us. It only appears where the browser supports it; the Android app's built-in browser may not, so test on a real phone.
- Admin order page now also shows the scheduled time, rider phone and vehicle, and the rider's latest location with an Open on map link and the time it was updated.

### Schedule an order for later
- At checkout the customer can choose **As soon as possible** or a time: every 30 minutes, at least 45 minutes ahead, up to the day after tomorrow, only inside the store's opening hours. When the store is closed now, only times are offered.
- The order is saved with its time (`scheduledFor`, one new empty-by-default column; migration `20261218000000_scheduled_orders` runs on deploy, existing orders are untouched). The server re-checks the time, so a wrong or old time is refused.
- Partner: a new **Later** column holds booked orders and moves them to **New** 30 minutes before their time. Tickets show "Deliver/Collect <day time>".
- Customer: My orders and the tracking page show "Scheduled for ...".
- Tests: 78 pass (new: booking rules, and one end-to-end booking). Also made the service-area test count only new notices (the list shows the newest 30).
- Not done: a reminder alert to the partner at release time, and rider jobs are unchanged (they appear when the store marks the order ready).
- Coastal redesign, step 1 (live; teal palette kept): the home highlight slides no longer move by
  themselves (the card rails neither). They have a wave edge, a 01/03 counter, arrows on wide screens and
  lighter teal colours instead of dark navy and orange. A slide can show a real photo from `public/photos/`
  (see `CREDITS.md` there); until photos are added the drawn art stays. No photos are bundled yet.
- Profile and information pages: the profile page opens with a teal card showing your initial,
  name, email and phone (the repeated line under the name form is gone); its panels, and the information
  pages' panels, have a teal top edge and seafoam wash. Behaviour unchanged.
- My orders and order tracking: order cards have a teal edge and seafoam wash, the progress bar
  and the current step use teal, and the steps card and bill have a teal top edge. Layout, map and live data
  are unchanged.
- Checkout: panels have a teal top edge and a faint seafoam wash, the chosen address or payment
  is tinted seafoam, the delivery-time box is styled like the other fields, and the order-placed tick has a
  soft sea ring. Layout and behaviour unchanged.
- Admin: coastal teal top bar, seafoam page tint, softer stat tiles and status chips, sand
  "needs attention" box, a wave on the sign-in card and a rounded search box. Layout and behaviour unchanged.
- Partner and rider screens: coastal teal header with a wave edge, seafoam page tint, sand
  "waiting for approval" box, teal instead of near-black for new-order counts, alert bar, current step and
  focus ring, and rounded filter pills. Layout and behaviour are unchanged.
- Cuisine circles on the home screen can show a real photo from `public/photos/cuisines/<name>.webp`; without
  the file the drawn art stays (live, no photos bundled).
- Wide screens: the page, top bar and footer now grow with the window (1400 px from 1500 px
  wide, 1600 px from 1800 px) instead of stopping at 1180 px; the home slide is taller and store cards show
  five across at 1920 px.
- The phone app's welcome screen is now still: the moving waves, pulsing sun and floating food are gone
  (no animated backgrounds). It shows a still sea scene, or a real photo if `public/photos/welcome.webp` is
  added.
- The round account button keeps its small look but now has a full 44 px tap area.
- Delivery area: the "Where should we deliver?" sheet now suggests our towns (Bapatla, Chirala,
  Ponnur, Repalle, Vinukonda, Addanki, Macherla, Piduguralla) and narrows them as you type. A place more than
  20 km from every town shows "Coming soon", is not chosen, and the admin gets a bell notice ("Someone outside
  our area") with the place and distance, at most once a day per place. New public `GET /service-areas` and
  `POST /service-areas/outside`. The town list is in `apps/backend/src/modules/areas/routes.ts`; change it when a
  town opens. 3 new tests (74 pass).
- One app for all four portals: customer, store partner and rider already opened from the same
  sign-in by role. Now an admin who signs in on oorilo.in is moved straight to the admin screens at
  oorilo.in/admin/, with no second sign-in. admin.oorilo.in keeps working as before. Needs a rebuild of the web
  proxy (new admin build served under /admin/ and a new Caddy rule).
- Top bar reworked: the three-lines and orders icons on the left are gone. The logo and the
  delivery place are on the left; the bell, Cart and a smaller round account button are on the right. The account
  button opens a panel that slides in from the right (Home, Change location, My orders, Cart, then Edit my details, Change password
  and Sign out, or Sign in and Create account for visitors, then the policy links). The Profile page has a new
  Change password form (current password, new password twice), using the existing change-password service.
  Email and phone cannot be changed yet (they need a code to prove it is the owner).

## 2026-12-18 (eighteenth release, live)
- Notification bell at the top right, beside Cart, for visitors who are not signed in too. It
  opens sign-in. Signed-in users already had the bell. On phones the bell panel now opens below the
  delivery line instead of covering it.

## 2026-12-18 (seventeenth release, live)
- New welcome screen for the phone app: when the app opens and nobody is signed in, it shows a
  moving seaside scene (sun, waves, floating seafood, groceries and dishes) with Sign in, Create account and
  "Look around first". It does not show on the website in a normal browser. Add `?app=1` to the address to try it.
  Looking around hides it until the app is opened again.

## 2026-12-18 (sixteenth release, live)
- The "Sign in" button at the top right is removed for visitors who are not signed in. They sign
  in from the menu, or when they add to cart. Signed-in users still see My orders and Profile.

## 2026-12-18 (fifteenth release, live)
- Phone top bar changed: the floating bottom bar is gone. The top now has My orders and the
  menu (three lines) on the left, the logo, and Cart with its count on the right. The delivery place sits on
  its own line under the logo. Profile and Sign in are in the menu.

## 2026-12-17 (fourteenth release, live)
- Home shows the sliding pictures again, in sea colours. The large seaside picture, its "Explore" tab and side
  links are removed.

## 2026-12-17 (thirteenth release, live)
- App icons, browser tab icons and the Play Store banner recoloured to the sea palette.

## 2026-12-17 (twelfth release, live)
- My orders and order tracking restyled: order cards with a status pill, a clearer timeline and a larger map.

## 2026-12-17 (eleventh release, live)
- Checkout restyled, with "Place order" always in reach on phones. Fixes the delivery/pickup switch, where the
  chosen option was barely marked.

## 2026-12-17 (tenth release, live)
- Home opens with a large seaside picture, an "Explore" tab and page links, in place of the sliding banner. The store menu now sits above the dish pictures, so it shows as soon as a store opens.
- Colours changed from black and gold to a light sea palette: sea mist, white and lagoon teal.
- Cart restyled: larger pictures, hairline rows and a total that stays in reach on phones.

## 2026-12-17 (ninth release, live)
- Sign in with a phone number or email. "Continue with Google" for customers, off until a client ID is saved in
  Admin > Appearance; it then asks for a phone number. Hidden in the Android app.
- New "quiet luxury" look (`DESIGN_SYSTEM.md`): obsidian surfaces, hairlines, champagne gold, Fraunces titles,
  in all portals; layout restyled so far for shared navigation, cards, buttons, Home, and the store and menu screen.

## 2026-12-17 (eighth release, live)
- Android app: rider location keeps being shared with the screen off, with a notification (needs a new app build;
  not yet tried on a phone).
- Screens out of sight refresh every 30 seconds instead of 10; map provider addresses are in one file.

## 2026-12-17 (seventh release, live)
- Fixed: on dishes without a photo, the drawing covered the "Add +" button.
- Faster store list, payouts and admin overview; four database indexes (**migration** `load_indexes`); riders see
  and are alerted only to jobs within about 8 km.

## 2026-12-17 (sixth release, live)
- Delete-account page (in the app and at `#delete-account`), needed by Google Play.
- Signed Play Store build (`android-release.yml`, `make-upload-key.ps1`), app icon in brand colours, listing
  text and pictures in `docs/play-store/`.
- Policy and help text mention UPI.

## 2026-12-17 (fifth release, live)
- UPI on delivery: QR code for the exact amount shown by the rider or store, who marks the order paid by UPI or
  cash. UPI ID is saved under Payouts in the admin; empty means UPI is off.
- Offer codes: admin "Offers", code box at checkout; once per customer. **Database migration** `coupons`
  (new table and one empty column, applied on the live server after a backup).
- Admin detail pages for a user, store and order; user search and "Load more" cover every account.
- The site can be installed on a phone's home screen (needed for iPhone alerts).
- Notices file is read once and kept in memory.

## 2026-12-17 (fourth release, live)
- Order notifications: bell with a list and ring tone for customer, partner, rider and admin; optional
  alerts when the app is closed (Web Push, new `web-push` library, keys and notices in `push.json` beside the database).
- Payouts report also shows commission at each store's saved rate and the store share.
- Site check every 15 minutes (`.github/workflows/uptime.yml`) and
  `infrastructure/pull-backup.ps1` to copy the newest backup to a computer.
- Demo site setup (`demo.oorilo.in`, sample data, separate from the live database). On the server but not started: needs the DNS record and password.
- Admin "Payouts": delivered orders by store and rider for a date range, who holds the cash, spreadsheet download.

## 2026-12-17 (third release, live)
- Poster maker in admin (coming soon, we are live, delivery partners, stores): three sizes, own photo, PNG download.
- Partner, rider and admin redesign; admin side menu, search, latest orders, confirm before suspending.
- New OORILO logo, "Recommended for you", star ratings with counts and a way to rate delivered orders.
- Up to four extra photos per dish, shown as a swipeable set. **Database migration** `product_more_images`
  (adds one empty column; applied on the live server after a backup). Nightly backup now includes form messages.
- Dark footer; security, help, report-fraud pages and cookie/content wording.
- Customer redesign, round 2: type scale, offer-free slider, dish and store carousels, slide-in menu,
  floating bottom bar, our own food drawings for missing photos, colours `#104E8B` / `#F3F7FC`.
- UI/UX audit and design proposal for all four portals: `docs/ui-audit/AUDIT.md` (no app code changed).
- Contact, franchise, privacy, terms and refund pages; copyright footer; form messages in admin .
- Demo data for the local test server (`DEMO=1`): 11 stores in 5 towns, 20 customers, 5 riders, 1000 orders.

## 2026-12-17 (second release)
- "Load more" on store, menu and order lists, which stopped at 50 (live).
- Rules for Claude (`CLAUDE.md`): every change is recorded here, in the status notes and in the README.
- Removed the unused Render demo setup.

## 2026-12-17
- New OORILO theme in all portals: blue palette, Plus Jakarta Sans, tagline "Your Town. Everything Delivered."
- Customer portal: illustrated blue header, cuisine tiles, 4:3 store cards, dish drawer, order progress bar,
  profile page (name, saved addresses), animated cart bar (Motion library).
- Photo upload from the phone, veg-only filter, order again.
- Stores open and close by their opening hours.
- Android test app built by GitHub Actions.
- Live on https://oorilo.in with a nightly backup; location picker, nearby stores and live rider map.
