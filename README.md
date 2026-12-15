# StarStorm frontend

A separate React and TypeScript dashboard for the sibling FastAPI application. The Scala pipeline owns MongoDB and the embedding model. The browser never connects directly to MongoDB. This is a local demonstration workspace with no sign-in. Keep it on loopback.

## Development on Windows

Run these from the frontend directory with Node 22.14+, npm, uv and Docker Desktop. Keep the three repositories side by side. The existing pipeline uses Windows port 27018 for MongoDB. Adjust MONGO_URI if your host port differs. Start MongoDB in the pipeline project first.

Terminal 1 (API)

```powershell
Set-Location ../starstorm-api
$env:MONGO_URI="mongodb://127.0.0.1:27018"
$env:MODEL_DIR=(Resolve-Path ../starstorm-pipeline/data/models/all-MiniLM-L6-v2).Path
$env:CORS_ORIGINS="http://127.0.0.1:5173,http://localhost:5173"
uv sync --frozen
uv run uvicorn app.main:app --host 127.0.0.1 --port 8011
```

Terminal 2 (frontend)

```powershell
npm ci
npm run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173. Vite proxies /api and /api/ws to port 8011. Set API_TARGET before starting Vite to change the target. The API includes the new app/api/dashboard.py routes. Keep the model available for semantic search. Owner avatars are fetched from github.com and fall back to initials.

## Demo

- On Dashboard, scroll to Spiking repositories. Choose 300× and press Play. Each stored five-minute window advances in one second. Drag to seek or return to latest. Playback affects the dashboard only. Other pages use current database results.
- The rankings use Q1's exact top ten. Mini bars show placement across twelve windows. A blank placement means outside the top ten. The dashboard shows up to 288 finalized windows, filtered event totals and the database repository count. Alert status uses stored start and end timestamps. Historical categories reflect final classifications.
- Connected means a WebSocket is open. Freshness depends on GitHub Archive, the producer, Spark and backend polling. The socket shares the existing SSE broadcaster, which checks MongoDB every two seconds by default. New alerts appear immediately on receipt. A new finalized window refreshes rankings. Batch outputs refresh on a timer and reconnect.
- Use Ctrl+K for name lookup or select Semantic under Repositories. Pipeline shows recorded outputs and estimates, not container uptime. Collections is a read-only preview of nine named collections with large fields omitted.
- Accuracy lab uses the five actual experiment families. Use the LSH size menu to switch corpora. Download JSON or use chart save controls.

## Verification

Run npm run build and npm test with the local servers running and Google Chrome installed. The integration smoke test expects the populated March replay, insights, evaluation data and embeddings. The socket movement test uses a controlled event in Chrome and does not write to MongoDB.

## Docker alternative

With MongoDB already running as mongo on starstorm_default, run docker compose up -d --build here. Open http://127.0.0.1:4173. This starts an independent API and nginx UI. Stop this pair with docker compose down from this directory. It does not manage the database or the pipeline.

