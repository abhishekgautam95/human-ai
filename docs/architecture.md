# HUMAN AI Architecture

## Overview
HUMAN AI is a modular real-time AI companion running locally on Linux:

- **Frontend (`frontend/`)**: React + TypeScript + Tailwind CSS + Three.js (`@pixiv/three-vrm`).
- **Backend (`backend/`)**: Fastify + `@fastify/websocket` + `@google/genai` (`v1beta` for Gemini Live).
- **Database (`database/human_ai.db`)**: SQLite via Node.js 24 built-in `node:sqlite` (`DatabaseSync`).

## Data Flow
1. **Text Chat & Visual QA**: `POST /api/chat` sends text + optional compressed JPEG frame (`imageBase64`) + conversation history + saved SQLite memories to `gemini-3.5-flash-lite` and stores both turns in SQLite.
2. **Real-Time Voice & Video**: Browser `AudioWorklet` (`16 kHz` PCM) and optional `CameraPanel` JPEG frames stream over `WS /api/live` to `gemini-4-live`. Incoming `24 kHz` PCM audio is queued in `PcmPlayer` with `AnalyserNode` volume extraction for lip-sync and instant `interrupted` playback cancellation.
3. **Avatar Rendering**: `AvatarCanvas` (lazy-loaded) renders either a user-selected `.vrm` model or a procedural 3D humanoid bust with blinking, eye movement, expressions, and speech-driven mouth animation.
