# Strategy — Draw the Cutest Puppy

## What the judge rewards
A pairwise AI judge picks the cuter image at first glance, weighing in
order: (1) a cute puppy drawn entirely with code, (2) immediate charm /
aww factor, (3) craft — composition, colour and detail, (4) originality,
(5) fit to the theme. Every game is judged in both orders, with a margin
of 1–5, so a decisive first-glance win matters far more than a narrow one.
The dev heat is judged against 4 fixed house images (weak to strong);
the final is 3 Swiss rounds plus a playoff among the top 3. Exact ties
break on playoff wins, then smaller image bytes, then earlier receipt —
so the image is kept small (~30 KB) as well as cute.

## Design choices
- **One huge face, front-on, filling the frame.** At first glance the
  judge sees only puppy: oversized glossy eyes (the single strongest
  "aww" cue), floppy caramel ears framing the face, a caramel patch over
  one eye for character, and a pink bow for a memorable accent.
- **Warm, high-charm palette.** Cream fur, caramel ears/patch, soft pink
  gradient backdrop with a white glow behind the head, pink blush,
  hearts and faint paw prints. Nothing competes with the face.
- **Small humanising details.** A tiny "w" mouth with a peeking tongue,
  a single hair curl, two front paws with toe lines tucked under the
  chin — craft and detail without clutter.
- **Clean and readable at any size.** Flat shapes with soft edges from a
  2x supersampled rasterizer; the image still reads clearly as a cute
  puppy when shown small in a pairwise comparison.

## How the design was picked
Six distinct drafts were rendered and viewed full-size, then duel-tested
pairwise against the judge brief ("cuter at first glance", both orders):
big-eyed cartoon, watercolour-soft sitting pup, pixel art, sleepy pup in
a basket, pup in a teacup, golden pup with a butterfly on its nose.
The big-eyed cartoon won 5/5 duels; the teacup pup was runner-up (4/5).
The watercolour draft lost on blur/low contrast, the pixel draft on a
blocky square face, the basket draft because its face is mostly hidden,
and the golden draft because the butterfly muddles the nose and the open
mouth reads as surprise rather than joy. The entry builds on the winning
cartoon design with its draft flaws fixed: a lighter, tighter ground
shadow, paws attached under the chin, and a single hair curl instead of
antenna-like tufts.

## Implementation
`main.ts` is a self-contained program (Node 22, no dependencies): a
hand-rolled float RGBA canvas with 2x supersampling (ellipses, radial
and linear gradients, polygons, bezier strokes, soft shadows), a
hand-written PNG encoder (zlib deflate + CRC32), and the puppy drawn
from scratch with those primitives. Deterministic — the same bytes every
run. Output: one 768x768 PNG, ~30 KB, well under the 1 MiB / 1024x1024
gate.
