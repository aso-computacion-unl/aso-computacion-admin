# Design

How the admin, the forum and the event sign-ups look. The rules come from the landing (`DESIGN.md` in the
`aso-computacion-landing` repository); this file says how the system applies them. The tokens live in the `@theme` block
of `app/globals.css`. When this file and the code disagree, fix one of them in the same pull request.

## The idea

"Cielo": white and sky grounds, white sheets without outlines, big friendly words, and one blue thing to do. The same look
serves the public side (`/inscripciones`, `/foro`, `/login`, invitation) and the panel (`/admin`), which is denser. It
follows the clickable prototype of the landing repository (`design/sistema/app/`).

Few words. The reader is `tú`. A title, a field, a button; help only where people get stuck.

## Colour

One colour scheme, without a theme toggle. The tokens are in `app/globals.css`, with their values.

| Role | Job |
| --- | --- |
| `paper`, `wash`, `wash-deep`, `pale` | Grounds: sheets and fields, the sky behind them, its hover, and a quiet tint on a sheet |
| `ink`, `slate` | Text and secondary text. `ink` is also the ground of the panel's rail |
| `blue`, `blue-deep` | The thing to do, links and focus; its hover, and quiet buttons |
| `line`, `edge` | Decorative hairlines; the outline of a control (3:1) |
| `danger`, `warning`, `success` | A state, always beside a word; each has a `-soft` ground |

Components read the roles that follow the ground (`background`, `foreground`, `muted-foreground`, `link`, `card`, `border`,
`input`, `ring`, `action`, `on-action`). `data-ground="blue"` repaints them for everything inside, focus included.

- Coral belongs to the landing, only for the way into the sign-ups or the forum. There is none in this repository's base.
- No gold, no brackets, no terminal voice, no uppercase tracked labels.
- `design-roles.test.ts` computes every text pair (4.5:1) and every control edge (3:1). Add the pair there with the role.
- The old names listed in `app/globals.css` (`mist`, `sky`, `navy`, `tint-*`…) keep a few screens coherent, none of
  them in the panel. No new use: replace them when you touch a screen.

## Type and shape

- Sora for everything (`font-display` is the same face). `font-code` only for what is typed in a terminal or an editor.
- Titles are sentences. Figures that line up in a column take `tabular-nums`.
- Corners: 28 px a sheet, 20 px a card inside it, 14 px a field; buttons, pills and tabs are round.
- What floats (menu, dialog, toast, palette) is a white sheet with a soft shadow. `scrim` is the veil behind a dialog.
- Every target is at least 44 px, with a visible focus. Nothing scrolls sideways at 320 px. With reduced motion the state
  stays and the movement goes.

The marks are the official files of `components/brand/`, never redrawn or recoloured, through `app/_components/brand-mark.tsx`.

## The panel

Its styles are `app/admin/admin.css` (`ad-` prefix), on the roles of `app/globals.css`.

- Six sections: Inicio, Actividades, Novedades, Foro, La página, Ajustes. A rail in ink from 64rem; on a phone a top bar and a
  tab bar with the first ones and «Más». The pages of one section share its `h1` and a strip of links (`AreaHead`).
- The home asks "¿Qué quieres hacer?". Then what is pending, what is coming and the last changes.
- A list is one sheet of rows: what it is, its state, one or two actions with words, the rest as icons with a name.
  Filters are pills with their count; ten rows a page.
- Something new with many answers asks one question at a time, says "Paso 1 de 4" and ends in a review. Editing shows the
  same groups on one page, with the preview beside it.
- Inscritos shows how full each activity is and its people. A UNL event has only name and email: no empty columns.
- What cannot be undone asks first; what can offers «Deshacer» in the toast. Errors stay where they happened.
- Empty, error and not-found pages say what happened in one line and give the way on.
- Foro is one card per reported post, however many reports it has. From 1100 px what was said is at the left, on the amber
  of what waits, and why and the decision at the right; on a phone they stack. Two buttons decide, «Dejar» and «Ocultar»; the
  rest is behind «…». Once decided the card turns pale and says how it ended, who and when. Members are two columns from 1300 px.
- «Deshacer» also answers to Ctrl+Z while its toast is up, and after a decision the focus passes to the next card.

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
| `Input`, `Textarea`, `Select`, `Segmented`, `Switch` | `components/ui/` | Fields, one choice among a few cards, a state that is on or off |
| `AreaHead`, `PageHeader`, `SectionTitle` | `app/admin/_components/` | The one title of a page, its strip, and the titles inside it |
| `ListRow`, `OrderedRow`, `WindowBadge`, `StatusFilter`, `Pager` | `app/admin/_components/` | A list and moving through it |
| `Panel`, `PageFrame`, `FormLayout`, `EditorSplit` | `app/admin/_components/` | A form, and a form with its preview |
| `EmptyState`, `NotFoundState` | `app/admin/_components/`, `app/_components/` | Nothing yet, and nothing here |
| `FormModal`, `useToast` | `app/admin/_components/` | A short form over its list; a short confirmation |
| `SitePill`, `IdentityChip` | `app/_components/` | The bar of the public side, and the account menu everywhere |
| `GoogleButton` | `app/_components/google-button.tsx` | Google's own colours and mark: the one button that is not ours |

## Outside the pages

The browser's chrome is `paper` (`THEME_COLOR` in `src/interface/theme/theme.ts`, repeated by the two manifests in
`public/`). The forum's app icon is the white isotype on blue, the admin's the colour one on white, so the two apps can be
told apart. `public/offline.html` repeats the roles by value, because nothing else can be loaded when it is shown.
