# OORILO design system: "coastal boutique" (sea palette)

Light sea-mist surfaces, white cards, deep-water ink and one lagoon-teal accent, for towns by the sea. Light is
also easier to read outdoors than a dark theme.

## Colour
| Token | Value | Use |
|---|---|---|
| `--bg` | `#f2f8f8` sea mist | page |
| `--surface` | `#ffffff` foam | cards, bars, sheets |
| `--text` | `#0d2b36` deep water | text |
| `--muted` | `#53707a` | secondary text |
| `--border` | `#d5e7e7` | 1px hairline around every surface |
| `--brand` / `--accent` | `#0e6e78` lagoon teal | the one accent: main action, current tab, key figures |
| `--brand-contrast` | `#ffffff` | text on the accent |
| `--secondary` `--sky` `--offer` | `#135572` `#c4eae7` `#f2d59c` | banners, text on banners, sand highlight (dark text only) |
| `--success` `--warning` `--danger` | `#2c7250` `#8a5810` `#a92f45` | states only, always with words or an icon |

No black surfaces. The admin's Appearance page can still override colours, fonts and corner size.

## Type
- **Fraunces** 600 for page, section, store and dish titles.
- **Plus Jakarta Sans** for prices, ETAs, buttons and body. Figures are tabular everywhere (set on `:root`).
- Scale: `--fs-hero` 32–48 · `--fs-page` 28–36 · `--fs-section` 20–24 · `--fs-card` 18 · `--fs-body` 16 ·
  `--fs-small` 14 · `--fs-caption` 12. Capital eyebrows use `--tracking-caps`.

## Shape, space, glass
- `--radius` 16, `--radius-sm` 12, `--radius-lg` 24 (cards, sheets, banners), `--radius-pill`.
- Spacing 4 · 8 · 12 · 16 · 24 · 32 · 48. Screen margin `--gutter` 20, card padding `--card-pad` 16 or more.
- `--shadow` is none. `--shadow-lift` only for things floating above content.
- `--glass` with `--blur`: floating bottom navigation, header and sticky checkout bar only.
- Thumb targets at least `--touch` 48.

## Pictures and offers
- Pictures run to the card edges, tall (4:5 on rails, 16:10 in lists). Text on them sits on `--scrim`.
- No promo blocks. An offer is a small outlined pill: hairline or gold border, `--fs-caption`, one line.

## Restyle order (screens, one at a time, owner checks each)
Shared pieces and Home · Store and menu · Cart · Checkout and payment · Order tracking · My orders · Sign-in and
location · Profile and notifications · Information pages · Store partner · Rider · Admin.

Still to apply in screen styles: frosted checkout bar, `--scrim` on pictures, replacing the Home banners with pills.

## Rules for restyling
Layout markup and styles only. Keep props, state, hooks, handlers, API calls, conditions, routes and text bindings.
