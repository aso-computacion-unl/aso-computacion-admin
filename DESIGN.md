# Design

How the admin, the forum and the event sign-ups look. The rules come from the landing (`DESIGN.md` in the
`aso-computacion-landing` repository); this file says how the system applies them. The tokens live in the `@theme` block
of `app/globals.css`. When this file and the code disagree, fix one of them in the same pull request.

## The idea

The isotype of the ASO is a piece of code: `[ >_ ]`. The brackets hold the active thing: the way in. Around them everything is plain: flat grounds, big words, ruled rows.

- **Public side** (`/inscripciones`, `/foro`, `/login`, invitation, offline page): the landing's voice. Big display titles,
  whole blue bands, one gold thing to do.
- **Panel** (`/admin`): the same faces, colours and corners at working size. Paper to work on, a blue rail, quiet panels.
  Density and speed win over presence: one display title per page and nothing decorative.

## Colour

One colour scheme. There is no theme toggle, and neither the system's preference nor an old stored choice (`aso-theme`)
changes anything. Grounds are flat: no gradient, no glow, no card shadow.

| Role | Value | Job |
| --- | --- | --- |
| `paper` | `#FFFFFF` | The page, fields, everything you read |
| `quiet` | `#F0F3FA` | The tint of a panel, a band or a hover on paper |
| `ink` / `ink-deep` | `#0B2A6F` / `#071D50` | Text; the solid button on light grounds and its hover |
| `slate` | `#4A5A85` | Secondary text |
| `blue` / `blue-deep` | `#1440C8` / `#0F33A6` | The ground of a head, the rail and a band; links and focus on light grounds |
| `gold` | `#F6B418` | Where you act on blue. On paper, only a ground under ink: never text, never an edge |
| `pale` | `#FFE7A3` | What is chosen or announced, quietly; hover of the gold button |
| `line` | `#D5DBEA` | Hairlines and tracks. Decorative: never the only edge of a control |
| `edge` | `#7280A8` | The outline of a control (3:1 on paper and quiet) |
| `mark`, `bracket` | `#062E5F`, `#2BB2E4` | The two brackets. `bracket` is never text (2.4:1 on white) |
| `danger`, `warning`, `success` | `#A61B1B`, `#7A4700`, `#1A6B43` | A state, always beside a word; each has a `-soft` ground |

Components read the roles that follow the ground: `background`, `foreground`, `muted-foreground`, `link`, `card`, `border`,
`input`, `ring`, `action` and `on-action`. `data-ground="blue"` on an element repaints them for everything inside, focus
included: put it on the band and write the children as on paper.

- One gold thing per blue view, and it is the thing to do.
- Red is for errors, danger and what needs a person now. A date that is still to come is not red.
- `design-roles.test.ts` computes every text and ground pair (4.5:1) and every control edge (3:1). Add the pair there when
  you add a role.

### Old names

They keep the screens that have not been redesigned coherent. No new use: replace them when you touch a screen, and delete
the line from `app/globals.css` when its last use goes.

| Old | Now | Old | Now |
| --- | --- | --- | --- |
| `navy` | `paper` | `tint-red` / `on-tint-red` | `danger-soft` / `danger` |
| `navy-deep` | `line` | `tint-blue` / `on-tint-blue` | `pale` / `ink` |
| `navy-lift` | `quiet` | `tint-navy` / `on-tint-navy` | `line` / `ink` |
| `sky` / `sky-bright` | `link` (`blue`) / `blue-deep` | `success-tint` | `success-soft` |
| `mist` | `muted-foreground` (`slate`) | `deep` / `deep-lift` | `blue` / `blue-deep` |
| `signal` / `signal-press` | `danger` / `danger-deep` | `paper-ring` | `line` |
| `error` / `ok` | `danger` / `success` | `dash` | `edge` |
| `font-mono` | nothing (text), `tabular-nums` (figures), `font-code` (code) | | |

## Type

| Face | Utility | For |
| --- | --- | --- |
| Alfa Slab One | `font-display` | The title of a page and its big dates. Never running text, never under 24 px |
| Schibsted Grotesk (variable) | `font-sans` | Everything else, 500 to 800 |
| The reader's own monospaced face | `font-code` | Only what is typed in a terminal or an editor |

- Alfa Slab One has one weight. `font-display` sets it and forbids a synthetic bold; do not add a weight or a width to it.
- Titles are sentences, not capitals. Below 24 px a title is `font-sans` in bold.
- Figures that line up in a column take `tabular-nums`. Text with punctuation does not: it opens gaps in an email or a date.

## Shape

- 4 px corners on what you can press, square on everything else. A round shape is only for a radio, a switch, an avatar or
  a dot.
- What floats (menu, dialog, toast, palette) is paper with a 2 px ink edge, without a shadow. `scrim` is the veil behind a
  dialog.
- Every target is at least 44 px. Focus is a 3 px outline in `ring`, 3 px away; inside a strip that clips, 2 px inwards.
- Motion shows a change of state, with `ease-out`. With reduced motion the state stays and the movement goes.

## The brackets

`Brackets` (`components/brand/brackets.tsx`) opens the two brackets of the isotype around its children.

- One pair per page, around the active thing. If the page reads the same without them, it goes without them.
- They never stretch, turn or cross a word: they slide apart as the content grows.
- They are hidden from assistive technology, so what they say must also be in the text.
- Today they hold the login. The sign-ups do not use them.

The marks are the official files of `components/brand/`, never redrawn or recoloured, through `BrandLogo` and
`BrandIsotype` (`app/_components/brand-mark.tsx`); `onBlue` takes the white isotype.

## The sign-ups

`/inscripciones` works like getting a ticket, and follows the clickable prototype of the landing repository
(`design/sistema/app/`). Its styles are `app/inscripciones/inscripciones.css`, on the roles of `app/globals.css`.

- Sky ground (`wash`), white sheets without outlines, one solid blue thing to do. The event's page is on paper with its
  ticket office on sky. A ticket is a photo, a big date and a stub on `data-ground="blue"` with the two bites cut out.
- The list is the landing's: date, name, day and seats, way in. The photo of the row under the pointer stands beside it from
  1101 px up. What is full or closed goes last, in small rows.
- One `h1` says what the page is: "¿A cuál vienes?", "Hola, María.", the event, "Ya tienes tu entrada.".
- Words: `actividad`, `entrada`, `cupo`; the person is `tú`. "Conseguir entrada" is the way in everywhere.
- A ticket just got slides in and takes the focus; with reduced motion it is simply there.

## The forum

`/foro` reads like Reddit and follows the same prototype. Its styles are `app/foro/forum.css`, on the roles of
`app/globals.css`.

- Three columns on sky: the categories, what is being read, more to read. The one in the middle takes the width there is
  (`--site-width` grows to 112.5rem here, bar included). Under 1180 px the third goes below; under 768 px the categories are
  a strip that starts at the current one.
- A post is a white card without an outline: who, the title, how it starts, then its pills. «Me sirvió» is the arrow, blue when
  it is yours. The best answer stands on `success-soft` and says so. What the moderation hid is one line on `pale`.
- The reply box is under the question, one line until it is used. Reports and edits open under the buttons of their post.
- Little is explained: a title, a field, a button. The person is `tú` and what they write is a `pregunta`.
- A visitor sees "¿Con qué vienes?", Google's button and three answers. No coral here: they are already at the door.
- A phone has a bottom bar with the thing to do in blue: «Preguntar», or «Responder» in a conversation.

## Primitives

| Piece | Where | Use it for |
| --- | --- | --- |
| `Button` | `components/ui/button.tsx` | `primary` the thing to do, `line` the other way out, `quiet` a tool, `danger` what cannot be undone |
| `Input`, `Textarea`, `Select` | `components/ui/` | Every field; they share `field-styles.ts`. An error adds a message with an icon |
| `Segmented` | `components/ui/segmented.tsx` | One choice among two to five short options |
| `Switch` | `components/ui/switch.tsx` | A state that is on or off |
| `AreaTabs`, `StatusFilter`, `Pager` | `app/admin/_components/` | Moving between lists, filtering one, and its pages |
| `SectionTitle`, `PageHeader` | `app/admin/_components/` | The one title of a page, and the titles inside it |
| `ListRow`, `Stamp`, `WindowBadge` | `app/admin/_components/` | A row of a list, its date, and its publication state |
| `EmptyState`, `NotFoundState` | `app/admin/_components/`, `app/_components/` | Nothing yet, and nothing here: always with the way forward |
| `FormModal`, `useToast` | `app/admin/_components/` | A short form over its list; a short confirmation. Errors stay where they happened |
| `SitePill`, `AppTopBar`, `IdentityChip` | `app/_components/` | The bar of the public side, the phone bar of the panel, and the account menu |
| `GoogleButton` | `app/_components/google-button.tsx` | Google's own colours and mark: the one button that is not ours |

## Outside the pages

The browser's chrome is `blue` (`THEME_COLOR` in `src/interface/theme/theme.ts`, repeated by the two manifests in
`public/`). The forum's app icon is the white isotype on blue, the admin's the colour one on white, so the two apps can be
told apart. `public/offline.html` repeats the roles by value, because nothing else can be loaded when it is shown.
