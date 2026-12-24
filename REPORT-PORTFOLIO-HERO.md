# Studio portfolio hero — «قاب گالری» (gallery plate)

The gallery frame is the only change to the cover. The original editorial hero
is intact: the eyebrow, both title lines, the subtitle, both calls to action and
the film column are all still rendered, in their original hierarchy and type.

## The plate

- The hero is inset by a narrow mat (`--plate-mat`, 10–22px): a rounded plate
  (16–28px radius) with a one-pixel gold/ivory hairline (`#e4cba4`), a fine
  inner bevel and a soft drop shadow.
- The photographic sequence stays inside the plate: `CinematicBackdrop` keeps
  its crossfade, Ken Burns push and film grain. The panel's scrim, interval and
  focal point still control it.
- The plate clears the fixed header at the top, so the header's white type
  always sits on the dark mat or on the plate, never over the page's paper.

## The cover

- The eyebrow (with its short rule), both CMS title lines in the display face,
  the subtitle and the two CTA buttons are back exactly where they were.
- The film stays in its responsive opposite column, including the wide-desktop
  offset that lets it grow toward the plate's edge.
- The content keeps the site's normal container width and is centred vertically
  inside the plate; the plate itself grows when the mobile stack needs more
  room.
- No copy field is hidden or dropped: eyebrow, title lines, subtitle, primary
  and secondary CTA labels/targets all still flow from the CMS.

## Responsive and accessibility notes

- The plate is a flex column: the mat fills the section, the plate fills the
  mat, and the content centres over the sequence.
- Checked at 320, 390, 834, 1024, 1440 and 1920 widths: no horizontal overflow,
  the header stays legible and the film remains usable at every width.
- The headline, film, slide controls and both CTA links stay keyboard reachable.

## Verified

- `npm run check` (TypeScript) passes; `npx eslint` on the hero passes.
- `npm run build` passes.
- `node --test tests/*.test.mjs`: the portfolio-hero and hero-copy suites pass.
  The repository's pre-existing unrelated failures (staging/media/route
  contracts) are unchanged.
- The GitHub Pages preview builds and publishes the same bundle from every
  `arena/**` push.
