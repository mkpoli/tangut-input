# Tangut Input: design

## The design system

The interface shares one design system, in [`design/`](../design/): tokens for colour, type, space,
shape and motion; a base layer; controls; and the patterns the site repeats (a finder page, an
index of ways in, character tiles, result rows, the candidate bar, the key chart). `app/app.css`
imports it, sets the Tangut faces as the script tokens, and adds no paint of its own. The reference
page at `/design.html` shows every token and state in both schemes; `bun run check:design` operates
it and visits every page in Chromium. `design/README.md` documents the tokens, classes and rules.

## The model

The site has three parts.

- **The text.** One piece of writing per browser, kept in local storage and pinned under the top
  bar. Every finder inserts into it at the caret, so a character found by Cangjie and one found by
  drawing land in the same place. It can be typed or pasted into directly, and copied as text, as
  code points or as Cangjie codes. Clicking beside a character in it opens that character's card.
- **The finders.** One page for each way of naming a character: Find, Meaning, Cangjie,
  Four-corner, Reading, Fanqie, Chains, Chart, Transcribe, Draw and Parts. Their inputs differ in kind
  (letters, a reconstruction, a drawing, a set of components), so each page is laid out for its own
  input. The one shared box with tabs is the Fanqie picker, where the point is to choose two
  characters without leaving the field. Texts sits beside them: it starts from a whole text and
  loads its first passage into Transcribe.
- **The card.** Everything recorded about one character, with the actions first: add to the text,
  copy the character, copy the link, copy the code point (click it) or a Cangjie code (click it).
  Below them come the things that help a reader confirm the character is the one they mean:
  meaning, readings, structure, the lines of a text where it stands, and related characters.

A visit runs: name the character in whatever form you have, check it in the card, then put it to
use. Highlighting a candidate (arrow keys, hover in the Cangjie bar) previews it in the card; a
click opens it; a double click, `Enter` or a Cangjie number key adds it to the text.

## The frame

**Desktop (1280 or wider).** One top bar: the site select around the mark, Find, one button for each
finder group (From a text, From a shape, From a sound, From a meaning), More, the reconstruction
with its label and sound icon, the sponsor and a settings button. A group button opens a menu under
the bar listing its finders, each with its hint and the open one marked; the button stays marked
while a page inside its group is open. More holds the introduction, the Gyalrongic note, Sources, the
dataset and the OCR survey. The foot of the finder keeps Sources. Escape, a click elsewhere or a change of layout
closes the menu, and Escape puts focus back on its button. The settings popover is two groups:
Appearance, with the three-way theme (system, light or dark) and the colour scheme; and Text, with
the interface language and the Tangut face. Each row carries its own icon. The text strip sits
under the bar; the finder takes the left and the card a fixed 400 px column on the right, scrolling
on its own. The card stays visible while candidates change, so meaning and reading are read
alongside the list.

**Tablet (901–1279).** The same bar keeps every group, with the group buttons on a second row whose
rule runs the width of the page. The sticky chrome below follows the taller bar.

**Phone (390 wide).** The top bar keeps the mark, the reconstruction and settings; settings opens
as a sheet from the same button. The finders move to a bottom tab bar of groups, each tab with its
icon over the name, each group opening its pages in a sheet with a row for each finder; More holds
the introduction, the Gyalrongic note, Sources, the dataset and the OCR survey. The sheets are
native `<dialog>`s, so Escape
closes them and focus returns to the tab that opened them. The card becomes a full-height sheet
that a tap opens and Back or `Esc` closes; previews from the keyboard do not open it. The text
strip stays at the top.

Every finder, page title and action carries a line icon from `app/ui/Icon.svelte`: a 20-unit square
drawn at 1.5 with the colour of the text, so both schemes and every palette need no separate set.
The top bar, the sheets, the doors and the buttons set the icon beside the text; the phone bar
stacks it above the name.

## The finders, and why each sits where it does

**Find** (`/`) is the landing page and the general lookup. One box reads whatever is typed:

- Tangut text is split into its characters, each with its gloss and reading (in the reader's chosen
  system, or the first that has one, labelled). A student can paste a line and read it character by character.
- Latin letters are tried at once as a Cangjie code, as a reading and as an English meaning. Each
  interpretation is a separate group with a link to continue in its own finder, so the ambiguity of
  `do` (code or reading?) is shown instead of guessed.
- `U+17…` or bare hex lists code points; Chinese and Japanese are read as meanings.
- A description is read against the records' own: `⿰𘤊𘠡` names 𗾇, and cut after its opening part it
  lists the family that opens that way.

With an empty box, the page shows the nine finders as doors with one line each, and examples.

**Texts** (`/texts`) lists the 36 texts behind the attested corpus, grouped as the edition,
Wikisource, the Lausanne Corpus and MiCA. Each row gives its passages and characters, links its
source, and loads its first line into Transcribe. Read opens the text passage by passage; a Glosses
toggle puts Chinese and English glosses under each character, and every character opens its card. A
place in the attestation links to the same reader at its line. The counts come from the attestation,
not from a separate text table.

**Convert** (`/convert`) turns text set in the Tangut Yinchuan PUA variants back into the encoded
characters those codes name. The editors show the original text and the conversion side by side;
the table below lists every recorded code with its base, IDS and source, marks the 16 codes Unicode
18.0 assigned, and shows the 23 without a character. A code is a variant form, so the conversion
keeps the character and drops the form.

**Cangjie** (`/cangjie`) is for the expert and the learner. It behaves like an input method: the
code box takes letters, candidates are numbered 1–9, `Space` or a digit commits into the text,
`←`/`→` move the highlight, `↑`/`↓` page, `Esc` clears and `Backspace` in an empty box deletes
from the text. Each candidate shows its code with the typed letters dimmed and the remaining ones
dark, which teaches the code while it completes it.

Below the box, an on-screen keyboard doubles as the key chart. Each key shows the shapes it names
(the components whose whole code is `p` plus that letter) and dims when no code continues with it,
so a learner sees which letters can follow. On a touch screen it is the keyboard: the code box
asks the system for no keyboard of its own.

Beside the keyboard sits the component palette, all 883 characters with a component code, grouped
by the letter after `p`, each with its code under it. Typing a code beginning `p` jumps the palette
to its group and marks the matching components.

**Reading** (`/reading`) searches all eight systems at once, because a reader knows one system and
nobody agrees on one. Each reading is folded to plain letters (diacritics dropped, IPA mapped to
the nearest Latin letter, separators removed) with a final digit kept as the tone. Results come in
four tiers (exact, begins with, near, near and begins with), where *near* also ignores medial `j`
and `y` and a prenasal before a stop. Every row shows which systems read the character so and how,
in their own spelling, with a short gloss. Tone buttons (any, 1 level, 2 rising) or a typed final
digit keep to one tone; systems without tones always pass. Systems can be narrowed with chips.

**Draw** (`/draw`) is a square pad with a centre cross, undo and clear. After each stroke the 48
closest glyphs appear. The match compares where ink lies (see *Drawing search* below), so the page
carries a plain note of how rough it is, with measured figures, and points to Cangjie or a reading
when the user has one. A checkbox favours characters whose recorded stroke count is near the
number of strokes drawn; another adds components to the search. On a phone, results come straight
after the pad and the note follows them.

**Parts** (`/parts`) builds a character from parts, as the script is built. A part can be a
component, a character that the description spells whole, or an unencoded tree of either (𗁛 breaks
into 𘠁 and `⿱𘡊𗎘`), at any layer of the description: a subtree that spells a character stands for it,
and its own parts are followed in turn. A description of three columns or three rows is read as two
parts when exactly one adjacent pair spells a character, so 𗆫 is 𘠐 and 𘓔. The palette and the
matching characters sit in two panes side by side, stacked on a narrow screen, each scrolling on its
own, so a new match never pushes the palette out of reach. Each chosen part keeps only the
characters that hold it anywhere in their description (twice if chosen twice), and the palette keeps
only the parts that still occur, with a count on each, so the next choice always leads somewhere. An
outer layout (side by side, above and below, three across …) narrows further; a hooked form recorded
first in ⿺ answers the side-by-side layout, because the hook belongs to the part. The palette is ordered
by stroke count, then by use, and can be filtered by Cangjie code or Japanese shape name. Choosing a
part also opens it in the card. A card's “Characters with these parts” link opens Parts with that
character's parts chosen.

**Code chart** (`/codes`) lists every character and component in code order, 16 columns to a row
and 256 positions to a page, with each block's occupancy and the components' use above the chart.
A click copies the character.

**Fanqie** (`/fanqie`) goes the other way: it takes the upper and lower characters a rhyme book
spells a word with and lists what they spell. The two characters can be typed, or picked from a
compact panel beside the field that keeps the Find, Meaning, Cangjie, Four-corner, Reading, Draw
and Parts finders in miniature. The first pick fills the upper, the second the lower; the panel
closes when both are in, and a later pick replaces the lower while keeping the upper. Each pick is
recorded with the fanqie it was made for.

**Chains** (`/chains`) reads the 文海's fanqie as two graphs: 173 sets linked by an upper speller and
321 by a lower speller. A row is one chain, with its identifier, its 同音 class or
level-tone rhymes, its anchor and its size. Opening it shows every member as a tile in the chosen
reconstruction, the upper spellers with their classes, the rhyme numbers in the chain, the junction
where a cross-category chain changes class, and the direct links the set was built from. The tabs
switch between the graphs, the box narrows by chain ID or character, and “Crossings only” keeps the
eight initial and thirteen rhyme chains whose members the 同音 or the rhyme divisions classify
differently. The six unresolved sets close the page.

## The card

- Large glyph on a centre cross, code point (click to copy), first English sense, strokes, radical
  (click to open).
- Add to text, Copy the character, Copy link.
- Identifiers: the Li Fanwen 2008 number, 文海 page and entry, Mojikyo and XXZT code points,
  click-to-copy, each system linked to its source.
- A Tibetan spelling's tooltip adds its Tibetan Extension-A code when the precomposed table has
  the exact sequence.
- **PUA variants**: a row of glyph tiles in the Variant forms section; each opens its PUA card,
  where the code, IDS and source are listed. A code names a variant glyph, not another character.
  Find maps a code that Unicode
  18.0 has since given a character to that character. Every other PUA code opens its PUA card
  (glyph, code, IDS, source); a code with a base character links to it, and a code without one sits
  with the other unencoded rows at the bottom of the Variants page. The unencoded rows' IDS find the
  same record.
- Cangjie codes, short and full, each click-to-copy, and “Type it” into the Cangjie page.
- Meaning in English (numbered senses), Japanese and Chinese.
- Readings in eight systems and the two sound glosses (Li Fanwen, Nie Lishan).
- 文海 gloss where the records have one (twelve entries).
- The 文海's position and two fanqie chains, the statement it states or inherits, its 同音 class,
  Beaudouin's reconstruction, and the other members of its initial chain as tiles.
- **Built from**: the description drawn as nested frames that follow its layout (a row for ⿰, a
column for ⿱, and so on), every part a button to its own card; the raw IDS string, click to copy.
The editorial view reads the same two-part cut the parts finder uses, beside the recorded tree.
  Two links leave the frame: the characters with these parts, and the characters that begin like
  this description. A description another source gives follows under that source
  (`data/tangut-ids-aliases.tsv`).
- **In a text**: for each place in the corpus, the passage with the character marked (other
  characters open their cards). A facsimile source adds the scribe's form cut from the page, the
  edition's English line, the page and a link to ぶんぽ's reading; a transcription adds the passage
  label and a link to its Wikisource page. Each source prints its own citation and rights. Outside
  the corpus it reads “Not yet recorded”, with the corpus size, so absence never reads as “not a
  character”.
- Characters that hold this one at any layer (for parts), characters described the same way,
  characters with the same Li Fanwen reading.
- Source line for the records.

## Addresses

Every state worth sharing is in the URL: the finder in the path, the open character as `?c=17E39`
(hex code point), the finder’s query as `?q=`. A link to `/parts?q=𘠀𘠆` opens Parts with those two
parts chosen; the page writes its own state back as a JSON pair of parts and layout,
`?q=[["𘠐","𘓔"],"⿰"]`, so an unencoded part and the chosen layout survive the link. `/?q=…` opens
Find with the text. Cloudflare’s single-page fallback serves the app for every path.

## Visual identity

Warm paper and ink with one vermilion accent, used for what acts (the primary button, a selected
row or candidate, the mark) and for the mark. The focus ring is ink, so a focused box does not read
as an error. The page has three surfaces and no shadow; only menus, popovers and the toast float.
Tangut is set in Noto Serif Tangut by default, with three further faces in settings; Latin
headings and readings in a book serif from the system; interface text in the system sans; codes in
the system monospace. Light and dark are `light-dark()` pairs; the theme follows the system unless
settings fixes it. The card can show a character in every face the site serves,
loading the seven extra outlines only when asked. The mark is 𘅤 (U+18164), glossed “to write” in
Open Tangut, drawn from the font into the favicon.

Google Fonts' Noto Serif Tangut lacks the newest components (U+18AF3–18AFF, U+18D00–18D08), so a
4 KB subset of the bundled version 2.168 covers those code points. Tangut N4694 draws the other new
characters, U+187F8–187FF and the supplement ideographs and components through U+18DF2, and a
subset of its version 18 joins the stack for them. A character no bundled face draws still appears as its code
point in a dashed box.

## Drawing search

Every glyph in Noto Serif Tangut 2.168 (6,913: ideographs and components) is rendered, cropped to
its ink, stretched to fill a 32×32 square and thinned to a one-cell line along the pen
(`scripts/build_tangut_shapes.py`, `app/data/tangut-shapes.bin.gz`, 484 KB, fetched only by the Draw
page). The four other faces are built from their fonts the same way. A drawing is stretched the same
way and drawn with a fixed pen.

Each glyph is scored by two chamfer distances. The first is the mean distance from the drawing's ink
to the glyph's line plus the reverse. The second reads the direction the ink runs at each cell, in
eight bins of 22.5° taken from the second moments of the ink within two cells, on both sides: each glyph
cell adds the distance from itself to drawing ink drawn along its own direction, and the mean is
doubled. Comparing lines with lines and directions with directions is what a drawing is: it has no
stroke width to match. A lone stroke keeps a sliver shape instead of being blown up into a block.
Ranking 6,913 glyphs takes a few tens of milliseconds; the five faces together about a tenth of a
second.

The stroke count of the drawing, counted by default and switchable beside the pad, is weighed inside
each face's ranking before the faces are merged: a glyph whose recorded count is further from the
drawing's costs 0.35 per stroke. Weighing it after the merge instead reorders a list whose scores
come from five different scales, and measured five points worse in the first five.

`bun run quiz:score <session> --shapes <files> --strokes 1` ranks the drawings saved by `bun run
quiz` the way the page now does. On 80 characters drawn by one writer, 38 of them lookalikes chosen
to be confusable and 42 at random:

| Ranking | Top 1 | Top 5 | Top 20 |
| --- | ---: | ---: | ---: |
| filled masks, position only, count after the merge | 9% | 20% | 33% |
| pen lines and direction, count inside each face | 29% | 50% | 62% |

`scripts/eval_tangut_shapes.mjs` measures the same matcher on drawings made from the font itself: a
glyph's line, stretched and sheared at random, and optionally warped along a slow wave. On 1,000
drawings, 98% find the character first, 90% with a warp of one cell and 32% with two. The drawings
come from the lines the index holds, so these are upper bounds, and they mostly show that the search
does not lose a shape it was given. Real hands differ far more, as the table above says.

## Records

`POST /api/record` takes what a reader drew and what they picked, and writes it to a D1 database
(`migrations/0001_records.sql`). Two tables. `drawings` holds the strokes of a pad drawing with the
character the reader then chose from the results, or, from a quiz round, the prompt that was asked
for along with the pen's timing and pressure. `picks` holds a character chosen from any finder, with
the page and its place in the list. New picks omit search queries; the worker ignores queries sent by
older clients. Existing D1 rows may retain queries. A record carries a random id kept in the browser's
local storage; no address and no account.

The app queues events in local storage and sends them in one batch, so a page served without the
worker — `vite` in development — behaves the same, and an offline reader's events go out on the next
load. Outgoing batches omit query fields from picks queued by older versions. A failed send can leave
those fields in local storage until the queue is next rewritten. Recording requests omit the referrer,
which can contain the search query. Finder URLs can still carry queries to the origin. A refused
endpoint is not tried again until the page reloads. The quiz sends each saved drawing to the same
endpoint, so a round is reviewable from one place. `bun run records` reads the tables
back; nothing serves them to a visitor.

The worker handles `/api/*` and finder pages (`run_worker_first`); other assets are served directly.
It refuses a body over 60 KB, more than 400 strokes in one drawing, a character outside the Tangut
block, and anything that is not a pick or a drawing.

## Decisions taken without asking

- **Find as the landing page.** A student arriving with a reading, a meaning or a pasted line
  needs one box that takes any of them; an expert bookmarks `/cangjie`.
- **One text, local only.** The brief allows no accounts. A single buffer in local storage is the
  simplest thing that lets a character found by any method land in one place. The one thing kept on
  the server is the record of what was drawn and picked (see below), which carries no account and no
  address.
- **No meaning finder of its own.** Meanings are searched from Find; the brief lists four input
  methods and meaning search is a lookup, not an input.
- **Attestation rebuilt from Glyph Atlas and Wikisource.** The old file carried only line numbers.
  The builder now carries each line's text, and for the edition's 40 lines its English translation,
  page and reading link, plus 280 facsimile crops (greyscale WebP, 128 px high, 385 KB, loaded
  lazily). To that it joins the twelve Tangut texts on Wikisource (1,265 passages, pinned by
  revision) and the Lausanne Corpus of Digital Tangut Texts (21 texts, 3,968 passages, used with
  permission). There is no facsimile or translation for those pages, so a place shows the passage
  around the character and links to the page. The edition is CC BY 4.0, the Wikisource texts
  CC BY-SA 4.0 and the Lausanne Corpus used with permission; each source prints its own credit.
- **Sample passages in the text strip and Transcribe.** Eighteen passages copied from the attestation,
  thirteen marked famous, sit in `app/data/tangut-samples.json`. Picking one replaces the text; on
  Transcribe it also becomes the address's line. The panel keeps the replaced text, so a reader can
  return to it or clear the line. The list is a reading aid, not a frequency sample.
- **Candidates by corpus frequency.** `app/data/tangut-frequency.json.gz` counts every place in the
  attestation. Each finder keeps its own tiers first — exact code, meaning tier, stroke count, rhyme
  — and orders candidates by that count inside a tier. The count is of this corpus, not of the
  language; a text copied twice counts twice.
- **Unused or unattributed data left out.** `app/data/tangut-parts.json.gz` (a list of characters
  with use counts) is deleted: the counts are recomputed from the descriptions at load.
  `data2/tangut-corpus.json.gz` (21 Tangut texts) would give frequencies for ranking, but nothing in
  the repository records its source or licence, so the site does not read it. The Wikisource texts
  are used for attestation, not yet for ranking.
- **Stroke counts** come from `data2/tangut-strokes.json.gz`, copied to `app/data/` because the app
  reads only from there.
- **No dev server in the screenshots.** `scripts/shoot_app.mjs` drives Chromium against `dist/`,
  answering the site's requests from disk.
- **UI in English only.** The old workshop's message catalogues belong to the IDS editor.

## What is real, stubbed, missing

**Real, against the data:** all five finders; Cangjie prefix search over 11,805 codes with
next-letter counts; reading search over 29,525 readings in eight systems; drawing search over
6,913 glyphs; part search over 6,136 descriptions; the card with every field the records carry;
attestation of 3,350 characters in 5,273 passages from fourteen sources, with 280 facsimile crops; a
picker of eighteen corpus passages, thirteen marked famous, in the text strip and on Transcribe;
frequency-ranked candidates in the finders; the text buffer
with three copy formats; shareable URLs; light and dark; phone layout.

**Rough by nature:** drawing search (figures above); the reading folds are a convenience mapping,
and the *near* tier is a heuristic.

**Missing:** an IME, OCR of manuscript images, a stroke-based handwriting recognizer, localisation
of the interface, corrections to codes the RIME table marks as wrong, and an offline (service
worker) mode.

## Where the repository's documents and code disagreed

- `README.md` linked RIME Tangut Cangjie at `github.com/tulenkius/rime_tangutcjkk`, which does not
  exist; the repository is `github.com/Hulenkius/rime_tangutcjkk` (corrected in the README).
- The brief places `data2/` under `app/data/`; it sits at the repository root.
- The brief describes the attestation file as carrying facsimile boxes; the checked-in file carried
  only line numbers and positions until it was rebuilt.
- `package.json` still exports the old `src/` library and keeps its library `files` list (minus the
  removed nonexistent `docs/` paths); the site imports `createDrawingCapture` from
  `src/core/drawing-capture.js` in `app/ui/Handwriting.svelte` and `app/ui/MiniFinder.svelte`. Its
  `description` and `keywords` now match the site.
- This document called the site's finders “the five finders” while the app has nine; the frame
  section above now names the bar as it is.
- The Sources page was written in English in the component while the message catalogues held the
  same text; the paragraphs now live in the catalogues, as the interface's other strings do.

## Screenshots

`docs/design/<screen>-<desktop|phone>-<light|dark>.png`, at 2× for 1440×900 and 390×844, from
`bun run build:app && bun scripts/shoot_app.mjs`:

- `find`: the landing page; `find-text`: a pasted line, glossed, with the first character's card.
- `cangjie`: `msb` typed, candidates, keyboard with dead keys, palette, card.
- `reading`: `ndzi` across systems.
- `draw`: a seven-stroke sketch and its closest glyphs.
- `parts`: two parts chosen, seven characters, the narrowed palette.
- `codes`: the four blocks' occupancy, the components' use, and the first page of each chart.
- `card`, `card-attested`: the card of 𗋕, and its structure and three attested lines.
- `sources`: the Sources page.
