# HUMAN AI

Human-Like Real-Time AI Companion powered by Google Gemini (`gemini-3.5-flash-lite` for text/vision and `gemini-4-live` for real-time voice), React, TypeScript, Tailwind CSS, Fastify, Three.js (`@pixiv/three-vrm`), and SQLite.

---

## Features (MVP)

- **Text & Multilingual Chat:** Fluent conversation in English, Hindi, and Hinglish with token-by-token SSE streaming (with `Stop` button), persistent history, and safe Markdown/code-block rendering (copyable fenced code blocks).
- **Optional Local Fallback (Ollama):** Set `OLLAMA_MODEL` (and optionally `OLLAMA_FALLBACK_ENABLED=true`) in `backend/.env` to run locally when Gemini is unset or unavailable.
- **Real-Time Voice (Gemini Live):** Bidirectional `16 kHz` mic input (`AudioWorklet`) and `24 kHz` audio output over WebSockets, live captions, bounded reconnect backoff, visible quota/error state, and instant barge-in that stops all scheduled playback.
- **Emotion-Aware 3D Human Avatar:** Lazy-loaded Three.js renderer supporting `.vrm` models (`@pixiv/three-vrm`) plus a built-in stylized humanoid fallback with blinking, eye movement, expressions (`Neutral`, `Smile`, `Surprised`) driven by both text and live voice replies, and audio-driven lip sync.
- **Persistent Memory (SQLite):** Local `database/human_ai.db` with WAL mode, top-K relevant/pinned memory injection, per-conversation Memory On/Off, and a quick Forget Last Turn action.
- **Camera Vision:** Webcam is off by default and opt-in only. Frames are browser-memory JPEGs (`max 640px`), never written to disk, and are sent only for an attached text prompt or active Live voice session.

---

## Project Structure

```text
human-ai/
├── backend/
│   ├── src/
│   │   ├── config/env.ts                # Environment config & validation
│   │   ├── database/db.ts               # SQLite schema & initialization (node:sqlite)
│   │   ├── routes/
│   │   │   ├── health.ts                # GET /api/health
│   │   │   ├── chat.ts                  # POST /api/chat (text + optional imageBase64)
│   │   │   ├── live.ts                  # WS /api/live (Gemini Live proxy)
│   │   │   ├── conversations.ts         # Conversation & message CRUD
│   │   │   ├── memories.ts              # Saved memory CRUD
│   │   │   └── settings.ts              # User language & personality settings
│   │   ├── services/
│   │   │   ├── gemini/client.ts         # Gemini text & multimodal client
│   │   │   ├── memory/memoryService.ts  # SQLite queries & context builder
│   │   │   └── voice/liveSession.ts     # Gemini 4 Live WebSocket session manager
│   │   └── server.ts                    # Fastify entrypoint
│   └── package.json
├── frontend/
│   ├── public/pcm-processor.js          # AudioWorklet 16 kHz PCM capture
│   ├── src/
│   │   ├── components/
│   │   │   ├── Avatar/                  # AvatarStage + lazy-loaded AvatarCanvas
│   │   │   ├── Camera/                  # CameraPanel (webcam + JPEG frame capture)
│   │   │   ├── Chat/                    # ChatPanel (text + camera attachment)
│   │   │   ├── Settings/                # SettingsModal + MemoryModal
│   │   │   └── Voice/                   # VoiceControls (Live mic + captions)
│   │   ├── hooks/useLiveVoice.ts        # WebSocket voice & video session hook
│   │   ├── services/api.ts              # REST API client
│   │   ├── types/chat.ts                # Shared TypeScript interfaces
│   │   ├── utils/audio.ts               # Base64 PCM helpers & PcmPlayer
│   │   └── App.tsx                      # Main application layout
│   └── package.json
├── database/                            # Local SQLite database (gitignored)
├── assets/                              # Local VRM avatars & animations
├── docs/
│   ├── architecture.md                  # System architecture & data flow
│   ├── api-documentation.md             # REST & WebSocket API reference
│   └── development-roadmap.md           # Phase 0-7 completion status
├── .env.example
└── .gitignore
```

---

## Prerequisites

- **OS:** Linux (tested on Debian 12 Bookworm)
- **Node.js:** `v24+` (required for built-in `node:sqlite`)
- **npm:** `v10+`
- **Gemini API Key:** From Google AI Studio (`https://aistudio.google.com/`)

---

## Quick Start

1. **Configure environment variables:**
   ```bash
   cp .env.example backend/.env
   ```
   Open `backend/.env` and set your API key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   ```

2. **Install dependencies:**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

3. **Start the backend (port `3001`):**
   ```bash
   cd backend && npm run dev
   ```

4. **Start the frontend (port `5173`):**
   ```bash
   cd frontend && npm run dev
   ```

5. **Open the app:**
   Visit `http://localhost:5173` in your browser. Verify the status indicator at the top shows `Connected (gemini-3.5-flash-lite)`.

---

## Production Build

```bash
cd backend && npm run build
cd ../frontend && npm run build
```

---

## Troubleshooting

- **Status dot is amber (`GEMINI_API_KEY not set`):** Ensure `backend/.env` has a valid `GEMINI_API_KEY` and restart the backend (`npm run dev`).
- **Port `3001` already in use (`EADDRINUSE`):** An earlier backend instance is still running. Stop it before starting a new one.
- **No audio or echo during Voice mode:** Use headphones to prevent speaker output from triggering mic barge-in (`interrupted`).
- **Camera not working:** Grant browser webcam permissions for `localhost` and ensure no other app is locking `/dev/video0`.

---

## Documentation

- [Architecture](docs/architecture.md)
- [API Documentation](docs/api-documentation.md)
- [Development Roadmap](docs/development-roadmap.md)
