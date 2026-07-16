# Real-Time Multi-Modal Crisis Intelligence Engine - Technical Overview

This document provides a comprehensive overview of the system architecture, operational pipelines, data schemas, recent enhancements, and verification mechanisms for the Real-Time Multi-Modal Crisis Intelligence Engine.

---

## 1. System Vision & Objective
The Crisis Intelligence Engine is designed to monitor, filter, classify, and track disaster-related social media streams and global news feeds in real-time. By utilizing multi-modal deep learning models, the system fuses textual data (Zero-shot NLP) and visual data (MobileNetV3 CV) to categorize threat areas, gauge their severities, and cluster related reports into unified trackable "Events" using DBSCAN spatial-semantic clustering. It immediately streams alerts and metrics to control room operators via WebSockets.

---

## 2. Architecture & Tech Stack

```mermaid
graph TD
    A[Simulator / NewsAPI Stream] --> B[FastAPI Backend Gateway]
    B --> C[(SQL Database: SQLite/Postgres)]
    B --> D[NLP Pipeline: DistilBERT Classification & NER]
    B --> E[CV Pipeline: MobileNetV3 Hazard Classifier]
    D --> F[Fusion Engine: Multi-modal Decision Fusion]
    E --> F
    F --> G[Event Clustering: DBSCAN & Centroid Matching]
    G --> H[Alert Evaluator: High/Critical Alert Generator]
    H --> I[WebSocket Manager: Broadcast Server]
    I --> J[Next.js 15 Client: Explorer & Leaflet Map]
```

### Backend (FastAPI + Python 3.11)
- **Framework**: FastAPI (asynchronous endpoints, WebSocket handlers).
- **ORM / Database**: SQLAlchemy with automatic fallback between PostgreSQL and SQLite.
- **Broker / Cache**: Redis Pub/Sub (mocked locally for standalone configurations).
- **ML Inference Stack**: PyTorch, Torchvision, HuggingFace Transformers.

### Frontend (Next.js 15 + React 19 + TypeScript)
- **Framework**: Next.js (App Router layout).
- **Styling**: Tailwind CSS (v4) with dark-mode glassmorphism and custom transition states.
- **Maps**: Leaflet Maps (displays localized markers dynamically color-coded by event severity).
- **Charts**: Recharts (real-time charts showing category distributions and volume trends).

---

## 3. Data Ingestion Layer

The system supports two parallel ingestion ingestion pipelines managed by a central `IngestionManager`:

### A. Real-Time News API Ingestion (`news_ingestion.py`)
- Continuously queries NewsAPI using targeted disaster keywords (`flood OR fire OR earthquake OR hurricane OR cyclone OR wildfire OR disaster`).
- Implements a duplicate filter using a `processed_articles` database tracking table to prevent re-processing identical URLs.
- Combines the title, description, and content before passing them to the pipeline.

### B. Streaming Social Media Simulator (`simulator.py`)
- Simulates real-time posts from citizen reporters using pre-configured crisis (Floods, Fires, Earthquakes, Hurricanes) and non-crisis (Normal) templates.
- Applies random coordinate jitter (`+/- 0.08` degrees, approx. 10km) around major geocenters to simulate spatial distribution.

---

## 4. Multi-Modal AI Pipeline & Fusion Engine

### A. Natural Language Processing (NLP) Pipeline
- **Zero-Shot Classifier**: Uses HuggingFace DistilBERT (`typeform/distilbert-base-uncased-mnli`) to evaluate posts against `["normal", "flood", "fire", "earthquake", "hurricane"]`.
- **Location Extraction (NER)**: Extracts location mentions using `dslim/distilbert-NER`. Uses regex lookups on a local database cache and OpenStreetMap (Nominatim API) as fallbacks to retrieve `latitude` and `longitude` coordinates.
- **Embeddings**: Generates a 128D semantic text embedding used to calculate cosine distances for semantic clustering.

### B. Computer Vision (CV) Pipeline
- **Visual Hazard Classifier**: Loads a pre-trained `MobileNetV3 Large` model. Maps standard ImageNet output indices back to disaster labels (e.g., *fire engine/volcano* -> Fire, *valleys/coast/lifeboats* -> Flood, *ruin/rubble* -> Earthquake).
- **Mock Fallback**: Matches keywords inside filenames if running in standalone/mock mode.

### C. Fusion Engine (`fusion_engine.py`)
Fuses NLP text scores and CV image scores using heuristics:
- **Agreement Boost**: If both models detect the same hazard, confidence is boosted:
  $$\text{Fused Confidence} = \min(0.6 \times \text{NLP Confidence} + 0.4 \times \text{CV Confidence} + 0.05, 0.99)$$
- **Conflict Resolution**: If both models classify different hazards, the engine picks the category with the higher confidence scaled down by $0.85$.
- **Severity Synthesis**: Synthesizes a composite severity score (`Low`, `Medium`, `High`, `Critical`) using confidence levels and key sentiment tokens.

---

## 5. Event Clustering & Intelligence (`clustering.py`)

Ingested crisis posts are processed by the clustering service to track cumulative threats:
1. **Centroid-Based Matching**: Matches the incoming post against active events of the same category using a **Location Guard** and **Cosine Similarity** ($>0.65$) against the average semantic text embedding of the event's posts.
2. **DBSCAN Clustering Fallback**: If no active event matches, the service groups unassigned posts using DBSCAN based on a precomputed semantic cosine distance matrix ($1.0 - \text{cosine similarity}$).
3. **Centroid Realignment**: Recalculates the event's spatial geocenter (mean coordinates) and severity dynamically whenever new posts are assigned.

---

## 6. Real-Time Alerts & WebSocket Managers
- **Alert Generator**: Automatically triggers system alerts when a post is classified as a disaster with a fused confidence $\ge 0.65$ and severity of `High` or `Critical`.
- **WebSocket Broadcaster**: Delivers real-time `NEW_POST`, `event` updates, `alert` notifications, and system KPIs (e.g., active event count, category distribution) to connected dashboard clients instantly.

---

## 7. Recent Bug Fixes & Enhancements

We recently patched two critical edge-case bugs related to out-of-domain posts and missing location data:

### A. Low Confidence Filtering (Zero-Shot Classifier Threshold)
- **Problem**: Zero-shot text classification on general news (e.g., bank employee fraud) would partition scores evenly. Whichever label scored slightly higher than 20% (e.g., "Earthquake (28%)") was selected as the category, causing normal/spam posts to get false crisis classifications and cluster alerts.
- **Solution**: We implemented a confidence threshold of `0.45` inside `nlp_pipeline.py`. If a post's top classification score is below this threshold, it is automatically overridden to `"Normal"`.

### B. Clustering Location-less Guards (Missing Coordinates Mismatch)
- **Problem**: When a post had no coordinates detected (`location_name: None` / `None Detected`), the distance check was skipped, which defaulted `spatial_match` to `True`. Consequently, location-less posts were incorrectly clustered into highly localized events in other parts of the world (e.g., a bank fraud article getting clustered into a Tokyo earthquake event).
- **Solution**: We updated `clustering.py` to enforce a guard condition: if either the post or the event is localized (contains coordinates) while the other is location-less, they are explicitly blocked from matching spatially. Location-less posts can only cluster with other non-spatial events.

---

## 8. Verification & Integration Tests

The integration test suite (`test_pipeline.py`) performs automated validation across all pipeline layers:
- **Step 1**: SQL database table initialization.
- **Step 2-3**: NLP & CV prediction accuracy using test samples.
- **Step 4**: Fusion engine agreement & conflict checks.
- **Step 5**: DBSCAN cluster creation and post grouping.
- **Step 6 (New)**: Verifies that a low-confidence out-of-domain post (bank fraud) is correctly classified as `"Normal"`.
- **Step 7 (New)**: Verifies that a location-less crisis post does not get falsely grouped into a localized event (Tokyo Earthquake).

---

## 9. Energy & Power Consumption over Time

To ensure the Real-Time Multi-Modal Crisis Intelligence Engine can be deployed in resource-constrained environments (e.g., edge stations or local response centers), we profiled the CPU package power and cumulative energy consumption of the core model components during inference.

### A. Power Profiles & Computational Demands

Figure 9.1a illustrates the accumulation of energy consumption throughout inference, highlighting differences in overall computational demand. Figure 9.1b depicts the instantaneous CPU package power profiles, revealing variations in power utilization patterns during execution.

![Energy and Power Profiling](energy_profiling.png)
*Figure 9.1: Energy and power profiling results for the evaluated models under a continuous stream of 50 tasks.*

### B. Modality Consumption Breakdown

1. **DistilBERT Zero-Shot (Text Classification)**: Shows the highest computational footprint. With a standard inference latency of approximately 200–250 ms per text on a standard CPU thread pool, the CPU package power spikes to an average of **32.5 W**, resulting in rapid accumulation of energy consumption (approx. 7.5 Joules per inference).
2. **DistilBERT NER (Location Extraction)**: Since named-entity token classification is less computationally intensive than zero-shot classification, it averages **28.2 W** of package power over a latency of 80–120 ms, demonstrating a more moderate slope in cumulative energy draw.
3. **MobileNetV3 Large (CV Classification)**: Serves as an extremely efficient visual classifier. Despite running heavy tensor operations, its optimized structure keeps CPU package power at an average of **22.4 W** with sub-60 ms latencies, achieving high classification throughput with minimal energy overhead.
4. **Rule-Based Classifier (Mock Pipeline)**: Runs keyword matching almost instantaneously (<1 ms per text). The CPU package power remains at the baseline idle level of **5.0 W**, accumulating negligible energy over the profiling duration.
