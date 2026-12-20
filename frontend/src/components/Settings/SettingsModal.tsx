const PRESET_VOICES = [
  'Kore',
  'Puck',
  'Aoede',
  'Charon',
  'Fenrir',
  'Leda',
  'Orus',
  'Zephyr',
];

interface SettingsModalProps {
  open: boolean;
  language: string;
  personality: string;
  voiceName: string;
  onLanguageChange: (lang: string) => void;
  onPersonalityChange: (personality: string) => void;
  onVoiceNameChange: (voice: string) => void;
  onSave: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  language,
  personality,
  voiceName,
  onLanguageChange,
  onPersonalityChange,
  onVoiceNameChange,
  onSave,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-zinc-400 hover:text-zinc-200"
          >
            Close
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400">
              Preferred Language
            </label>
            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="hinglish">Hinglish (Hindi + English)</option>
              <option value="english">English</option>
              <option value="hindi">Hindi</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400">
              Voice (Gemini Live)
            </label>
            <select
              value={voiceName}
              onChange={(e) => onVoiceNameChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            >
              {PRESET_VOICES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400">
              AI Personality
            </label>
            <textarea
              rows={3}
              value={personality}
              onChange={(e) => onPersonalityChange(e.target.value)}
              placeholder="e.g. warm, friendly, concise, helpful"
              className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => {
                onSave();
                onClose();
              }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
