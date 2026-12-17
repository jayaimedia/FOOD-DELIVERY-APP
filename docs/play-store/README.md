# Publishing OORILO on Google Play

## Before you start (owner)
1. Create a Google Play developer account (one-time fee, identity check). An organisation account needs business
   documents. A personal account created after 13 November 2023 must first run a closed test with at least 12
   testers for 14 days in a row before it can publish to everyone
   ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)).
2. Put your contact email on the site (`apps/web/src/Info.tsx`, `CONTACT`) and read the privacy policy.
3. Add real stores. Google's reviewers open the app, and an empty one may be rejected.

## Make the signed bundle
1. `winget install EclipseAdoptium.Temurin.21.JDK`, then open a new PowerShell window.
2. `.\apps\android-app\make-upload-key.ps1` (run it yourself; keep the key file and password safe).
3. GitHub > Actions > **Android Play Store build** > Run workflow. Download `oorilo-play-bundle` (`.aab`).
4. Play Console > Create app > Testing > Closed testing > upload the `.aab`.

## Listing text
- **App name:** OORILO
- **Short description:** Food and groceries from shops in your town, delivered to your door.
- **Full description:**
  OORILO brings food and groceries from local shops to your door.
  Find stores near you, add items to your cart and follow your delivery on a map.
  Pay when you receive your order, in cash or by UPI where offered.
  Store partners can accept orders and manage their menu. Delivery partners can take jobs in their own town.
- **Category:** Food & Drink
- **Privacy policy:** https://oorilo.in/#privacy
- **Delete account link:** https://oorilo.in/#delete-account

## Pictures in this folder
`icon-512.png`, `feature-graphic-1024x500.png` and four phone screenshots. The screenshots show sample stores,
ratings and orders from the test computer: **retake them with real stores before publishing to everyone.**

## Data safety form (check each answer against what you actually do)
- Collected: name, email, phone, delivery address, location (riders: during a delivery, also with the screen off), order history, photos
  that partners upload.
- Used for: running the app and delivering orders. Not sold. No advertising.
- Customer name, phone and address are shown to the store and rider handling the order.
- Encrypted in transit: yes. Users can delete their account: yes, in the app and at the link above.

## Other answers
- Payments are for physical goods, paid on delivery, so Google Play Billing is not used.
- Give Google a test sign-in for each role under **App access**.

## Not in this version
- Alerts while the app is closed (needs Firebase). The bell and ring work while it is open.
- An iPhone app.

## Rider tracking with the screen off
Included in the Android app: a foreground service with a notification, only while a delivery is under way. Google
asks for a **Foreground service** declaration (type: location) and may ask for a short video of a rider starting a
delivery and seeing the notification. The app does not ask for "allow all the time" location.
