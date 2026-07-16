# Real-Time Multi-Modal Crisis Intelligence Engine

An intelligent disaster monitoring and event intelligence system. It continuously digests social media posts (simulated stream), processes text and image modalities using deep learning classification, fuses outcomes to predict threat categories/severities, clusters reports into single trackable Events using DBSCAN, and broadcasts alerts instantly to connected Leaflet maps and control room dashboards.

---

## Technical Stack Overview

### Frontend

- **Core**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS (v4), Glassmorphism, CSS transition updates
- **Charts**: Recharts (Volume Area, Category Pie, Severity Bar)
- **Maps**: Leaflet Maps (Map markers linked to severity color coding)
- **Updates**: WebSocket client syncing stream updates

### Backend

- **Framework**: FastAPI, Python 3.11
- **Database**: PostgreSQL / SQLite (Automatic SQL-dialect fallback)
- **Cache/Broker**: Redis Pub/Sub (Mock fallback for ease of local run)
- **Pipelines**:
  - _NLP Pipeline_: HuggingFace Transformers (DistilBERT) zero-shot classification + Regex Location extraction + 128D Dense text embeddings.
  - _CV Pipeline_: Torchvision MobileNetV3 image categorization + path-level keyword mock fallback.
  - _Fusion Engine_: Heuristic agreement/conflict weighted resolution algorithms.
  - _Event Intelligence_: Unsupervised DBSCAN density clustering + running spatial/severity centroids.

---

## Folder Structure Walkthrough

```
NLP/
├── backend/
│   ├── app/
│   │   ├── api/            # API Router endpoints (auth, posts, events, alerts, analytics)
│   │   ├── core/           # Configs (Pydantic Settings), Security (bcrypt, JWT)
│   │   ├── db/             # Models schema, Session engine (SQLAlchemy)
│   │   ├── ml/             # NLP pipelines, CV classifiers, Fusion models
│   │   ├── services/       # DBSCAN clustering, simulator loop, WebSocket broadcaster
│   │   └── main.py         # Entrypoint, seeds initial admin roles, WebSocket channel
│   ├── Dockerfile
│   ├── requirements.txt
│   └── test_pipeline.py    # Integration test suite validating ML + DB
├── frontend/
│   ├── src/
│   │   ├── app/            # App pages (Landing, Dashboard, Explorer, Events, Alerts, Trends, Admin)
│   │   ├── components/     # UI Sidebar, Header, Leaflet map wrappers, Layout check
│   │   └── lib/            # REST API client services, WebSockets event dispatchers
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
└── README.md
```

---

## Quick Start (Running Locally)

### 1. Backend API Server Setup

Make sure Python 3.10+ is installed.

```bash
cd backend

# Create a virtual environment
python -m venv .venv

# Install dependencies (pins bcrypt==4.0.1 to avoid passlib wrap bug on Windows)
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\pip install bcrypt==4.0.1

# Run integration tests to verify database & ML pipelines
.\.venv\Scripts\python test_pipeline.py

# Launch FastAPI webserver (runs on http://localhost:8000)
.\.venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend Development Server Setup

Make sure Node.js (18+) is installed.

```bash
cd frontend
# Install packages
npm install

# Run the dev compiler (runs on http://localhost:3000)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. One-Click Launcher (Windows)

After running the initial setup (installing python dependencies and npm packages), you can run both services concurrently using the provided Windows batch script:

- Double-click [run_services.bat](file:///f:/NLP-EL/NLP/run_services.bat) in the root directory.

---

## Docker Compose Deployment

To orchestrate and run the full pipeline including PostgreSQL databases, Redis layers, APIs, and compiled dashboards, execute:

```bash
docker-compose up --build
```

- **Frontend Panel**: `http://localhost:3000`
- **FastAPI Gateway**: `http://localhost:8000`
- **Interactive Swagger Docs**: `http://localhost:8000/docs`

---

## Pre-Configured Operator Roles

Use the following login coordinates to authenticate inside the Dashboard Control Room:

| Username      | Password       | Role          | Capabilities                                           |
| :------------ | :------------- | :------------ | :----------------------------------------------------- |
| **admin**     | `admin123`     | **Admin**     | Full system settings access, manual incident injection |
| **responder** | `responder123` | **Responder** | Acknowledge alarms, resolve event threat status        |
| **viewer**    | (Register new) | **Viewer**    | Read-only access to metrics, maps, explorer tables     |

---

## Project Overview

This project is a real-time multi-modal crisis intelligence engine. It continuously collects simulated social media posts and news inputs, analyzes text and image data with AI models, fuses the outputs to determine crisis type and severity, clusters related reports into events, and streams alerts to a live dashboard.

### Core Capabilities

- Real-time ingestion via a social-media simulator and NewsAPI-style feed.
- NLP classification using HuggingFace zero-shot models plus location extraction.
- Image classification with Torchvision MobileNetV3 and keyword fallback.
- Multi-modal fusion of text and visual signals for stronger crisis detection.
- Event clustering using DBSCAN and semantic embedding similarity.
- Live WebSocket updates for map, chart, event, and alert dashboards.

## How It Works

### Backend

- `backend/app/main.py` launches FastAPI and starts background ingestion.
- `backend/app/api/` exposes REST routes for auth, posts, events, alerts, analytics, and system status.
- `backend/app/core/` manages configuration, security, and settings.
- `backend/app/db/` defines SQLAlchemy models and database session handling.
- `backend/app/ml/` runs NLP, CV, and fusion inference.
- `backend/app/services/` handles simulator ingestion, news ingestion, clustering, and WebSocket broadcasting.

### Frontend

- Built with `Next.js 15`, React, TypeScript, and Tailwind CSS.
- Provides an operator dashboard with maps, charts, timeline views, and event/alert controls.
- Connects to the backend via REST and a persistent WebSocket connection.

### Fusion & Clustering

- Text and image models produce predicted crisis categories plus confidence scores.
- The fusion engine combines both modalities and resolves disagreements.
- Events are matched by category, location, and semantic similarity.
- DBSCAN clusters related posts when no active event exists.

## Results and Validation

### Expected Behavior

- Crisis posts are classified into categories such as `flood`, `fire`, `earthquake`, and `hurricane`.
- Normal/non-crisis content is filtered out.
- Related reports are grouped into the same event when they are close in space and meaning.
- High or critical severity incidents generate alerts and update the dashboard in real time.

### Verification

- `backend/test_pipeline.py` verifies the backend pipeline end-to-end.
- It checks database setup, NLP and CV predictions, fusion logic, clustering, and safety guards for low-confidence or location-less posts.

### Energy Profiling

- The system includes energy and power profiling analysis for the inference pipeline.
- DistilBERT text classification has the highest computation and energy cost.
- MobileNetV3 image inference is efficient and low-overhead in comparison.
- Mock keyword-based fallback is nearly instantaneous and very energy-efficient.

## Running the Project

- Start the backend with `backend/.venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8000`.
- Start the frontend with `frontend/npm run dev` and open `http://localhost:3000`.
- Use `run_services.bat` in the root `NLP` folder to launch both together.
