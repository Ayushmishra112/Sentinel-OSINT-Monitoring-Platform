# Sentinel: OSINT Monitoring Platform

A hackathon prototype of an open-source intelligence (OSINT) dashboard. It shows where public attention is rising: news volume, disaster and earthquake reports, and other open sources, compared with what is usual for each region.

**[Open the live demo](https://sentinel-osint-monitoring-platform.vercel.app)**

> **The demo shows made-up sample data.** The pipeline for real data is in this repository, but it has to be hosted and switched on. Sentinel measures volume of coverage. It does not measure danger or predict events.

![Signal Network view: sample signals drawn as a star map with one cluster per domain](docs/screenshot.png)

## What you can explore

- **Global View:** a 3D globe with five regions. Select one to see its attention score, sources, timeline and summary.
- **Signal Network:** a star map you can zoom, drag and search, or a 3D explorer. With real data, a link means two things were mentioned together, and you can open the articles.
- **Temporal Analysis:** 24 hours, 7 days or 30 days against the usual level, with each spike and what rose with it.
- **Sources:** where every figure comes from, the state of each source, and how the scores are worked out.
- **AI summaries:** written by Gemini on the server from collected items. Every statement cites an item.

## Sample or live

A badge at the top of every screen says which you are looking at.

| Setting | What you see |
| --- | --- |
| Frontend built without `REACT_APP_BACKEND_URL` | Sample data bundled with the app |
| Backend with `DATA_MODE=sample` (default) | The same sample data, served by the API |
| Backend with `DATA_MODE=live` | What the collectors have gathered. Anything not collected shows as `—` |

## Run locally

You need Python 3, Node.js and Yarn 1.

### 1. Backend

The backend needs no configuration. It keeps its database in a local SQLite file.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-run.txt
uvicorn server:app --reload --port 8000
```

### 2. Frontend

In a second terminal:

```bash
cd frontend
yarn install
yarn start
```

Open `http://localhost:3000`. In development the app looks for the backend at `http://localhost:8000`. To run the frontend alone on sample data, set `REACT_APP_BACKEND_URL=none` in `frontend/.env`.

## Switch to real data

1. Copy `backend/env.example` to `backend/.env` and set `DATA_MODE=live`.
2. Collect, and keep collecting every five minutes:

   ```bash
   cd backend
   python -m sentinel.collect --every 300
   ```

   The first run fetches 90 days of news history. Expect several minutes, because GDELT asks for one request every few seconds.
3. Restart the backend.

### Sources

| Source | Gives | What you need |
| --- | --- | --- |
| [GDELT](https://www.gdeltproject.org/) | News volume, headlines, network links | Nothing |
| [USGS](https://earthquake.usgs.gov/) | Earthquakes | Nothing |
| [GDACS](https://www.gdacs.org/) | Disaster alerts | Nothing |
| [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/) | Heat detections | `FIRMS_MAP_KEY` (free) |
| [Cloudflare Radar](https://radar.cloudflare.com/) | Internet outages | `CLOUDFLARE_API_TOKEN` (free, non-commercial) |
| [ReliefWeb](https://reliefweb.int/) | Humanitarian reports | `RELIEFWEB_APPNAME` (approval needed) |
| [ACLED](https://acleddata.com/) | Conflict events | `ACLED_EMAIL`, `ACLED_PASSWORD` (commercial use is paid) |
| [OpenSky](https://opensky-network.org/) | Aircraft counts | `OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET` (ask permission first) |
| Gemini | Summaries | `GEMINI_API_KEY` (paid per use) |

A source with an empty setting shows **Not set up** and is never called. Read each source's terms before you publish: several do not allow commercial use.

> **The collectors have not yet run against the live services.** Their tests use replies written to each service's documented format. Check the Sources tab after your first run and fix any source marked **Failing**.

## Put it online

The frontend can stay on Vercel. The backend needs a host that runs all the time, because the collector must run every few minutes.

1. Deploy `backend/` with its `Dockerfile`, with a Postgres database. Set `DATA_MODE=live` and `DATABASE_URL`.
2. Run a second process from the same image: `python -m sentinel.collect --every 300`.
3. Set `CORS_ORIGINS` on the backend to the frontend's address.
4. Set `REACT_APP_BACKEND_URL` on Vercel to the backend's address and redeploy.

To try the whole stack on one machine with Docker:

```bash
DB_PASSWORD=choose-one docker compose up --build
```

### Limits and safety

- Requests are limited to `RATE_LIMIT_PER_MINUTE` (120) per visitor. Behind a hosting proxy, set `FORWARDED_ALLOW_IPS`, or all visitors share one limit.
- AI summaries stop at `LLM_DAILY_CAP` (50) a day. There is one per region per hour.
- Set `ALERT_WEBHOOK_URL` to be told when a source stops updating.
- The API has no sign-in. Anyone who can reach it can read the figures and request the five summaries.

## Tests

```bash
pip install -r backend/requirements.txt
python -m pytest tests
```

```bash
cd frontend
CI=true yarn test --watchAll=false
```

Set `TEST_DATABASE_URL` to a throwaway Postgres database to run the storage tests against Postgres. The tests empty it.

## Project structure

```text
backend/server.py               # entry point
backend/sentinel/api.py         # the HTTP API
backend/sentinel/collectors/    # one file per source
backend/sentinel/scoring.py     # how the figures are worked out
backend/sentinel/network.py     # the signal network
backend/sentinel/summaries.py   # AI summaries from stored items
frontend/src/components/        # screens and panels
frontend/src/lib/data/          # loading from the API or the sample
frontend/src/data/              # sample data
```
