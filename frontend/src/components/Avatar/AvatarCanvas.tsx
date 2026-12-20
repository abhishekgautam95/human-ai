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

interface ProceduralRig {
  group: THREE.Group;
  head: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  mouth: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
}

function createProceduralAvatar(): ProceduralRig {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4a0,
    roughness: 0.55,
    metalness: 0.05,
  });
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.1,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.65,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.4,
  });

  // Shoulders / Torso
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 0.45, 24),
    suitMat
  );
  torso.position.y = 0.85;
  group.add(torso);

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.085, 0.16, 16),
    skinMat
  );
  neck.position.y = 1.12;
  group.add(neck);

  // Head group
  const head = new THREE.Group();
  head.position.y = 1.32;
  group.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.18, 32, 32), skinMat);
  cranium.scale.set(0.92, 1.08, 0.96);
  head.add(cranium);

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.186, 28, 28, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.scale.set(0.94, 1.06, 0.99);
  hair.position.set(0, 0.02, -0.01);
  head.add(hair);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.026, 16, 16);
  const leftEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  leftEye.position.set(-0.062, 0.025, 0.155);
  head.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  rightEye.position.set(0.062, 0.025, 0.155);
  head.add(rightEye);

  const pupilGeo = new THREE.SphereGeometry(0.013, 12, 12);
  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(0, 0, 0.018);
  leftEye.add(leftPupil);

  const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);
  rightPupil.position.set(0, 0, 0.018);
  rightEye.add(rightPupil);

  // Eyebrows
  const browGeo = new THREE.BoxGeometry(0.052, 0.01, 0.012);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.062, 0.065, 0.162);
  head.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.062, 0.065, 0.162);
  head.add(rightBrow);

  // Mouth
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 16, 12),
    mouthMat
  );
  mouth.scale.set(1.3, 0.25, 0.5);
  mouth.position.set(0, -0.068, 0.158);
  head.add(mouth);

  return {
    group,
    head,
    leftEye,
    rightEye,
    leftPupil,
    rightPupil,
    mouth,
    leftBrow,
    rightBrow,
  };
}

export function AvatarCanvas({
  status,
  expression,
  vrmUrl,
  getOutputVolume,
  onVrmStatusChange,
}: AvatarCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 320;
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 20);
    camera.position.set(0, 1.35, 1.35);
    camera.lookAt(0, 1.28, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(1.2, 2.0, 2.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    fillLight.position.set(-1.5, 1.2, 1.0);
    scene.add(fillLight);

    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const procedural = createProceduralAvatar();
    scene.add(procedural.group);

    let currentVrm: VRM | null = null;
    let disposed = false;

    if (vrmUrl) {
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
          scene.remove(procedural.group);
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
    } else {
      onVrmStatusChange?.('procedural');
    }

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

      // Blinking timer
      if (elapsed >= nextBlinkAt) {
        blinkProgress += delta * 7;
        if (blinkProgress >= Math.PI) {
          blinkProgress = 0;
          nextBlinkAt = elapsed + 2.5 + Math.random() * 2.5;
        }
      }
      const blinkWeight = Math.sin(blinkProgress);

      // Speech lip-sync
      const targetVol =
        curStatus === 'speaking' ? Math.max(0.08, volumeFnRef.current()) : 0;
      smoothMouth += (targetVol - smoothMouth) * 0.35;

      // Subtle eye & head motion
      const eyeLookX = Math.sin(elapsed * 0.7) * 0.005;
      const eyeLookY =
        curStatus === 'thinking' ? 0.005 : Math.cos(elapsed * 0.5) * 0.003;

      const headNod =
        curStatus === 'listening'
          ? Math.sin(elapsed * 2.2) * 0.04
          : curStatus === 'speaking'
            ? Math.sin(elapsed * 3.5) * 0.03
            : Math.sin(elapsed * 1.1) * 0.015;

      const headTurn =
        curStatus === 'thinking'
          ? 0.14 + Math.sin(elapsed * 0.8) * 0.04
          : Math.sin(elapsed * 0.6) * 0.04;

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
          headBone.rotation.x = headNod;
          headBone.rotation.y = headTurn;
        }
        currentVrm.update(delta);
      } else {
        // Procedural fallback animation
        procedural.head.rotation.x = headNod;
        procedural.head.rotation.y = headTurn;
        procedural.group.position.y = Math.sin(elapsed * 1.6) * 0.008;

        const eyeScaleY = Math.max(0.1, 1 - blinkWeight * 0.9);
        procedural.leftEye.scale.y = eyeScaleY;
        procedural.rightEye.scale.y = eyeScaleY;

        procedural.leftPupil.position.x = eyeLookX;
        procedural.leftPupil.position.y = eyeLookY;
        procedural.rightPupil.position.x = eyeLookX;
        procedural.rightPupil.position.y = eyeLookY;

        procedural.mouth.scale.y = 0.22 + smoothMouth * 1.15;
        procedural.mouth.scale.x = curExpr === 'happy' ? 1.55 : 1.3;

        const browOffset =
          curExpr === 'surprised' ? 0.018 : curExpr === 'happy' ? 0.008 : 0;
        procedural.leftBrow.position.y = 0.065 + browOffset;
        procedural.rightBrow.position.y = 0.065 + browOffset;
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

  return <div ref={containerRef} className="h-[280px] w-full" />;
}
