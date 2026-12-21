import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import type { AvatarExpression, AvatarStatus } from './AvatarCanvas';
import type { AvatarMode } from './AvatarProvider';

const AvatarCanvas = lazy(() =>
  import('./AvatarCanvas').then((m) => ({ default: m.AvatarCanvas }))
);

interface AvatarStageProps {
  status: AvatarStatus;
  detectedExpression?: AvatarExpression;
  getOutputVolume: () => number;
}

export function AvatarStage({
  status,
  detectedExpression,
  getOutputVolume,
}: AvatarStageProps) {
  const [expression, setExpression] = useState<AvatarExpression>('neutral');

  useEffect(() => {
    if (detectedExpression) {
      setExpression(detectedExpression);
    }
  }, [detectedExpression]);
  const [vrmUrl, setVrmUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<AvatarMode>('procedural');
  const [vrmError, setVrmError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const statusLabel: Record<AvatarStatus, string> = {
    idle: 'Idle',
    thinking: 'Thinking...',
    speaking: 'Speaking',
    listening: 'Listening',
  };

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const handleVrmStatusChange = useCallback(
    (nextMode: 'vrm' | 'procedural', error?: string) => {
      setMode(nextMode);
      setVrmError(error ?? null);
    },
    []
  );

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setVrmError(null);
    setVrmUrl(url);
  }

  return (
    <div className="relative flex flex-col rounded-2xl border border-[#1e2433] bg-[#121622] p-4 shadow-xl shadow-black/30">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-zinc-200">HUMAN AI Avatar</span>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] text-indigo-400">
            {statusLabel[status]}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".vrm"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
          >
          {mode === 'vrm' ? 'Change .vrm' : 'Load .vrm'}
          </button>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex h-[280px] w-full items-center justify-center text-xs text-zinc-500">
            Loading 3D Avatar...
          </div>
        }
      >
        <AvatarCanvas
          status={status}
          expression={expression}
          vrmUrl={vrmUrl}
          getOutputVolume={getOutputVolume}
          onVrmStatusChange={handleVrmStatusChange}
        />
      </Suspense>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-zinc-800/60 pt-3">
        <span className="text-[11px] text-zinc-500">
          {mode === 'vrm' ? 'VRM 3D Model' : '3D Procedural Avatar'}
        </span>
        <div className="flex items-center gap-1">
          {(['neutral', 'happy', 'surprised'] as AvatarExpression[]).map((expr) => (
            <button
              key={expr}
              type="button"
              onClick={() => setExpression(expr)}
              className={`rounded-lg px-2 py-1 text-[11px] capitalize transition ${
                expression === expr
                  ? 'bg-indigo-600 text-white'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {expr === 'happy' ? 'Smile' : expr}
            </button>
          ))}
        </div>
      </div>

      {vrmError && (
        <p className="mt-2 text-[11px] text-amber-400">{vrmError}</p>
      )}
    </div>
  );
}
