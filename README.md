# 🚀 DevCockpit — Personal Developer Dashboard

An AI-powered project management cockpit built for solo developers. Track projects, tasks, execution progress, and daily work with a clean dashboard, calendar, journal, and multi-provider AI assistant.

> **中文文档**: [README_ZH.md](./README_ZH.md)

---

## Features

### 📊 Dashboard
A single-page overview of your day:
- **Today's Focus** — Active tasks with drag-and-drop reordering and one-click completion
- **Weekly Overview** — Completion stats with a progress ring and per-project activity bars
- **Activity Heatmap** — Continuous green intensity based on daily work hours
- **Cognitive Status** — Current week's work-hour bar chart with mood tracking
- **Achievements** — Auto-unlock badges for hitting daily work-hour milestones (12h / 16h / 20h)

### 📁 Project Management
- Create, edit, and archive projects with custom colors, status labels, and Git repo links
- View project details with inline task management
- Track completion rates, milestones, risks, and project trend snapshots
- Record weekly goals, wins, blockers, and next focus

### ✅ Task Management
- Full task lifecycle: inbox → todo → in progress → review → done
- Priority levels (urgent / high / medium / low) with color coding
- Subtask checklists, tags, start/due dates
- Focus timers, task dependencies, and blockers
- Group tasks by project with collapsible sections

### 🛡️ Security & Auditability
- Record important mutations in an audit log with action source and change summary
- Export and restore local data with backup structure and row-shape validation
- Keep API keys server-side: SQLite stores AES-256-GCM ciphertext and the browser receives only set/masked metadata

### 🤖 AI Assistant
- Natural language chat interface for CRUD operations
- Stream responses token-by-token (SSE)
- AI auto-generates confirmation cards for write operations
- Query results appear inline — no extra round-trips
- Auto-titles conversations based on first message
- Built-in date awareness for relative time ("last Friday", "next week")
- Supports Gemini, OpenAI, Claude, DeepSeek, and Qwen with provider/model selection in Settings

Provider requests are issued by the server; API keys are never placed in URLs or browser request bodies:

| Provider | Authentication / protocol | Official docs |
|----------|---------------------------|---------------|
| Gemini | `x-goog-api-key` + SSE | [Gemini API](https://ai.google.dev/api) |
| OpenAI | `Authorization: Bearer` + Chat Completions SSE | [OpenAI API](https://platform.openai.com/docs/api-reference) |
| Claude | `x-api-key` + Messages SSE | [Claude Messages](https://docs.anthropic.com/en/api/messages) |
| DeepSeek | `Authorization: Bearer` + Chat Completions SSE | [DeepSeek Chat Completions](https://api-docs.deepseek.com/api/create-chat-completion) |
| Qwen | DashScope OpenAI-compatible SSE | [Qwen streaming](https://help.aliyun.com/zh/model-studio/stream) |

### 📅 Calendar
- Year / Month / Week views with task dots and mood indicators
- Navigate between months, click to drill down

### 📝 Journal
- Daily summaries with work hours, mood emoji, and free-text notes
- Mood word cloud visualization
- Month-by-month navigation

### ⚡ Global Shortcuts
- `⌘K` — Command palette for search, navigation, and quick actions
- Click status badges to cycle through task states
- Drag-and-drop task reordering

### 🌓 Theme
- Light / Dark / System-following modes
- Instant switching with no flash on reload

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router + Turbopack) |
| Language | TypeScript 5 |
| UI | React 19 + Tailwind CSS 4 + shadcn/ui |
| Database | SQLite (better-sqlite3) |
| Data Fetching | SWR |
| State | Zustand |
| AI | Gemini / OpenAI / Claude / DeepSeek / Qwen (server-side streaming) |
| Drag & Drop | @dnd-kit |
| Animation | Framer Motion |
| Icons | Lucide React |
| Testing | Vitest + Testing Library |

---

## Getting Started

### Prerequisites

- **Node.js 18+**
- **Git**
- At least one AI provider API key (optional; configure it in Settings)

#### Platform-specific build tools

`better-sqlite3` is a native C++ module. Most systems have prebuilt binaries and `npm install` just works, but if you hit a compilation error:

| Platform | Install |
|----------|---------|
| **Linux (Debian/Ubuntu)** | `sudo apt install build-essential python3` |
| **Linux (Fedora/RHEL)** | `sudo dnf install gcc-c++ make python3` |
| **macOS** | `xcode-select --install` |
| **Windows** | Prebuilt binaries are usually downloaded automatically. If not, install [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022) with the "Desktop development with C++" workload. |

### Install & Run

```bash
git clone https://github.com/spdore/dev-cockpit.git
cd dev-cockpit
npm install
npm run dev
```

Open the URL printed in the terminal (default **http://localhost:3000**), go to **Settings**, select a provider/model, and save its API key to enable AI features.

> **Note**: If port 3000 is already in use, Next.js will switch to another port. Always check the terminal output. Never commit `.env` files, database files, backups, or the local secret file.

The database and all tables are automatically created when the first API request arrives. The database starts empty — you build it your way from day one.

### Secret and database configuration

Development users can configure provider keys in Settings. The server encrypts them with AES-256-GCM before storing them, and the browser never receives the plaintext key.

For production, set an independent application secret:

```bash
DEVCOCKPIT_SECRET=replace-with-a-long-random-secret
```

Alternatively set `DEVCOCKPIT_SECRET_FILE` to a protected secret file. If neither is set, the first launch creates `database/.devcockpit-secret`; it is ignored by Git. When moving a database, protect that file too, or configure the same `DEVCOCKPIT_SECRET` in the destination environment.

Optional path variables:

| Variable | Purpose |
|----------|---------|
| `DEVCOCKPIT_DATA_DIR` | Data directory, default `database/` |
| `DEVCOCKPIT_DB_PATH` | SQLite path, default `database/dev-cockpit.db` |
| `DEVCOCKPIT_SECRET_FILE` | External application-secret file |
| `DEVCOCKPIT_SECRET` | Application secret; preferred in production |

### Database

The database file lives at `database/dev-cockpit.db` and is ignored by Git. The schema is defined in `database/schema.sql` — tracked in version control so every clone gets the same table structure.

- To **start fresh**, stop the server, delete `database/dev-cockpit.db` and its `-wal`/`-shm` files, then restart.
- To **back up**, use the Settings → Export backup action. API-key settings remain encrypted; protect the backup like the database.
- To **migrate**, move the database together with the application secret, or configure the same `DEVCOCKPIT_SECRET`.
- Never commit `.env*`, `*.db`, `*.db-wal`, `*.db-shm`, `database/.devcockpit-secret`, or `database/archives/`.

---

## Troubleshooting

### `better-sqlite3` fails to compile

See the [platform-specific build tools](#platform-specific-build-tools) section above. Make sure your C++ toolchain is installed, then retry:

```bash
npm rebuild better-sqlite3
```

### Can't connect to localhost:3000

Check the terminal — if port 3000 was busy, Next.js prints the fallback port (e.g. "using available port 3001 instead").

### AI features not working

- Verify the selected provider's API key and quota.
- Select the intended provider and model in **Settings**, then click Save.
- Inspect the server error response; API keys are not returned in Settings, URLs, or audit logs.

### Testing & acceptance

```bash
npm test                 # Vitest unit and domain tests
npm run lint             # ESLint
npm run build            # Production build and TypeScript checks
```

In addition to automated tests, perform live browser acceptance for task checklists, timers, dependencies, blockers, project milestones/risks/snapshots, weekly reviews, audit logs, masked settings, and streaming AI calls.

---

## Project Structure

```
src/
├── app/                    # Next.js App Router pages & API routes
│   ├── dashboard/          # Main dashboard
│   ├── tasks/              # Task list & detail
│   ├── projects/           # Project list & detail
│   ├── calendar/           # Calendar views
│   ├── journal/            # Daily journal
│   ├── ai/                 # AI chat interface
│   ├── settings/           # Settings page
│   ├── reviews/            # Weekly reviews
│   ├── audit/              # Audit log
│   └── api/                # REST API endpoints
├── core/                   # Domain logic (framework-agnostic)
│   ├── database/           # DB connection
│   ├── entities/           # TypeScript types & DTOs
│   ├── repositories/       # Data access layer
│   └── services/           # Business logic, backups, and secret management
├── shared/                 # Utilities, config, validation
├── components/             # React components
│   ├── dashboard/          # Dashboard widgets
│   ├── layout/             # App shell, sidebar, topbar
│   └── ui/                 # shadcn/ui primitives
├── hooks/                  # Custom React hooks
├── stores/                 # Zustand stores
└── test/                   # Test suite
```

---

## NPM Scripts

| Command | Description |
|---------|------------|
| `npm run dev` | Start development server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Start production server |
| `npm test` | Run tests |
| `npm run lint` | Run ESLint |

---

## Repository Files

| File | Purpose |
|------|---------|
| `README.md` | English documentation (this file) |
| `README_ZH.md` | Chinese documentation |
| `DEVCOCKPIT_SPEC.md` | Data model reference & AI import workflow (bilingual) |
| `database/schema.sql` | Database schema — auto-executed on first request |

Only source code, schema, tests, and documentation are tracked. Personal databases, backups, environment files, and application secrets are excluded by `.gitignore`.

## License

MIT
