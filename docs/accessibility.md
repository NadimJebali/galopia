# Accessibility

Galopia aims for WCAG 2.2 AA on every page, in both themes and in English, French and Arabic
(right to left). Most of it is checked by the browser tests on every pull request; a screen-reader
check is done by hand before a release.

## What the tests check

- **Axe scans** of every page, in en, fr and ar, dark and light:
  - public pages and every event tab: `apps/web/e2e/a11y.spec.ts`;
  - signed-in pages (My Galopia, notifications, admin, every organiser page, an official's
    invitations and gate): `apps/web/e2e/a11y-signed-in.spec.ts` and `follows.spec.ts`;
  - scans inside other tests, after the page has changed.

  Every scan goes through `e2e/support/axe.ts`, which waits for the page's title first.

- **Visible focus** (`keyboard.spec.ts`). The test tabs through public, signed-in and gate pages.
  It fails on any stop that looks the same with and without the focus.
- **Keyboard use** (`keyboard.spec.ts`):
  - the skip link;
  - the header's account menu, theme switch and language links;
  - the calendar and Coming-up filters, and the Follow button;
  - notification switches and the admin's role button, which keep the focus while they save;
  - recording at the gate;
  - confirmations and editors, which take the focus and give it back.
- **The not-found page** (`not-found.spec.ts`): in the visitor's language, inside the site's layout.

## Conventions

- **One `<main id="content">`, in the layout.** Pages render inside it, and the "Skip to content"
  link, the first stop on every page, moves the focus there.
- **Busy buttons stay focusable.** A button that stays on screen while it saves uses
  `aria-disabled` and ignores presses until done; `disabled` would drop the keyboard focus.
- **Inline confirmations and editors use `useFocusHandOff`** (`src/lib/use-focus-hand-off.ts`).
  - When one opens, the focus goes to its warning or heading.
  - When it closes, the focus goes back to the button that opened it.
- **Every focusable element shows its focus**, normally the `ring-3 ring-ring/50` ring. A course
  track tag is outlined in the text colour, because a chosen tag is already outlined in saffron.

## Screen-reader check (by hand, with Orca)

Before a release, run this on Firefox or Chromium with Orca. Install it with `sudo pacman -S orca`,
then start it with `orca`. Do the check in English, and once in Arabic.

| #   | Do                                                                | Expect to hear                                                | Result |
| --- | ----------------------------------------------------------------- | ------------------------------------------------------------- | ------ |
| 1   | Open the home page, press Tab                                     | "Skip to content, link"                                       |        |
| 2   | Press Enter, then Tab                                             | the first link or control in the page content, not the header |        |
| 3   | Press `H` repeatedly (headings)                                   | "Live now" stage, Coming up, Latest results, in order         |        |
| 4   | Open the calendar; choose a governorate                           | the list changes; the count ("N events") is read              |        |
| 5   | Open an event's Live tab; Tab to a course track tag, press Enter  | the rider's panel heading is read; the tag is "current"       |        |
| 6   | On a horse page, press Follow                                     | "Following, toggle button, pressed"                           |        |
| 7   | Sign in with a phone code                                         | each step's heading; a wrong code is read as an alert         |        |
| 8   | As an official, record an arrival and a heart rate with no signal | "N records waiting to send", then "All records sent"          |        |
| 9   | As an organiser, press Close on a live ride, then Cancel          | the warning is read; the focus returns to Close               |        |
| 10  | Switch to Arabic and repeat 1–3                                   | Arabic speech, read right to left                             |        |

Record the date, browser and Orca version with the results.
