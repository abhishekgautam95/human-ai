# HUMAN AI

Human-Like Real-Time AI Companion powered by Google Gemini, React, TypeScript, Tailwind CSS, Fastify, and Three.js (VRM).

## Architecture

- **Frontend** (`frontend/`): React + TypeScript + Tailwind CSS (Vite)
- **Backend** (`backend/`): Node.js + Fastify + TypeScript + `@google/genai`
- **Database** (`database/`): SQLite (Phase 5)
- **Assets** (`assets/`): VRM avatars and animations (Phase 4)
- **Docs** (`docs/`): Architecture, roadmap, and API documentation

## Quick Start (Phase 0 & Phase 1)

1. Copy `.env.example` to `backend/.env` and set your `GEMINI_API_KEY`:
   ```bash
   cp .env.example backend/.env
   ```
2. Install dependencies:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
3. Run the backend (port 3001):
   ```bash
   cd backend && npm run dev
   ```
4. Run the frontend (port 5173):
   ```bash
   cd frontend && npm run dev
   ```
5. Open `http://localhost:5173` in your browser.
