# Intelligent Data Pipeline

A full-stack real-time data pipeline management platform — monitor, control, and debug data pipelines with live metrics, log streaming, run history, and stage-level observability.

---

## Tech Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 18 + Vite, React Router, Recharts |
| Backend   | Node.js + Express + Socket.io |
| Styling   | Pure CSS, dark industrial theme, CSS variables |
| Real-time | WebSocket via Socket.io |
| Fonts     | JetBrains Mono + Outfit |

---

## Quick Start

### 1. Backend

```bash
cd backend
npm install
npm run dev
# API → http://localhost:4001
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# UI → http://localhost:3001
```

Open **http://localhost:3001**

---

## Project Structure

```
intelligent-data-pipeline/
├── backend/
│   ├── server.js          # Express REST API + Socket.io
│   └── package.json
│
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── package.json
    └── src/
        ├── main.jsx               # Router entry point
        ├── styles/global.css      # Design tokens + shared classes
        ├── utils/api.js           # All HTTP calls
        ├── hooks/useSocket.js     # Socket.io React hook
        ├── components/
        │   ├── Layout.jsx         # Collapsible sidebar + topbar
        │   └── Layout.css
        └── pages/
            ├── Dashboard.jsx      # Live metrics, health cards, charts
            ├── Pipelines.jsx      # Full CRUD + stage builder
            ├── Runs.jsx           # Run history with stats
            ├── Logs.jsx           # Live terminal log stream
            ├── Metrics.jsx        # Throughput, latency, error rate charts
            └── Settings.jsx       # Platform config + toggles
```

---

## Features

### Dashboard
- Live stat cards: active pipelines, records processed, health, errors
- Real-time area chart: throughput + errors (updates every 2 sec)
- Bar chart: p50/p95/p99 stage latency
- Pipeline health cards with one-click run trigger

### Pipelines
- Create pipelines with custom source → destination → stage builder
- Pause / resume / delete with live status updates
- Filter by status, search by name / tag / source
- Stage flow visualization inline

### Run History
- Full run log with records in/out, success rate, duration
- Real-time updates: new runs appear instantly
- Filter by status (running / success / failed)

### Live Logs
- Terminal-style log viewer with color-coded levels
- Real-time streaming — new entries animate in
- Pause/resume stream, clear, filter by level or search text

### Metrics
- Full-width 50-point throughput time series
- Stage latency bar chart (p50 / p95 / p99)
- Error rate line chart over time
- Horizontal bar: pipeline comparison by volume
- Health snapshot table across all pipelines

### Settings
- General: name, timezone, retention, concurrency
- Connection defaults: batch size, timeouts, retries
- Notifications: toggle per event type + latency threshold
- Security: encryption, audit logging, CORS, API key management
- Toggle components for boolean settings

---

## API Reference

| Method | Path                          | Description                  |
|--------|-------------------------------|------------------------------|
| GET    | /api/summary                  | Dashboard summary stats      |
| GET    | /api/metrics/throughput       | 30-point throughput series   |
| GET    | /api/metrics/latency          | Stage latency percentiles    |
| GET    | /api/pipelines                | List all pipelines           |
| POST   | /api/pipelines                | Create new pipeline          |
| PATCH  | /api/pipelines/:id            | Update pipeline              |
| DELETE | /api/pipelines/:id            | Delete pipeline              |
| POST   | /api/pipelines/:id/toggle     | Pause / resume               |
| POST   | /api/pipelines/:id/run        | Trigger manual run           |
| GET    | /api/runs                     | Run history (paginated)      |
| GET    | /api/logs                     | Filtered log entries         |

### WebSocket Events (Server → Client)

| Event             | Payload                                              |
|-------------------|------------------------------------------------------|
| metrics:tick      | `{ records, errors, ts, pipelines[] }`               |
| pipeline:created  | Pipeline object                                      |
| pipeline:updated  | Pipeline object                                      |
| pipeline:deleted  | `{ id }`                                             |
| run:started       | Run object                                           |
| run:completed     | Run object with final stats                          |
| log:new           | Log entry `{ id, level, pipelineId, message, ts }`   |

---

## Extending

### Real database
Replace in-memory arrays in `backend/server.js` with a Postgres client (`pg`) or ORM (`prisma`).

### Real pipeline execution
Integrate Apache Airflow, Prefect, or a custom runner — call their APIs from the toggle/run endpoints.

### Auth
Add `express-jwt` + a `/api/auth/login` route. Protect routes with middleware.

### Deploy
- **Backend**: Railway, Render, Fly.io
- **Frontend**: Vercel / Netlify — `npm run build` → deploy `dist/`
- Set `VITE_API_URL=https://your-api.com` in `frontend/.env`
