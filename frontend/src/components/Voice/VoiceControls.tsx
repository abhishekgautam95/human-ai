import type { VoiceState } from '../../hooks/useLiveVoice';

interface VoiceControlsProps {
  voiceState: VoiceState;
  muted: boolean;
  userCaption: string;
  aiCaption: string;
  voiceError: string | null;
  onStart: () => void;
  onStop: () => void;
  onToggleMute: () => void;
}

export function VoiceControls({
  voiceState,
  muted,
  userCaption,
  aiCaption,
  voiceError,
  onStart,
  onStop,
  onToggleMute,
}: VoiceControlsProps) {
  const isActive = voiceState !== 'disconnected';

  return (
    <div className="mt-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-zinc-200">Real-Time Voice (Gemini Live)</p>
          <p className="text-[11px] text-zinc-400">
            {voiceState === 'disconnected' && 'Click Start Voice to talk naturally'}
            {voiceState === 'connecting' && 'Connecting to Gemini Live...'}
            {voiceState === 'listening' && (muted ? 'Mic muted' : 'Listening... speak anytime')}
            {voiceState === 'speaking' && 'HUMAN AI is speaking (speak to interrupt)'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isActive && (
            <button
              type="button"
              onClick={onToggleMute}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                muted
                  ? 'border-amber-700/70 bg-amber-950/40 text-amber-300'
                  : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
              }`}
            >
              {muted ? 'Unmute' : 'Mute'}
            </button>
          )}

          {!isActive ? (
            <button
              type="button"
              onClick={onStart}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-emerald-500"
            >
              Start Voice
            </button>
          ) : (
            <button
              type="button"
              onClick={onStop}
              className="rounded-xl bg-red-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-500"
            >
              End Voice
            </button>
          )}
        </div>
      </div>

      {(userCaption || aiCaption) && (
        <div className="mt-3 space-y-1.5 rounded-xl border border-zinc-800/80 bg-zinc-950/80 p-3 text-xs">
          {userCaption && (
            <p className="text-zinc-300">
              <span className="font-medium text-indigo-400">You: </span>
              {userCaption}
            </p>
          )}
          {aiCaption && (
            <p className="text-zinc-200">
              <span className="font-medium text-emerald-400">AI: </span>
              {aiCaption}
            </p>
          )}
        </div>
      )}

      {voiceError && (
        <div className="mt-3 rounded-xl border border-red-900/50 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          {voiceError}
        </div>
      )}
    </div>
  );
}
