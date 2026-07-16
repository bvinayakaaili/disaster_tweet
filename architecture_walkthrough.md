# Real-Time Multi-Modal Crisis Intelligence Engine - Architecture Walkthrough

This document provides a detailed breakdown of the system architecture, ingestion flow, machine learning pipelines, event intelligence clustering, and control room visualization dashboard.

---

## 1. System Architecture Overview

The system consists of two main components:
1. **FastAPI Backend (`/backend`)**: Ingests, processes, and stores social media posts and images. It handles text classification (HuggingFace/Rule-based), image classification (PyTorch/Rule-based), fuses both modalities, clusters results using DBSCAN, and broadcasts updates over WebSockets.
2. **Next.js 15 Frontend (`/frontend`)**: A TypeScript-based dashboard that connects to the FastAPI backend over REST APIs and a persistent WebSocket channel. It displays real-time key metrics, interactive Leaflet maps, trend graphs, and control options for operator triage.

```mermaid
graph TD
    A[Simulator / Manual Ingest] --> B[FastAPI Endpoint /posts/ingest]
    B --> C[(SQL Database: SQLite/PostgreSQL)]
    B --> D[NLP Pipeline: Category, NER Locations, Embeddings]
    B --> E[CV Pipeline: Image Categorization]
    D --> F[Fusion Engine: Weighting & Conflict Resolution]
    E --> F
    F --> G[Event Clustering: Spatial + Centroid Cosine Similarity & DBSCAN]
    G --> H[Alert Evaluator: Critical/High Alerts]
    H --> I[WebSocket Manager: Real-time Client Broadcast]
    I --> J[Next.js Dashboard & Leaflet Map]
```

---

## 2. Ingestion Layer

Data enters the system via two channels:

### A. Simulated Social Media Feed (`backend/app/services/simulator.py`)
* **Simulation Loop**: When FastAPI starts up, if `SIMULATION_ACTIVE` is enabled in `config.py`, the `IngestionSimulator` spins up an asynchronous background task (`asyncio.create_task(self.run_loop())`).
* **Interval Ingestion**: Every few seconds (`SIMULATION_INTERVAL`, default `4` seconds), it selects a template from a set of pre-defined scenarios (`SIMULATED_TEMPLATES`) representing:
  * **Floods**
  * **Fires**
  * **Earthquakes**
  * **Hurricanes**
  * **Normal (Non-crisis)**
* **Geospatial Jitter**: To mimic true spatial distribution, it adds a small random coordinate jitter (`+/- 0.08` degrees, approx. 8-10 km) around default city coordinates (e.g. NYC, Miami, Tokyo).

### B. Manual Event Injection (`backend/app/api/posts.py`)
* **Manual Post Endpoint**: Operators can upload images via `/api/v1/posts/upload-image` and submit custom posts through `/api/v1/posts/ingest`.
* Manual posts are processed through the identical pipeline (`simulator.ingest_and_process_post`) as simulated posts, ensuring full consistency.

---

## 3. The Multi-Modal AI Pipeline

When a post is ingested, it undergoes parallel NLP and CV classification, followed by joint decision fusion.

### A. NLP Pipeline (`backend/app/ml/nlp_pipeline.py`)
* **Text Classification**: 
  * If `MOCK_AI_MODELS` is `False`, it loads a HuggingFace zero-shot classification pipeline using **DistilBERT** (`typeform/distilbert-base-uncased-mnli`). It runs prediction against the categories: `["normal", "flood", "fire", "earthquake", "hurricane"]`.
  * If in mock mode, it uses keyword frequencies defined in `CRISIS_KEYWORDS` to classify the post.
* **Geocenter Extraction (NER)**: Scans the text for mentions of cities listed in `GEOCENTER_MAP` (e.g., Tokyo, LA, Miami). If matched, it extracts the target latitude and longitude. If the post does not specify coordinates, it defaults them to the first extracted city.
* **Sentiment & Severity Classifier**: Translates post distress tokens (e.g., `"trapped"`, `"emergency"`, `"damage"`) to a sentiment score (`Negative`/`Neutral`) and text severity status (`Low`, `Medium`, `High`, `Critical`).
* **Text Embeddings**: Generates a 128D semantic text vector. In mock mode, this is simulated using a deterministic pseudo-random offset based on the classified category to guarantee that similar crisis posts form tight spatial clusters for DBSCAN.

### B. CV Pipeline (`backend/app/ml/cv_pipeline.py`)
* **Hazard Image Classifier**:
  * Real Mode: Loads a pre-trained **MobileNetV3 Large** model via `torchvision.models`. It processes images through standard resizing, center cropping, and tensor normalization.
  * ImageNet Mapping: Maps ImageNet classes back to crisis domains (e.g., fire engine (555) -> Fire; lakeside (973)/valley (975) -> Flood; ruin/rubble (755) -> Earthquake).
  * Mock Mode: Classifies the image by checking if keywords (e.g. `"flood"`, `"fire"`, `"hurricane"`) are present in the image's filename.

---

## 4. Multi-Modal Decision Fusion (`backend/app/ml/fusion_engine.py`)

The `FusionEngine` takes the category labels and confidences from both NLP and CV pipelines and combines them using weighted heuristics:

* **Agreement Boost**: If NLP and CV agree (e.g. both identify a "Flood"), confidence is boosted:
  $$\text{Fused Confidence} = \min(0.6 \times \text{NLP Confidence} + 0.4 \times \text{CV Confidence} + 0.05, 0.99)$$
* **Disaster-Normal Split**: If one model detects a disaster but the other classifies it as normal, it defaults to the disaster category with a scaled-down confidence score (reflecting the modality conflict).
* **Direct Conflict Resolution**: If both models predict different disasters (e.g., NLP says "Fire" but CV says "Flood"), the engine picks the category with the higher confidence and scales it down by a factor of $0.85$.
* **Severity Synthesis**: Determines severity using a composite of confidence thresholds and text-based severity flags. A "High" severity post is upgraded to "Critical" if the fused confidence exceeds $0.85$.

---

## 5. Event Intelligence & Clustering (`backend/app/services/clustering.py`)

Once a post is classified as a disaster, it is processed by the event clustering service to group individual reports into unified trackable events:

1. **Active Event Matching**:
   * The service searches for "Active" events of the *same category*.
   * **Spatial Guard**: If geographic coordinates are present, the post must be within `3.0` degrees (approx. 300km) of the event's centroid.
   * **Semantic Match**: The service computes a centroid embedding (average normalized text vector) of all posts already belonging to that event. It then calculates the **cosine similarity** between the new post's embedding and the centroid.
   * If the similarity is $> 0.65$, the post is assigned to this existing event. The event's centroid location and overall severity are recalculated.
2. **DBSCAN Clustering Fallback**:
   * If no existing event matches, the service fetches up to 50 unassigned posts of the same category.
   * If the number of posts meets `DBSCAN_MIN_SAMPLES` (default `2`), it runs the DBSCAN algorithm using a precomputed cosine distance matrix ($1.0 - \text{cosine similarity}$).
   * If the new post clusters with others (label $\neq -1$), a **new Event** is created: `"[Category] Outbreak near [Location Name]"`. All posts in the cluster are assigned to it, and its initial coordinates are calculated as the mean coordinates of all member posts.

---

## 6. Real-Time Alerting and WebSocket Broadcasting

### A. Alert Generation
If a post is marked as a disaster, has a fused confidence $\geq 0.65$, and falls under a `High` or `Critical` severity level, the system writes a new record to the `alerts` database table (linked to the corresponding post and event).

### B. WebSocket Broadcasting (`backend/app/services/websocket_manager.py`)
FastAPI maintains active client sockets via `/ws`. On every new post, the backend compiles a notification payload consisting of:
* **`NEW_POST`**: The complete post details, classifications, location properties, and image file paths.
* **`event`**: (If created or updated) Updated coordinate centroid, severity, and post counts.
* **`alert`**: (If triggered) The message, severity, and event link.
* **`metrics`**: Recalculated system-wide KPIs.

This entire payload is broadcasted in real time to all connected web interfaces via `websocket_manager.broadcast()`.

---

## 7. Next.js Frontend Control Room Dashboard

The frontend acts as an operator console to visualize data and manage responses:

* **Real-Time API Wrapper (`frontend/src/lib/api.ts`)**: Manages token-based JWT headers (`localStorage`) and encapsulates routes to execute CRUD actions on posts, events, alerts, and analytics.
* **Interactive Maps (`frontend/src/components/Map.tsx`)**: Integrates Leaflet inside Next.js. Map tiles are loaded in dark mode, and markers represent live events or individual reports dynamically color-coded by severity:
  * ● **Critical** (Red)
  * ● **High** (Orange)
  * ● **Medium** (Yellow)
  * ● **Low** (Blue)
* **Real-Time updates**: When the WebSocket receives payloads, the UI instantly repopulates data tables, pans maps, triggers warning badges, and updates charts without requiring page refreshes.
* **Triage Capabilities**:
  * **Alert Center**: Allows responders to acknowledge alarms or manually escalate them.
  * **Event Explorer**: Allows operators to review all posts associated with an event, rename events, or mark them as "Resolved" once the threat has passed.
