# HUMAN AI — System Architecture

## 1. High-Level Design

HUMAN AI separates real-time browser I/O from AI credentials and persistent storage:

```text
Browser (React + TypeScript + Tailwind + Three.js)
  ├── ChatPanel / CameraPanel  ──REST (/api/*)──▶  Fastify Backend (127.0.0.1:3001)
  ├── VoiceControls / AudioWorklet ──WS (/api/live)──▶  ├── Gemini Text/Vision (gemini-3.5-flash-lite)
  └── AvatarCanvas (VRM / Procedural 3D)                ├── Gemini Live API (gemini-4-live, v1beta)
                                                        └── SQLite (database/human_ai.db)
```

In development, Vite (`localhost:5173`) proxies `/api` HTTP and WebSocket (`ws: true`) requests to Fastify (`127.0.0.1:3001`), keeping `GEMINI_API_KEY` strictly on the backend.

---

## 2. Module Breakdown

### Frontend (`frontend/src/`)
- **Avatar (`components/Avatar/`)**:
  - `AvatarStage.tsx` lazy-loads `AvatarCanvas.tsx` via `React.lazy` + `Suspense`, manages expression state (`neutral`, `happy`, `surprised`), and provides a local `.vrm` file picker (`URL.createObjectURL`).
  - `AvatarCanvas.tsx` renders either a `@pixiv/three-vrm` model or a procedural 3D humanoid bust with blinking, head/eye motion, and mouth movement driven by `PcmPlayer.getVolume()`.
- **Voice (`hooks/useLiveVoice.ts`, `utils/audio.ts`, `public/pcm-processor.js`)**:
  - `pcm-processor.js` captures mic audio and downsamples to `16 kHz` 16-bit little-endian mono PCM in `100 ms` (`1600`-sample) chunks.
  - `PcmPlayer` decodes incoming `24 kHz` PCM chunks, routes them through an `AnalyserNode` for real-time RMS volume, and on barge-in stops every scheduled source and resets analyser state so lip sync/rings return to neutral immediately.
- **Vision (`components/Camera/CameraPanel.tsx`)**:
  - Webcam is strictly user-activated. Frames are resized to max `640px` width and compressed to JPEG (`0.75`) on an offscreen `<canvas>` only when attached to chat or streamed during an active voice session.
  - Uses the browser's `FaceDetector` API when available for local face count display.
- **Memory & Settings (`components/Settings/`)**:
  - `MemoryModal.tsx` manages saved user facts/preferences; `SettingsModal.tsx` manages preferred language, AI personality, and Gemini Live preset voice.
- **Chat (`components/Chat/`)**:
  - `ChatPanel.tsx` renders assistant replies through a zero-dependency, XSS-safe `MarkdownContent.tsx` component (`utils/markdown.ts`) supporting headings, emphasis, lists, blockquotes, safe `http/https` links, inline code, and fenced code blocks with copy buttons.

### Backend (`backend/src/`)
- **Gemini Text & Vision (`services/gemini/client.ts`)**:
  - Uses `@google/genai` with `gemini-3.5-flash-lite` (configurable via `GEMINI_TEXT_MODEL`).
  - Injects preferred language, personality, and up to 8 pinned/relevant saved memories from `buildMemoryContext()` into `systemInstruction`.
- **Optional Local Ollama Fallback (`services/ollama/client.ts`)**:
  - When `OLLAMA_MODEL` is set, `POST /api/chat` automatically uses Ollama if `GEMINI_API_KEY` is unset, and falls back on Gemini errors when `OLLAMA_FALLBACK_ENABLED=true`.
  - Uses the same `buildMemoryContext()` and supports optional JPEG `images` payloads for vision-capable local models.
- **Gemini Live Proxy (`services/voice/liveSession.ts`)**:
  - Initializes `GoogleGenAI` with `httpOptions: { apiVersion: 'v1beta' }` and connects to `gemini-4-live` (configurable via `GEMINI_LIVE_MODEL`). Browser origin is allow-listed before a session is created and the upstream session closes on client close/error.
  - Bridges browser WebSocket messages (`audio`, `video`, `audioStreamEnd`, `text`, `close`) to `session.sendRealtimeInput()` and forwards server audio, transcriptions, `interrupted`, `turnComplete`, and `goAway` events back to the client.
  - Closes the upstream Gemini Live session immediately when the client WebSocket disconnects.
- **Database (`database/db.ts`, `services/memory/memoryService.ts`)**:
  - Uses Node.js 24 built-in `node:sqlite` (`DatabaseSync`) with `WAL` mode and foreign keys enabled. Context injection uses only pinned/relevant top-K memories (max eight), and each conversation can disable memory injection.
  - Tables: `users`, `conversations`, `messages`, `memories`, `settings`.
