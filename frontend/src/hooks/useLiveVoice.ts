import { useCallback, useEffect, useRef, useState } from 'react';
import { arrayBufferToBase64, PcmPlayer } from '../utils/audio';

export type VoiceState = 'off' | 'connecting' | 'ready' | 'listening' | 'speaking' | 'error' | 'quota';

interface LiveServerEvent {
  type: 'ready' | 'audio' | 'inputTranscription' | 'outputTranscription' | 'interrupted' | 'turnComplete' | 'goAway' | 'error' | 'closed';
  data?: string;
  text?: string;
  message?: string;
  code?: 'quota' | 'upstream';
}

interface UseLiveVoiceOptions {
  language: string;
  onTurnTranscript?: (role: 'user' | 'assistant', text: string) => void;
}

const MAX_RECONNECTS = 3;

export function useLiveVoice({ language, onTurnTranscript }: UseLiveVoiceOptions) {
  const [voiceState, setVoiceState] = useState<VoiceState>('off');
  const [userCaption, setUserCaption] = useState('');
  const [aiCaption, setAiCaption] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const mutedRef = useRef(false);
  const userBufRef = useRef('');
  const aiBufRef = useRef('');
  const intendedRef = useRef(false);
  const reconnectsRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const levelTimerRef = useRef<number | null>(null);
  const startVoiceRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => { mutedRef.current = muted; }, [muted]);

  const flushTranscripts = useCallback(() => {
    const userText = userBufRef.current.trim();
    const aiText = aiBufRef.current.trim();
    if (userText) onTurnTranscript?.('user', userText);
    if (aiText) onTurnTranscript?.('assistant', aiText);
    userBufRef.current = ''; aiBufRef.current = '';
    setUserCaption(''); setAiCaption('');
  }, [onTurnTranscript]);

  const stopLevelMeter = useCallback(() => {
    if (levelTimerRef.current !== null) window.clearInterval(levelTimerRef.current);
    levelTimerRef.current = null;
    setAudioLevel(0);
  }, []);

  const cleanup = useCallback(async (nextState: VoiceState = 'off') => {
    if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
    reconnectTimerRef.current = null;
    stopLevelMeter();
    workletRef.current?.disconnect(); workletRef.current = null;
    analyserRef.current?.disconnect(); analyserRef.current = null;
    if (micCtxRef.current && micCtxRef.current.state !== 'closed') await micCtxRef.current.close();
    micCtxRef.current = null;
    micStreamRef.current?.getTracks().forEach((track) => track.stop()); micStreamRef.current = null;
    if (playerRef.current) await playerRef.current.close();
    playerRef.current = null;
    const ws = wsRef.current; wsRef.current = null;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'close' }));
    ws?.close();
    flushTranscripts();
    setVoiceState(nextState);
  }, [flushTranscripts, stopLevelMeter]);

  const startVoice = useCallback(async () => {
    if (voiceState !== 'off' && voiceState !== 'error' && voiceState !== 'quota') return;
    if (reconnectsRef.current === 0) intendedRef.current = true;
    setVoiceError(null); setVoiceState('connecting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      micStreamRef.current = stream;
      const player = new PcmPlayer((speaking) => setVoiceState((previous) =>
        previous === 'off' || previous === 'connecting' || previous === 'error' || previous === 'quota'
          ? previous : speaking ? 'speaking' : 'listening'));
      playerRef.current = player;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live?language=${encodeURIComponent(language)}`);
      wsRef.current = ws;
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string) as LiveServerEvent;
        if (msg.type === 'ready') setVoiceState('ready');
        else if (msg.type === 'audio' && msg.data) { player.enqueue(msg.data); setVoiceState('speaking'); }
        else if (msg.type === 'inputTranscription' && msg.text) { userBufRef.current += msg.text; setUserCaption(userBufRef.current); setVoiceState('listening'); }
        else if (msg.type === 'outputTranscription' && msg.text) { aiBufRef.current += msg.text; setAiCaption(aiBufRef.current); }
        else if (msg.type === 'interrupted') { player.interrupt(); setVoiceState('listening'); }
        else if (msg.type === 'turnComplete') flushTranscripts();
        else if (msg.type === 'goAway') setVoiceError('Live session is nearing its limit. Reconnect when it closes.');
        else if (msg.type === 'error') { setVoiceError(msg.message || 'Voice session error'); setVoiceState(msg.code === 'quota' ? 'quota' : 'error'); }
      };
      ws.onerror = () => setVoiceError('Voice connection failed. Retrying if possible.');
      ws.onclose = () => {
        if (!intendedRef.current || reconnectsRef.current >= MAX_RECONNECTS) {
          if (intendedRef.current) setVoiceState('error');
          return;
        }
        reconnectsRef.current += 1;
        const delay = 500 * 2 ** (reconnectsRef.current - 1);
        setVoiceState('connecting');
        reconnectTimerRef.current = window.setTimeout(() => {
          void cleanup('off').then(() => void startVoiceRef.current?.());
        }, delay);
      };
      const micCtx = new AudioContext({ sampleRate: 16000 }); micCtxRef.current = micCtx;
      await micCtx.audioWorklet.addModule('/pcm-processor.js');
      const source = micCtx.createMediaStreamSource(stream);
      const analyser = micCtx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.75; analyserRef.current = analyser;
      const worklet = new AudioWorkletNode(micCtx, 'pcm-capture-processor'); workletRef.current = worklet;
      const micData = new Uint8Array(analyser.frequencyBinCount);
      levelTimerRef.current = window.setInterval(() => {
        analyser.getByteTimeDomainData(micData);
        const rms = Math.sqrt(micData.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / micData.length);
        setAudioLevel(Math.min(1, Math.max(player.getVolume(), mutedRef.current ? 0 : rms * 3.5)));
      }, 80);
      worklet.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        if (!mutedRef.current && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'audio', data: arrayBufferToBase64(e.data) }));
      };
      source.connect(analyser); analyser.connect(worklet);
    } catch (err) {
      intendedRef.current = false;
      setVoiceError(err instanceof Error ? err.message : 'Could not access microphone or start voice session');
      await cleanup('error');
    }
  }, [cleanup, flushTranscripts, language, voiceState]);

  startVoiceRef.current = startVoice;

  const stopVoice = useCallback(async () => { intendedRef.current = false; reconnectsRef.current = 0; await cleanup('off'); }, [cleanup]);
  const toggleMute = useCallback(() => setMuted((previous) => {
    const next = !previous;
    if (next && wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'audioStreamEnd' }));
    return next;
  }), []);
  useEffect(() => () => { intendedRef.current = false; void cleanup(); }, [cleanup]);
  const getOutputVolume = useCallback(() => audioLevel, [audioLevel]);
  const sendVideoFrame = useCallback((base64Jpeg: string) => { if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'video', data: base64Jpeg })); }, []);
  return { voiceState, userCaption, aiCaption, voiceError, muted, startVoice, stopVoice, toggleMute, getOutputVolume, sendVideoFrame };
}
