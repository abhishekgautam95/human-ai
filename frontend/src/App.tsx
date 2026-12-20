import { useEffect, useState } from 'react';
import { AvatarStage } from './components/Avatar/AvatarStage';
import { ChatPanel } from './components/Chat/ChatPanel';
import { SettingsModal } from './components/Settings/SettingsModal';
import { fetchHealth, sendChatMessage } from './services/api';
import type { ChatMessage, HealthStatus } from './types/chat';

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [backendError, setBackendError] = useState(false);
  const [language, setLanguage] = useState('hinglish');
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    fetchHealth()
      .then((data) => {
        setHealth(data);
        setBackendError(false);
      })
      .catch(() => {
        setBackendError(true);
      });
  }, []);

  async function handleSend(text: string) {
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setError(null);
    setIsLoading(true);

    try {
      const history = messages.map(({ role, content }) => ({ role, content }));
      const { reply } = await sendChatMessage(text, history, language);
      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get response');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-zinc-800/80 bg-zinc-950 p-4 md:flex">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-semibold tracking-tight text-zinc-100">HUMAN AI</h1>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-400">
            MVP
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setMessages([]);
            setError(null);
          }}
          className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-900"
        >
          + New Conversation
        </button>

        <div className="mt-6 flex-1 text-xs text-zinc-500">
          Persistent conversation history will appear here in Phase 5.
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-900"
        >
          Settings
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex flex-1 flex-col overflow-hidden p-4 md:p-6">
        <header className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                backendError
                  ? 'bg-red-500'
                  : health?.geminiConfigured
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
              }`}
            />
            <span className="text-zinc-400">
              {backendError
                ? 'Backend offline'
                : health?.geminiConfigured
                  ? `Connected (${health.model})`
                  : 'Backend online (GEMINI_API_KEY not set)'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-lg border border-zinc-800 px-2.5 py-1 text-xs text-zinc-300 md:hidden"
          >
            Settings
          </button>
        </header>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-12">
          <div className="lg:col-span-5">
            <AvatarStage status={isLoading ? 'thinking' : 'idle'} />
          </div>
          <div className="flex flex-col overflow-hidden lg:col-span-7">
            <ChatPanel
              messages={messages}
              isLoading={isLoading}
              error={error}
              onSend={handleSend}
            />
          </div>
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        language={language}
        onLanguageChange={setLanguage}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
