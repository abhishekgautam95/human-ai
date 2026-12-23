import { useEffect, useState, type FormEvent } from 'react';
import {
  addMemory,
  deleteMemory,
  fetchMemories,
  updateMemory,
} from '../../services/api';
import type { MemoryItem } from '../../types/chat';

interface MemoryModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORIES = ['fact', 'preference', 'context', 'pinned'] as const;

export function MemoryModal({ open, onClose }: MemoryModalProps) {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<string>('fact');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editCategory, setEditCategory] = useState<string>('fact');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    fetchMemories()
      .then(setMemories)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load memories');
      });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed) return;
    setError(null);
    try {
      const created = await addMemory(trimmed, newCategory);
      setMemories((prev) => [created, ...prev]);
      setNewContent('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add memory');
    }
  }

  async function handleSaveEdit(id: string) {
    const trimmed = editText.trim();
    if (!trimmed) return;
    setError(null);
    try {
      const updated = await updateMemory(id, trimmed, editCategory);
      setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update memory');
    }
  }

  async function handleTogglePin(memory: MemoryItem) {
    setError(null);
    const nextCategory = memory.category === 'pinned' ? 'fact' : 'pinned';
    try {
      const updated = await updateMemory(memory.id, memory.content, nextCategory);
      setMemories((prev) => prev.map((m) => (m.id === memory.id ? updated : m)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update memory');
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete memory');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Saved Memories"
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">Saved Memories</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-zinc-400 hover:text-zinc-200"
          >
            Close
          </button>
        </div>
        <p className="mt-1 text-xs text-zinc-400">
          Facts and preferences remembered across conversations. Pinned memories are always included.
        </p>

        {error && (
          <div className="mt-3 rounded-xl border border-red-900/50 bg-red-950/40 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleAdd} className="mt-4 flex flex-wrap gap-2">
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200 capitalize"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="e.g. My name is Abhishek, I prefer short answers"
            className="min-w-[180px] flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Add
          </button>
        </form>

        <div className="mt-4 flex-1 space-y-2 overflow-y-auto">
          {memories.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              No saved memories yet.
            </p>
          ) : (
            memories.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-3 text-xs ${
                  m.category === 'pinned'
                    ? 'border-cyan-700/60 bg-cyan-950/20'
                    : 'border-zinc-800 bg-zinc-950/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                      m.category === 'pinned'
                        ? 'bg-cyan-900/60 text-cyan-200'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {m.category}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(m)}
                      className={
                        m.category === 'pinned'
                          ? 'text-cyan-300 hover:text-cyan-200'
                          : 'text-zinc-400 hover:text-cyan-300'
                      }
                    >
                      {m.category === 'pinned' ? 'Unpin' : 'Pin'}
                    </button>
                    {editingId === m.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(m.id)}
                          className="text-emerald-400 hover:text-emerald-300"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-zinc-400 hover:text-zinc-200"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(m.id);
                          setEditText(m.content);
                          setEditCategory(m.category);
                        }}
                        className="text-zinc-400 hover:text-zinc-200"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(m.id)}
                      className="text-red-400 hover:text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {editingId === m.id ? (
                  <div className="mt-2 flex gap-2">
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                  </div>
                ) : (
                  <p className="mt-1.5 text-zinc-200">{m.content}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
