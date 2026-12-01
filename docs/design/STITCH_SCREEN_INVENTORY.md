# RoadWatch — Google Stitch Screen Inventory

**Source:** Google Stitch Project `"RoadWatch Responsive Web Application"` (`https://stitch.google.com/projects/12203853087388451151`)  
**Local Exports:** None present in `docs/design/` at time of inspection.  
**Inspection Coverage:** 10 of 11 screens inspected directly; 1 screen (`Authentication`) had an unloaded iframe when Chrome remote debugging dropped.

---

## Screen Inventory

| #   | Exact Stitch Screen Title                   | Variants Present                 | Primary Purpose                                                                                                                                                          | Completeness Assessment                                                                                                                                 |
| --- | ------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **RoadWatch — Design System**               | System/Doc canvas                | Colour tokens, typography scale, spacing, radii, motion, voice/tone, and HTML sticker sheets (`Alert`, `Badge`, `Button`, `Card`, `Input Field`).                        | **Partial** — Light mode only; uses `Red Hat Text` / `Radio Canada Big` / `Source Code Pro` instead of approved `Plus Jakarta Sans` / `JetBrains Mono`. |
| 2   | **Public Landing Page**                     | Desktop only                     | Introduces Ogbomoso pilot, 4-step workflow, hazard categories, coverage corridors, and two-stage verification.                                                           | **Partial** — Missing mobile/tablet variants; `"Replace image"` placeholders; shows 6 categories instead of approved 5.                                 |
| 3   | **Authentication (Sign Up, Login & Reset)** | Desktop only _(iframe unloaded)_ | Registration, login, Google OAuth, email verification, and password reset.                                                                                               | **Unverified** — Internal DOM could not be inspected; mobile/tablet and OAuth states unverified.                                                        |
| 4   | **Hazard Discovery Map (Desktop)**          | Desktop                          | Split-pane map discovery of approved Ogbomoso hazards with search, category/severity filters, and selected-hazard summary.                                               | **Partial** — Map tiles are placeholder; category filter lists 5 mismatched options; shows `Moderation` link to all users.                              |
| 5   | **Hazard Discovery Map (Mobile)**           | Mobile (`390px`)                 | Full-bleed mobile map with search, filter chips, GPS center button, bottom summary card, and bottom nav.                                                                 | **Partial** — Missing empty/error/offline states and `Expired`/`Disputed` marker states.                                                                |
| 6   | **Hazard Reporting Flow (Desktop)**         | Desktop                          | 5-step guided submission; renders **Step 1: Select hazard category**.                                                                                                    | **Incomplete** — Only Step 1 rendered; Steps 2–5 missing on desktop; lists 4 categories instead of 5.                                                   |
| 7   | **Hazard Reporting Flow (Mobile)**          | Mobile (`390px`)                 | Mobile reporting flow; renders **Step 2/5: Confirm road location** (GPS + landmark input).                                                                               | **Incomplete** — Only Step 2 rendered; Steps 1, 3 (Multi-photo upload), 4 (Details/Severity), and 5 (Review/Success) missing.                           |
| 8   | **Hazard Detail Page**                      | Desktop only                     | Canonical physical hazard view (`#RW-H01`) with status/severity badges, photos, report timeline, community verification, and approximate area map.                       | **Partial** — Missing mobile/tablet variants; photo/map placeholders.                                                                                   |
| 9   | **User Dashboard**                          | Desktop only                     | Contributor overview, KPI cards, reporting history (`Approved`/`Pending`/`Rejected`), recent activity, and profile form.                                                 | **Partial** — Missing mobile/tablet variants; includes `Primary Ogbomoso area` field not yet in `profiles` table.                                       |
| 10  | **Notifications Centre**                    | Desktop only                     | Chronological feed of report approvals, hazard status changes, resolution notices, and `Mark all as read`.                                                               | **Partial** — Missing mobile/tablet variants and empty/unread-filter states.                                                                            |
| 11  | **Moderator Dashboard**                     | Desktop only                     | Protected moderation queue (`Moderator #M01`), duplicate detection (`#RW-R108` vs `#RW-H02`), severity adjustment, approve/reject/merge actions, and moderation history. | **Partial** — Missing mobile/tablet variants, rejection-reason modal, and Admin User/Category management screens.                                       |

---

## Summary of Variant Coverage

- **Desktop:** 9 application screens + 1 design system frame.
- **Mobile (`390px`):** 2 screens (`Hazard Discovery Map`, `Hazard Reporting Flow Step 2`).
- **Tablet (`768px`):** 0 screens.
- **Dark Theme:** 0 screens.
- **Missing Admin Screens:** User management & Hazard Category management (required by MVP Section 10.12) are not present in Stitch.
