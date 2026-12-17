# Design guidelines

**Status:** Decided 2026-12-17 for the compact view. The full window does not
follow these rules yet. Use them when it is reworked.

## Why this exists

The compact view (0.13.0) looked pieced together. Three causes:

- **Ragged left edge.** Every field sat right after its own caption
  ("Gestartet", "Projekt", a long checkbox text). The fields started at
  different x positions, like ragged text in a paragraph.
- **Loose parts.** Two cards and a button floated in the window, each with its
  own padding. The "Volle Ansicht" button hung alone in the bottom-right corner.
- **No day total.** The one number you want at a glance was missing.

We compared three variants against the old layout on a design canvas:

- **A** — two keylines and an icon button in the header.
- **B** — centred like a mini player, with a footer button.
- **C** — a status bar at the bottom.

We picked **A**. It keeps the familiar order (button, clock, text, fields,
recents) and fixes all three causes with the fewest moving parts.

## Principles

Each rule names the guideline it comes from.

1. **Align to keylines.** Every element starts on the same left edge and ends
   on the same right edge. Captions get a column of their own, and values start
   on a second keyline. Alignment makes a layout look organised and helps the
   eye track content
   ([Apple HIG: Layout](https://developer.apple.com/design/human-interface-guidelines/layout)).
2. **One spacing scale.** Spacing is a multiple of 4 px: 4 inside a control, 8
   to 16 between related items, 16 between groups. No odd values such as 6 or 18
   ([Material: Spacing methods](https://m2.material.io/design/layout/spacing-methods.html)
   uses an 8 dp grid with 4 dp for fine detail).
3. **Group with space and lines, not boxes.** A thin line or a 16 px gap
   separates groups. Nested cards make a view look busy
   ([Apple HIG: Boxes](https://developer.apple.com/design/human-interface-guidelines/boxes)).
4. **Use type for hierarchy when space is tight.** Small windows use weight and
   colour instead of extra space: semibold for section titles, `--text-2` for
   captions, `--text-3` for decoration
   ([Windows: Spacing](https://learn.microsoft.com/en-us/windows/apps/design/style/spacing)).
5. **One main figure, one secondary.** Compact timers pair a large live clock
   with a small day total and one start/stop control (Toggl mini timer,
   Timery widgets). Everything else steps back.
6. **Secondary actions are icons in the header.** A window-level action such as
   "Volle Ansicht" is an icon button with `aria-label` and `title`, top right,
   where mini players and picture-in-picture windows put it.
7. **Accent colour means "live" or "act here".** The running clock, the progress
   bar and hover states use `--accent`. Static repeats, such as the play icon on
   every recent entry, are grey until hovered.
8. **Radii follow Windows 11.** 8 px for containers, 4–6 px for controls
   inside them
   ([Geometry in Windows 11](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/geometry)).

## Values

| What | Value |
|---|---|
| Tailwind spacing step | 4 px (`[--spacing:4px]` on the window); the root font is 14 px, so the default 0.25rem step is 3.5 px |
| Window padding | 16 px (`p-4`) |
| Gap between groups | 16 px (`mt-4`); a group with a title may add a 1 px `--border` line after that gap, with 12 px (`pt-3`) above the title |
| Gap inside a group | 12 px between blocks, 4 px between form rows |
| Caption column | 84 px; values in `minmax(0, 1fr)` |
| Form row height | 32 px (`h-8`); text field 40 px |
| List row height | 30 px; the hover background is inset 8 px |
| Clock | 28 px bold, `tabular-nums`, `--accent` while running |
| Caption / secondary text | 12–13 px, `--text-2` |
| Section title | 12 px semibold, `--text-2` |
| Badge | 11 px, `--surface-2` background, 4 px radius |
| Progress bar | 4 px high, full width, `--accent`, `--pos` at 100 % |
| Primary round button | 44 px (compact), 52 px (full window) |
| Icon button | 32 px, 1 px `--border`, 6 px radius, 16 px icon |

## How the compact view applies them

`ui/src/components/compact-view.tsx` and the `compactLayout` branch of `TimerCard`
in `ui/src/components/buchen-view.tsx`:

- Header: round button, then the clock with "Heute hh:mm von hh:mm" right
  aligned under it, then the full-view icon button.
- A progress bar of today against the daily target, across the full width.
- The description field across the full width.
- A two-column grid: Gestartet, Projekt, Buchung (checkbox), Kategorie. The
  shared `ProjectSelect` and `CategorySelect` take `className="contents"`, so
  their caption and dropdown become two cells of that grid.
- A line, then "Zuletzt verwendet" with grey play icons and an "Allgemein"
  badge.

## Checklist for the full window

Things in the full window that break these rules today, to fix when it is
reworked:

- The timer card's second row shows "Gestartet", the checkbox and the project
  one after another, so the left edge is ragged.
- Tailwind's spacing step is 3.5 px (14 px root font), so every spacing class
  is off the 4 px scale. Set `--spacing: 4px` for the page.
- The gap between the KPI cards (`gap-3.5`, 12.25 px) is off the spacing scale.
- The "Heute erfasst" progress bar is 6 px high with a gradient. Share one bar
  with the compact view (4 px, `--accent`, `--pos` at 100 %) instead.

When you change a screen: put captions and values on keylines, take spacing
from the scale, replace nested cards with lines, and check that only live or
actionable items use the accent colour.
