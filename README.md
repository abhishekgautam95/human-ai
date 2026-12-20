# HUMAN AI

Human-Like Real-Time AI Companion powered by Google Gemini (`gemini-3.5-flash-lite` & `gemini-4-live`), React, TypeScript, Tailwind CSS, Fastify, Three.js (VRM), and SQLite.

## Features (MVP)
- **Text & Multilingual Chat:** English, Hindi, and Hinglish support.
- **Real-Time Voice:** Bidirectional Gemini Live audio streaming, live captions, and instant interruption handling.
- **3D Human Avatar:** Three.js + VRM loader (`.vrm` file support + built-in procedural 3D fallback) with blinking, expressions, and speech-driven lip sync.
- **Persistent Memory:** SQLite (`database/human_ai.db`) storing conversations, messages, user memories (add/edit/delete), language, and AI personality.
- **Camera Vision:** User-controlled webcam preview, local face detection, and visual Q&A in both text chat and live voice.

## Requirements
- Linux (tested on Debian 12)
- Node.js `v24+` (uses built-in `node:sqlite`)
- Google Gemini API key

## Installation & Running

1. **Configure environment:**
   ```bash
   cp .env.example backend/.env
   ```
   Edit `backend/.env` and set `GEMINI_API_KEY=your_key_here`.

2. **Install dependencies:**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

3. **Start backend (port 3001):**
   ```bash
   cd backend && npm run dev
   ```

4. **Start frontend (port 5173):**
   ```bash
   cd frontend && npm run dev
   ```

5. Open `http://localhost:5173` in your browser.

## Documentation
- [Architecture](docs/architecture.md)
- [API Documentation](docs/api-documentation.md)
