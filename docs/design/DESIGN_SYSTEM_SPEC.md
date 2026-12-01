# RoadWatch — Design System Specification

> **Authority:** Approved RoadWatch Brand Guidelines (`docs/brand/BRAND_GUIDELINES.md`) take precedence over Stitch-generated font/icon defaults.

---

## 1. Brand & Logo Assets (`apps/web/public/branding/`)

- **Direction:** _Horizon Sightline_ — _"See the road ahead. Understand the risk."_
- **Verified Assets:**
  - `logo-horizontal-light.svg` (light headers)
  - `logo-horizontal-dark.svg` (dark headers/footers)
  - `logo-icon.svg` (favicons, mobile compact header)
  - `logo-stacked.svg` (auth screens, splash cards)
  - `logo-monochrome.svg` (print/watermarks)

---

## 2. Colour Tokens (Light & Dark Themes)

### Brand Anchors (Invariant)

- **Navy:** `#123D56` | **Teal:** `#24B6A5` | **Amber:** `#F1B84B`

### Light Theme Tokens

- **Canvas:** `#F8FAFC` | **Card Surface:** `#FFFFFF` | **Subtle Surface:** `#F1F5F9`
- **Borders:** `#E2E8F0` (default), `#CBD5E1` (strong)
- **Text:** `#0F172A` (primary), `#475569` (secondary), `#64748B` (muted)
- **Accessible Brand Text on Light:** Teal `#198E80`, Amber `#B47B12`

### Dark Theme Tokens (Required Addition — Missing in Stitch)

- **Canvas:** `#0B131B` | **Card Surface:** `#111D29` | **Subtle Surface:** `#182736`
- **Borders:** `#243647` (default), `#334A60` (strong)
- **Text:** `#F1F5F9` (primary), `#CBD5E1` (secondary), `#94A3B8` (muted)
- **Brand Actions on Dark:** Primary Navy-Teal `#24B6A5` (with `#06201D` ink) or Elevated Navy `#1B5578` (with `#FFFFFF` ink); Amber `#F1B84B` (with `#271900` ink).
- **Map Style:** Light uses Mapbox `streets-v12` / custom light; Dark uses Mapbox `dark-v11` / custom dark so pins remain high-contrast.

### Semantic Status Badges (Always Text + Icon + Colour)

| Status                       | Light (Bg / Text / Border)        | Dark (Bg / Text / Border)         |
| ---------------------------- | --------------------------------- | --------------------------------- |
| **Verified / Resolved**      | `#ECFDF5` / `#047857` / `#A7F3D0` | `#064E3B` / `#6EE7B7` / `#065F46` |
| **Corroborated**             | `#F0FDFA` / `#0F766E` / `#99F6E4` | `#134E4A` / `#5EEAD4` / `#115E59` |
| **Pending / Unconfirmed**    | `#FFFBEB` / `#B45309` / `#FDE68A` | `#451A03` / `#FCD34D` / `#78350F` |
| **High Severity / Disputed** | `#FEF2F2` / `#B91C1C` / `#FECACA` | `#450A0A` / `#FCA5A5` / `#7F1D1D` |
| **Rejected / Expired**       | `#F1F5F9` / `#475569` / `#CBD5E1` | `#1E293B` / `#94A3B8` / `#334155` |

---

## 3. Typography & Iconography

- **UI Font:** `Plus Jakarta Sans` (replaces Stitch's `Red Hat Text` / `Radio Canada Big`).
- **Monospace Font:** `JetBrains Mono` (`tabular-nums`, replaces Stitch's `Source Code Pro`) for GPS coordinates, report/hazard IDs (`#RW-H01`), and timestamps.
- **Icons:** `Lucide` (`2px` stroke, replaces Stitch's `Material Symbols`).

---

## 4. Reusable Component Inventory

- **Navigation:** `TopNav` (role-aware: hides `Moderation` for non-staff), `MobileBottomNav` (`44px+` touch targets), `ThemeToggle` (Light / Dark / System).
- **Inputs & Forms:** `TextField`, `TextArea`, `SelectField`, `CategoryRadioCard` (5 approved categories), `SeveritySelector` (`low`/`moderate`/`high`), `PhotoDropzone` (multi-file upload + progress + retry), `LocationPickerMap` (GPS + manual drag pin).
- **Map & Discovery:** `HazardMapCanvas` (Mapbox GL), `HazardPin` (colour + shape/icon by severity & status), `HazardSummaryCard`, `FilterBar` / `FilterChips`, `MapListToggle`.
- **Feedback & Governance:** `StatusBadge`, `SeverityBadge`, `ConfirmationPanel`, `ModerationQueueItem`, `DuplicateComparisonCard`, `TimelineList`, `Toast`, `EmptyState`, `SkeletonCard`, `ErrorBanner`, `ConfirmDialog`.

---

## 5. Responsive & Accessibility Rules

- **Breakpoints:** Mobile (`360–430px`, single-column + bottom sheet), Tablet (`768px`, 8-column collapsible drawer), Desktop (`1280px+`, 12-column split-pane).
- **Touch Targets:** Minimum `44 × 44 px` for all buttons, filter chips, map controls, and nav links.
- **Motion:** `120ms` state changes, `220ms` drawer enter, `150ms` exit; honor `prefers-reduced-motion`.
