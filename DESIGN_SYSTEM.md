# OORILO design system: "quiet luxury" (Obsidian)

Near-black surfaces, hairlines instead of shadows, one champagne-gold accent, editorial titles. Dark was chosen
because the gold is readable on it and not on a light background.

## Colour
| Token | Value | Use |
|---|---|---|
| `--bg` | `#0b0b0c` obsidian | page |
| `--surface` | `#141416` charcoal | cards, bars, sheets |
| `--text` | `#f4f1ea` alabaster | text |
| `--muted` | `#a29d93` | secondary text |
| `--border` | white 8% | 1px hairline around every surface |
| `--brand` / `--accent` | `#d4af37` champagne gold | the one accent: main action, current tab, key figures |
| `--brand-contrast` | `#14120b` | text on gold (never white on gold) |
| `--success` `--warning` `--danger` | `#8fb59a` `#d5a865` `#e08b8b` | states only, muted, always with words or an icon |

No loud red, orange or neon green. The admin's Appearance page can still override colours, fonts and corner size.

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
