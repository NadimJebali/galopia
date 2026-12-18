---
name: Galopia
description: Tunisia's equestrian events, live. Broadcast timing graphics woven from a Kairouan carpet.
colors:
  night-indigo: '#0D0E18'
  night-panel: '#161827'
  night-panel-raised: '#1E2133'
  night-hover: '#1B1E30'
  night-selected: '#232745'
  night-rule: '#2A2E45'
  night-rule-soft: '#22253A'
  wool-cream: '#F0E6D3'
  wool-cream-soft: '#CFC5B3'
  wool-cream-muted: '#A39A8C'
  warm-white: '#F5F0E6'
  day-panel: '#FFFCF6'
  day-panel-raised: '#EFE8DA'
  day-hover: '#F4EDE0'
  day-selected: '#E9E6F4'
  day-rule: '#DCD2BF'
  day-rule-soft: '#EAE2D3'
  day-ink: '#161827'
  day-ink-soft: '#3A3B4A'
  day-ink-muted: '#655E52'
  madder: '#C8372D'
  madder-pressed: '#B02E25'
  madder-text-night: '#F06A5E'
  madder-text-day: '#B3261E'
  saffron: '#E2A72E'
  saffron-text-day: '#8A5A00'
  carpet-indigo: '#4656B0'
  carpet-indigo-deep: '#2B3780'
  carpet-indigo-text-night: '#9AA7F2'
  carpet-indigo-text-day: '#3546A3'
  recovery-green-night: '#8FD9A8'
  recovery-green-day: '#1E7A45'
  recovery-green-fill: '#2E9E62'
  phone-bezel: '#05060B'
typography:
  display:
    fontFamily: 'Saira Condensed, Noto Kufi Arabic, Arial Narrow, sans-serif'
    fontSize: '68px'
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: '0em'
  headline:
    fontFamily: 'Saira Condensed, Noto Kufi Arabic, Arial Narrow, sans-serif'
    fontSize: '44px'
    fontWeight: 700
    lineHeight: 1.08
  title:
    fontFamily: 'Saira Condensed, Noto Kufi Arabic, Arial Narrow, sans-serif'
    fontSize: '22px'
    fontWeight: 700
    lineHeight: 1.08
  figure:
    fontFamily: 'Saira Condensed, Noto Kufi Arabic, Arial Narrow, sans-serif'
    fontSize: '28px'
    fontWeight: 700
    lineHeight: 1.15
    fontFeature: '"tnum" 1'
  body:
    fontFamily: 'Saira, IBM Plex Sans Arabic, system-ui, sans-serif'
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: '"tnum" 1'
  label:
    fontFamily: 'Saira, IBM Plex Sans Arabic, system-ui, sans-serif'
    fontSize: '13px'
    fontWeight: 600
    lineHeight: 1.5
rounded:
  tag: '3px'
  chip: '4px'
  control: '6px'
  surface: '10px'
  bubble: '12px'
  phone: '46px'
  pill: '99px'
spacing:
  hairline: '4px'
  tight: '8px'
  cell: '12px'
  gutter: '14px'
  panel: '18px'
  section: '22px'
  page: '28px'
components:
  button-primary:
    backgroundColor: '{colors.madder}'
    textColor: '#FFFFFF'
    rounded: '{rounded.control}'
    padding: '0 18px'
    height: '42px'
  button-primary-hover:
    backgroundColor: '{colors.madder-pressed}'
  button-outline:
    backgroundColor: 'transparent'
    textColor: '{colors.wool-cream}'
    rounded: '{rounded.control}'
    padding: '0 18px'
    height: '42px'
  button-ink:
    backgroundColor: '{colors.wool-cream}'
    textColor: '{colors.night-indigo}'
    rounded: '{rounded.control}'
    padding: '0 18px'
    height: '42px'
  chip:
    backgroundColor: '{colors.night-panel-raised}'
    textColor: '{colors.wool-cream-soft}'
    rounded: '{rounded.chip}'
    padding: '0 9px'
    height: '26px'
  chip-live:
    backgroundColor: '{colors.madder}'
    textColor: '#FFFFFF'
    rounded: '{rounded.chip}'
    padding: '0 9px'
    height: '26px'
  input:
    backgroundColor: '{colors.night-indigo}'
    textColor: '{colors.wool-cream}'
    rounded: '{rounded.control}'
    padding: '0 12px'
    height: '42px'
  panel:
    backgroundColor: '{colors.night-panel}'
    rounded: '{rounded.surface}'
  bib-tag:
    textColor: '#FFFFFF'
    rounded: '{rounded.tag}'
    padding: '0 5px'
    height: '22px'
  leader-plate:
    backgroundColor: '{colors.night-indigo}'
    textColor: '{colors.wool-cream}'
    height: '44px'
---

# Design System: Galopia

## Overview

**Creative North Star: "Kairouan Broadcast"**

Galopia looks like live sport on television: fast, exact, confident. Its timing graphics (lower thirds, a running ticker, position tables, a clock that ticks) are woven from a Kairouan carpet. The carpet's border repeat, built from madder red, wool cream, carpet indigo and a saffron heart, is the system's one material. It is the course track that fills in as the leader advances, the strip under every horse plate, the guard border across panel headers, and the band beneath the galloping splash horse. Everything else is flat broadcast chrome on an indigo-black ground (dark, the default) or warm white (light).

The interface is dense and numerical, like a timing board. Numbers and headings are set condensed so a 120 km course, a bib, a heart rate and a gap all fit in one glance. Panels are flat tonal plates with hairline rules; depth comes from tone, not shadow. Three languages are equal: Arabic is a full right-to-left layout where the course runs right to left, illustrations face the reading direction, and maps, plans and logos stay put.

The world serves three disciplines. Endurance gets the carpet track, vet-gate markers and heart-rate recovery. Show jumping gets an arena plan and a fence-by-fence strip. Flat racing gets a race card with silks and a finishing ladder, and never odds or betting. Every screen with figures ends on a sample-data footnote, because no real results exist yet.

**Key Characteristics:**

- One material: the woven carpet repeat (`#weave`, 32×30 units), used as a band, never as wallpaper.
- Condensed figures (Saira Condensed, tabular) over a plain UI face (Saira).
- Colour is a signal set: madder red for live and the primary action, saffron for the leader and wins, carpet indigo for structure.
- Flat tonal panels, 1px rules, one shadow (floating layers only).
- Right-to-left is native, with explicit rules for what mirrors and what does not.
- One authored motion (the splash horse), plus the broadcast ticker.

## Colors

A night-broadcast palette: carpet dyes (madder, saffron, indigo) set as signals on indigo-black, or the same dyes on warm undyed wool by day.

### Primary

- **Madder Red** (#C8372D): the signal colour. It marks what is live (the ticker's LIVE block, live chips, the live row wash `#C8372D1f`, live calendar rows) and what to do next (the primary button, the current nav and tab underline, the current item in the Screens menu, the unread badge, checkbox accent). As text it lightens to **Madder Text** #F06A5E on night and deepens to #B3261E on day, and there it carries negative news: knocked fences, heart rate near the limit, a drop in position, field errors. Pressed: #B02E25.

### Secondary

- **Saffron** (#E2A72E): leader and wins. The race clock, the leader's position number, gold result values, winning form digits, the leader lower-third tab, the vet-gate marker, horse-name meanings and the endurance discipline diamond. It is also the focus ring and text selection colour, and the border of a chosen thumbnail or picked horse. On day it becomes **Saffron Text** #8A5A00 for type; the raw #E2A72E stays as fill and stroke only.

### Tertiary

- **Carpet Indigo** (#4656B0; deep #2B3780): structure. Horse plates, the sign-in plate, the user's own chat bubbles and the profile avatar sit on it; the deep shade is woven into the carpet. As text it is **Indigo Link** #9AA7F2 on night and #3546A3 on day: inline links and the show-jumping discipline diamond.
- **Recovery Green** (#8FD9A8 night, #1E7A45 day, fill #2E9E62): heart rate presented at 56 bpm or less, a gain in position, zero faults, verified sellers, linked accounts, switches turned on.

### Neutral

- **Night Indigo** (#0D0E18): the dark page ground, phone status-bar ground and leader plate. **Night Panel** #161827, raised #1E2133, hover #1B1E30, selected #232745. Rules #2A2E45 and soft rules #22253A.
- **Wool Cream** (#F0E6D3): dark-theme ink and the cream of the weave. Soft #CFC5B3, muted #A39A8C.
- **Warm White** (#F5F0E6): the light page ground. Panel #FFFCF6, raised #EFE8DA, hover #F4EDE0, selected #E9E6F4, rules #DCD2BF and #EAE2D3.
- **Day Ink** (#161827): light-theme ink. Soft #3A3B4A, muted #655E52.
- **Unwoven course** (`--dim-a`/`--dim-b`: #24273C/#33374F night, #EAE2D3/#D6CAB3 day): the same carpet repeat, theme-toned, for the part of the course not yet ridden. Map water/land and tick marks have their own quiet tokens (`--map`, `--land`, `--tick`).

### Stable, bib and silk colours

Each stable has its own colour: #0D5C46, #B33A2E, #2F4FA3, #5C6B0F, #6B3F8F, #1F7F8A, #8A5A2B, #555B66. It fills the rider's bib tag and stem on the course track, their bib in tables, and, darkened under `linear-gradient(#0006,#0006)`, the horse's plate. Bib numbers are always white Saira Condensed 700. Racing silks are drawn from two colours and a pattern (hoop, sash, quarter, stripe), for example #B8302A on cream with a hoop.

### Named Rules

**The Signal Rule.** Madder means live or "act here"; saffron means leader, win or focus; indigo means structure. A colour never appears as decoration outside these roles, except inside the woven carpet itself.

**The Never Colour Alone Rule.** Live data always pairs colour with a word, number or shape: the LIVE chip has the word, heart-rate tiers have a legend with bpm ranges, position changes have an arrow and a number, knocked fences are listed by number.

**The 4.5 Floor.** Every text pairing clears 4.5:1 in both themes. Measured: muted ink 6.33:1 on night panel and 6.26:1 on day panel; madder text 5.8:1 (night) and 6.38:1 (day); saffron text 8.21:1 (night) and 5.79:1 (day); white on madder 5.2:1; night indigo on saffron 8.97:1; white bib on the lightest stable (#1F7F8A) 4.71:1. New stable colours must hold white text at 4.5:1 or better.

## Typography

**Display Font:** Saira Condensed (Noto Kufi Arabic for Arabic, then Arial Narrow)
**Body Font:** Saira (IBM Plex Sans Arabic for Arabic, then system-ui)

**Character:** A sports-timing condensed for every number and heading, over a plain, open sans for reading. Both are self-hosted woff2 split by `unicode-range`: Latin and Latin-ext files carry Saira, Arabic ranges (U+0600–06FF and related) fall through to Noto Kufi Arabic (headings, 500–800) and IBM Plex Sans Arabic (UI, 400–700). One stack per role serves all three languages.

### Hierarchy

- **Display** (700, 68px, 1.08): the horse's name on its profile (44px under 760px container width).
- **Headline** (700, 44–56px, 1.08): page and stage titles (`.pagehead h1`, live stage h1 44px; rider name 56px; 32px under 760px).
- **Title** (700, 19–28px): panel headers 22px, card titles 21px, schedule items 19px, calendar months 28px.
- **Figures** (Saira Condensed 600–800, 15–56px): the race clock (56px, saffron), stat strips (40px), facts (24–30px), positions (21px), gaps and heart rates (17px), prices (20–40px), the leader plate (15–16px).
- **Body** (Saira 400, 15px, 1.5; 1.7 in Arabic): running text, table cells 14.5px.
- **Label** (Saira 600, 12–13.5px, muted ink): field labels, table heads (12px), figure captions above values (`small`, 12.5px).

### Named Rules

**The Western Digits Rule.** Digits are 0–9 in every language. All formatting goes through `Intl` with the `-u-nu-latn` extension (`en-GB`, `fr-FR`, `ar-TN`), and `font-feature-settings:"tnum" 1` is set on body so columns align.

**The Condensed Means Number Rule.** Saira Condensed is for headings and figures. Running text, buttons, labels and form fields stay in Saira.

**The Arabic Breathing Rule.** Arabic gets taller lines: body 1.7, headings 1.35. Table headers wrap below 520px container width instead of widening the table.

## Layout

The page is a 1440px-max `.wrap` with 28px side padding (14px when narrow), under a sticky 60px header and a 40px ticker. Layouts are 12-column splits expressed as `minmax(0,8fr) minmax(0,4fr)` (live wall, event, home), `7fr/5fr` (jumping, listing), `5fr/7fr` (horse profile), or a fixed side rail (240–320px) beside a fluid column (calendar, lists, marketplace, settings, chat). Sticky side columns sit at `top:80px`. Gaps are 18px between panels and 14px between cards; panel headers pad 14px 18px.

**Container queries, not viewport.** `main.app` is `container: app / inline-size`, and so is every phone screen (`.scr`). Layout responds to `@container app` at **1150px** (every split collapses to one column; sticky rails go static), **760px** (smaller headlines, 2-column stat strips, chat becomes list-or-thread, gallery trims to 4 thumbnails, `.hide-s` columns drop) and **520px** (table headers wrap). This is why the phone frames show the real mobile layout. Only page chrome uses viewport media queries: search hides at 1180px, the header wraps with a scrolling nav row at 900px, the wordmark hides at 440px.

**Header tools.** Brand lockup, primary nav (Events, Riders, Horses, Marketplace, with a 3px madder underline on the current section), then at the inline end: search, the EN/FR/ع language switch, theme toggle, messages (madder dot when unread), avatar, and the **Screens** menu. The Screens menu is a prototype-only navigator listing every route with "n / total"; it is a review tool, not product navigation, and must be removed before production. Sign-in runs "bare": no nav, no search, no ticker.

Figure rows (`.figs`, `.strip`, `.racefacts`, `.recgrid`, `.gl`) divide cells with inline-start rules rather than boxes.

## Elevation & Depth

Flat by default. Depth is tonal: page ground, then panel (`--panel`), then raised panel-2, with 1px rules (`--line`) and softer row rules (`--line-2`). Hover and selection are tonal washes (`--hover`, `--sel`), live rows a madder wash.

### Shadow Vocabulary

- **Float** (`0 16px 40px #00000073` night, `0 16px 40px #3a2f1a26` day): only for layers that float over content, the Screens menu and the phone frames.

### Named Rules

**The Flat Plate Rule.** Panels, cards and tables never carry shadows. If something needs to stand out, change its tone or its rule colour (hover lifts the card border to muted ink), not its elevation.

## Shapes

Low, square-ish corners: 3px on bibs and fence chips, 4px on chips, 6px on controls, 10px on panels and cards, 12px on chat bubbles (4px on the tail corner, logical), 46px on phone frames, round only for avatars, dots and switches. The carpet's own geometry is the recurring silhouette: the lozenge. Discipline tags are 45°-rotated squares; the vet-gate marker is a lozenge too: a saffron outline with a solid saffron core, ringed in the page's colour so it stands apart from the carpet's own lozenges.

## Components

### Buttons

- **Shape:** gently squared (6px), 42px tall (34px small), 700 weight, 14.5px.
- **Primary (`.btn.red`):** madder with white text; pressed #B02E25.
- **Outline (`.btn.out`):** transparent with a rule border; hover lifts the border to muted ink.
- **Ink (`.btn.ink`) and pressed toggles:** filled with ink, text on-ink. Every toggle (follow, filters, segmented control, language switch) shows its on state the same way: ink fill.
- **Busy:** `aria-busy` adds a spinning ring before the label and blocks input. **Focus:** 2px saffron ring, offset 2px.

### Chips and tags

- **Chip:** 26px, 4px corners, raised panel with rule, 600 13px. **Live chip:** madder with a pulsing white dot and the word LIVE. **Gold chip:** saffron outline for awards. **Sale chip:** the plain neutral chip; "for sale" is not a signal, so it takes no accent colour.
- **Discipline tag:** a 10px rotated square in the discipline's colour (endurance saffron, jumping indigo text, racing madder text) plus the name.

### Cards / Containers

- **Panel:** panel tone, 1px rule, 10px corners, no shadow. Header (`.ph`): title left, muted note or link at the end, rule beneath.
- **Guard border (`.panel.guard`):** the first header carries an 8px woven guard strip (`guard.svg`, repeat-x at 16×8) across its top. It marks primary data panels (standings, runners, results).
- **Marketplace / horse card:** 132px plate in the stable colour darkened, the horse outline centred, a chip at the inline-start corner, photo count at the end, and a 12px woven strip along the bottom; body 12px 14px; footer with condensed price.

### Inputs / Fields

- **Style:** 42px, 6px corners, page-ground fill, rule border, label above in 600 13px soft ink, optional hint below. Prefix segments (`+216`) are split by an inline-end rule.
- **Focus:** border to muted ink plus a 2px saffron outline.
- **Error:** madder-text border and a message with an alert icon. Sign-in OTP cells are 52px condensed 26px digits.

### Navigation

Top nav links are 600 weight muted ink, ink on hover, ink with a 3px madder bottom border when current. Tabs follow the same pattern at 44px and carry a "last updated" note at the inline end. On phones a 64px bottom tab bar shows five items; the current one is ink with a madder icon.

### Carpet course track (signature)

An SVG drawn at runtime (`UI.carpet`) across the live stage. A 30px woven band spans 0–120 km: the ridden part in full carpet (`#weave`) from the start side up to the leader, the rest in the theme-toned `#weaveDim`. Ticks every 10 km, labels every 20 km. Vet gates sit on the band as saffron lozenge markers with "VG1 · 40 km" labels. Every rider still in the race is a 30×22 bib tag in their stable colour with a stem and arrow down to their exact position; tags stack in rows when they collide; at widths under 600px they fan sideways over three rows so no rider is dropped. The selected rider's tag gets a saffron outline. The leader's marker, the same lozenge smaller and filled night, rides on the band, and a broadcast lower-third names them: a saffron LEADER tab and a night plate with a madder underline, showing `#bib NAME`, km, speed and gate HR.

### Timing tables

Condensed position column (leader in saffron), bib then horse over rider, condensed gaps, heart rate coloured by recovery tier with a legend, hold/FTQ flags, clickable rows with hover and selected washes, the live row in madder wash. **Position-change markers** (`.mv`) are a small triangle plus the number of places, green up and madder down.

### Show jumping

An arena plan (80×62 viewBox) with numbered fence discs; fences the selected rider knocked turn madder. Beneath it a **fence strip**: one 24×22 chip per fence, knocked ones madder with white numbers, under a "Fence by fence" phase label.

### Racing card

Runners table with silks (34px, drawn from colours and pattern), draw, weight, rating and form (last four runs, wins in saffron), plus a finishing ladder chart. A note states plainly that there are no odds and no betting.

### Horse plate and profile

An indigo plate with the horse outline and a 26px woven band bleeding to the plate edges; beside it name (68px), saffron name meaning, a three-column facts grid and a five-cell stat strip; recovery and speed charts below.

### Chat

A conversation list beside a thread. Their messages on raised panel, yours on carpet indigo with white text; tail corners are logical so they flip in Arabic. A shared horse record renders as a card inside the thread. Under 760px the view shows list or thread with a back button.

### Sign-in

An indigo plate with a 52px white headline and the horse outline, beside a card with Google, Apple, phone and email options, an "or" divider, OTP cells, and role chips.

### Phone frames

390×800 frames with a 46px bezel radius, a #05060B body and the Float shadow, a status bar and island, an app bar, and a scroller that is itself an `app` container, so views render their true mobile layout inside.

### Ticker and splash

The ticker is a 40px panel strip: a madder LIVE block with a pulsing dot, then condensed saffron position numbers, horse names and isolated bibs and gaps, looping. The splash draws the running horse outline in 1.5s, then gallops it frame by frame over a scrolling woven band, with the wordmark and tagline rising in beneath.

## Do's and Don'ts

### Do:

- **Do** use logical properties everywhere (`inset-inline`, `margin-inline-start`, `border-inline-start`, `border-end-start-radius`) so Arabic is a full layout, not a mirror.
- **Do** mirror illustrations: `[dir=rtl] svg.h` (the horse) and directional icons (`svg.i.fl`: arrow, back, chevron, send, sign-out) flip with `scaleX(-1)`.
- **Do** run the course track right to left in Arabic: the band fills from the right, the lower-third flips side, text anchors swap.
- **Do** isolate bibs, gaps and times with `<bdi dir="ltr">` inside Arabic text.
- **Do** force `direction:ltr` on chart and map SVGs (`svg.carpet`, `.fig svg`, `svg[data-ladder]`, `svg[data-rpc]`, `.gmap svg`, `.arena svg`) and compute anchors and x positions per direction (`UI.chartX`).
- **Do** use the chosen logo, **C · Condensed wordmark** (decided 7 Dec 2026): GALOPIA in Saira Condensed 800 capitals with a horseshoe as the O (open at the bottom, heels, six nail holes cut through). The horseshoe is saffron on dark and madder on light, because saffron on warm white is too faint for a letter. The app icon and favicon are the horseshoe alone in cream on a madder tile; where the full word doesn't fit (the phone header under 440px) the icon stands in. The splash ends on the same wordmark. Render the logo only through `UI.lockup` and `UI.appIcon` (default `word`, stored under `galopia-brand`) so the brand stays in one place. The other four options (horse mark, woven lozenge, Kufic monogram, bilingual wordmark) remain on the Logo options screen for reference only.
- **Do** end every screen of figures with the sample-data footnote.
- **Do** keep authored motion to the splash horse; UI state changes use short fades only (theme .25s, switch .2s, toast .2s, card border .15s). The ticker loops as the accepted broadcast exception, pauses on hover, and stops (with the pulsing live dot) under `prefers-reduced-motion`, which disables all animation and transition.
- **Do** draw icons as the 24px stroke set (1.7 stroke, round caps) in `UI.ic`.

### Don't:

- **Don't** mirror logos, maps or arena plans in Arabic. Lockups are forced `direction:ltr`, so mark and words keep the same order in every language.
- **Don't** show Eastern Arabic digits; never format numbers without `-u-nu-latn`.
- **Don't** show odds, prices on runners or any betting device anywhere.
- **Don't** use madder or saffron as decoration outside their signal roles or the woven carpet.
- **Don't** put eyebrow or kicker labels above headings. The only thing allowed above a stage title is a functional status chip (LIVE).
- **Don't** use side-stripe accent borders on cards, rows or alerts.
- **Don't** use emoji or text glyphs as icons; use the SVG set.
- **Don't** add shadows to panels or cards; the Float shadow is for floating layers only.
- **Don't** tile the carpet as a background; it appears only as a band or strip.
- **Don't** let a bib, stable colour or chart rely on colour alone.
