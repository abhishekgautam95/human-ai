import { useMemo, useState, type FormEvent } from 'react';
import type { Conversation } from '../../types/chat';

interface ConversationSidebarProps {
  conversations: Conversation[];
  activeConvId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => void;
  onOpenMemories: () => void;
  onOpenSettings: () => void;
  onCloseMobile?: () => void;
}

export function ConversationSidebar({
  conversations,
  activeConvId,
  onSelect,
  onNew,
  onRename,
  onDelete,
  onOpenMemories,
  onOpenSettings,
  onCloseMobile,
}: ConversationSidebarProps) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => conv.title.toLowerCase().includes(q));
  }, [conversations, query]);

  async function handleRenameSubmit(e: FormEvent, id: string) {
    e.preventDefault();
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    await onRename(id, trimmed);
    setEditingId(null);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold tracking-tight text-zinc-100">HUMAN AI</h1>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-400">
            MVP
          </span>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="text-xs text-zinc-400 hover:text-zinc-200"
          >
            Close
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          onNew();
          onCloseMobile?.();
        }}
        className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-900"
      >
        + New Conversation
      </button>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search conversations..."
        aria-label="Search conversations"
        className="mt-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
      />

      <div className="mt-3 flex-1 space-y-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-1 py-2 text-xs text-zinc-500">
            {conversations.length === 0
              ? 'No saved conversations yet.'
              : 'No matching conversations.'}
          </p>
        ) : (
          filtered.map((conv) => (
            <div
              key={conv.id}
              className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition ${
                conv.id === activeConvId
                  ? 'bg-zinc-800/80 text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              {editingId === conv.id ? (
                <form
                  onSubmit={(e) => void handleRenameSubmit(e, conv.id)}
                  className="flex flex-1 items-center gap-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="min-w-0 flex-1 rounded bg-zinc-950 px-1.5 py-0.5 text-xs text-zinc-100 border border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="text-[10px] text-emerald-400 hover:text-emerald-300"
                  >
                    Save
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(conv.id);
                      onCloseMobile?.();
                    }}
                    className="flex-1 truncate text-left"
                  >
                    {conv.title}
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(conv.id);
                        setEditTitle(conv.title);
                      }}
                      title="Rename conversation"
                      className="text-[10px] text-zinc-500 hover:text-cyan-300"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(conv.id)}
                      title="Delete conversation"
                      className="text-[10px] text-zinc-500 hover:text-red-400"
                    >
                      Del
                    </button>
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>

      <div className="mt-3 space-y-2">
        <button
          type="button"
          onClick={() => {
            onOpenMemories();
            onCloseMobile?.();
          }}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-900"
        >
          Memories
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile?.();
          }}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-900"
        >
          Settings
        </button>
      </div>
    </div>
  );
}
