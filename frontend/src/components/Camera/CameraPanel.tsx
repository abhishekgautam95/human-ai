import { useCallback, useEffect, useRef, useState } from 'react';

interface CameraPanelProps {
  onCameraActiveChange?: (active: boolean) => void;
  captureRef: React.MutableRefObject<(() => string | null) | null>;
}

interface BrowserFaceDetector {
  detect(image: HTMLVideoElement): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

declare global {
  interface Window {
    FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => BrowserFaceDetector;
  }
}

export function CameraPanel({ onCameraActiveChange, captureRef }: CameraPanelProps) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [faceCount, setFaceCount] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    captureRef.current = null;
    setActive(false);
    setFaceCount(null);
    onCameraActiveChange?.(false);
  }, [captureRef, onCameraActiveChange]);

  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      return null;
    }
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const maxWidth = 640;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
    return dataUrl.split(',')[1] ?? null;
  }, []);

  async function startCamera() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      captureRef.current = captureFrame;
      setActive(true);
      onCameraActiveChange?.(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Camera permission denied or unavailable'
      );
      stopCamera();
    }
  }

  useEffect(() => {
    if (!active || !window.FaceDetector) return;
    const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
    const timer = window.setInterval(() => {
      if (videoRef.current && videoRef.current.readyState >= 2) {
        detector
          .detect(videoRef.current)
          .then((faces) => setFaceCount(faces.length))
          .catch(() => {});
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className="mt-4 rounded-2xl border border-[#1e2433] bg-[#121622] p-4 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-medium text-zinc-200">Camera Vision</p>
            <span
              className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                active
                  ? 'border-emerald-800/60 bg-emerald-950/50 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400'
              }`}
            >
              {active && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              )}
              {active ? 'Ready · Live' : 'Off'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {active
              ? 'Camera ready — frames stay local until sent'
              : 'Camera off — click Enable Camera to start'}
          </p>
        </div>

        {!active ? (
          <button
            type="button"
            onClick={() => void startCamera()}
            className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            Enable Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="rounded-xl bg-red-600/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
          >
            Turn Off
          </button>
        )}
      </div>

      <div className={`mt-3 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 ${active ? 'block' : 'hidden'}`}>
        <video
          ref={videoRef}
          muted
          playsInline
          className="h-36 w-full object-cover -scale-x-100"
        />
        <div className="flex items-center justify-between border-t border-zinc-800/80 px-3 py-1.5 text-[11px] text-zinc-400">
          <span>Frames are only sent when you choose</span>
          {faceCount !== null && (
            <span className="text-sky-400">
              {faceCount > 0 ? `${faceCount} face detected` : 'No face'}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-2 rounded-xl border border-red-900/50 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}
    </div>
  );
}
