# BrickLedger Web

The same BrickLedger, rebuilt as a web app that runs on your own computer. React on the front, a small Node/Express API on the back, and the same SQLite database file the desktop app uses.

Everything still stays local. The server only listens on `127.0.0.1`, has no login, and refuses requests that don't come from your own machine.

## Quick start

You need **Node 22.13 or newer** (it uses Node's built-in SQLite).

```powershell
cd web
npm install
npm run dev
```

Then open http://127.0.0.1:5180. The API runs on port 5174 behind it.

### Bringing over your desktop data

```powershell
npm run db:import -- ..\data\brickledger.db
```

That copies the database into `web/server/data/` (gitignored, so it never gets pushed) and checks the row counts match. It also copies any set thumbnails the desktop app already downloaded. Your original file isn't touched. Add `--force` to replace a database you already imported (the old one is kept as a `.bak`).

### Running it "for real"

```powershell
npm run build
npm start
```

That serves the whole app from one server at http://127.0.0.1:5174.

## What's in here

```
web/
├── shared/   types, Zod validation schemas and formatting used by both sides
├── server/   Express 5 API, SQLite via node:sqlite, imports/exports, set images
└── client/   React 19 + Vite, TanStack Query, React Router
```

- **server/src/db** – repositories, one per table. The schema is identical to the desktop app's, so either app can open the same file.
- **server/src/services** – collection totals and Speed Champions tracking, sales rules, the image cache.
- **server/src/imports** – BrickEconomy CSV and the Excel sales sheet. Both are size-limited, and the xlsx reader blocks zip bombs and XML entities.
- **server/src/exports** – CSV exports with spreadsheet-formula protection.
- **client/src/pages** – one file per page: Overview, All Sets, My Collection, Boxes & Instructions, Sales, Exports.

## Set pictures

Pictures load as you scroll. The first time a set shows up, the server grabs its image from Rebrickable's CDN (and only that host), removes the white background, and saves a ~50 KB thumbnail in `server/data/image-cache`. After that it works offline.

## Settings

All optional, set as environment variables:

| Variable      | Default            | What it does                            |
| ------------- | ------------------ | --------------------------------------- |
| `API_PORT`    | `5174`             | API (and production) port               |
| `CLIENT_PORT` | `5180`             | Vite dev server port                    |
| `HOST`        | `127.0.0.1`        | Don't change this unless you know why   |
| `DATA_DIR`    | `web/server/data`  | Where the database and image cache live |
| `CATALOG_DIR` | `Sets` (repo root) | The offline Rebrickable catalogue       |

## Checks

```powershell
npm run check
```

Runs the TypeScript compiler, ESLint, Prettier and the tests (Vitest + Testing Library + Supertest) in one go. `npm test` runs just the tests.
