# Project Overview
- We are building `Laneview`, a local browser-based planning app for engineering allocation and timeline visualization.
- The main user problem: managers need a fast way to see initiatives, PTO/OOO, testing windows, milestones, and overlaps across engineers on a shared time grid.
- Current implementation status: functional POC. The app runs locally, persists JSON state, syncs live across browsers on the local network, supports timeline editing, Setup editing, saved views, and holiday configuration. The main open work is UI correctness/polish, especially around timeline header/day shading and Today-line placement.

# Architecture
- Backend: `server.js` is a zero-dependency Node HTTP server using built-in modules only.
- Frontend: `public/index.html` + `public/app.js` + `public/styles.css`. No framework, no bundler, no build step.
- Persistence: runtime state is stored in `data/app-data.json`; reset/demo seed is `data/seed-data.json`.
- Sync model:
  - Browser fetches `GET /api/state`
  - Browser renders from full state
  - Browser mutates via `POST /api/command`
  - Server updates in-memory state, writes JSON, broadcasts SSE on `GET /api/events`
  - Browsers refetch state and rerender
- Key entities in state:
  - `managers`
  - `engineers` with explicit `managerId`
  - `initiatives` as global records, not manager-owned
  - `itemTypes`
  - `items`
  - `views`
  - `settings`, including `quarterStartMonth`, `quarterBaseColor`, `defaultViewStart`, `defaultViewEnd`, and `holidays`
- Notable design decisions already made:
  - Keep the app dependency-free and locally runnable with `npm start`
  - Initiatives are timeline-first, not managed from Setup
  - Setup is tabbed into `Calendar`, `People`, and `Allocation Types`
  - Holidays are configured in Setup and rendered like non-working days
  - UI direction is moving toward a shadcn-inspired neutral white/gray system, not Ant Design

# Important Files
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/server.js`
  - Purpose: static file serving, state load/save, state normalization, SSE, command handling
  - Status: stable core, risky to modify
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/index.html`
  - Purpose: top-level shell, toolbar, Setup modal, Create dialog, Holiday dialog
  - Status: stable structure, actively changing UI copy/layout
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/app.js`
  - Purpose: all client rendering and behavior, including filters, Setup editors, create/edit dialogs, drag/resize, SSE refresh, local UI persistence
  - Status: actively changing, riskiest file to modify
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/styles.css`
  - Purpose: all layout, styling, timeline visuals, sticky columns, dialogs, hover/selection states
  - Status: actively changing, risky because many current issues are layering/visual bugs
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/data/app-data.json`
  - Purpose: current persisted working data
  - Status: runtime/generated, risky to edit manually
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/data/seed-data.json`
  - Purpose: demo/reset source data
  - Status: mostly stable
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/package.json`
  - Purpose: package metadata and run script
  - Status: stable
- `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/README.md`
  - Purpose: lightweight run instructions for humans
  - Status: stable but intentionally minimal

# Development Commands
- Install dependencies:
  - `cd /Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think`
  - `npm install`
  - Note: there are currently no package dependencies, so install is usually unnecessary.
- Run locally:
  - `cd /Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think`
  - `npm start`
- App URLs:
  - `http://localhost:4310`
  - The server also prints a local-network URL.
- Reset demo data:
  - Start the server, then `curl -X POST http://localhost:4310/api/reset`
- Tests:
  - Unknown / none configured
- Lint:
  - None configured
- Typecheck:
  - None configured
- Build:
  - None configured
- Lightweight verification commands used in practice:
  - `node --check server.js`
  - `node -e "new Function(require('node:fs').readFileSync('public/app.js','utf8'))"`
  - `curl -I http://localhost:4310`
  - `curl -s http://localhost:4310/api/state`
- Setup/env requirements:
  - Node.js required
  - No database, auth service, or external API setup

# Current State
- Already implemented:
  - Local Node server with JSON persistence
  - Live sync via SSE
  - Engineer and initiative timeline views
  - Setup modal with working tabs:
    - `Calendar`
    - `People`
    - `Allocation Types`
  - Setup editors for managers, engineers, item types, and holidays
  - In-app holiday dialog with date picker
  - Header-based `Create Timeline Item` dialog
  - Initiative creation directly from the timeline flow
  - Range drag-create on empty track
  - `Cmd` + drag on initiative bars to create a new non-initiative item in that initiative context
  - Item drag and resize
  - Edit popover for timeline items
  - Saved views
  - Local UI persistence in `localStorage`, including Setup tab selection
  - Project renamed to `Laneview`
  - Neutral white/gray visual direction replacing the older cream palette
- Partially implemented / fragile:
  - Single-manager view layout
  - Initiative presentation and shared-initiative workflows across managers
  - Timeline header shading and Today-line positioning
  - Dialog and timeline visual consistency
  - Some create/edit interaction suppression logic around drag gestures
- Broken or unresolved:
  - The latest user-reported issue is still around the top timeline header:
    - weekday vs weekend/holiday shading does not yet visually match the lower engineer-view calendar
    - the `TODAY` label/line placement still needs to sit above the timeline while the timeline touches the engineer view cleanly
  - This area was being actively adjusted in:
    - `public/app.js` around `renderBoard()`, `buildMonthHeader()`, `buildTodayLine()`
    - `public/styles.css` around `.month-block`, `.month-day-cell.*`, `.day-cell.*`, `.today-line`, `.today-label`, `.today-line.single-manager`
  - No archive/unarchive workflow exists for initiatives
  - No automated tests exist
- Known bugs or behaviors to keep in mind:
  - Many recent regressions were visual, caused by small CSS/layout interactions rather than server logic
  - `public/app.js` is large and stateful; changes in one timeline interaction often affect another

# Constraints and Decisions
- Do not introduce React, Vue, Vite, Tailwind, Ant Design, shadcn/ui, or other frameworks/libraries unless explicitly asked.
- Do not broadly refactor `public/app.js`; make surgical changes.
- Do not replace JSON persistence or the command-based mutation model without explicit direction.
- Do not move initiative management back into Setup casually. The current product direction is timeline-first initiative handling.
- Keep the one-command local run model.
- Preserve local-network multi-browser usage with no auth.
- Preserve the current naming/copy unless directly asked:
  - project name: `Laneview`
  - setup label typo currently present in UI/code: `Alloction Type` in some places and `Allocation Types` in others. Treat as existing product copy, not a refactor target unless asked.
- Styling direction:
  - neutral white/gray, shadcn-inspired
  - avoid reintroducing the older cream theme
- Compatibility/performance:
  - local browser app, macOS-focused usage
  - keep interactions responsive; avoid heavyweight abstractions

# Next Tasks
1. Objective: Fix the top timeline month-header day shading so weekdays are visually lighter and weekends/holidays match the lower engineer-view calendar.
   - Files likely involved:
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/app.js`
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/styles.css`
   - Verify completion:
     - visually confirm in the browser that the upper month strip matches lower off-day shading
     - `node -e "new Function(require('node:fs').readFileSync('public/app.js','utf8'))"`
     - `curl -I http://localhost:4310`

2. Objective: Move the `TODAY` label above the timeline header and ensure the vertical Today line starts at the engineer-lane area, with no extra white band between header and lanes in single-manager view.
   - Files likely involved:
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/app.js`
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/styles.css`
   - Verify completion:
     - visually confirm in the browser
     - check both single-manager and multi-manager layouts if possible
     - `curl -I http://localhost:4310`

3. Objective: Audit the latest drag/create/edit interaction flows to make sure only the intended dialog opens for each gesture.
   - Files likely involved:
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/app.js`
   - Verify completion:
     - drag-create on empty track opens Create only
     - `Cmd` + drag on initiative opens Create only
     - normal click/edit opens Edit only

4. Objective: Add initiative archive/unarchive support without rewriting the overall data model.
   - Files likely involved:
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/app.js`
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/index.html`
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/server.js`
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/data/seed-data.json`
   - Verify completion:
     - archived initiatives disappear from normal selection/rendering
     - there is a deliberate way to show them again
     - `/api/state` still normalizes correctly

5. Objective: Continue small visual consistency passes on dialogs and timeline controls without changing architecture.
   - Files likely involved:
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/styles.css`
     - `/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/public/index.html`
   - Verify completion:
     - no regression in existing dialogs
     - hover, selection, and sticky-column states remain usable

# Fresh Thread Instructions
Paste this exact prompt into a new Codex thread:

`Read /Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/AGENTS.md first, then inspect only the files relevant to the highest-priority unresolved UI bug. Continue from the top of the Next Tasks list, keep changes minimal and targeted, and verify with the existing lightweight checks plus a visual sanity check if needed.`
