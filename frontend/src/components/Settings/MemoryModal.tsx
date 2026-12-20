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

export function MemoryModal({ open, onClose }: MemoryModalProps) {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState('fact');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  useEffect(() => {
    if (!open) return;
    fetchMemories().then(setMemories).catch(() => {});
  }, [open]);

  if (!open) return null;

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed) return;
    const created = await addMemory(trimmed, newCategory);
    setMemories((prev) => [created, ...prev]);
    setNewContent('');
  }

  async function handleSaveEdit(id: string) {
    const trimmed = editText.trim();
    if (!trimmed) return;
    const updated = await updateMemory(id, trimmed);
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    setEditingId(null);
  }

  async function handleDelete(id: string) {
    await deleteMemory(id);
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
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
          Facts and preferences remembered across conversations.
        </p>

        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200"
          >
            <option value="fact">Fact</option>
            <option value="preference">Preference</option>
            <option value="context">Context</option>
          </select>
          <input
            type="text"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="e.g. My name is Abhishek, I prefer short answers"
            className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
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
                className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">
                    {m.category}
                  </span>
                  <div className="flex gap-2">
                    {editingId === m.id ? (
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(m.id)}
                        className="text-emerald-400 hover:text-emerald-300"
                      >
                        Save
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(m.id);
                          setEditText(m.content);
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
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100"
                  />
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
