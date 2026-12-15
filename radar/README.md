# StarStorm Radar

This self-contained dashboard uses the sibling FastAPI service. It runs on its own ports so the other frontend can run independently. Use the existing MongoDB instance. No pipeline reset or replay is required.

## Local development

From this directory in PowerShell, start the API with Python 3.11 and uv.

```powershell
Set-Location ../../starstorm-api
$env:MONGO_URI='mongodb://127.0.0.1:27018'
$env:MODEL_DIR=(Resolve-Path ../starstorm-pipeline/data/models/all-MiniLM-L6-v2).Path
$env:CORS_ORIGINS='http://localhost:5183,http://127.0.0.1:5183'
uv run --frozen uvicorn app.main:app --port 8013
```

In a second terminal from the radar directory with Node 22.14 or later, run the following.

```powershell
npm ci
npm run dev
```

Open http://localhost:5183. Set API_URL before starting Vite to change the upstream. The backend must allow the frontend origin. The same proxy serves REST and WebSocket traffic.

## Reading the dashboard

- Connected means the browser has a socket to FastAPI. Check Pipeline for the latest producer timestamp. Event counts come from finalized windows.
- Playback reconstructs alert status from stored start and end times. It only affects the dashboard and uses the final recorded scores and categories. Other pages show stored results. The sparkline shows recorded top-ten appearances in the latest 24 windows. A zero can mean outside the top ten.
- The Repositories view starts with 100 leaders. Search by name returns up to 20 hits. Meaning search uses the embedding model.
- Collections shows a read-only projection of ten records per page. ID filtering and field discovery apply to the displayed page.
- Accuracy reads stored evaluations. Run the original batch jobs to add data. All timestamps use UTC.

## Verification

Run npm run build for a type check and production bundle. For the replay integration checks start both services, run npx playwright install chromium --only-shell and npm test. The tests assume the populated March 12 replay with LSH results. One test simulates WebSocket events in the browser. It never writes to MongoDB.

## Container

Build with docker build -t starstorm-radar . and run with docker run --rm -p 127.0.0.1:5183:80 -e API_HOST=api:8000 --network YOUR_API_NETWORK starstorm-radar. Use the actual API service name and Docker network. The API must accept the browser origin. Keep this unauthenticated demo local.