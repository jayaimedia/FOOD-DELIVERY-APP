# OORILO UI/UX audit and design proposal

17 December 2026. No app code was changed for this audit. Nothing here is built until you approve it.

**How it was checked:** the local demo (1,000 orders) in headless Microsoft Edge at 1920, 1600, 1440, 1366, 1280,
1024, 834, 768, 430, 414, 390, 375 and 360 px, plus 844×390, 1180×820 and 1024×1366. Every screen was measured;
a selection of screenshots was looked at. **Not checked:** real iPhone, iPad or Safari; animation smoothness;
screen readers; most error, empty and loading states.

## Summary
- **Layout holds up.** No sideways scrolling was found on any screen measured, at any width. No script errors.
- **The weak points are visual:** no photographs, narrow columns on big screens, and three different looks
  (customer, partner/rider, admin).
- **The weak points in use:** admin lists have no search or filters, and lists show little detail.
- **Timing:** the pilot date is 19 December, two days away. The full redesign should not go in before it.

## 1. Portals
| Portal | Address | Code |
|---|---|---|
| Customer | oorilo.in | `apps/web` |
| Restaurant and grocery partner | oorilo.in (by sign-in role) | `apps/web` |
| Delivery rider | oorilo.in (by sign-in role) | `apps/web` |
| Super admin | admin.oorilo.in | `apps/admin` |

Also in the repository: `apps/android-app` (a shell that opens the live site, so it has no screens of its own) and
`apps/mobile` (an unfinished Flutter draft with a home and a login screen, not part of the pilot). There is no iOS project.

## 2. Page inventory
Screens are switched inside the app; only the information pages have their own address.

| Area | Screen | Main states and pop-ups |
|---|---|---|
| Public / customer | Home and store list | search, Food/Grocery, cuisines, loading, no stores, no match, error, Load more |
| | Location picker (sheet) | area search, current location |
| | Store menu | categories, veg only, closed store, empty, error, Load more |
| | Dish details (drawer) | add, quantity |
| | Cart | empty, mixed stores, **Start a new cart?** |
| | Checkout | delivery or pickup, saved and new address, minimum order, errors |
| | Order placed | success |
| | My orders | empty, order again, **Replace your cart?**, Load more |
| | Order tracking | progress bar, steps, live map, cancel |
| | Profile | details, sign out |
| | Sign in / Create account (sheet) | validation, errors |
| | 6-digit code (sheet), verify notice | pending account |
| Information (built, not live) | Contact, Franchise, Privacy, Terms, Refunds | form, sending, sent, error |
| Partner | Set up your store | three sections |
| | Waiting for approval | |
| | Orders: New, Preparing, Ready, Done | accept, reject (two steps), handed over, sound |
| | Menu | add item, edit price and stock, photo upload or link, availability |
| | Opening hours, open/closed switch | |
| Rider | Waiting for approval | |
| | Jobs | online switch, open jobs, active delivery steps, call, directions, cash to collect |
| Admin | Sign in | error |
| | Overview, Stores, Users (with rider approval), Orders, Messages, Appearance | loading, empty, Load more on orders |

**Missing altogether (new features, not restyling):** an in-app notification list, online payment, password reset,
partner or rider profile and history pages, and admin detail pages for a store, user or order.

## 3. Shared components
| Exists | Where |
|---|---|
| Sheet/dialog (native `<dialog>`), Thumb, Empty, Skeleton, Icon | `web/src/Customer.tsx` |
| HeroArt, Cuisines, DishSheet, Profile | `web/src/Shop.tsx` |
| LoadMore | `web/src/paging.tsx` |
| Location picker, LiveMap, PhotoField, Footer | their own files |
| Colour and shape tokens | `tokens.css` and `theme.ts`, **copied** in web and admin |

Not shared: buttons, inputs, cards, tabs, badges, toasts and tables are CSS classes named differently per portal
(`primary` for customers, `ops-primary` for partner and rider, a third set in admin).

## 4. Technology
React 19, TypeScript, Vite, plain CSS. Motion (`motion/react`) in the web app, not in admin. Leaflet with
OpenStreetMap. No UI kit, router or chart library. The server is Fastify, Prisma and SQLite.
Compressed size: web 128 KB script and 9 KB style, map 43 KB loaded only when needed; admin 74 KB and 2 KB.
None of the requested work needs a new library; simple admin charts can be drawn in SVG.

## 5. Desktop problems
1. Content stops at about 1180 px, so 1600 and 1920 px screens have wide empty margins.
2. Store, tracking, profile and information pages use a narrow single column (544 px for tracking and profile).
3. Home: store cards are very tall, so only the top of the first row shows on a 900 px screen.
4. Admin overview is five numbers and then an empty page: no trend, recent orders or things needing action.
5. Admin Users, Orders and Stores are long stacks of cards instead of tables.
6. Partner: the opening-hours box sits above the order tabs and pushes the orders down.
7. Rider: a single narrow column with a very wide bottom button.

## 6. Tablet problems
1. Above 800 px wide gets the desktop layout; 800 px and below the phone layout. There is no tablet layout.
2. Partner orders at 834 px is one very wide column; two columns would fit.
3. Admin has no side navigation; its tabs only shrink.

## 7. Phone and iPhone problems
1. Admin tabs scroll sideways with a visible scrollbar, and Messages and Appearance are off screen.
2. Partner menu is very long (about 7,500 px for 20 items): every item shows its full edit form.
3. My orders is about 9,600 px for 50 orders, with no filter.
4. Home: hero, tabs and cuisines push the first store low on the screen.
5. Partner, rider and admin tabs are not in browser history, so the phone's Back button can leave the site.
   The customer screens handle Back correctly.
6. Good: inputs are 16 px or more (no iPhone zoom on focus) and main buttons are large enough to tap.

## 8. iPad and Safari
Code review only; test on a real device before trusting it.
1. The page does not set `viewport-fit=cover`, so the safe-area spacing in the styles has no effect.
2. No home-screen icon or web app manifest, so "Add to Home Screen" looks plain.
3. `color-mix`, `:has` and `dvh` need Safari 16.2 or newer; older iPads would lose some styling.
4. The blur effect has the Safari prefix in the built files. Page cross-fades only run on newer Safari.

## 9. Typography and visual design
- Plus Jakarta Sans is already used. Customer screens use sizes 12 to 64 px; partner and rider add odd ones
  (17.6, 18.4, 19.2, 21.6). One type scale should replace them.
- Three visual styles for headers, tabs and buttons across the portals.
- A rider can see "You are offline" while the same screen says their location is being shared.
- The information pages' header name is underlined, unlike the rest of the app.
- Contrast is mostly good. One real miss: the grey address line on the selected checkout address (4.2:1).

### Your colours need three adjustments
| Your choice | Problem | Proposal |
|---|---|---|
| Secondary text `#64748B` | 4.4:1 on your background, below the 4.5:1 standard | `#546179` (current) |
| Success `#16A36A` with white text | 3.2:1 | use `#0F7A4F` behind white text; keep yours for icons |
| Secondary blue `#2678D8` with white small text | 4.4:1, just short | use for icons and large text only |
| Offer orange `#FF9B45` | white text on it is 2.1:1 | always dark text on orange |

Primary `#104E8B` is fine (8.5:1). It and the background `#F3F7FC` are small changes from today's colours.

## 10. Imagery
- There are no photographs. Stores and dishes show a first letter on a blue gradient.
- One drawn hero illustration, hidden on phones. No category images, banners or galleries.
- Partners can already upload store and dish photos; none exist yet.
- **Needed from you:** real photos from pilot stores (best), or approval to download specific free-licence photos.
  Stock photos should only be used for categories and banners, never as a store's actual dish.

## 11. Animation
Already there: page cross-fade, list entrance, sheet open and close, skeletons, progress bar, reduced-motion support.
Worth adding: add-to-cart feedback, card hover and image zoom, button press, order status change, new-order alert
for partners, number transitions on admin totals, and toasts that slide in the same way everywhere.

## 12. Accessibility and performance
- No unnamed buttons or fields were found. Dialogs use the native element, which handles focus and Esc.
- Focus outlines exist. A full keyboard walk-through has not been done.
- Small targets: map zoom buttons (30 px), footer links (32 px). Both pass the 24 px minimum.
- Suspending a store or user happens in one tap with no confirmation.
- Admin Users is capped at 200 by the server; search and paging there need a small server change.
- Pages are light. The main performance risk is future photos: resize them and lazy-load them
  (lazy loading is already on for thumbnails).
- Fonts load from Google; hosting them ourselves would be faster and more private.

## 13. Files to change
| Work | Files |
|---|---|
| Design tokens | `apps/web/src/tokens.css`, `theme.ts`, `index.css`; the same two in `apps/admin/src`; the server's default theme |
| Shared parts | new `apps/web/src/ui/`; admin imports the same files |
| Customer | `App.tsx`, `Customer.tsx`, `Shop.tsx`, `Location.tsx`, `Info.tsx`, `LiveMap.tsx`, `App.css`, `shop.css`, `ux.css` |
| Partner, rider | `Partner.tsx`, `Rider.tsx`, `PhotoField.tsx`, `portals.css` |
| Admin | `apps/admin/src/App.tsx`, `Appearance.tsx`, `App.css` |
| Safari and home screen | both `index.html` files, icons, manifest |
| Server (needs your approval) | user list search and paging |

## 14. Proposed order
Size: S is small, M medium, L large.

**Before the pilot (safe, small fixes)**
1. Admin phone tabs, confirm before suspending, partner/rider Back button, checkout contrast, header underline. (S)

**After you approve this design**
2. Design system: one type scale, colours, and shared buttons, inputs, cards, tabs, badges, toasts, tables. (M)
3. Customer: wider desktop layouts, a tablet layout, shorter cards, photo-ready store and dish cards. (L)
4. Partner: two or four order columns by width, compact menu list that opens to edit, hours moved to settings. (M)
5. Rider: clear online state, the active delivery first, a tablet-friendly layout. (M)
6. Admin: side navigation, dashboard from real figures, tables with search and filters. (L)
7. Test every width again, plus a real iPhone, iPad and Android phone. (M)
8. Accessibility and speed pass. (S)

Each step stops for your approval, and changelog and status notes are updated after each one.

## Decisions for you
1. Start with the small pre-pilot fixes (item 1) and leave the redesign until after 19 December?
2. Accept the three colour adjustments?
3. Where will photos come from?
