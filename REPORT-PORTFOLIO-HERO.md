# Studio portfolio hero — «قاب گالری» (gallery plate)

The portfolio cover is a print on a mat, not a full-bleed photograph.

## The plate

- The hero is inset by a narrow mat (`--plate-mat`, 10–22px): a rounded plate
  (16–28px radius) with a one-pixel gold/ivory hairline (`#e4cba4`), a fine
  inner bevel and a soft drop shadow. The mat reads as a gallery passe-partout.
- The photographic sequence stays inside the plate: `CinematicBackdrop` keeps
  its crossfade, Ken Burns push and film grain. The panel's scrim, interval and
  focal point still control it.
- The plate clears the fixed header at the top, so the header's white type
  always sits on the dark mat or on the plate, never over the page's paper.

## The headline

- One line only: «از یک نقش، به یک جهان.» — the two CMS lines are joined into
  the same heading (line two remains the gold tail), so saving one line never
  removes the other.
- On phones the line is optically centred in the plate; from tablet up it is
  lifted 72px onto the quiet upper wall, away from the furniture in the middle
  of a wide frame.
- Persian is set in the site's regular-weight Persian sans (the `iransanse-web`
  family), not the Lalezar display face: warm off-white `#f3ebde`, regular
  weight, no pure white and no bold.
- The second half is gold `#e4cba4` with `font-style: italic` and a light 4°
  optical slant. Persian fonts carry no true italic face; the slant lives on an
  inner span, so the headline's entrance animation never wipes it.
- The eyebrow, subtitle and the two CTA buttons are no longer rendered in the
  plate; the cover carries the headline alone. Their stored CMS values are
  untouched.

## The preview film

- The film is a separate print, not a second full-width frame: a small ivory
  mount (4px radius, gold hairline, two pencil-corner marks), a shorter 3:2
  crop and a slight −1.6° tilt. It sits at the plate's lower inline-end from
  tablet up and is centred under the headline on phones; it is 230px at most on
  a phone, so the mounted print never competes with the line. On short landscape
  windows the print returns to the grid flow, so it can never land on the line.
- Playback is unchanged: click-to-play (no autoplay), native controls, duration
  chip, retry message and reduced-motion respect.

## Responsive and accessibility notes

- The trailing aperture marks and the pause control now align to the plate's
  edges rather than the narrower site container.
- One line follows `white-space: nowrap` with an ellipsis guard; type sizes are
  clamped against the plate width at 320–1920px, with no horizontal overflow.
- The headline, preview and controls remain keyboard reachable; the preview
  keeps its white focus ring and the hero keeps its hero-height CMS controls.

## Verified

- `npm run check` (TypeScript) passes; `npx eslint` on the hero passes.
- `npm run build` passes.
- Chromium screenshots at 320, 390, 834, 1024, 1280, 1440 and 1920 widths:
  one-line headline, no horizontal overflow, the preview print visible and the
  header legible over the hero.
- `node --test tests/*.test.mjs`: the portfolio-hero and hero-copy suites pass.
  The repository's pre-existing unrelated failures (staging/media/route
  contracts) are unchanged.

## Known follow-up

- The Pages manager's approximate portfolio preview still draws the pre-plate
  composition (eyebrow, subtitle, CTAs). It is labelled «پیش‌نمایش تقریبی» and
  the live hero is the source of truth; matching the panel preview and hiding
  the portfolio copy/CTA fields the plate no longer renders is the next
  admin-side task.
