# User journeys: forum and registrations

**Status: decided (2026-11-09).** Written from the code on `feat/qa-flujos` (registrations include the email confirmation of PRs #99-#103). Each journey says what the person does and sees today. Where the product owner decided a change, the journey links its decision (`D#`, at the end); the decision row is the specification until the journey is rewritten. This file is the specification the e2e tests (`e2e/`) check against.

Conventions:

- **Actor**: visitor (no session), student (forum member, `@unl.edu.ec` Google account), external person (open form), editor, admin.
- UI copy is quoted verbatim in Spanish, the language of the site.
- Each journey keeps a stable id (`F#` forum, `R#` registrations) so tests can name the journey they cover.

## Forum

### F1. A visitor opens the forum

- **Actor**: visitor. **Entry**: `/foro`.
- **Sees**: "¿Con qué vienes?", the button "Entrar con Google", "Solo cuentas @unl.edu.ec.", the link to the privacy policy and three answers ("No entiendo un tema.", "Busco equipo.", "Tengo una idea."), each the same way in. No forum content, no categories, no counts. The top bar has only the brand and the site's links.
- **A suspended member** (the browser still holds the cookie of that member's session, which the suspension closed): instead of the gate, the notice "Tu cuenta del foro está suspendida." with "Si crees que es un error, habla con la directiva de la ASO.", the button "Entrar con otra cuenta" and the link "Ver inscripciones" (D1). No forum content, no name, no way to act: the notice only changes the words. Only the holder of that member's own signed cookie sees it; a visitor, an expired or foreign cookie, an admin session and an active member see the gate or the forum as before, so nothing can be learned about an account from outside. Any page of the forum ends here for that member (`/foro/hilo/<id>` → `/foro?next=…` → the notice).
- **After a failed sign-in** (`/foro?error=<code>`): an alert above the button, which becomes "Entrar de nuevo con Google".

| Code | Message |
| --- | --- |
| `unavailable` | "El acceso al foro no está disponible ahora. Inténtalo más tarde." |
| `failed` | "No se pudo completar el acceso con Google. Inténtalo de nuevo." |
| `denied` | "Solo pueden entrar estudiantes con su cuenta institucional verificada." |
| `suspended` | "Tu cuenta del foro está suspendida. Para resolverlo, escribe a la directiva de ASO." (D1; only after Google proved the account is theirs) |
| `verification` | "No pudimos verificar tu cuenta con Google en este momento. Inténtalo de nuevo en unos minutos." |

- An unknown `error` or a foreign `next` is ignored.

### F2. A visitor follows a deep link

- **Entry**: `/foro/hilo/<id>`, `/foro/c/<slug>`, `/foro/c/<slug>/nuevo`. (`/foro/eventos` is no longer a forum page: it redirects out, R3.)
- **Expected**: redirect to `/foro?next=<path>`; after signing in the student lands on the page they asked for.
- `next` is kept only for `/foro…`, `/inscripciones` (the list, whose header offers the sign-in) and `/inscripciones/<slug>`; anything else ends at `/foro`.
- **A sign-in that began on an event's page** (`next=/inscripciones/<slug>`, R2) also *fails* back to that page, with `?error=<code>` and told in registration words (D5, D8): the forum landing never shows a registration student a forum screen. A suspended account gets the generic `denied` there; the suspension code is for the forum landing only.

### F3. A student signs in with Google

- **Entry**: "Entrar con Google" → `/foro/auth/google/start` → Google → `/foro/auth/google/callback`.
- **First time**: the account is created (active, display name from Google) with a 30-day session.
- **Expected**: `forum_sid` cookie set, redirect to `next` or `/foro`. A previous session in the same browser is revoked.
- **Refused** (→ F1 with `denied`): login switched off, email not verified, domain not `@unl.edu.ec` or `hd` claim missing, no Google `sub`, email tied to another Google identity. A suspended member is refused with `suspended` (→ F1, D1), apart from these; no session is opened.
- **Failures** (→ F1): config missing or unexpected error → `unavailable`; Google error, missing/mismatched state cookie → `failed`; Google down → `verification`.

### F4. A student browses threads

- **Entry**: `/foro`, with `?estado=populares|sin-responder|resueltos`, `?categoria=<slug>`, `?q=<text>`, `?pagina=N` (8 per page).
- **Sees**: the categories («Todo» first), the search, four tabs and the questions, each with its author, its category, how it starts, its «Me sirvió», its answers and «Resuelta» or «Cerrada». Beside the list, up to four questions of others that nobody answered. The tabs: «Nuevas» (newest first; what any unknown `estado` shows), «Populares» (most «Me sirvió», then most replies), «Sin responder» (no visible reply and not closed) and «Resueltas» (with a best answer). The forum is only the forum: no registrations page and no "Eventos" group (D8); only the account menu links to the member's own.
- **On a phone** (narrower than 768 px, or 500 px high or less) a signed-in student has a bottom bar on every forum page: «Inicio» (back to the list), «Buscar», «Preguntar» (F6; «Responder» in a thread that takes replies, F7) and «Cuenta» (F9). The header is then only the brand and the two sections, and the categories are a strip that scrolls sideways and starts at the current one. The bar slides away while a field has the focus. If the categories cannot be read, or there are none, it has no «Preguntar». Wider screens have no bar; a visitor or a suspended member never has it.
- **Search** (`?q=`): the field «Buscar en el foro» over the tabs, a plain GET form that works without scripts; «/» puts the caret in it, and so does «Buscar» of a phone's bottom bar. On the other pages of the forum that tab opens a field at the top of the screen that searches every question; Escape, a tap outside or tabbing away closes it. It finds the text as written (the whole phrase, any case, accents count) in a question's title, its body or a visible reply; hidden threads and replies never match nor count. It combines with the tab and the category, which keep it when they change; a new search starts at page 1. Up to 80 characters; under 2 it is ignored. The list says «3 preguntas para «punteros»» with «Quitar búsqueda».
- **Search with no match**: "Nadie lo ha preguntado todavía." (under «Sin responder» or «Resueltas», "Aquí no hay ninguna así.") with «Preguntar esto», which opens F6 with the search as its title, and «Buscar en todo el foro» inside a category or a tab.
- **Empty states**: "El foro todavía no tiene categorías." / "La directiva las va a crear. Vuelve pronto."; "Aquí todavía no hay preguntas."; "No queda ninguna sin responder."; "Todavía no hay preguntas resueltas."; the last three with «Preguntar».
- **Edges**: a page past the end shows the last page; unknown category → 404; `/foro/c/<slug>` → `/foro?categoria=<slug>` keeping filters; `/foro/<anything else>` → 404 inside the forum; a render error → "Algo salió mal." with "Reintentar" and "Volver al foro".

### F5. A student reads a thread

- **Entry**: `/foro/hilo/<id>`.
- **Sees**: the question with its state («Resuelta», «Cerrada», or nothing), the reply box, the best answer first and marked «Mejor respuesta», then the other replies oldest first. Of more than ten, the first three and the last three show and «Ver N respuestas más» unfolds the rest. On each reply: «Me sirvió»; «Reportar» on other people's posts; «Mejor respuesta» for the thread author while the thread is not locked. Beside it, up to four more questions of the category.
- **Locked thread**: no reply form; "Conversación cerrada."
- **Hidden reply** (D4): it keeps its place in the order as a card that says "Respuesta oculta por la moderación", with no text, author, time, reactions, «Me sirvió», «Reportar» or best-answer button. The server builds it from the id alone, so the hidden text, its author and its reactions never reach the browser (neither the markup nor the component props). The count "N respuestas" is of the replies that can be read. Hiding a reply also clears it as the thread's best answer; should the thread still point at a hidden reply, the placeholder stays in its own place, unmarked.
- **Edges**: hidden or unknown thread → 404.

### F6. A student opens a thread

- **Entry**: `/foro/c/<slug>/nuevo`, from «Preguntar» (in the bottom bar on a phone): the category of the list, or the first one. The form can change it. `?titulo=` starts the title (a search with no match).
- **Steps**: category, title (≤ 120), Markdown body (≤ 10 000) with «Vista previa», publish. While the title is written, up to three questions whose title shares words with it show under it ("Ya preguntaron algo parecido"); without an answer, nothing shows and nothing is blocked.
- **Expected**: lands on `/foro/hilo/<id>` with the new thread.
- **A draft** (D5): title, text and category are also kept in this tab's `sessionStorage` while typing (one draft per address), given back when the form opens again (after signing in, the sign-in returns to `/foro/c/<slug>/nuevo`), and forgotten once the thread is published, on «Cerrar sesión» (even if the sign-out call fails) and when the tab closes. It is tied to the member who typed it: on a shared machine another student who signs in in the same tab finds the form empty, and the draft is dropped, not kept for the first member.
- **Errors** (each with a "Volver al foro" link):

| Case | Message |
| --- | --- |
| Title empty or too long | "El título es obligatorio y admite hasta 120 caracteres." |
| Body empty or too long | "El texto es obligatorio y admite hasta 10000 caracteres en una pregunta y 5000 en una respuesta." |
| Posting too fast (3 per minute, 30 per hour, threads and replies together) | "Estás publicando muy rápido: el límite es de 3 publicaciones por minuto. Puedes volver a intentarlo en 1 minuto." or "…de 30 publicaciones por hora. Puedes volver a intentarlo en 50 minutos." (D3: names the limit that tripped; the wait is the time really left until the oldest post inside that window leaves it, not the whole window; if both limits are exceeded, the one with the longer wait is named; in whole minutes, rounded up: "1 minuto" / "N minutos") |
| Session gone | "Inicia sesión para participar en el foro." with the link "Iniciar sesión" (to `/foro?next=<this page>`) instead of "Volver al foro"; what was typed stays (D5) |
| Suspended | "Tu cuenta no puede participar en el foro." |
| Unknown category | "No se encontró la publicación." |
| Unexpected | "Ocurrió un error inesperado. Inténtalo de nuevo." |

### F7. A student replies

- **Entry**: the reply box under the question, one line until it is used; on a phone, «Responder» in the bottom bar leads to it and puts the caret in it. A locked thread has neither, and the bar keeps «Preguntar».
- **Steps**: body (≤ 5 000), publish.
- **Expected**: the box clears, "Respuesta publicada." and the reply appears.
- **Errors**: as F6 (the throttle message, and the session-gone message with "Iniciar sesión" back to `/foro/hilo/<id>`), plus a locked thread (also if it is locked while writing): "Esta conversación está cerrada: no admite respuestas ni cambios."
- **A draft** (D5): the reply is kept like F6's, one draft per thread, tied to the member who typed it (another member on the same machine finds the box empty); the box comes back with its text after signing in as the same member, and clears for good once the reply is published.

### F8. A student reacts, edits their own posts, picks the best answer, reports

- **«Me sirvió»**: on the opening post and on every reply (D2); toggles at once and reverts if the server refuses. Works on locked threads.
- **Edit own posts (D2)**: «Editar» under the student's own thread (title and text) and own replies opens the text in place, with «Guardar cambios» and «Cancelar». Saving refreshes the thread, and the post then reads "editado <time>". Same limits as posting (title ≤ 120, thread ≤ 10000, reply ≤ 5000); saving the same text is not an edit (no "editado", a best answer keeps its mark); editing the best answer clears the mark. Not offered on a locked thread, on a hidden post or on someone else's post, and the server refuses all three without changing anything.
- **Best answer**: only the thread author; marking it solves the thread; doing it again ("Quitar mejor respuesta") reopens it. Others get "Solo quien hizo la pregunta puede elegir la mejor respuesta."
- **Report**: a reason (Spam o publicidad, Contenido ofensivo o acoso, Fuera de tema, Información falsa o engañosa, Otro motivo) and an optional note (≤ 400). Success: "Reporte enviado. La moderación lo va a revisar." A second report of the same post while the first is open: "Ya lo reportaste. La moderación lo está revisando."

### F9. A student signs out

- **Entry**: «Cerrar sesión» in the identity chip ("Estudiante UNL"), in the header; on a phone, in «Cuenta» of the bottom bar, with Inicio, Inscripciones and «Instalar la app». Both menus also lead to «Mis entradas» (`/inscripciones`) and «Cambiar de cuenta» (the Google sign-in, which asks for the account).
- **Expected**: session revoked, cookie cleared, back at the F1 gate. Works even when the session had already expired.

### F10. A student is suspended while signed in

- **Expected** (D1): the next page shows the suspension notice of F1 ("Tu cuenta del foro está suspendida.") instead of the sign-in gate, and the member still gets no forum content: the guard keeps refusing the session, so no read or action succeeds. Actions in flight answer "Inicia sesión para participar en el foro." (with the same way back to the page, F6/F7). Signing in again with the same Google account ends at `/foro?error=suspended`; the member can enter with another account from the notice. A moderator's «Reactivar» brings the member back at their next sign-in.

### F11. A moderator works the report queue

- **Actor**: editor or admin. **Entry**: `/admin/foro/reportes`.
- **Sees**: the section's tabs (Por revisar with its count, Revisados, Miembros and, for an admin, Categorías). One card per reported post, the one that has waited longest first, 20 per page: author, category, what was written («Ver todo» unfolds a long one), and every open report on it with its reason and reporter ("2 reportes").
- **Actions**: «Dejar» (dismisses the reports) and «Ocultar» (hides the post and resolves them, in one step). Behind «…»: Cerrar / Reabrir conversación, Suspender a … (asks first) / Reactivar a …, Resolver sin ocultar, Nota para el equipo (≤ 500, saved with the decision: "La nota admite hasta 500 caracteres."), Ver en el foro (new tab, needs a student account). A decision closes the reports that were on the card: one filed meanwhile stays open.
- **Undo**: the toast of a decision, a lock or a suspension offers «Deshacer» (also Ctrl+Z). It puts everything back only while it is as this same person left it, and a hidden post stays hidden once anyone decided on it again: "Ya cambió desde entonces. No se deshizo nada." otherwise. A best answer comes back if none was chosen since; a reporter who reported again is already in the queue; a suspended member has to sign in again. It writes its own audit entries. Showing a post, reopening a conversation and reactivating an account have no undo: once done, nothing records whose step it was.
- **Revisados**: one card per decision, newest first: how it ended (Oculta, Se quedó, Resuelto), who decided and when ("Acceso de emergencia", "Usuario eliminado"), the note, and «Mostrar» or «Reabrir» while the post is hidden or the conversation closed.
- **Expected**: each change is applied and audited, one entry per report; suspending ends the member's sessions.
- **Concurrency**: "Sin cambios: otra persona ya lo había hecho." (nothing audited); "Otra persona ya cerró este reporte." (the post is not hidden either); "Reporte resuelto. Ya estaba oculta"; "No se encontró la publicación, el reporte o la cuenta. Puede que ya no exista."
- **Empty**: "Todo al día." / "Nada revisado todavía."
- **Members list** (`/admin/foro/miembros`, same roles): every member newest first, 20 per page, in two columns on a wide screen, with display name, email and how much they wrote, or «Suspendido». A search by name or email (`?q=`, ignores case; shareable URL) and the "Todos / Suspendidos" filter (`?estado=suspendidos`), with their counts, combine; «Quitar búsqueda» clears it. A suspended member has «Reactivar», the same action as on a report card (same rules, same audit entry `forum.member.reactivate`, "… puede entrar otra vez" / "Sin cambios: otra persona ya lo había hecho."). Nothing else: suspending stays on the report card, and there is no delete or ban.
- **Members empty states**: "Todavía no hay miembros. Aparecen al entrar al foro."; "Nadie está suspendido."; "Nadie con «texto»." with «Quitar la búsqueda».

### F12. An admin manages categories

- **Actor**: admin only (an editor is sent home). **Entry**: `/admin/foro/categorias`.
- **Steps**: list with how many questions each holds, create (goes last), edit (blank slug or description keeps the current value), both in a dialog over the list, delete (offered for an empty one, asks first, no undo).
- Form errors and delete rules: see "F12 categories" at the end of [Decisions](#decisions).

## Registrations

A published event has one registration mode: `none`, `unl` (students, with their UNL Google account, which is the forum's sign-in under the hood) or `open` (anyone, email confirmed). Registrations are a section of their own, apart from the forum (D8): a public list at `/inscripciones` and one page per event at `/inscripciones/<slug>`, both under the same top bar ("Inscripciones", whose brand leads to the list; no "Foro" anywhere). Unknown, unpublished or trashed events → 404. No screen of this section speaks of the forum; the list ends with one link to it, "Proponer una actividad".

### R1. Someone opens an event without registration

- **Mode**: `none`. **Sees**: under the registrations' bar, the ticket, "Solo llega." / "Entrada libre: esta actividad no pide inscripción.", and the `.ics` ("Agregar a mi calendario") only when the event has an exact day that has not passed.

### R2. A student registers for a UNL event

- **Mode**: `unl`. **Entry**: `/inscripciones/<slug>` (from the list, R3, or a shared link).
- **Signed out**: what one gets ("1 entrada", "Gratis", the seats, the deadline) and "Continuar con Google", "Con tu correo @unl.edu.ec." (→ F3 with `next=/inscripciones/<slug>`, back to the page). After a failed sign-in the page shows the reason above the button, in registration words ("El acceso no está disponible ahora…", "No se pudo completar el acceso con Google…", "Esa cuenta no puede entrar. Usa tu correo institucional @unl.edu.ec.", "No pudimos verificar tu cuenta con Google…"), and the button reads "Intentar de nuevo".
- **Google login not configured** (S8): instead of the sign-in, "La inscripción con cuenta UNL no está disponible en este momento. Inténtalo de nuevo más tarde." (a full or closed event still says so first; someone already signed in can still reserve).
- **Signed in**: "Conseguir entrada" and "A nombre de <nombre>, <correo>", with "Cambiar" (another account). No form: name and email come from the forum account, and nothing else is stored or shown (no career, no cycle). The seat is taken at once.
- **Expected**: the ticket takes the place of the page, "Ya tienes tu entrada.", with the person's name and the `.ics`, a line on whether a reminder will be emailed and, until registration closes, «Ya no puedo ir» (R11, D7). A signed-in member who registered with the open form sees the same.
- **Errors**:

| Case | Message |
| --- | --- |
| Already registered | "Ya tienes tu entrada para esta actividad." |
| Full | "Ya no quedan cupos para esta actividad." |
| Closed (checked before full) | "Las inscripciones de esta actividad ya cerraron." |
| Mode changed meanwhile | "Esta actividad no admite inscripción con cuenta UNL." |
| Event gone | "No encontramos esa actividad." |
| Session expired (D5) | "Tu sesión terminó. Entra de nuevo con tu cuenta @unl.edu.ec para conseguir tu entrada." and, where the login works, an "Entrar con Google" button that returns to this same event page |
| Account not allowed or suspended (D5) | "Tu cuenta no puede conseguir entradas. Usa tu cuenta institucional @unl.edu.ec." |
| Unexpected | "Ocurrió un error inesperado. Intente nuevamente." |

- A full or closed event says "Entradas agotadas." or "Las inscripciones cerraron." instead of the button, before anyone tries, with a way to the other activities.

### R3. Someone finds the events they can register for

- **Entry**: `/inscripciones`, public: no sign-in needed (D8). The landing and the old forum address link to it.
- **Sees**: "¿A cuál vienes?" and one row per upcoming event, UNL and open form alike, and the dated ones that take no registration: the date, the name, the day and hour, the live seats ("Quedan N cupos", "Queda 1 cupo", "Sin límite de cupos", "Entrada libre") and the way in ("Conseguir entrada", or "Ver detalles" for free entry). The whole row leads to `/inscripciones/<slug>`.
- **Order**: soonest first, events without a date last, the title breaking ties. Then, apart, "Entradas agotadas o cerradas": the upcoming ones that are full ("Se llenó") or closed by their deadline ("Inscripciones cerradas").
- **Signed in**: "Hola, <nombre>." and that person's own active registrations first: the nearest as a large ticket ("Faltan N días", the `.ics`, "Ver mi entrada"), the rest under "También tienes"; those events leave the list below ("¿A cuál más vienes?"), and the ones already over close the page under "Anteriores" until R7 deletes them. The person is the one of the verified session, never a parameter.
- **Left out**: events that are over, drafts, scheduled or withdrawn, and the undated ones that take no registration.
- **Empty**: "No hay inscripciones abiertas.".
- A failed read is an error page, not an empty list: an empty one would say nothing is open when it could not be read.
- `/foro/eventos` → 308 to `/inscripciones` (the query string is kept); `/foro/eventos/<slug>` → 308 to `/inscripciones/<slug>`.

### R4. An external person registers with the open form

- **Mode**: `open`. **Entry**: `/inscripciones/<slug>`, no session.
- **Steps**: name, email, institution, career (optional), semester 1-12 (optional), Turnstile when configured, send.
- **Expected**: "Revisa tu correo.": the registration is **pending** and takes no seat; the email link is valid 48 h and is the only one that works (D9); mentions the spam folder. The email carries a second link, for cancelling the registration later (R11, D7).
- **Checked in the browser before sending**: "Escribe tu nombre.", "Escribe tu correo.", "Escribe tu institución.", "Revisa tu correo: no parece una dirección válida.", plus length and invalid-character messages.
- **Server answers**:

| Case | Answer | Message |
| --- | --- | --- |
| 6th attempt in 10 min from the same client | 429 | "Hiciste varios intentos seguidos. Vuelve a intentarlo en N minutos." |
| Turnstile failed | 400 `captcha` | "No pudimos comprobar que eres una persona. Completa la verificación e inténtalo de nuevo." |
| Turnstile unavailable or misconfigured | 503 `unavailable` | "La inscripción no está disponible en este momento. Inténtalo de nuevo en unos minutos." |
| Invalid field | 400 `validation` | under the field |
| Mail not configured or provider down | 503 `email_unavailable` | "No pudimos enviarte el correo de confirmación en este momento. Inténtalo de nuevo en unos minutos." |
| Daily mail budget used up | 503 `email_budget` | "Hoy ya enviamos todos los correos de confirmación que podemos. Inténtalo de nuevo mañana." Confirmations may use the whole day's cap; the recordatorios stop at 70 % of it, so this only happens once the whole cap is spent (D12) |
| Event gone or no longer open | 404 | "Esta actividad ya no recibe inscripciones." |
| Closed / full | 409 | the form is replaced by the reason |
| Email already confirmed | 409 `duplicate` | "Este correo ya tiene una entrada para esta actividad. No necesitas hacer nada más." (D10) |
| Email still pending | 201 | same pending row, new 48 h window and a new link; **the link of the earlier email stops working** and answers "Este enlace no sirve" (D9) |
| Network failure | — | "No pudimos enviar tu inscripción. Revisa tu conexión e inténtalo de nuevo." |

### R5. The external person confirms the email

- **Entry**: the link `/inscripciones/<slug>/confirmar?token=…`.
- **Sees**: "Un último clic.", the event with its day and place, and "Confirmar mi entrada". Opening the link never confirms by itself (mail scanners open links).
- **Expected after the click**: "Ya tienes tu entrada.", the ticket and the `.ics`; the seat is taken now. The ticket names nobody here: the link names a registration, not a person.

| Case | Message |
| --- | --- |
| Already confirmed | "Ya tenías tu entrada" |
| Full at confirmation time (stays pending) | "Entradas agotadas" |
| Closed at confirmation time (stays pending) | "Las inscripciones cerraron" |
| Link or row older than 48 h | "Este enlace venció" |
| Bad, foreign or unknown token, or the link of an earlier attempt (the same email registered again, D9) | "Este enlace no sirve" (a confirmed registration's old link answers it too; only the newest link says "Ya tenías tu entrada") |
| Event no longer open (mode changed, unpublished or trashed) | "Esta actividad ya no recibe inscripciones", with a link to the list and no button (D11); a bad token on a public event still says "Este enlace no sirve", and an unknown event with a bad token stays a 404 |
| Too many attempts | "Demasiados intentos. Espera N minutos..." |
| Service unavailable | "No pudimos confirmar tu entrada. El servicio no está disponible…" with retry |
| Network failure | "Revisa tu conexión e inténtalo de nuevo." |

- An unconfirmed registration is deleted after 48 h (R7).

### R6. Registered people get a reminder

- **Actor**: the daily cron. **When**: events with an exact day 1 to 3 days ahead (Ecuador time), mode `unl` or `open`.
- **Expected**: one email per confirmed person, nearest events first, never twice. A failed send is retried the next day. Stops early on budget, time, 3 provider failures in a row, or missing configuration.
- **Budget (D12)**: reminders use at most 70 % of the day's mail cap (`REMINDER_SHARE_OF_DAILY_MAIL`, rounded down: 280 of 400). Mail already sent that day, confirmations included, counts against that share, so the cron can never spend the last 30 %, which stays for confirmation emails; confirmations may still use whatever is left of the whole cap. What does not fit goes out the next day (`stoppedBy: "budget"`).
- Each reminder carries the link that cancels that person's registration (R11, D7), signed for them alone. Without a usable `REGISTRATION_CONFIRM_SECRET` the reminder still goes out, saying there is nothing to do.
- People who register less than a day before get no reminder (D13).

### R7. Old registration data is deleted

- **Actor**: the daily cron.
- **Expected**: registrations are deleted 90 days after the event's last day; pending ones after 48 h; events without a date are never purged. Each run that deletes something writes an `event.registration_purge` audit entry with the count only.

### R8. An admin sets up registration on an event

- **Entry**: Actividades, Inscritos (`/admin/registrations`), «Crear con inscripción» (also on the empty panel) asks four questions and creates a **new** event with its registration (event-kinds S3, S4): the fields of any activity plus "Solo estudiantes UNL" / "Cualquier persona", "Cupos" (1-5000, empty = no limit), "Hasta cuándo se inscriben" (Ecuador time, empty = when the day passes); it always takes registrations and no existing event is picked. Saving shows the new event selected in the panel with "Actividad creada.". The same event can also be created from Actividades by answering «Sí, con entrada». One with «No, entrada libre» never offers a registration.
- **Changing it**: the selected event's «Cambiar cupos y cierre» (`/admin/registrations/<id>/edit`) shows the same read-only event and the settings prefilled; "Guardar cambios" stores them ("Cambios guardados."). There is no way to turn registration off: the kind is fixed when the event is created (event-kinds S2, S6), and a registration only closes (by its deadline or its seats). No autosave. An event without registration is never opened from here: its edit address returns to the panel. This is the only place to change a registration: the event's edit form has no registration section and saving an event never changes it. The event's edit page shows it read-only under «¿Hay que inscribirse?» («Sí, 40 cupos. Cualquier persona.» or «No, entrada libre.») with «Cambiar cupos y cierre»; an announcement shows no registration link.
- **Where people register**: both modes on `/inscripciones/<slug>`, which is also listed at `/inscripciones` (R3) while it is open; the admin copies that link from R9.
- **Errors**: "Elige una forma de inscripción de la lista.", "Indica un número entero de 1 a 5000.", "Indica una fecha y hora válidas."
- **Dates (S4)**: opening or changing the registration of an event whose day has passed in Ecuador is refused: "El evento ya pasó: su inscripción ya no se puede cambiar." A deadline after the event's day is refused, also when the event's date is moved before a stored one: "El cierre de la inscripción no puede ser posterior al día del evento." Both are shown with the other errors of the same save. Saving other fields of a past event with its registration unchanged still works.
- **People already registered (D14)**: changing the mode, or setting seats below the number of confirmed registrations (a lowering: lifting the limit or keeping seats that were already below it asks nothing), asks before saving: "Ya tiene N inscritos." plus what happens (the mode: the registered keep their seat and sign up the other way from now on, or, switching registration off, they are kept but the event leaves the registrations list and they get no reminder; the seats: nobody loses a seat, the event is just full). "Guardar el cambio" saves it, "Seguir editando" stores nothing. Only confirmed registrations are counted; a pending one holds no seat. The server refuses a save of such a change that does not carry the confirmation (`confirmRegistrationChange`), with the same words and nothing stored, so a form opened before those people confirmed shows that message instead of saving.

### R9. Staff see, delete and export registrations

- **Actor**: editor and admin see; only admin deletes and exports. **Entry**: `/admin/registrations?evento=<id>` (`/admin/events/<id>/registrations` redirects there).
- **Sees**: «Crear con inscripción» (R8), «Lo que viene» and «Ya pasaron» on the left, the registrants table on the right with «Cambiar cupos y cierre» (R8) and «Editar actividad»; empty: "Ninguna actividad pide inscripción todavía." with the way to create one. A UNL event has only name and email, so its table has no career or cycle.
- **Delete**: "Se borrarán los datos de X y se liberará su cupo." / "Esta acción no se puede deshacer." Audited without the name.
- **«Descargar la lista»** (CSV): spreadsheet-safe, audited with the count only. Editor → 403.
- **Empty states per event**: no registration, not published, and UNL or open: the copyable link `/inscripciones/<slug>` with "Copiar el enlace" (D15; without `AUTH_URL` it shows the path and names the missing setting). The open-form text no longer points to the landing card.

### R10. The landing shows live seats

- `GET /api/public/events/seats`: public, no personal data; `closed` wins over `full`.

### R11. A registered person cancels (D7)

- **Actor**: anyone registered, pending or confirmed. **Two ways in**, one rule: the registration is **deleted** (its data goes) and the seat is free at once.
- **By the email link** (open form; also the reminders, UNL registrants included): the confirmation email and every reminder carry `/inscripciones/<slug>/cancelar?token=…`, valid one year, signed for that registration alone. Opening it never cancels (mail scanners open links): the page names the event and asks "¿Ya no puedes venir?", with «Sí, cancelar mi entrada» and «No, conservarla». After the click: "Tu entrada quedó cancelada" ("Borramos tus datos de esta actividad…") with a link back to the event.
- **From the event page, as a signed-in UNL student** (R2): «Ya no puedo ir», under the ticket, asks first ("Tu entrada queda libre para otra persona y borramos tus datos de esta actividad…", «Sí, cancelar mi entrada» / «No, conservarla»). Confirming shows the ticket office again, saying "Tu entrada quedó cancelada.", with «Conseguir entrada» and the seat free. The registration deleted is the one of the signed-in member's own institutional address, never one named by the caller; a member who is not registered hears "No tienes una entrada para esta actividad.".
- **Audit**: each cancellation that deletes a registration, by either way, leaves one entry in `/admin/registro` (`event.registration_cancel`, entity «Evento», by «Sistema»): «Inscripción cancelada por la persona (enlace del correo)» or «(página del evento)», with the event and the time and **no personal data** (no name, email, phone, career or registration id), like the admin's delete (R9). The person's data is still deleted. A refusal or an already cancelled registration writes no entry.
- **When it is refused** (every refusal leaves the rows and the seats as they were):

| Case | Message |
| --- | --- |
| Already cancelled (link used twice, or the row is gone) | "Esta entrada ya estaba cancelada" · "No necesitas hacer nada más." |
| Registration closed (deadline or event day passed) | "Las inscripciones ya cerraron" · "…escribe a la directiva de ASO." The page shows this instead of the button; the event page shows the same note instead of «Ya no puedo ir» |
| Link older than a year | "Este enlace venció" · "…escribe a la directiva de ASO." |
| Tampered, forged, a confirmation link, or another event's | "Este enlace no sirve" |
| Event unpublished or trashed | "Esta actividad ya no está disponible" (a bad token on an unknown event stays a 404) |
| Too many attempts / service unavailable / network failure | the same retry messages as the confirm page |
| UNL session expired | "Tu sesión terminó. Entra de nuevo con tu cuenta @unl.edu.ec para cancelar tu entrada." |
| UNL account not allowed or suspended | "Tu cuenta no puede cancelar entradas. Usa tu cuenta institucional @unl.edu.ec." |

- **Not asked of anyone**: no form takes an email, so nobody can find out whether an address is registered. The cancel link never confirms, and the confirm link never cancels. Neither the event's mode nor a full house stops a cancellation; a deleted registration can register again while seats remain.

## Decisions

Taken with the product owner on 2026-11-09. The journeys above describe today's behaviour; where a row below applies, **the row is the specification** and wins over the journey text. Each journey is rewritten to the decided behaviour when its change lands, and the e2e tests check the decided behaviour.

| # | Journey | Decision | Expected behaviour |
| --- | --- | --- | --- |
| D1 | F10 | Tell a suspended student at once | **Built** (`e2e/forum-ux.spec.ts`). Opening the forum with a suspended account shows a suspension notice ("habla con la directiva de la ASO") instead of the sign-in gate; the sign-in refusal for a suspended account is its own message, apart from domain or verification refusals |
| D2 | F8 | Build it now | **Built** (`e2e/forum-member.spec.ts`). A student edits their own thread and replies (shown as "editado"); «Me sirvió» is offered on the opening post too |
| D3 | F6 | Name the limit, in minutes | **Built** (`e2e/forum-ux.spec.ts`). The throttle message says which limit was hit (per minute or per hour) and the time really left in minutes (until the oldest post of that window leaves it; with both limits exceeded, the longer wait) |
| D4 | F5 | Visible placeholder | **Built** (`e2e/forum-ux.spec.ts`). A hidden reply leaves "Respuesta oculta por la moderación" in its place, without its content; a hidden best answer shows the same placeholder |
| D5 | F6, F7, R2 | Keep text, return, own wording | **Built** (forum: F6, F7, `e2e/forum-ux.spec.ts`; registrations: R2, `e2e/audit-registration.spec.ts`, unit tests of the action, the event page and the sign-in return): an expired session keeps the typed text and the sign-in link returns to the same page, and the saved text is given back only to the member who typed it (a different member in the same tab finds the form empty); the registration screens use registration wording, never "participar en el foro", and a failed sign-in that began on an event's page comes back to it |
| D6 | F11 | Simple members list | `/admin/foro/miembros`: search, "suspendidos" filter, Reactivar (built; `e2e/forum-members-admin.spec.ts`) |
| D7 | R2, R4, R6, R11 | Build cancellation now | **Built** (`e2e/registration-cancel.spec.ts`; unit tests `cancel-registration.test.ts`, `public-event-registration-cancel-post.test.ts`, `registration-cancel-token.test.ts`). A registered person can say they cannot attend and free the seat: a link in the confirmation and reminder emails, and on the event page for UNL students. Cancelling deletes the registration (no migration), atomically with the seat count; the link is a signed token with its own purpose (`registration-cancel`) that never confirms; closed registrations refuse and say to write to the board. Each cancellation is audited without personal data (`event.registration_cancel`, by the system: event, time, «cancelada por la persona» and the channel), written after the delete; refusals write nothing (`e2e/registration-cancel.spec.ts` "T10b") |
| D8 | F4, R3 | Forum and registrations are separate sections | **Built** (`e2e/audit-registration.spec.ts`, `e2e/forum-member.spec.ts`, `e2e/event-page.spec.ts`). The forum is only the forum (no registrations page or link). `/inscripciones` is a public list, no sign-in, of every event taking registrations (UNL and open), with its own top bar (no "Foro"). `/foro/eventos` redirects there. UNL students still prove their UNL Google account to reserve, but the screens say "Inscripciones", never "foro" |
| D9 | R4 | Only the latest link works | **Built** (`e2e/registration-rules.spec.ts`). Registering again while pending makes the previous link answer "Este enlace no sirve". The link names the attempt (a `nce` nonce signed into the token and stored in `EventRegistration.confirmNonce`); the same email registering again replaces it. Migration `20261109120000_registration_confirm_nonce` (one nullable column) |
| D10 | R4 | Accept | "Este correo ya tiene una entrada…" (it was "Ya hay una inscripción con ese correo…") stays |
| D11 | R5 | Clear message | **Built** (`e2e/registration-rules.spec.ts`). The confirm page of an event no longer open says "Esta actividad ya no recibe inscripciones" instead of a 404 |
| D12 | R4, R6 | Reserve budget for confirmations | **Built** (`src/tests/unit/application/event-registration/reminder-budget-share.test.ts`, `e2e/registration-rules.spec.ts` for the confirmation side). Reminders use at most 70 % of the daily email cap (rounded down, mail already sent that day counts); the rest stays for confirmation emails, which may use the whole remaining cap |
| D13 | R6 | No reminder | People who register less than a day before get no reminder (unchanged) |
| D14 | R8 | Warn and confirm | **Built** (`e2e/registration-rules.spec.ts`). Changing the mode or lowering seats below the registered (confirmed) count asks "Ya tiene N inscritos…" before saving and states the consequence; the server refuses the save without the confirmation. Asked on «Cupos y cierre» (unit tests `admin-registration-change.test.ts`, `admin-registration-form.test.ts`, `settings-actions.test.ts`) |
| D15 | R9 | Copyable link | **Built** (`e2e/audit-registration.spec.ts`). Open events show the copyable `/inscripciones/<slug>` link in the admin, like UNL |

Found while mapping coverage:

- **UNL mode with Google not configured** (S8, **built**: `e2e/event-page.spec.ts`, `e2e/audit-registration.spec.ts`). The page used to offer "Entrar con Google", which ended at the `unavailable` error, though `docs/DEPLOY.md` said it did not. It now asks `isForumEnabled` (`src/infrastructure/forum/forum-config.ts`) and says the UNL registration is not available right now instead of offering a sign-in that cannot work (R2).
- **F12 categories**: name required, ≤ 60; description optional, ≤ 200; blank slug derived from the name on create and kept on edit; invalid or taken slug → error on the slug field; new category goes last; delete refused while it has any thread, hidden ones too: "Todavía tiene preguntas, quizá ocultas: no se puede eliminar."
- **Display name**: set once from Google at sign-up and never updated; there is no way to change it.
