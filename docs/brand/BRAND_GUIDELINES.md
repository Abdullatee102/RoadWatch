# RoadWatch — Brand Guidelines

**Tagline:** _See the road ahead. Understand the risk._  
**Positioning:** Community-powered road-condition intelligence platform (Initial pilot: Ogbomoso, Oyo State, Nigeria).

---

## 1. Brand Personality

RoadWatch is **trustworthy, safety-aware, community-driven, reliable, clear, and infrastructure-focused**. The visual language bridges local Nigerian road context with international civic-tech and geospatial-intelligence standards.

---

## 2. Logo System (Selected Direction: _Horizon Sightline_)

### Concept

The RoadWatch mark combines a geometric **R** monogram (`#123D56` Navy) with a forward-sweeping **road corridor** leg (`#24B6A5` Teal) and an **awareness beacon** (`#F1B84B` Amber). It communicates forward visibility and verified hazard awareness without relying on clichéd map pins or shields.

### Approved Variations (`apps/web/public/branding/`)

1. **Primary Horizontal (Light):** `logo-horizontal-light.svg` — Default website header & light surfaces.
2. **Primary Horizontal (Dark):** `logo-horizontal-dark.svg` — Dark headers, footers, & map overlays.
3. **Icon-Only Symbol:** `logo-icon.svg` — Mobile app icon, favicon, compact mobile headers (`>= 16px`).
4. **Stacked Logo:** `logo-stacked.svg` — Auth screens, splash cards, social media profiles, & documentation covers.
5. **Monochrome Version:** `logo-monochrome.svg` — Single-colour print, watermarks, & high-contrast exports.

### Clear Space & Minimum Size

- **Clear Space:** Maintain at least `0.25x` the icon height around all sides of the mark.
- **Minimum Size:** `20px` height for horizontal wordmarks; `16px × 16px` for the icon-only symbol.
- **Do Not:** Stretch, add drop shadows, apply gradients, or recolour the beacon outside approved brand tokens.

---

## 3. Colour Palette

### Core Brand Colours

| Token                | Hex       | Role                                                       |
| :------------------- | :-------- | :--------------------------------------------------------- |
| `--brand-navy`       | `#123D56` | Primary structure, headers, primary buttons, high-trust UI |
| `--brand-navy-hover` | `#0D2E42` | Hover/pressed state for primary navy                       |
| `--brand-teal`       | `#24B6A5` | Verified states, positive actions, secondary highlights    |
| `--brand-teal-dark`  | `#198E80` | Accessible text/icon teal on light backgrounds (WCAG AA)   |
| `--brand-amber`      | `#F1B84B` | Caution, pending review, attention indicators              |
| `--brand-amber-dark` | `#B47B12` | Accessible amber text on light backgrounds                 |

### Neutrals, Surfaces & Borders

| Token              | Hex       | Usage                                              |
| :----------------- | :-------- | :------------------------------------------------- |
| `--bg-canvas`      | `#F8FAFC` | Application background                             |
| `--bg-surface`     | `#FFFFFF` | Cards, panels, modals, map drawers                 |
| `--bg-subtle`      | `#F1F5F9` | Secondary panels, table headers, input backgrounds |
| `--border-default` | `#E2E8F0` | Card & input borders                               |
| `--border-strong`  | `#CBD5E1` | Hover borders & dividers                           |
| `--text-primary`   | `#0F172A` | Primary headings & body copy                       |
| `--text-secondary` | `#475569` | Supporting descriptions & timestamps               |
| `--text-muted`     | `#64748B` | Captions, placeholders, metadata                   |

### Semantic Status Colours (Pair with Text + Icon)

| Status                       | Background | Text / Icon | Border    |
| :--------------------------- | :--------- | :---------- | :-------- |
| **Verified / Resolved**      | `#ECFDF5`  | `#047857`   | `#A7F3D0` |
| **Corroborated**             | `#F0FDFA`  | `#0F766E`   | `#99F6E4` |
| **Pending / Unconfirmed**    | `#FFFBEB`  | `#B45309`   | `#FDE68A` |
| **High Severity / Disputed** | `#FEF2F2`  | `#B91C1C`   | `#FECACA` |
| **Rejected / Expired**       | `#F1F5F9`  | `#475569`   | `#CBD5E1` |

---

## 4. Typography & Design Language

- **Primary Typeface:** `Plus Jakarta Sans` (fallback: `Inter`, `system-ui`, `sans-serif`) — geometric warmth with high legibility on mobile screens.
- **Secondary / Technical Typeface:** `JetBrains Mono` (fallback: `monospace`) — GPS coordinates, timestamps, and report IDs.

### Type Scale

- **Display / H1:** `32px–36px` (`2rem–2.25rem`), Bold (`700`), line-height `1.2`, tracking `-0.02em`
- **H2 (Section):** `24px` (`1.5rem`), SemiBold (`600`), line-height `1.3`
- **H3 (Card/Drawer):** `18px` (`1.125rem`), SemiBold (`600`), line-height `1.4`
- **Body:** `16px` (`1rem`), Regular (`400`), line-height `1.5`
- **Body Small / Meta:** `14px` (`0.875rem`), Regular/Medium (`400/500`), line-height `1.45`
- **Button Text:** `14px–15px`, SemiBold (`600`), tracking `0.01em`

### Iconography, Radius & Spacing

- **Iconography:** `Lucide` (2px stroke, rounded caps/joins) for crisp, consistent UI and map controls.
- **Corner Radius:** `6px` (badges/inputs), `8px` (buttons), `12px` (cards/drawers), `16px` (modals), `9999px` (pills/map chips).
- **Spacing Scale:** `4px` base grid (`4, 8, 12, 16, 24, 32, 48, 64px`). Minimum `44px × 44px` touch targets on mobile.
