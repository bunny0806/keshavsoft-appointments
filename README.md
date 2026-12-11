# Appointment Registration & Notification System

A small clinic queue app built for the KeshavSoft practical assessment.

**Author:** Bhavesh Chandra Kampa

- **Registration / Doctor desk** (`/doctor/`): register a patient (name + mobile), get an appointment number, see every appointment, Call / Recall / Complete / Edit / Delete, and a "Call next" button.
- **Display screen** (`/display/`): the waiting-room TV. Shows the appointment currently being served (number, name, latest status), the next people in line and the recently completed ones. It updates instantly when the doctor calls someone, plays a chime and speaks an announcement.

Stack: Node.js backend, plain HTML/CSS/JavaScript frontend (ES modules, no build step), data stored in a JSON file. CRUD, rendering, DOM events and WebSocket handling all use KeshavSoft libraries.

---

## 1. Install and run

Requirements: Node.js 20.10 or newer (22 recommended), npm, Git, and a recent Chrome, Edge, Firefox (138+) or Safari (17.2+).

```bash
git clone <this-repo-url>
cd keshavsoft-appointments
npm install
npm start
```

Then open:

| Interface | URL |
|---|---|
| Registration / Doctor desk | http://localhost:3000/doctor/ |
| Display screen | http://localhost:3000/display/ |
| Second display (optional) | http://localhost:3000/display/?screen=Hall%20B |

On the display, click **Enable sound** once (browsers block audio until the page is clicked).

Other commands:

```bash
npm run dev          # restart automatically on file changes (node --watch)
npm test             # end-to-end tests: starts the server on port 3999 with a temp data folder
PORT=4000 npm start  # different port
```

Data is written to `data/tables/appointments.json` (created on the first registration). Delete that file to start a fresh day.

---

## 2. Screenshots

| Registration / Doctor desk | Display screen |
|---|---|
| ![Doctor desk](docs/screenshots/doctor.png) | ![Display](docs/screenshots/display.png) |

---

## 3. KeshavSoft libraries used

All four come from the KeshavSoft GitHub organisation (https://github.com/keshavsoft) and are installed through npm.

| Package (version) | Repository | Where | What it does here |
|---|---|---|---|
| `@keshavsoft/kschema` 1.18.1 | keshavsoft/kschema | `src/store/appointments.js` | **All JSON CRUD.** File-based JSON database. `insertWithChecks` creates a row, generates the primary key (our appointment number) and validates it against `data/schemas/appointments.json`; `findAll` / `findByPk` read; `updateWithChecks` updates (status changes and edits); `deleteWithChecks` deletes. |
| `@keshavsoft/json-to-tag` 1.13.1 (+ its dependency `json-traversal`) | keshavsoft/json-to-tag | `public/shared/dom.js`, `public/*/render.js` | **All dynamic UI.** The table, stats, "now serving" card and queues are described as JSON specs (`{ tagName, textContent, classList, attributes, children }`) and `buildSpecElement` turns them into DOM. Text goes in via `textContent`, so a patient name cannot inject HTML. |
| `dom-primitive-bindings` 1.9.1 | keshavsoft/dom-primitive-bindings | `public/*/app.js`, `dom-bindings.json` | **DOM events.** One delegated listener per event type on the page container, driven by a JSON bindings file that maps events to named actions (`onSubmit`, `onClick`). |
| `ws-primitive-bindings` 1.0.0 (GitHub, commit `1fde741`) | keshavsoft/ws-primitive-bindings | `public/shared/socket.js`, `ws-bindings.json` | **Realtime communication (browser side).** Binds a native `WebSocket` to a JSON bindings file; it parses each message and routes it by its `type` (`state`, `called`) to the matching action. |

Each page follows KeshavSoft's "3-file standard": `*-bindings.json` (what is wired), `actions.js` (behaviour), `app.js` (wiring only).

### Explored but not used (and why)

| Repository / package | Reason |
|---|---|
| `appointment-notifier`, `appointment-notifier-v1`, `-v2`, `-display`, `-screens`, `appointment-booking` | These are ready-made appointment apps in the same organisation. Rule 4 of the assessment forbids using a ready-made appointment application, so I did not copy or install them. |
| `json-api-builder` / `json-api-builder-orchestrator` | Generates a full Hono backend from a JSON source tree through a 7-stage pipeline. Too heavy for 8 routes and would add a framework; kschema already covers the data layer. |
| `json-to-dom-table`, `json-renderers-build-table` | Full config-driven table renderers with 7+ dependencies and versioned config formats. For one table, json-to-tag (their underlying engine) keeps the code shorter and easier to explain. |
| `js-table-builder`, `ks-web-components` | Shipped mainly as CDN/UMD builds or Tailwind web components; an extra styling system was not needed. |
| `json-crud-fs`, `json-crud-cli`, `json-crud-ui-*` | Scaffolding CLIs. `json-crud-fs`'s README describes a different tool (express-fix) and `json-crud-cli` has none, so I could not confirm what they generate. |

### Extra (non-KeshavSoft) dependency

| Package | Why it is needed |
|---|---|
| `ws` 8.23.2 | Node.js has a built-in WebSocket **client** but no WebSocket **server**. `ws` is the standard, dependency-free server implementation. KeshavSoft's `ws-primitive-bindings` is browser-side only, so it needs a server to talk to. |

Everything else is Node built-ins (`node:http`, `node:fs`, `node:path`, `node:test`) and browser APIs (`fetch`, `WebSocket`, Web Audio, Speech Synthesis, import maps).

---

## 4. Architecture

```
 Doctor desk (browser)                         Display screen(s) (browser)
 ┌──────────────────────────────┐              ┌──────────────────────────────┐
 │ dom-primitive-bindings       │              │ ws-primitive-bindings        │
 │   click/submit -> actions.js │              │   "state"  -> render         │
 │ json-to-tag  -> table, stats │              │   "called" -> chime + voice  │
 │ ws-primitive-bindings        │              │ json-to-tag -> now serving   │
 └──────┬───────────────▲───────┘              └──────────────▲───────────────┘
        │ REST (fetch)  │ WebSocket push                      │ WebSocket push
        ▼               │                                     │
 ┌──────────────────────┴─────────────────────────────────────┴───────────────┐
 │ server.js  (node:http, one port)                                           │
 │   src/http/api.js         routes -> store function -> broadcast            │
 │   src/http/static.js      public/ + whitelisted /vendor/ libraries         │
 │   src/realtime/broadcaster.js   ws server on /ws, snapshot on connect      │
 │   src/store/appointments.js     business rules                             │
 │        │                                                                    │
 │        ▼  @keshavsoft/kschema                                               │
 │   data/schemas/appointments.json (rules)   data/tables/appointments.json   │
 └────────────────────────────────────────────────────────────────────────────┘
```

**One rule drives the design:** browsers change data only through the REST API; the server then pushes the new state to every open screen over WebSocket. So there is one source of truth (the JSON file), any number of desks and displays stay in sync, and a refreshed page simply receives the latest snapshot.

### Folder structure

```
server.js                      entry: HTTP server + WebSocket on the same port
src/
  config.js                    port, folders, kschema DataPath/SchemaPath
  store/appointments.js        CRUD via kschema + status rules
  http/api.js                  REST routes
  http/static.js               static files + /vendor/ for browser libraries
  realtime/broadcaster.js      WebSocket server, broadcast helpers
data/
  schemas/appointments.json    kschema schema (fields, validation)
  tables/appointments.json     the data (created at runtime, git-ignored)
public/
  shared/                      api.js, dom.js (json-to-tag), socket.js, sound.js, style.css
  doctor/                      index.html, app.js, actions.js, render.js, dom-bindings.json, ws-bindings.json
  display/                     same layout for the display screen
test/flow.test.js              end-to-end tests (node:test, no extra packages)
```

### Data model (`data/schemas/appointments.json`)

| Field | Type | Rule |
|---|---|---|
| `pk` | number | Primary key, generated by kschema as max + 1. Used as the appointment number. |
| `name` | text | Required, 2 to 60 characters |
| `mobile` | text | Required, exactly 10 digits (spaces and dashes are stripped first) |
| `status` | text | `Waiting`, `Called` or `Completed` (default `Waiting`) |
| `createdAt`, `calledAt`, `completedAt` | text | ISO timestamps |

### Status flow

```
Waiting ──Call──▶ Called ──Complete──▶ Completed
                    │  ▲
                    └──┘ Recall (announces again)
```

- Calling someone new automatically completes whoever was "Called" before (one doctor, one patient at a time).
- "Call next" calls the lowest-numbered `Waiting` appointment.
- A `Completed` appointment cannot be called again; a `Called` one cannot be deleted (complete it first).
- The display's "current" appointment is the one with the latest `calledAt`, so after the doctor completes it the screen shows its latest status (`Completed`) until the next call.

### REST API

| Method | Path | Does |
|---|---|---|
| GET | `/api/state` | `{ appointments, current }` |
| GET | `/api/appointments` | list |
| POST | `/api/appointments` | register `{ name, mobile }` |
| PUT | `/api/appointments/:no` | edit `{ name, mobile }` |
| DELETE | `/api/appointments/:no` | delete |
| POST | `/api/appointments/:no/call` | call or recall |
| POST | `/api/appointments/:no/complete` | complete |
| POST | `/api/appointments/call-next` | call the next waiting one |

Errors come back as `{ "error": "message" }` with 400 (validation), 404 (not found), 405 or 409 (not allowed in the current status).

### WebSocket messages (`/ws`, server to browser only)

| `type` | `payload` | When |
|---|---|---|
| `state` | `{ appointments, current }` | On connect, and after every change |
| `called` | `{ appointment, recall }` | After Call / Recall / Call next; the display plays the chime and announcement |

### Bonus features

| Bonus | How |
|---|---|
| WebSocket real-time updates | `ws` server + `ws-primitive-bindings` in the browser |
| Notification sound | Two-tone chime generated with the Web Audio API (no audio file) |
| Audio announcements | Speech Synthesis: "Appointment number 3, Meera Iyer, please proceed to the doctor." |
| Multiple display screens | Every open display gets every broadcast; `?screen=Name` labels each one |
| Recovery after refresh | The server sends a full `state` snapshot on every new connection; the socket also reconnects automatically (1s, 2s, 4s up to 10s) if the server restarts |

---

## 5. How to explain it (walkthrough for the review)

1. **Register.** The form submit bubbles to `#doctor-app`; `dom-primitive-bindings` calls `domActions.onSubmit` (`public/doctor/actions.js`). It POSTs to `/api/appointments`. `src/http/api.js` calls `store.register`, which calls kschema `insertWithChecks`: kschema reads the JSON file, assigns `pk = max + 1`, validates against the schema and writes the file. The route then calls `broadcastState()`.
2. **List.** Every open page receives `{ type: "state" }`. `ws-primitive-bindings` routes it to `wsActions.onState`, which builds a JSON spec in `render.js` and mounts it with json-to-tag (`mount()` in `public/shared/dom.js`).
3. **Call.** The Call button has `data-action="call"` and `data-no`. `onClick` looks up the handler, POSTs `/call`. `store.call` completes the previous "Called" row, sets this one to `Called` with `calledAt` (kschema `updateWithChecks`). The route broadcasts `state` and then `called`.
4. **Display.** `called` reaches `wsActions.onCalled` on every display: flash animation, chime, spoken announcement. `state` re-renders the "now serving" card.
5. **Refresh recovery.** `src/realtime/broadcaster.js` sends `getState()` to every new socket, so a refreshed or reconnected display shows the current appointment immediately.
6. **Safety.** Text is rendered with `textContent` (no HTML injection), JSON bodies are capped at 10 KB, and `/vendor/` only serves four whitelisted packages with a path-traversal check.

### Things I found in the KeshavSoft libraries (debugging notes)

These came up while integrating and are handled in the code:

- **kschema:** the README shows `loadConfig({ dataPath })` and `users.insert()`, but the published v18 API is `loadConfig({ DataPath, SchemaPath })` and `table.query.*` / `table.mutate.*`. Its update and delete look rows up by a field literally named `pk` with `===`, so the primary key column is named `pk` and the code passes numbers, not URL strings. `updateWithChecks` validates only the object it is given, so the store always passes the full merged row. It does not create the data folder, so `src/config.js` creates it.
- **kschema numbering:** the key is `max(pk) + 1`, so if the highest-numbered appointment is deleted, its number is reused by the next registration.
- **dom-primitive-bindings:** the README shows a `selector` key, but v9 accepts only `{ event, action }`. The click action therefore finds the button itself with `event.target.closest("[data-action]")`.
- **ws-primitive-bindings:** not published on npm, so it is installed from GitHub at a pinned commit. Actions receive the whole parsed message (`{ type, payload }`), not just `payload`.
- **Browser gotcha:** on a `<form>`, `form.name` is the form's own name attribute, not the input called `name`, so inputs are read by id.
- **Reconnect:** some runtimes fire only `error` (no `close`) when a reconnect attempt fails, so `socket.js` retries on either event, once per socket.

---

## 6. Testing

`npm test` starts the real server on port 3999 with a temporary data folder and checks:

- validation errors (bad mobile number) and sequential appointment numbers, and that rows land in the JSON file;
- calling pushes `state` and `called` over WebSocket, and a brand-new socket (a refreshed display) receives the current appointment;
- call next, auto-completion of the previous patient, status rules (409s), and edit and delete.

I also drove both pages against a running server in a headless DOM: registering, validation message, call, call next, complete, edit, and the display updating, flashing and recovering after a server restart.

## 7. Known limitations

- One JSON file and synchronous writes: fine for one clinic and one Node process, not for multiple server instances.
- No login: anyone who can reach the doctor page can call patients.
- Appointment numbers keep growing across days; delete `data/tables/appointments.json` to reset.
