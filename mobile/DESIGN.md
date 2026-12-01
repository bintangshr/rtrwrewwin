---
name: Rewwin Civic Prestige
colors:
  surface: '#faf8ff'
  surface-dim: '#d2d9f4'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3ff'
  surface-container: '#eaedff'
  surface-container-high: '#e2e7ff'
  surface-container-highest: '#dae2fd'
  on-surface: '#131b2e'
  on-surface-variant: '#434652'
  inverse-surface: '#283044'
  inverse-on-surface: '#eef0ff'
  outline: '#737783'
  outline-variant: '#c3c6d4'
  surface-tint: '#2b5bb5'
  primary: '#003178'
  on-primary: '#ffffff'
  primary-container: '#0d47a1'
  on-primary-container: '#a1bbff'
  inverse-primary: '#b0c6ff'
  secondary: '#bb0318'
  on-secondary: '#ffffff'
  secondary-container: '#df2a2e'
  on-secondary-container: '#fffbff'
  tertiary: '#003d29'
  on-tertiary: '#ffffff'
  tertiary-container: '#00573b'
  on-tertiary-container: '#5cd19f'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d9e2ff'
  primary-fixed-dim: '#b0c6ff'
  on-primary-fixed: '#001945'
  on-primary-fixed-variant: '#00429c'
  secondary-fixed: '#ffdad6'
  secondary-fixed-dim: '#ffb3ac'
  on-secondary-fixed: '#410003'
  on-secondary-fixed-variant: '#930010'
  tertiary-fixed: '#85f8c4'
  tertiary-fixed-dim: '#68dba9'
  on-tertiary-fixed: '#002114'
  on-tertiary-fixed-variant: '#005137'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 44px
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '800'
    lineHeight: 36px
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 30px
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
rounded:
  sm: 0.5rem
  DEFAULT: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  full: 9999px
spacing:
  gutter: 1.25rem
  gutter-mobile: 0.75rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style
The brand personality reflects institutional prestige, solidarity, modern civic pride, and unwavering reliability. Crafted for the residential ecosystem of RW 08 Rewwin, the interface bridges multi-generational accessibility—providing intuitive warmth for senior residents while delivering sleek, high-efficiency data tools for board administrators and RT managers.

The design philosophy unites **Modern Glass-Refined Minimalism** with **Tactile Civic Governance**. It balances the energetic dual heritage of the emblem—the bold civic crimson (representing courage, unity, and rapid action) and the deep royal blue (conveying security, digital stewardship, and communal trust). Crisp typography, generous hit targets, and translucent elevation layers create an environment that feels luxurious, organized, and welcoming.

## Colors
The color architecture draws direct inspiration from the winged insignia of the community:

- **Primary (`#0D47A1` - Royal Trust Blue):** Anchors primary brand actions, header navigation backgrounds, active tabs, and identity verification elements.
- **Secondary (`#D9252A` - Indonesian Civic Crimson):** Reserved for high-priority citizen alerts, SOS emergency floating actions, highlight tags, and vital notifications.
- **Tertiary (`#059669` - Emerald Clearance):** Designates verified payments (iuran warga lunas), approved administrative letters, and successful community submissions.
- **Neutral (`#0F172A` - Midnight Slate):** Serves as high-contrast body and heading text to ensure maximum legibility for senior citizens across diverse lighting conditions.
- **Canvas & Surface Palette:** Base background is `#F8FAFC` (Slate Tint 50), elevated cards rest on `#FFFFFF` with glass-translucent layers (`rgba(255, 255, 255, 0.85)`). Supporting semantic tokens include `#D97706` (Amber Processing) for ongoing RT/RW reviews.

## Typography
Plus Jakarta Sans delivers geometric clarity with welcoming rounded terminals, preventing the interface from appearing overly bureaucratic. Body copy maintains generous line-heights and minimum contrast ratios exceeding WCAG AAA standards to ensure effortless readability for senior community members. 

Numbers and monetary amounts (such as Iuran RT/RW ledgers) use tabular figures to allow instant visual scanning of balance sheets, receipts, and census data.

## Layout & Spacing
The layout relies on a mobile-first fluid container that transitions to a max 1280px fixed-center canvas for desktop management dashboards. 

Touch targets adhere strictly to an accessible minimum size of 48px by 48px on mobile viewports. Primary action grids (quick services like "Surat Pengantar", "Iuran Kas", "Jadwal Ronda", "Lapor Fasilitas") utilize uniform 2-column or 4-column balanced grid intervals with `space-md` gaps.

## Elevation & Depth
Elevation emphasizes clarity, soft depth, and clean spatial separation without aggressive dropshadows:

- **Level 0 (Flat Ground):** Base canvas in `#F8FAFC`.
- **Level 1 (Card Standard):** `#FFFFFF` surfaces with subtle border `1px solid rgba(15, 23, 42, 0.06)` and ambient shadow `0 2px 8px -2px rgba(15, 23, 42, 0.05), 0 4px 16px -4px rgba(15, 23, 42, 0.03)`.
- **Level 2 (Glass Floating Container):** Translucent background `rgba(255, 255, 255, 0.88)` with `backdrop-filter: blur(12px)`, border `1px solid rgba(255, 255, 255, 0.6)`, and shadow `0 10px 25px -5px rgba(13, 71, 161, 0.08)`.
- **Level 3 (Emergency & Modals):** Urgent components (e.g., SOS Emergency trigger) feature ambient colored glows: `0 8px 24px -2px rgba(217, 37, 42, 0.35)`.

## Shapes
The shape language uses smooth, organic curves derived from the emblem's wing silhouettes and handshake iconography. 

- Interactive buttons, status pills, and filter chips employ full pill styling (`rounded-full`).
- Primary content containers, notification hubs, and financial summary modules feature generous `rounded-2xl` (16px) or `rounded-3xl` (24px) corners, eliminating visual tension and instilling a secure, friendly feel.

## Components

### Buttons
- **Primary Civic Button:** `#0D47A1` solid background, pure white text, pill-shaped radius, 48px standard height, tactile micro-scaling on tap (`active:scale-[0.98]`).
- **SOS Emergency Action:** Floating crimson circle (`#D9252A`) or full-width emergency banner with pulsing concentric ring animation, bold contrasting white typography, and haptic feedback trigger.
- **Secondary / Ghost Button:** Light slate surface `#F1F5F9`, `#0F172A` label, subtle outline.

### Quick Service Grids
- 2x2 or 4-column module matrix with distinct circular icon badges encased in 10% opacity tints of the primary and secondary colors (e.g., soft blue backing for Surat RT, soft red for Keamanan/Satpam).

### Status Badges & Trackers
- Elegant pill badges (`padding: 4px 12px`):
  - *Lunas / Selesai:* `#ECFDF5` background with `#059669` text.
  - *Dalam Proses / Verifikasi RT:* `#FFFBEB` background with `#D97706` text.
  - *Menunggu Pembayaran / Penting:* `#FEF2F2` background with `#D9252A` text.
- Step-progress tracking lines use dual-colored nodes to monitor citizen report resolution.

### Glass-Card Containers
- Rounded `24px` cards featuring soft top-edge highlights (`border-t: 1px solid rgba(255, 255, 255, 0.9)`), ideal for citizen ID badges, digital RW dues passbooks, and agenda announcements.

### Form Inputs & Senior-Accessible Controls
- Extra tall input fields (52px height) with high-contrast neutral borders (`#CBD5E1`), distinct focus rings in primary blue (`#0D47A1`), and large placeholder labels (`16px`) to ensure error-free data entry by all age groups.