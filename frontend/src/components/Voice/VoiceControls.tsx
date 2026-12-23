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
  const isActive = voiceState !== 'off';
  const isLive = voiceState === 'listening' || voiceState === 'speaking';
  const isFailed = voiceState === 'error' || voiceState === 'quota';

  return (
    <div className="mt-4 rounded-2xl border border-[#1e2433] bg-[#121622] p-4 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-medium text-zinc-200">Real-Time Voice</p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                voiceState === 'off'
                  ? 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  : voiceState === 'error'
                    ? 'border-red-800/60 bg-red-950/40 text-red-300'
                    : voiceState === 'connecting' || voiceState === 'quota' || muted
                      ? 'border-amber-800/60 bg-amber-950/40 text-amber-300'
                      : 'border-emerald-800/60 bg-emerald-950/50 text-emerald-300'
              }`}
            >
              {voiceState === 'off'
                ? 'Off'
                : voiceState === 'connecting'
                  ? 'Connecting'
                  : voiceState === 'quota'
                    ? 'Quota reached'
                    : voiceState === 'error'
                      ? 'Error'
                      : muted
                        ? 'Muted'
                        : voiceState === 'speaking'
                          ? 'Speaking'
                          : 'Ready · Listening'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {voiceState === 'off' && 'Voice off — click Start Voice to talk'}
            {voiceState === 'connecting' && 'Opening Gemini Live session...'}
            {voiceState === 'listening' &&
              (muted ? 'Mic muted — click Unmute to speak' : 'Mic ready — speak anytime')}
            {voiceState === 'speaking' && 'AI speaking — speak to interrupt'}
            {voiceState === 'quota' && 'Gemini quota reached — try again later'}
            {voiceState === 'error' && 'Connection failed — use Start Voice to retry'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isLive && (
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

          {!isActive || isFailed ? (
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

      {isLive && !muted && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#1e2433] pt-2.5">
          <div className="flex h-5 items-center gap-1">
            <span className="wave-bar w-1 rounded-full bg-emerald-400" style={{ animationDelay: '0s' }} />
            <span className="wave-bar w-1 rounded-full bg-emerald-400" style={{ animationDelay: '0.12s' }} />
            <span className="wave-bar w-1 rounded-full bg-teal-300" style={{ animationDelay: '0.24s' }} />
            <span className="wave-bar w-1 rounded-full bg-indigo-400" style={{ animationDelay: '0.36s' }} />
            <span className="wave-bar w-1 rounded-full bg-emerald-400" style={{ animationDelay: '0.18s' }} />
            <span className="wave-bar w-1 rounded-full bg-cyan-300" style={{ animationDelay: '0.3s' }} />
            <span className="wave-bar w-1 rounded-full bg-emerald-400" style={{ animationDelay: '0.08s' }} />
          </div>
          <span className="text-[11px] text-emerald-300/90">
            {voiceState === 'speaking' ? 'AI speaking...' : 'Listening...'}
          </span>
        </div>
      )}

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
