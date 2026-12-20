import { useCallback, useEffect, useRef, useState } from 'react';
import { arrayBufferToBase64, PcmPlayer } from '../utils/audio';

export type VoiceState = 'disconnected' | 'connecting' | 'listening' | 'speaking';

interface LiveServerEvent {
  type:
    | 'ready'
    | 'audio'
    | 'inputTranscription'
    | 'outputTranscription'
    | 'interrupted'
    | 'turnComplete'
    | 'goAway'
    | 'error'
    | 'closed';
  data?: string;
  text?: string;
  message?: string;
  model?: string;
}

interface UseLiveVoiceOptions {
  language: string;
  onTurnTranscript?: (role: 'user' | 'assistant', text: string) => void;
}

export function useLiveVoice({ language, onTurnTranscript }: UseLiveVoiceOptions) {
  const [voiceState, setVoiceState] = useState<VoiceState>('disconnected');
  const [userCaption, setUserCaption] = useState('');
  const [aiCaption, setAiCaption] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const mutedRef = useRef(false);
  const userBufRef = useRef('');
  const aiBufRef = useRef('');

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const flushTranscripts = useCallback(() => {
    const userText = userBufRef.current.trim();
    const aiText = aiBufRef.current.trim();
    if (userText) {
      onTurnTranscript?.('user', userText);
    }
    if (aiText) {
      onTurnTranscript?.('assistant', aiText);
    }
    userBufRef.current = '';
    aiBufRef.current = '';
    setUserCaption('');
    setAiCaption('');
  }, [onTurnTranscript]);

  const cleanup = useCallback(async () => {
    if (workletRef.current) {
      workletRef.current.disconnect();
      workletRef.current = null;
    }
    if (micCtxRef.current && micCtxRef.current.state !== 'closed') {
      await micCtxRef.current.close();
      micCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (playerRef.current) {
      await playerRef.current.close();
      playerRef.current = null;
    }
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'close' }));
      }
      wsRef.current.close();
      wsRef.current = null;
    }
    flushTranscripts();
    setVoiceState('disconnected');
  }, [flushTranscripts]);

  const startVoice = useCallback(async () => {
    if (voiceState !== 'disconnected') return;
    setVoiceError(null);
    setVoiceState('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      const player = new PcmPlayer((speaking) => {
        setVoiceState((prev) => {
          if (prev === 'disconnected' || prev === 'connecting') return prev;
          return speaking ? 'speaking' : 'listening';
        });
      });
      playerRef.current = player;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live?language=${encodeURIComponent(language)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string) as LiveServerEvent;

        if (msg.type === 'ready') {
          setVoiceState('listening');
        } else if (msg.type === 'audio' && msg.data) {
          player.enqueue(msg.data);
        } else if (msg.type === 'inputTranscription' && msg.text) {
          userBufRef.current += msg.text;
          setUserCaption(userBufRef.current);
        } else if (msg.type === 'outputTranscription' && msg.text) {
          aiBufRef.current += msg.text;
          setAiCaption(aiBufRef.current);
        } else if (msg.type === 'interrupted') {
          player.interrupt();
          setVoiceState('listening');
        } else if (msg.type === 'turnComplete') {
          flushTranscripts();
        } else if (msg.type === 'goAway') {
          setVoiceError('Live session nearing limit; please reconnect if disconnected.');
        } else if (msg.type === 'error') {
          setVoiceError(msg.message || 'Voice session error');
        }
      };

      ws.onerror = () => {
        setVoiceError('WebSocket connection error');
      };

      ws.onclose = () => {
        void cleanup();
      };

      const micCtx = new AudioContext({ sampleRate: 16000 });
      micCtxRef.current = micCtx;
      await micCtx.audioWorklet.addModule('/pcm-processor.js');

      const source = micCtx.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(micCtx, 'pcm-capture-processor');
      workletRef.current = worklet;

      worklet.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        if (mutedRef.current) return;
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'audio',
              data: arrayBufferToBase64(e.data),
            })
          );
        }
      };

      source.connect(worklet);
    } catch (err) {
      setVoiceError(
        err instanceof Error
          ? err.message
          : 'Could not access microphone or start voice session'
      );
      await cleanup();
    }
  }, [cleanup, flushTranscripts, language, voiceState]);

  const stopVoice = useCallback(async () => {
    await cleanup();
  }, [cleanup]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (next && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'audioStreamEnd' }));
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      void cleanup();
    };
  }, [cleanup]);

  const getOutputVolume = useCallback(() => {
    return playerRef.current?.getVolume() ?? 0;
  }, []);

  const sendVideoFrame = useCallback((base64Jpeg: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'video',
          data: base64Jpeg,
        })
      );
    }
  }, []);

  return {
    voiceState,
    userCaption,
    aiCaption,
    voiceError,
    muted,
    startVoice,
    stopVoice,
    toggleMute,
    getOutputVolume,
    sendVideoFrame,
  };
}
