# 🥁 BeatMotion

**Play Musical Instruments in Your Browser Using Computer Vision — No Physical Hardware Needed.**

BeatMotion is a premium, interactive web application that allows users to play virtual musical instruments using real-time hand tracking and computer vision. By leveraging your webcam, BeatMotion translates 21 coordinates per hand into expressive drum strikes, piano notes, guitar strums, theremin pitch sweeps, and pad triggers.

Developed by [ikhwanand](https://github.com/ikhwanand).

---

## ✨ Key Features

- **🖐️ 5 Virtual Instruments**:
  - **Virtual Drum Kit 🥁**: Hit 7 drum zones (Snare, Kick, Hi-Hat, Toms, Crash, Ride) using downward striking velocity.
  - **Air Piano 🎹**: Play notes across a 2-octave range (C4-C6) with support for black keys by pressing fingertips downwards.
  - **Air Guitar 🎸**: Select chords with your left hand vertical position and strum strings by moving your right index finger across the screen.
  - **Hand Theremin 🎵**: Control pitch continuously on the X-axis and volume on the Y-axis. Automatically mutes when hands leave the camera frame.
  - **Gesture Beat Pad 🪘**: Divides the screen into a 4x4 spatial grid. Trigger drum machine samples by entering pad cells.
- **🎥 Real-Time Hand Tracking**: Uses **MediaPipe Hands** to infer 21 3D hand landmarks directly in the browser at 30+ FPS and <50ms latency.
- **💾 Session Recording & Playback (CRUD)**:
  - Record your jam sessions with high-fidelity timing offsets.
  - Save sessions to a local SQLite database with custom names via a top-aligned, glassmorphism modal.
  - View, play back, rename, and delete sessions directly from the home page dashboard.
- **🎨 Premium Neon Dark UI**: Sleek, immersive aesthetic featuring glassmorphism cards, glowing indicator animations, particle systems, and canvas overlays.

---

## 🛠️ Technology Stack

### Frontend
- **React 18 + Vite** — High-performance frontend build pipeline.
- **TypeScript** — Static type-safety.
- **MediaPipe Hands WASM** — Real-time hand landmark tracking.
- **Tone.js & Web Audio API** — High-fidelity synthesis and low-latency audio scheduler.
- **TanStack Router** — Fully type-safe routing.
- **Canvas API** — Real-time skeletal overlay rendering.

### Backend
- **FastAPI** — Modern, high-performance web API framework for Python.
- **SQLAlchemy** — Flexible ORM for database operations.
- **SQLite** — Lightweight metadata database.
- **Pydantic v2** — Data parsing and schemas.
- **uv** — Fast Python package installer and resolver.

---

## 🏗️ Project Architecture

```
beatmotion/
├── frontend/                  # React + Vite + TypeScript App
│   ├── public/                # Static audio samples
│   ├── src/
│   │   ├── components/        # Layout, WebcamFeed, and SessionRecorder
│   │   ├── routes/            # TanStack Router page views (drums, piano, etc.)
│   │   ├── utils/             # API client, audio synthesis helpers
│   │   ├── styles.css         # Styling system & custom neon theme
│   │   └── main.tsx
│   └── package.json
│
├── backend/                   # FastAPI Backend
│   ├── app/
│   │   ├── main.py            # FastAPI main router setup
│   │   ├── database.py        # Database setup & session injection
│   │   ├── models.py          # SQLAlchemy models (Sessions, Presets)
│   │   ├── schemas.py         # Pydantic schemas (SessionCreate, SessionUpdate)
│   │   └── routers/           # API router endpoints
│   ├── pyproject.toml
│   └── uv.lock
```

---

## 🚀 Getting Started

### 1. Prerequisites
- A desktop web browser (Chrome, Edge, or Firefox recommended).
- A working webcam.
- **Node.js** (v18+) and **Python** (3.10+).

### 2. Running the Backend
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Set up a virtual environment and install dependencies using `uv`:
   ```bash
   uv venv
   source .venv/Scripts/activate  # On Linux/macOS: source .venv/bin/activate
   uv pip install -r requirements.txt
   ```
3. Run the FastAPI development server:
   ```bash
   uv run uvicorn app.main:app --reload --port 8000
   ```
   The backend will be running at `http://localhost:8000`.

### 3. Running the Frontend
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the Vite development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your web browser to start playing!

---

## 🤝 Developer
- **GitHub**: [@ikhwanand](https://github.com/ikhwanand)
- **Project Repository**: [github.com/ikhwanand/BeatMotion](https://github.com/ikhwanand/BeatMotion)
