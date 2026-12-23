import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage } from '../../types/chat';
import { MarkdownContent } from './MarkdownContent';

interface ChatPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  cameraActive: boolean;
  attachCamera: boolean;
  onToggleAttachCamera: () => void;
  onSend: (text: string) => Promise<void>;
  onStop?: () => void;
}

export function ChatPanel({
  messages,
  isLoading,
  error,
  cameraActive,
  attachCamera,
  onToggleAttachCamera,
  onSend,
  onStop,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  async function handleCopyMessage(id: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1500);
    } catch {
      setCopiedId(null);
    }
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    await onSend(trimmed);
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-zinc-500">
            Start a conversation in English, Hindi, or Hinglish.
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white whitespace-pre-wrap'
                    : 'border border-zinc-800 bg-zinc-900 text-zinc-100'
                }`}
              >
                {msg.role === 'assistant' ? (
                  msg.content === '' && isLoading ? (
                    <span className="text-zinc-400">Thinking...</span>
                  ) : (
                    <>
                      <MarkdownContent content={msg.content} />
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-zinc-500">
                        <div className="flex items-center gap-2">
                          {msg.source === 'voice' && <span>Voice</span>}
                          {msg.provider === 'ollama' && (
                            <span className="rounded border border-cyan-800/50 bg-cyan-950/60 px-1.5 py-0.5 text-cyan-300">
                              Local · {msg.model || 'ollama'}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg.id, msg.content)}
                          className="rounded px-1.5 py-0.5 text-[10px] text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
                        >
                          {copiedId === msg.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </>
                  )
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))
        )}
        {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-400">
              Thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="border-t border-red-900/50 bg-red-950/40 px-4 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-zinc-800/80 p-3">
        <button
          type="button"
          disabled={!cameraActive}
          onClick={onToggleAttachCamera}
          title={
            cameraActive
              ? 'Include a camera snapshot with your next message'
              : 'Enable Camera first to attach visual context'
          }
          className={`rounded-xl border px-3 py-2 text-xs transition ${
            !cameraActive
              ? 'border-zinc-800 bg-zinc-900 text-zinc-500 cursor-not-allowed'
              : attachCamera
                ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          {attachCamera && cameraActive ? 'Cam: ON' : 'Cam'}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message HUMAN AI..."
          className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
        />
        {isLoading && onStop ? (
          <button
            type="button"
            onClick={onStop}
            className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Send
          </button>
        )}
      </form>
    </div>
  );
}
