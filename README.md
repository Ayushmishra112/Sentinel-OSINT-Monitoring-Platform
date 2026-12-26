# Sentinel: OSINT Monitoring Platform

A hackathon prototype of an open-source intelligence (OSINT) dashboard. It shows how signals from satellites, aircraft, shipping, news and communications could be combined to highlight regions drawing unusual attention.

**[Open the live demo](https://sentinel-osint-monitoring-platform.vercel.app)**

> **All hotspots, scores and events are made-up sample data.** Sentinel is not connected to live intelligence sources and does not predict conflicts.

![Signal Network view: sample signals drawn as a star map with one cluster per threat domain](docs/screenshot.png)

## What you can explore

- **Global View:** a 3D globe with five sample hotspots. Select one to see its attention score, signal sources and event timeline.
- **Signal Network:** 1,500 sample signals across 12 domains, as a star map you can zoom, drag and search, or a 3D explorer. Select a star to see what it links to.
- **Temporal Analysis:** anomaly trends over 24 hours, 7 days or 30 days, what rose at each spike, and a breakdown by region and source.
- **AI summaries:** Gemini can write a short summary of each hotspot's sample figures. Without an API key, you see a prewritten summary.
- **Bookmarks:** save hotspots in your browser to return to later.

## Tech stack

| Part | Built with |
| --- | --- |
| Frontend | React, Tailwind CSS, Framer Motion |
| Visualisation | react-globe.gl, react-force-graph, Recharts |
| Backend | FastAPI |
| AI summaries | Gemini 3.5 Flash-Lite |

## Run locally

You need Python 3, Node.js and Yarn 1.

### 1. Backend

The backend needs no configuration and no database. To change its defaults, create `backend/.env`:

```dotenv
# Turns on AI summaries
GEMINI_API_KEY=
# Optional. Default: gemini-3.5-flash-lite. Change it when Google retires a model.
GEMINI_MODEL=
# Web addresses allowed to call the API, comma separated.
# Default: http://localhost:3000 and http://127.0.0.1:3000
CORS_ORIGINS=
```

If you serve the frontend from another address that is not the backend's own, such as a separate hosting service, add it to `CORS_ORIGINS`.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn server:app --reload --port 8000
```

### 2. Frontend

In a second terminal:

```bash
cd frontend
yarn install
yarn start
```

Open `http://localhost:3000`.

To use a backend at another address, set `REACT_APP_BACKEND_URL` in `frontend/.env`.

## Project structure

```text
backend/server.py         # API and Gemini summaries
frontend/src/components/  # Globe, network, timeline and panels
frontend/src/data/        # Sample data
```
