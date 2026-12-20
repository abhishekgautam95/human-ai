import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

export type AvatarStatus = 'idle' | 'listening' | 'thinking' | 'speaking';
export type AvatarExpression = 'neutral' | 'happy' | 'surprised';

interface AvatarCanvasProps {
  status: AvatarStatus;
  expression: AvatarExpression;
  vrmUrl: string | null;
  getOutputVolume: () => number;
  onVrmStatusChange?: (mode: 'vrm' | 'procedural', error?: string) => void;
}

export function AvatarCanvas({
  status,
  expression,
  vrmUrl,
  getOutputVolume,
  onVrmStatusChange,
}: AvatarCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const statusRef = useRef<AvatarStatus>(status);
  const expressionRef = useRef<AvatarExpression>(expression);
  const volumeFnRef = useRef(getOutputVolume);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    expressionRef.current = expression;
  }, [expression]);

  useEffect(() => {
    volumeFnRef.current = getOutputVolume;
  }, [getOutputVolume]);

  // Mode 1: VRM 3D Model (Three.js + @pixiv/three-vrm)
  useEffect(() => {
    if (!vrmUrl) return;
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const width = container.clientWidth || 400;
    const height = container.clientHeight || 300;
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 20);
    camera.position.set(0, 1.35, 1.35);
    camera.lookAt(0, 1.28, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(1.2, 2.0, 2.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    fillLight.position.set(-1.5, 1.2, 1.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 1.35);
    rimLight.position.set(-1.2, 1.8, -1.8);
    scene.add(rimLight);

    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambient);

    let currentVrm: VRM | null = null;
    let disposed = false;

    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load(
      vrmUrl,
      (gltf) => {
        if (disposed) return;
        const vrm = gltf.userData.vrm as VRM | undefined;
        if (!vrm) {
          onVrmStatusChange?.('procedural', 'Invalid VRM model');
          return;
        }
        VRMUtils.removeUnnecessaryVertices(gltf.scene);
        VRMUtils.combineSkeletons(gltf.scene);
        vrm.scene.rotation.y = Math.PI;
        scene.add(vrm.scene);
        currentVrm = vrm;
        onVrmStatusChange?.('vrm');
      },
      undefined,
      () => {
        if (!disposed) {
          onVrmStatusChange?.('procedural', 'Could not load VRM file');
        }
      }
    );

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let animId = 0;
    let nextBlinkAt = 2.5;
    let blinkProgress = 0;
    let smoothMouth = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;
      const curStatus = statusRef.current;
      const curExpr = expressionRef.current;

      if (elapsed >= nextBlinkAt) {
        blinkProgress += delta * 7;
        if (blinkProgress >= Math.PI) {
          blinkProgress = 0;
          nextBlinkAt = elapsed + 2.5 + Math.random() * 2.5;
        }
      }
      const blinkWeight = Math.sin(blinkProgress);
      const targetVol =
        curStatus === 'speaking' ? Math.max(0.08, volumeFnRef.current()) : 0;
      smoothMouth += (targetVol - smoothMouth) * 0.35;

      if (currentVrm) {
        const em = currentVrm.expressionManager;
        if (em) {
          em.setValue('blink', blinkWeight);
          em.setValue('aa', Math.min(1, smoothMouth * 1.2));
          em.setValue('happy', curExpr === 'happy' ? 0.75 : 0);
          em.setValue('surprised', curExpr === 'surprised' ? 0.75 : 0);
        }

        const headBone = currentVrm.humanoid?.getNormalizedBoneNode('head');
        if (headBone) {
          headBone.rotation.x =
            curStatus === 'listening'
              ? Math.sin(elapsed * 2.2) * 0.04
              : curStatus === 'speaking'
                ? Math.sin(elapsed * 3.5) * 0.03
                : Math.sin(elapsed * 1.1) * 0.015;
          headBone.rotation.y =
            curStatus === 'thinking'
              ? 0.14 + Math.sin(elapsed * 0.8) * 0.04
              : Math.sin(elapsed * 0.6) * 0.04;
        }
        currentVrm.update(delta);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.dispose();
      if (currentVrm) {
        VRMUtils.deepDispose(currentVrm.scene);
      }
    };
  }, [vrmUrl, onVrmStatusChange]);

  // Mode 2: Stylized Human Bust (HTML5 Canvas)
  useEffect(() => {
    if (vrmUrl) return;
    onVrmStatusChange?.('procedural');

    const canvas = canvas2dRef.current;
    const stageWrap = containerRef.current;
    if (!canvas || !stageWrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width * 0.65);
      const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height * 0.65);
      pointer.tx = Math.max(-1, Math.min(1, nx));
      pointer.ty = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('mousemove', handleMouseMove);

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = stageWrap.clientWidth || 400;
      const h = stageWrap.clientHeight || 300;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(stageWrap);
    resizeCanvas();

    let animId = 0;
    let blinkAmount = 0;
    let nextBlinkAt = performance.now() + 2600;
    let blinkStart = -1;
    let smileMorph = expressionRef.current === 'happy' ? 1 : 0;
    let surpriseMorph = expressionRef.current === 'surprised' ? 1 : 0;
    let smoothTalk = 0;

    const drawAvatar = (now: number) => {
      animId = requestAnimationFrame(drawAvatar);
      const w = stageWrap.clientWidth || 400;
      const h = stageWrap.clientHeight || 300;
      const t = now * 0.001;
      const curStatus = statusRef.current;
      const curExpr = expressionRef.current;

      pointer.x += (pointer.tx - pointer.x) * 0.08;
      pointer.y += (pointer.ty - pointer.y) * 0.08;

      const targetSmile = curExpr === 'happy' ? 1 : 0;
      const targetSurprise = curExpr === 'surprised' ? 1 : 0;
      smileMorph += (targetSmile - smileMorph) * 0.1;
      surpriseMorph += (targetSurprise - surpriseMorph) * 0.1;

      const targetVol =
        curStatus === 'speaking'
          ? Math.max(0.2, volumeFnRef.current(), 0.25 + Math.abs(Math.sin(t * 14)) * 0.45)
          : 0;
      smoothTalk += (targetVol - smoothTalk) * 0.3;

      if (now >= nextBlinkAt && blinkStart < 0) {
        blinkStart = now;
      }
      if (blinkStart >= 0) {
        const p = (now - blinkStart) / 170;
        if (p >= 1) {
          blinkAmount = 0;
          blinkStart = -1;
          nextBlinkAt = now + 2400 + Math.random() * 2800;
        } else {
          blinkAmount = Math.sin(p * Math.PI);
        }
      }

      ctx.clearRect(0, 0, w, h);
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.42,
        10,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.7
      );
      bgGrad.addColorStop(
        0,
        curStatus === 'speaking'
          ? '#1c2444'
          : curStatus === 'listening'
            ? '#112a2e'
            : '#181e36'
      );
      bgGrad.addColorStop(0.58, '#0c101b');
      bgGrad.addColorStop(1, '#07090f');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const leftRim = ctx.createRadialGradient(
        w * 0.34,
        h * 0.45,
        5,
        w * 0.34,
        h * 0.45,
        w * 0.32
      );
      leftRim.addColorStop(0, 'rgba(99, 102, 241, 0.22)');
      leftRim.addColorStop(1, 'rgba(99, 102, 241, 0)');
      ctx.fillStyle = leftRim;
      ctx.fillRect(0, 0, w, h);

      const rightRim = ctx.createRadialGradient(
        w * 0.68,
        h * 0.42,
        5,
        w * 0.68,
        h * 0.42,
        w * 0.32
      );
      rightRim.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
      rightRim.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = rightRim;
      ctx.fillRect(0, 0, w, h);

      const scale = Math.min(w / 420, h / 310);
      const cx = w * 0.5 + pointer.x * 5 * scale;
      const cy = h * 0.54 + Math.sin(t * 1.7) * 3.2 * scale;
      const headTilt =
        pointer.x * 0.045 +
        (curStatus === 'thinking' ? 0.06 : 0) +
        Math.sin(t * 0.9) * 0.015;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Shoulders & Torso
      ctx.save();
      const torsoGrad = ctx.createLinearGradient(-115, 65, 115, 175);
      torsoGrad.addColorStop(0, '#1e2638');
      torsoGrad.addColorStop(0.5, '#121724');
      torsoGrad.addColorStop(1, '#182436');
      ctx.fillStyle = torsoGrad;
      ctx.beginPath();
      ctx.moveTo(-118, 175);
      ctx.quadraticCurveTo(-112, 88, -42, 74);
      ctx.lineTo(42, 74);
      ctx.quadraticCurveTo(112, 88, 118, 175);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(129, 140, 248, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-114, 152);
      ctx.quadraticCurveTo(-108, 88, -40, 74);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath();
      ctx.moveTo(40, 74);
      ctx.quadraticCurveTo(108, 88, 114, 152);
      ctx.stroke();

      ctx.strokeStyle = '#283147';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 78, 34, 14, 0, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // Neck
      const neckGrad = ctx.createLinearGradient(-22, 20, 22, 88);
      neckGrad.addColorStop(0, '#c79678');
      neckGrad.addColorStop(0.5, '#e2b294');
      neckGrad.addColorStop(1, '#be8c6e');
      ctx.fillStyle = neckGrad;
      ctx.beginPath();
      ctx.roundRect(-22, 26, 44, 60, 12);
      ctx.fill();

      ctx.fillStyle = 'rgba(85, 45, 28, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 48, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head Group
      ctx.save();
      ctx.translate(pointer.x * 4, pointer.y * 2.5 - 24);
      ctx.rotate(headTilt);

      // Back Hair Silhouette
      ctx.fillStyle = '#161922';
      ctx.beginPath();
      ctx.ellipse(0, -16, 67, 74, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = '#d3a082';
      ctx.beginPath();
      ctx.ellipse(-60, 4, 11, 18, -0.1, 0, Math.PI * 2);
      ctx.ellipse(60, 4, 11, 18, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Face Base
      const faceGrad = ctx.createRadialGradient(-14, -18, 12, 0, 6, 86);
      faceGrad.addColorStop(0, '#f4cbb0');
      faceGrad.addColorStop(0.55, '#e2b292');
      faceGrad.addColorStop(1, '#c38e70');
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.moveTo(-58, -14);
      ctx.bezierCurveTo(-58, -68, 58, -68, 58, -14);
      ctx.bezierCurveTo(58, 38, 34, 68, 0, 72);
      ctx.bezierCurveTo(-34, 68, -58, 38, -58, -14);
      ctx.closePath();
      ctx.fill();

      // Cheek warmth
      const cheekAlpha = 0.14 + smileMorph * 0.1;
      ctx.fillStyle = `rgba(225, 112, 105, ${cheekAlpha})`;
      ctx.beginPath();
      ctx.ellipse(-30, 18, 14, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(30, 18, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      const eyeY = -4;
      const eyeOffsetX = 23;
      const lookX = pointer.x * 3.8;
      const lookY = curStatus === 'thinking' ? -2 : pointer.y * 2.4;
      const eyeOpen = Math.max(0.08, (1 - blinkAmount) * (1 + surpriseMorph * 0.22));

      [-eyeOffsetX, eyeOffsetX].forEach((ex) => {
        ctx.save();
        ctx.translate(ex, eyeY);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(0, 0, 11.5, 8.2 * eyeOpen, 0, 0, Math.PI * 2);
        ctx.fill();

        if (eyeOpen > 0.2) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, 0, 11.5, 8.2 * eyeOpen, 0, 0, Math.PI * 2);
          ctx.clip();

          ctx.fillStyle = '#3b2820';
          ctx.beginPath();
          ctx.arc(lookX, lookY, 5.4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0f0e14';
          ctx.beginPath();
          ctx.arc(lookX, lookY, 2.7, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.beginPath();
          ctx.arc(lookX - 1.8, lookY - 1.8, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.strokeStyle = '#1b1d26';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 1, 12, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      });

      // Eyebrows
      const browLift = surpriseMorph * 6 + smileMorph * 1.5;
      ctx.strokeStyle = '#1d202b';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-36, -19 - browLift);
      ctx.quadraticCurveTo(-22, -24 - browLift, -10, -20 - browLift * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, -20 - browLift * 0.7);
      ctx.quadraticCurveTo(22, -24 - browLift, 36, -19 - browLift);
      ctx.stroke();

      // Nose
      ctx.strokeStyle = 'rgba(155, 98, 72, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(3, 14, 0, 19);
      ctx.stroke();
      ctx.fillStyle = 'rgba(145, 88, 65, 0.25)';
      ctx.beginPath();
      ctx.ellipse(-4, 21, 3, 1.6, 0, 0, Math.PI * 2);
      ctx.ellipse(4, 21, 3, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mouth
      ctx.save();
      ctx.translate(0, 39);
      if (smoothTalk > 0.1 || surpriseMorph > 0.45) {
        const rx = 11 - surpriseMorph * 3 + smileMorph * 4;
        const ry = Math.max(3, smoothTalk * 9.5 + surpriseMorph * 7.5);
        ctx.fillStyle = '#5c2628';
        ctx.beginPath();
        ctx.ellipse(0, 1, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9c4f4b';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        const curve = -2 + smileMorph * 10;
        ctx.strokeStyle = '#8e423e';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.quadraticCurveTo(0, curve, 16, 0);
        ctx.stroke();
      }
      ctx.restore();

      // Hair Front Sweep
      const hairGrad = ctx.createLinearGradient(-50, -82, 50, -18);
      hairGrad.addColorStop(0, '#23283a');
      hairGrad.addColorStop(0.5, '#151822');
      hairGrad.addColorStop(1, '#1d2436');
      ctx.fillStyle = hairGrad;
      ctx.beginPath();
      ctx.moveTo(-62, -16);
      ctx.bezierCurveTo(-68, -74, -22, -96, 18, -86);
      ctx.bezierCurveTo(60, -76, 68, -42, 62, -14);
      ctx.quadraticCurveTo(50, -34, 34, -44);
      ctx.quadraticCurveTo(10, -32, -26, -42);
      ctx.quadraticCurveTo(-48, -32, -62, -16);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-54, -44);
      ctx.quadraticCurveTo(-24, -84, 24, -76);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    };

    animId = requestAnimationFrame(drawAvatar);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [vrmUrl, onVrmStatusChange]);

  return (
    <div
      ref={containerRef}
      className="relative h-[280px] w-full overflow-hidden rounded-xl bg-[#0a0d16] select-none"
    >
      {!vrmUrl && <canvas ref={canvas2dRef} className="block h-full w-full" />}
    </div>
  );
}
