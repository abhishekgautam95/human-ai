# HUMAN AI — Development Roadmap & Status

| Phase | Name | Status | Summary |
|---|---|---|---|
| **Phase 0** | Environment Preparation | Complete | Verified Debian 12, Node.js 24, Python 3.11, Git, and `.env` setup. |
| **Phase 1** | Project Foundation | Complete | Scaffolded React + TypeScript + Tailwind frontend and Fastify + TypeScript backend. |
| **Phase 2** | Gemini AI Integration | Complete | Connected `@google/genai` (`gemini-3.5-flash-lite`) for English, Hindi, and Hinglish chat. |
| **Phase 3** | Real-Time Voice Engine | Complete | Built `WS /api/live` proxy (`gemini-4-live`, `v1beta`), `AudioWorklet` mic capture, `PcmPlayer`, captions, and barge-in interruption. |
| **Phase 4** | Human Avatar | Complete | Integrated Three.js + `@pixiv/three-vrm` (`.vrm` loader + procedural 3D fallback), blinking, expressions, and speech lip-sync. |
| **Phase 5** | Memory System | Complete | Added SQLite (`node:sqlite`) persistence for conversations, messages, memories (add/edit/delete), and settings. |
| **Phase 6** | Vision System | Complete | Added user-controlled webcam preview, local `FaceDetector`, JPEG frame compression, and Visual Q&A in chat and voice. |
| **Phase 7** | Integration & Optimization | Complete | Lazy-loaded 3D avatar chunking, chat auto-scroll, documentation, and GitHub push. |

## Post-MVP Ideas
- Preset voice selector (`gemini-4-live` voices) in Settings
- Markdown & code-block rendering in `ChatPanel`
- Automatic sentiment-driven avatar expressions
- Local fallback AI via Ollama
