# HUMAN AI — API Documentation

Base URL: `http://127.0.0.1:3001` (proxied from frontend via `/api`)

---

## 1. Health Check

### `GET /api/health`
Returns server status and Gemini configuration state.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "human-ai-backend",
  "geminiConfigured": true,
  "model": "gemini-3.5-flash-lite",
  "ollamaConfigured": false,
  "ollamaModel": null,
  "ollamaFallbackEnabled": false,
  "timestamp": "2026-12-20T18:30:00.000Z"
}
```

---

## 2. Text & Visual Q&A Chat

### `POST /api/chat`
Sends a user message (and optional camera JPEG frame) to Gemini and persists both turns if `conversationId` is provided.

**Request Body:**
```json
{
  "conversationId": "optional-uuid",
  "message": "What am I holding?",
  "history": [
    { "role": "user", "content": "Hi" },
    { "role": "assistant", "content": "Hello! How can I help?" }
  ],
  "language": "hinglish",
  "imageBase64": "optional-raw-base64-jpeg"
}
```

**Response (`200 OK`):**
```json
{
  "reply": "You are holding a coffee mug.",
  "model": "gemini-3.5-flash-lite",
  "provider": "gemini",
  "fallback": false
}
```

When `OLLAMA_MODEL` is configured, `POST /api/chat` uses Ollama if `GEMINI_API_KEY` is unset (and falls back on Gemini errors when `OLLAMA_FALLBACK_ENABLED=true`), returning `"provider": "ollama"` and `"fallback": true`.

### `POST /api/chat/stream`
Same request body and validation as `POST /api/chat`, but responds with Server-Sent Events (`text/event-stream`):
- `data: {"type":"delta","text":"..."}` — incremental token chunk
- `data: {"type":"done","reply":"...","model":"...","provider":"gemini" | "ollama","fallback":false}` — full reply after persisting to SQLite
- `data: {"type":"error","error":"..."}` — upstream error after headers were sent

Supports client abort (`Stop` button) and falls back to Ollama if Gemini fails before emitting any tokens (when `OLLAMA_FALLBACK_ENABLED=true`).

**Errors:**
- `400 Bad Request` — Empty or missing `message`.
- `503 Service Unavailable` — `GEMINI_API_KEY` not configured in `backend/.env`.
- `502 Bad Gateway` — Upstream Gemini API error.

---

## 3. Real-Time Voice & Video (WebSocket)

### `WS /api/live?language=hinglish`
Opens a bidirectional proxy session to Gemini Live (`gemini-4-live`, `v1beta`).
Browser connections must originate from an origin listed in `CORS_ORIGIN`; rejected origins close with WebSocket code `1008`.

#### Client -> Server Messages (JSON)
| `type` | Fields | Description |
|---|---|---|
| `audio` | `data: string` | Base64-encoded `16 kHz` 16-bit LE mono PCM |
| `video` | `data: string` | Base64-encoded JPEG frame (`image/jpeg`) |
| `audioStreamEnd` | — | Flushes buffered audio when mic is muted |
| `text` | `text: string` | Sends text input into the live session |
| `close` | — | Gracefully closes the upstream Live session |

#### Server -> Client Messages (JSON)
| `type` | Fields | Description |
|---|---|---|
| `ready` | `model: string` | Live session connected and ready |
| `audio` | `data: string` | Base64-encoded `24 kHz` 16-bit LE mono PCM |
| `inputTranscription` | `text: string` | Incremental transcript of user speech |
| `outputTranscription` | `text: string` | Incremental transcript of AI speech |
| `interrupted` | — | User interrupted AI; clear playback queue |
| `turnComplete` | — | Current AI turn finished |
| `goAway` | `timeLeft?: string` | Upstream session approaching time limit |
| `error` | `message: string`, `code?: "quota" \| "upstream"` | User-safe upstream error classification; `quota` represents a 429/quota failure. |
| `closed` | `code?, reason?` | Upstream session closed |

---

## 4. Conversations & Messages

- `GET /api/conversations` — List conversations ordered by `updated_at DESC`.
- `POST /api/conversations` — Body: `{ "title": "New Conversation" }`.
- `DELETE /api/conversations/:id` — Delete a conversation and its messages.
- `GET /api/conversations/:id/messages` — List messages for a conversation.
- `POST /api/conversations/:id/messages` — Persist a message (`{ "role": "user" | "assistant", "content": "...", "source": "text" | "voice" }`).
- `PATCH /api/conversations/:id` — Rename a conversation and/or toggle per-conversation memory (`{ "title"?: "...", "memory_enabled"?: true | false }`).
- `DELETE /api/conversations/:id/last-turn` — Removes the latest user turn and its subsequent assistant replies.

---

## 5. Memories

- `GET /api/memories` — List all saved memories.
- `POST /api/memories` — Create a memory (`{ "content": "...", "category": "fact" | "preference" | "context" | "pinned" }`).
- `PATCH /api/memories/:id` — Update a memory's `content` and/or `category`.
- `DELETE /api/memories/:id` — Delete a memory.

---

## 6. Settings

- `GET /api/settings` — Returns `{ "settings": { "preferred_language": "hinglish", "personality": "...", "voice_name": "Kore" } }`.
- `PUT /api/settings` — Updates `{ "preferred_language"?, "personality"?, "voice_name"? }`.
