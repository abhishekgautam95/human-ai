# HUMAN AI Backend API

Base URL: `http://127.0.0.1:3001` (proxied via Vite at `/api`)

## Health
- `GET /api/health` — Returns backend status, active text model, and whether `GEMINI_API_KEY` is configured.

## Text & Vision Chat
- `POST /api/chat` — Body: `{ conversationId?, message, history?, language?, imageBase64? }`. Returns `{ reply, model }`.

## Real-Time Voice (WebSocket)
- `WS /api/live?language=hinglish`
  - Client -> Server: `{ type: "audio", data }`, `{ type: "video", data }`, `{ type: "audioStreamEnd" }`, `{ type: "text", text }`, `{ type: "close" }`
  - Server -> Client: `{ type: "ready", model }`, `{ type: "audio", data }`, `{ type: "inputTranscription", text }`, `{ type: "outputTranscription", text }`, `{ type: "interrupted" }`, `{ type: "turnComplete" }`, `{ type: "goAway", timeLeft }`, `{ type: "error", message }`

## Conversations, Memories & Settings
- `GET /api/conversations`, `POST /api/conversations`, `DELETE /api/conversations/:id`
- `GET /api/conversations/:id/messages`, `POST /api/conversations/:id/messages`
- `GET /api/memories`, `POST /api/memories`, `PATCH /api/memories/:id`, `DELETE /api/memories/:id`
- `GET /api/settings`, `PUT /api/settings`
