import type { AvatarExpression, AvatarStatus } from './AvatarCanvas';

/**
 * Stable seam for local rendering and future real-human streaming providers.
 * The WebRTC mode is deliberately an adapter contract: it does not ship a
 * vendor SDK or collect camera data until an integrator provides one.
 */
export type AvatarMode = 'procedural' | 'vrm' | 'webrtc-stream';

export interface AvatarProvider {
  readonly mode: AvatarMode;
  setState(state: { status: AvatarStatus; expression: AvatarExpression; audioLevel: number }): void;
  dispose(): void;
}

export interface WebRtcStreamAvatarProvider extends AvatarProvider {
  readonly mode: 'webrtc-stream';
  connect(config: { endpoint: string; token: string }): Promise<void>;
  disconnect(): void;
}
