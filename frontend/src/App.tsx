import { useCallback, useEffect, useRef, useState } from 'react';
import { AvatarStage } from './components/Avatar/AvatarStage';
import { CameraPanel } from './components/Camera/CameraPanel';
import { ChatPanel } from './components/Chat/ChatPanel';
import { MemoryModal } from './components/Settings/MemoryModal';
import { SettingsModal } from './components/Settings/SettingsModal';
import { VoiceControls } from './components/Voice/VoiceControls';
import { useLiveVoice } from './hooks/useLiveVoice';
import {
  createConversation,
  deleteConversation,
  fetchConversations,
  fetchHealth,
  fetchMessages,
  fetchSettings,
  forgetLastTurn,
  saveConversationMessage,
  saveSettings,
  setConversationMemory,
  streamChatMessage,
} from './services/api';
import type { ChatMessage, Conversation, HealthStatus } from './types/chat';

function inferExpression(text: string): 'neutral' | 'happy' | 'surprised' {
  const lower = text.toLowerCase();
  if (/(!|wow|amazing|incredible|really\?|kya baat|badhiya|great|awesome|haha|😊|😄)/.test(lower)) {
    return /(!|wow|really\?|kya baat)/.test(lower) ? 'surprised' : 'happy';
  }
  return 'neutral';
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [backendError, setBackendError] = useState(false);
  const [language, setLanguage] = useState('hinglish');
  const [personality, setPersonality] = useState('warm, friendly, natural, concise');
  const [voiceName, setVoiceName] = useState('Kore');
  const [detectedExpression, setDetectedExpression] = useState<
    'neutral' | 'happy' | 'surprised'
  >('neutral');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [attachCamera, setAttachCamera] = useState(true);
  const captureFrameRef = useRef<(() => string | null) | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  const refreshConversations = useCallback(async () => {
    try {
      const list = await fetchConversations();
      setConversations(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    fetchHealth()
      .then((data) => {
        setHealth(data);
        setBackendError(false);
      })
      .catch(() => {
        setBackendError(true);
      });

    fetchSettings()
      .then((s) => {
        setLanguage(s.preferred_language);
        setPersonality(s.personality);
        setVoiceName(s.voice_name || 'Kore');
      })
      .catch(() => {});

    void refreshConversations().then((list) => {
      if (list.length > 0) {
        setActiveConvId(list[0].id);
        fetchMessages(list[0].id).then(setMessages).catch(() => {});
      }
    });
  }, [refreshConversations]);

  async function ensureActiveConversation(): Promise<string> {
    if (activeConvId) return activeConvId;
    const conv = await createConversation('New Conversation');
    setActiveConvId(conv.id);
    setConversations((prev) => [conv, ...prev]);
    return conv.id;
  }

  const handleTurnTranscript = useCallback(
    (role: 'user' | 'assistant', content: string) => {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role,
          content,
          source: 'voice',
          timestamp: new Date().toISOString(),
        },
      ]);
      if (role === 'assistant') {
        setDetectedExpression(inferExpression(content));
      }
      if (activeConvId) {
        void saveConversationMessage(activeConvId, role, content, 'voice').then(() =>
          refreshConversations()
        );
      } else {
        void createConversation(content.slice(0, 40)).then((conv) => {
          setActiveConvId(conv.id);
          void saveConversationMessage(conv.id, role, content, 'voice').then(() =>
            refreshConversations()
          );
        });
      }
    },
    [activeConvId, refreshConversations]
  );

  const {
    voiceState,
    userCaption,
    aiCaption,
    voiceError,
    muted,
    startVoice,
    stopVoice,
    toggleMute,
    getOutputVolume,
    sendVideoFrame,
  } = useLiveVoice({
    language,
    onTurnTranscript: handleTurnTranscript,
  });

  useEffect(() => {
    if (!cameraActive || (voiceState !== 'listening' && voiceState !== 'speaking')) {
      return;
    }
    const timer = window.setInterval(() => {
      const frame = captureFrameRef.current?.();
      if (frame) {
        sendVideoFrame(frame);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [cameraActive, voiceState, sendVideoFrame]);

  const avatarStatus =
    voiceState === 'speaking'
      ? 'speaking'
      : voiceState === 'listening'
        ? 'listening'
        : isLoading || voiceState === 'connecting'
          ? 'thinking'
          : 'idle';
  const activeConversation = conversations.find((conversation) => conversation.id === activeConvId);
  const memoryEnabled = activeConversation?.memory_enabled !== 0;

  async function toggleConversationMemory() {
    if (!activeConvId) return;
    try {
      const conversation = await setConversationMemory(activeConvId, !memoryEnabled);
      setConversations((previous) => previous.map((item) => item.id === conversation.id ? conversation : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update memory');
    }
  }

  async function handleForgetLastTurn() {
    if (!activeConvId) return;
    try {
      await forgetLastTurn(activeConvId);
      setMessages((previous) => {
        const lastUser = previous.map((message) => message.role).lastIndexOf('user');
        return lastUser >= 0 ? previous.slice(0, lastUser) : previous;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not forget the last turn');
    }
  }

  async function handleSelectConversation(id: string) {
    streamAbortRef.current?.abort();
    setActiveConvId(id);
    setError(null);
    const msgs = await fetchMessages(id);
    setMessages(msgs);
  }

  async function handleNewConversation() {
    streamAbortRef.current?.abort();
    const conv = await createConversation('New Conversation');
    setActiveConvId(conv.id);
    setMessages([]);
    setError(null);
    setConversations((prev) => [conv, ...prev]);
  }

  async function handleDeleteConversation(id: string) {
    await deleteConversation(id);
    const remaining = conversations.filter((c) => c.id !== id);
    setConversations(remaining);
    if (activeConvId === id) {
      if (remaining.length > 0) {
        setActiveConvId(remaining[0].id);
        fetchMessages(remaining[0].id).then(setMessages).catch(() => {});
      } else {
        setActiveConvId(null);
        setMessages([]);
      }
    }
  }

  function handleStopStream() {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setIsLoading(false);
  }

  async function handleSend(text: string) {
    streamAbortRef.current?.abort();
    const convId = await ensureActiveConversation();
    const history = messages.map(({ role, content }) => ({ role, content }));
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      source: 'text',
      timestamp: new Date().toISOString(),
    };
    const assistantId = crypto.randomUUID();
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      source: 'text',
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setError(null);
    setIsLoading(true);

    const controller = new AbortController();
    streamAbortRef.current = controller;
    let receivedAny = false;

    try {
      const frame =
        cameraActive && attachCamera ? (captureFrameRef.current?.() ?? undefined) : undefined;
      const { reply, model, provider } = await streamChatMessage(
        text,
        history,
        language,
        (delta) => {
          receivedAny = true;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantId ? { ...msg, content: msg.content + delta } : msg
            )
          );
        },
        convId,
        frame,
        controller.signal
      );
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId
            ? { ...msg, content: reply, provider, model }
            : msg
        )
      );
      setDetectedExpression(inferExpression(reply));
      void refreshConversations();
    } catch (err) {
      if (controller.signal.aborted) {
        if (!receivedAny) {
          setMessages((prev) => prev.filter((msg) => msg.id !== assistantId));
        }
        return;
      }
      if (!receivedAny) {
        setMessages((prev) => prev.filter((msg) => msg.id !== assistantId));
      }
      setError(err instanceof Error ? err.message : 'Failed to get response');
    } finally {
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      setIsLoading(false);
    }
  }

  return (
    <div className="flex h-screen bg-[#0b0d14] text-slate-200">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-[#1e2433] bg-[#0f121a] p-4 md:flex">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-semibold tracking-tight text-zinc-100">HUMAN AI</h1>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-400">
            MVP
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleNewConversation()}
          className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-900"
        >
          + New Conversation
        </button>

        <div className="mt-4 flex-1 space-y-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="text-xs text-zinc-500">No saved conversations yet.</p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition ${
                  conv.id === activeConvId
                    ? 'bg-zinc-800/80 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleSelectConversation(conv.id)}
                  className="flex-1 truncate text-left"
                >
                  {conv.title}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteConversation(conv.id)}
                  title="Delete conversation"
                  className="ml-2 hidden text-[10px] text-zinc-500 hover:text-red-400 group-hover:inline"
                >
                  Del
                </button>
              </div>
            ))
          )}
        </div>

        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => setMemoryOpen(true)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-900"
          >
            Memories
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-900"
          >
            Settings
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex flex-1 flex-col overflow-hidden p-4 md:p-6">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-950/35 px-3 py-1 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                backendError
                  ? 'bg-red-500'
                  : health?.geminiConfigured
                    ? 'pulse-dot bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                    : health?.ollamaConfigured
                      ? 'pulse-dot bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]'
                      : 'bg-amber-500'
              }`}
            />
            <span className="text-slate-300">
              {backendError
                ? 'Backend offline'
                : health?.geminiConfigured
                  ? `Connected (${health.model})`
                  : health?.ollamaConfigured && health.ollamaModel
                    ? `Local Ollama (${health.ollamaModel})`
                    : 'Backend online (no AI model configured)'}
            </span>
          </div>
          <div className="hidden items-center gap-3 text-xs text-slate-400 sm:flex">
            <span>
              Voice: <strong className="font-medium text-slate-200">{voiceName}</strong>
            </span>
            <span className="text-slate-700">|</span>
            <span>
              Lang: <strong className="font-medium capitalize text-slate-200">{language}</strong>
            </span>
            {activeConvId && (
              <>
                <span className="text-slate-700">|</span>
                <button type="button" onClick={() => void toggleConversationMemory()} className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 focus-visible:ring-2 focus-visible:ring-cyan-400">
                  Memory: {memoryEnabled ? 'On' : 'Off'}
                </button>
                <button type="button" onClick={() => void handleForgetLastTurn()} className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 focus-visible:ring-2 focus-visible:ring-cyan-400">
                  Forget last turn
                </button>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setMemoryOpen(true)}
              className="rounded-lg border border-zinc-800 px-2.5 py-1 text-xs text-zinc-300"
            >
              Memories
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-lg border border-zinc-800 px-2.5 py-1 text-xs text-zinc-300"
            >
              Settings
            </button>
          </div>
          {activeConvId && (
            <div className="flex w-full items-center gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => void toggleConversationMemory()}
                className="rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300 focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Memory: {memoryEnabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => void handleForgetLastTurn()}
                className="rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300 focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Forget last turn
              </button>
            </div>
          )}
        </header>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-12">
          <div className="flex flex-col overflow-y-auto lg:col-span-5">
            <AvatarStage
              status={avatarStatus}
              detectedExpression={detectedExpression}
              getOutputVolume={getOutputVolume}
            />
            <VoiceControls
              voiceState={voiceState}
              muted={muted}
              userCaption={userCaption}
              aiCaption={aiCaption}
              voiceError={voiceError}
              onStart={() => void startVoice()}
              onStop={() => void stopVoice()}
              onToggleMute={toggleMute}
            />
            <CameraPanel
              onCameraActiveChange={setCameraActive}
              captureRef={captureFrameRef}
            />
          </div>
          <div className="flex flex-col overflow-hidden lg:col-span-7">
            <ChatPanel
              messages={messages}
              isLoading={isLoading}
              error={error}
              cameraActive={cameraActive}
              attachCamera={attachCamera}
              onToggleAttachCamera={() => setAttachCamera((prev) => !prev)}
              onSend={handleSend}
              onStop={handleStopStream}
            />
          </div>
        </div>
      </main>

      <MemoryModal open={memoryOpen} onClose={() => setMemoryOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        language={language}
        personality={personality}
        voiceName={voiceName}
        onLanguageChange={setLanguage}
        onPersonalityChange={setPersonality}
        onVoiceNameChange={setVoiceName}
        onSave={async () => {
          await saveSettings(language, personality, voiceName);
        }}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
