# Activity Log App

Activity Log App is a personal web app for recording daily activities, sleep times, and reviewing how time was spent.

The app stores data in a local SQLite database and is intended for personal use. It can also be accessed from another device through Tailscale. Application-level login is intentionally not implemented; access control is expected to be handled by Tailscale and allowed CORS origins.

## Features

- Record activities by date, time range, category, title, and memo.
- Record sleep using Wake and Sleep times.
- Support cross-midnight activity and sleep input up to 48:00.
- Show Day, Week, Month, and Year record views.
- Add activities by clicking blank time slots in Day and Week views.
- Display Wake up, Sleep, go out, and get home markers on timelines.
- Highlight sleeping time on Day and Week timelines.
- Show stats by Week, Month, and Year.
- Calculate Recorded activity and Not recorded time from Wake up to the next Sleep.
- Keep activity records and sleep records separate.
- Persist the last Record and Stats view state in localStorage.
- Dark mode UI.

## Tech Stack

- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- Database: SQLite + better-sqlite3
- Validation: Zod
- Package manager: pnpm
- Workspace: pnpm workspace with `client/` and `server/`

## Requirements

- Ubuntu 24.04 LTS or compatible Linux environment
- Node.js 22
- pnpm 9.15.9

Use the repository Node version when using nvm:

```sh
nvm use
```

Enable pnpm with Corepack if needed:

```sh
corepack enable
corepack prepare pnpm@9.15.9 --activate
```

## Setup

Install dependencies from the repository root:

```sh
pnpm install
```

## Development

Start the frontend and backend together:

```sh
pnpm dev
```

Open the app in a browser:

```txt
http://localhost:49582
```

Backend health check:

```txt
http://localhost:58234/api/health
```

Stop the dev servers with `Ctrl + C` in the terminal running `pnpm dev`.

## Production-Style Single-Port Run

Build the frontend and backend:

```sh
pnpm build
```

Start the Express server:

```sh
pnpm start
```

Open the app from the Express server:

```txt
http://localhost:58234
```

In this mode, Express serves both the React app and `/api/*`, so only the server port is needed. The default port is `58234`; override it with `PORT` if needed.

```sh
PORT=8080 pnpm start
```

## Individual Servers

Start only the Vite frontend dev server:

```sh
pnpm dev:client
```

Start only the Express API server:

```sh
pnpm dev:server
```

In this project, `client` means the frontend dev server that serves the React app to the browser. It does not mean the browser itself.

## Tailscale Access

When accessing the app through Tailscale from another device, allow the browser origin used by that device.

Example:

```sh
ALLOWED_ORIGINS=http://100.x.y.z:58234 pnpm start
```

Multiple origins can be separated with commas:

```sh
ALLOWED_ORIGINS=http://100.x.y.z:58234,http://your-host.tailnet-name.ts.net:58234 pnpm start
```

Default allowed origins for development are:

- `http://localhost:49582`
- `http://127.0.0.1:49582`
- `http://localhost:58234`
- `http://127.0.0.1:58234`

The app does not include login. Do not expose it directly to the public internet without adding authentication or another access control layer.
CORS only restricts browser origins; it does not stop direct API requests from a machine that can reach the server. Limit reachable devices with Tailscale ACLs and/or a host firewall.

The API also applies basic hardening:

- request rate limit: 300 API requests per minute by default
- JSON body limit: 32 KB
- activity title limit: 200 characters
- activity memo limit: 2,000 characters
- CSP for same-origin built assets; avoid adding inline scripts or inline styles

## Data Storage

SQLite data is created at:

```txt
server/data/app.sqlite
```

The SQLite database and related WAL/SHM files are ignored by Git.

To move development data to another machine without adding an app feature, copy the SQLite files while the server is stopped:

```txt
server/data/app.sqlite
server/data/app.sqlite-wal
server/data/app.sqlite-shm
```

If WAL/SHM files do not exist, copying `app.sqlite` is enough.

## Scripts

Run all checks from the repository root:

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Available scripts:

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start client and server together |
| `pnpm dev:client` | Start the Vite frontend dev server |
| `pnpm dev:server` | Start the Express API server |
| `pnpm start` | Start the built Express server and serve the built client |
| `pnpm typecheck` | Run TypeScript type checks |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run client and server tests |
| `pnpm build` | Build client and server |

## Project Structure

```txt
.
├── client/             # React + Vite frontend
├── server/             # Express API and SQLite access
├── docs/               # Source-of-truth specifications
├── AGENTS.md           # Project instructions for Codex
├── package.json        # Root workspace scripts
├── pnpm-lock.yaml      # pnpm lockfile
└── pnpm-workspace.yaml # Workspace package list
```

## Documentation

Specifications are maintained in `docs/`.

- `docs/SPEC.md`: overall app specification
- `docs/DOMAIN_ACTIVITY.md`: activity domain rules
- `docs/DOMAIN_SLEEP.md`: sleep domain rules
- `docs/STATS.md`: stats rules
- `docs/UI_RECORD.md`: Record screen UI rules
- `docs/UI_STATS.md`: Stats screen UI rules
- `docs/API.md`: REST API rules
- `docs/DATABASE.md`: SQLite schema rules
- `docs/TASKS.md`: implemented phases and task history

## Not Implemented

- Login
- Multiple users
- Cloud sync
- Google Calendar integration
- AI categorization
- User-created categories
- Mobile app packaging
- Paid external APIs
- Notifications
- Social sharing

## License

No license has been selected yet.
