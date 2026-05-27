# Laneview

A one-command local planning app for engineering managers with:

- overlapping timeline bars
- live updates across browsers on your local network
- autosave on every change
- pivot between engineer and initiative views
- lightweight inline editing and drag-and-drop planning

## Run

```bash
npm start
```

Then open:

- `http://localhost:4310`
- or the printed local-network URL so other people on your network can open it too

## Notes

- No install step is required.
- Data persists to [data/app-data.json](/Users/adam.drazic/Documents/Codex/2026-05-21/ok-back-to-questions-i-think/data/app-data.json).
- Demo data can be restored by POSTing to `/api/reset` while the server is running.
