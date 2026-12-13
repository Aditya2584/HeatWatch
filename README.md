# HeatWatch – AI-Powered Urban Heat Intelligence Platform

## Overview

HeatWatch is a full-stack urban temperature intelligence dashboard built as a Software Development Internship evaluation project for **FortyGuard**. It connects a React + Tailwind CSS + Leaflet frontend to an Express.js backend proxy that integrates with the **FortyGuard Temperature API** (`https://api.fortyguard.com/v1`) using an asynchronous task-submission and polling workflow.

## Problem Statement

Urban heat islands create localized thermal disparities across cities that affect public health, energy demand, and urban planning. Planners and analysts need an intuitive interface to submit geographic areas of interest (AOIs), track asynchronous geospatial processing jobs, inspect temperature distributions, and export structured analysis reports without exposing provider credentials.

## Features

- **Backend API Proxy**: Express.js server with ES Modules, CORS protection, centralized error handling, and `GET /api/health` diagnostics.
- **FortyGuard Heatmap Integration**: `POST /api/temperature/heatmap` validates GeoJSON AOI payloads and forwards requests to FortyGuard with server-side `api-key` authentication.
- **Asynchronous Task Lifecycle**: `GET /api/temperature/status/:activityId` normalizes provider states (`SUBMITTED`, `PROCESSING`, `COMPLETED`, `FAILED`, `TIMED_OUT`) and preserves completed GeoJSON results.
- **Resilient Frontend Polling**: 5-second interval polling up to 10 minutes with bounded transient `404` and network-error retries, duplicate-loop prevention, and unmount/user cancellation.
- **Interactive Geospatial Map**: React Leaflet + OpenStreetMap visualization with dynamic 4-stop temperature color scaling (blue → yellow → orange → red), feature selection, tooltips, bounds fitting, and legend toggling.
- **Analytics & PDF Export**: Real-data-only summary cards, Recharts distribution charts, feature property inspector, and zero-dependency `.pdf` report export.

## Technology Stack

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Leaflet, Leaflet, Recharts, Lucide React
- **Backend**: Node.js 24, Express 4, CORS, dotenv (ES Modules)
- **Testing & Linting**: Node.js built-in test runner (`node:test`), `oxlint`

## Architecture

```text
React Dashboard (Vite :5173)
   │
   ├── GET  /api/health
   ├── POST /api/temperature/heatmap     ──►  Express Backend (:5000)
   └── GET  /api/temperature/status/:id         │  (holds FORTYGUARD_API_KEY)
                                                ▼
                                     FortyGuard API (api.fortyguard.com/v1)
                                       ├── POST /heatmap
                                       └── GET  /status/{activity_id}
```

- All FortyGuard credentials remain exclusively on the Express backend.
- The frontend never calls FortyGuard directly.

## Folder Structure

```text
FortyGuard/
├── Backend/
│   ├── src/
│   │   ├── config/          # Environment variable configuration
│   │   ├── controllers/     # Health and temperature route controllers
│   │   ├── middleware/      # 404 and centralized error-handling middleware
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # FortyGuard HTTP client & timeout/error mapping
│   │   └── utils/           # AppError and task state normalization
│   ├── tests/               # Unit, validation, and integration tests
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── Frontend/
│   ├── src/
│   │   ├── components/      # Sidebar, Header, Map, Analytics, TaskStatus, etc.
│   │   ├── data/            # US city AOI presets and navigation config
│   │   ├── hooks/           # useTaskPolling lifecycle hook
│   │   ├── services/        # Centralized backend API client & polling service
│   │   └── utils/           # Geospatial, metric extraction, and PDF export
│   ├── tests/               # Polling, API client, geospatial, and PDF tests
│   ├── .env.example
│   └── package.json
├── FORTYGUARD_EVALUATION.md
└── README.md
```

## Installation & Setup

### 1. Environment Variables

**Backend (`Backend/.env`)** — copy `Backend/.env.example`:
```env
PORT=5000
FORTYGUARD_API_KEY=your_fortyguard_api_key_here
CLIENT_ORIGIN=http://localhost:5173
```

**Frontend (`Frontend/.env`)** — copy `Frontend/.env.example`:
```env
VITE_API_BASE_URL=http://localhost:5000
```

### 2. Backend Startup

```bash
cd Backend
npm install
npm run dev     # Development with node --watch
# or
npm start       # Production
```

Verify health: `GET http://localhost:5000/api/health`

### 3. Frontend Startup

```bash
cd Frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## FortyGuard API Integration & Task Lifecycle

1. **Submission**: The frontend sends a GeoJSON `Polygon` FeatureCollection, `date_time` (`start_date`, `start_time`, `filter_type: 1`), and `granularity: 100` to `POST /api/temperature/heatmap`.
2. **Backend Forwarding**: `fortyguardService.js` attaches the `api-key` header and forwards to `POST https://api.fortyguard.com/v1/heatmap` without automatic retries (preventing duplicate tasks).
3. **Activity ID**: On HTTP `202`, the backend returns `activityId` (`data.activity_id`).
4. **Polling**: `taskPollingService.js` polls `GET /api/temperature/status/:activityId` every 5 seconds (up to 10 minutes) and normalizes `data.status`:
   - `Processing` → `PROCESSING`
   - `Completed` / `Succeeded` → `COMPLETED` (stops polling, preserves GeoJSON/result payload)
   - `Failed` / `Error` → `FAILED` (stops polling, displays error)
   - Duration > 10 minutes → `TIMED_OUT`

## Screenshots

- `[Placeholder: Dashboard Overview & Temperature Cards]`
- `[Placeholder: Interactive Leaflet Heatmap & Feature Inspector]`
- `[Placeholder: Asynchronous Task Status & PDF Export]`

## Deployment Readiness

### Backend (Render)
- **Root Directory**: `Backend`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Environment Variables**:
  - `PORT=5000` (or Render-assigned `PORT`)
  - `FORTYGUARD_API_KEY=<your-key>`
  - `CLIENT_ORIGIN=https://<your-vercel-domain>.vercel.app`
  - `NODE_ENV=production`

### Frontend (Vercel)
- **Root Directory**: `Frontend`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variables**:
  - `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com`

## Known Limitations

- **Regional Coverage**: Testing `POST /v1/heatmap` with the quickstart New York City polygon (`2024-07-15`) returned HTTP `400` from FortyGuard indicating the requested location is outside currently supported U.S. coverage.
- **Unimplemented Sections**: `Saved Reports` and `Settings` in the sidebar are placeholders reserved for future milestones.

## Future Improvements

- Persist completed analyses and saved reports in MongoDB.
- Add AI-generated urban heat mitigation recommendations.
- Support custom polygon drawing directly on the Leaflet map.
