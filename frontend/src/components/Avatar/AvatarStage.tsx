interface AvatarStageProps {
  status: 'idle' | 'thinking' | 'speaking' | 'listening';
}

export function AvatarStage({ status }: AvatarStageProps) {
  const statusLabel: Record<AvatarStageProps['status'], string> = {
    idle: 'Idle',
    thinking: 'Thinking...',
    speaking: 'Speaking',
    listening: 'Listening',
  };

  return (
    <div className="relative flex flex-col items-center justify-center rounded-2xl border border-zinc-800/80 bg-gradient-to-b from-zinc-900/70 to-zinc-950 p-8 min-h-[280px]">
      <div
        className={`flex h-28 w-28 items-center justify-center rounded-full border-2 transition-all duration-300 ${
          status === 'thinking'
            ? 'border-indigo-400 bg-indigo-500/10 shadow-lg shadow-indigo-500/20 animate-pulse'
            : 'border-zinc-700 bg-zinc-900/80'
        }`}
      >
        <span className="text-3xl font-semibold tracking-tight text-zinc-200">H</span>
      </div>
      <div className="mt-4 text-center">
        <p className="text-sm font-medium text-zinc-200">HUMAN AI Avatar</p>
        <p className="mt-1 text-xs text-zinc-400">
          3D VRM Avatar (Phase 4) &middot; State: <span className="text-indigo-400">{statusLabel[status]}</span>
        </p>
      </div>
    </div>
  );
}
