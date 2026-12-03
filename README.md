# GitVisuals

Interactive Git and GitHub command laboratory for beginners. Converts terminal commands into live visual state transitions across Working Directory, Staging Area, Local Repository (Commit DAG & Stash), and a simulated GitHub Remote (Forks & Pull Requests).

## Features

- **4-Zone Git Pipeline:** Visualizes Working Directory, Staging Area (Index), Local Repository Commit DAG + Stash drawer, and Remote Repository.
- **In-Memory Git Simulator:** Pure TypeScript engine supporting 35+ Git commands, 3-way merges, line-level merge conflict detection and resolution, rebase commit replay, `reset` (`--soft`, `--mixed`, `--hard`), `revert`, `stash`, and simulated GitHub PR workflows.
- **Interactive Simulated Terminal:** Quote-safe parser, autocomplete, command history, beginner typo suggestions, and quick-insert chips.
- **Three Learning Modes:** Guided **Learn** tracks and per-command visual demos, **Practice** drills with mistake coaching and tiered hints, and **Challenge** missions graded on final repository state.
- **Light & Dark Graphite Themes:** Accessible UI with keyboard navigation and `prefers-reduced-motion` support.

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Framer Motion
- Zustand
- Lucide React
- Vitest + React Testing Library + Playwright + `@axe-core/playwright`

## Getting Started

1. Copy `.env.example` to `.env` if you want to customize optional local environment variables (none are required to run the in-memory simulator).
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Start the development server:
   ```powershell
   npm run dev
   ```

## Scripts

- `npm run dev` — Start local Vite dev server
- `npm run build` — Type-check (`tsc -b`) and build production bundle
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest unit and component integration tests
- `npm run test:e2e` — Run Playwright end-to-end and WCAG 2.1 AA accessibility checks
