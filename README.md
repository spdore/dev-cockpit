# DevCockpit

A small personal dashboard for managing software projects, tasks, and daily work.

## Features

- Projects, tasks, milestones, and risks
- Calendar, journal, and weekly reviews
- Checklists, focus timers, dependencies, and blockers
- Optional AI assistant
- Local SQLite storage
- Light and dark themes

## Getting started

Requirements: Node.js 18+ and Git.

```bash
git clone https://github.com/spdore/dev-cockpit.git
cd dev-cockpit
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). AI providers can be configured from **Settings**; this is optional.

## Local data

The app keeps its local database under `database/`. Database files, backups, environment files, and application secrets are ignored by Git. Keep them private and do not commit them.

For a deployed instance, configure a long random `DEVCOCKPIT_SECRET` and keep it outside the repository.

## Useful commands

```bash
npm run dev       # development server
npm run build     # production build
npm start         # production server
npm test          # tests
npm run lint      # linting
```

## License

MIT
