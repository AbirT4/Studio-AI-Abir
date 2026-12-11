import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, EyeOff, ImagePlus, RotateCcw } from 'lucide-react';
import { createContactShadowTexture, createStudioFloorTexture } from '../../three/proceduralTextures';
import {
  buildStudioShowcaseModel,
  FINISH_SWATCHES,
  FinishSwatch,
  ShowcaseModelId,
  StudioRigBuild,
} from '../../three/studioModels';

type CameraPresetId = 'hero' | 'front' | 'side' | 'top';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { label: 'Hero', pos: [2.85, 1.95, 3.35], target: [0, 0.95, 0] },
  front: { label: 'Front', pos: [0, 1.15, 3.85], target: [0, 0.95, 0] },
  side: { label: 'Side', pos: [3.85, 1.35, 0.25], target: [0, 0.9, 0] },
  top: { label: 'Top', pos: [0.01, 4.15, 1.45], target: [0, 0.75, 0] },
};

export const ThreeStudioSceneModule: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const portraitInputRef = useRef<HTMLInputElement | null>(null);

  const [modelId, setModelId] = useState<ShowcaseModelId>('camera');
  const [swatch, setSwatch] = useState<FinishSwatch>(FINISH_SWATCHES[0]);
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [hudVisible, setHudVisible] = useState(true);
  const [customTextureUrl, setCustomTextureUrl] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs synced into the isolated Three.js runtime loop without tearing down WebGL
  const modelIdRef = useRef(modelId);
  const swatchRef = useRef(swatch);
  const explodeTargetRef = useRef(explodeFactor);
  const explodeCurrentRef = useRef(0);
  const customTextureRef = useRef<THREE.Texture | null>(null);
  const rebuildModelRef = useRef<(() => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const cameraFlyRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.hero.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
  });

  useEffect(() => {
    explodeTargetRef.current = explodeFactor;
    requestRenderRef.current?.();
  }, [explodeFactor]);

  useEffect(() => {
    swatchRef.current = swatch;
    const rig = activeRigRef.current;
    if (rig) {
      rig.primaryMaterials.forEach((m) => m.color.set(swatch.primaryHex));
      rig.accentMaterials.forEach((m) => m.color.set(swatch.accentHex));
      requestRenderRef.current?.();
    }
  }, [swatch]);

  useEffect(() => {
    modelIdRef.current = modelId;
    rebuildModelRef.current?.();
    requestRenderRef.current?.();
  }, [modelId]);

  const activeRigRef = useRef<StudioRigBuild | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setHudVisible((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLoadPortraitTexture = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      setCustomTextureUrl(dataUrl);

      const img = new Image();
      img.onload = () => {
        if (customTextureRef.current) {
          customTextureRef.current.dispose();
        }
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        customTextureRef.current = tex;

        if (modelIdRef.current !== 'frame') {
          setModelId('frame');
        } else {
          rebuildModelRef.current?.();
        }
        requestRenderRef.current?.();
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const applyCameraPreset = (presetId: CameraPresetId) => {
    setCameraPreset(presetId);
    const p = CAMERA_PRESETS[presetId];
    cameraFlyRef.current = {
      active: true,
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
    requestRenderRef.current?.();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 580;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglError('এই ডিভাইসে 3D WebGL সাপোর্ট চালু নেই — অন্য স্টুডিও টুলগুলো স্বাভাবিকভাবে ব্যবহার করতে পারবেন।');
      return;
    }
    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      setWebglError('এই ডিভাইসে 3D WebGL সাপোর্ট চালু নেই — অন্য স্টুডিও টুলগুলো স্বাভাবিকভাবে ব্যবহার করতে পারবেন।');
      return;
    }
    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbgInfo
      ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fogColor = new THREE.Color('#0f172a');
    scene.background = fogColor;
    scene.fog = new THREE.FogExp2('#0f172a', 0.052);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.12;
    controls.update();

    const cancelFly = () => {
      cameraFlyRef.current.active = false;
    };
    controls.addEventListener('start', cancelFly);

    // Three-Point Studio Lighting (Key, Cool Sky/Ground Fill, Rim)
    const hemiLight = new THREE.HemisphereLight('#c7d2fe', '#1e293b', 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e6', 2.4);
    keyLight.position.set(3.8, 5.2, 3.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60a5fa', 1.1);
    rimLight.position.set(-4.2, 2.8, -3.4);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Studio Ground Disc + Contact Shadow
    const floorTex = createStudioFloorTexture(maxAniso);
    const floorGeo = new THREE.CircleGeometry(14, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.16,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactTex = createContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(3.2, 3.2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const contactMesh = new THREE.Mesh(contactGeo, contactMat);
    contactMesh.rotation.x = -Math.PI / 2;
    contactMesh.position.y = 0.004;
    scene.add(contactMesh);

    // Mount Hero Rig
    const mountModel = () => {
      if (activeRigRef.current) {
        scene.remove(activeRigRef.current.root);
        activeRigRef.current.dispose();
        activeRigRef.current = null;
      }
      const nextRig = buildStudioShowcaseModel(
        modelIdRef.current,
        swatchRef.current,
        maxAniso,
        customTextureRef.current
      );
      activeRigRef.current = nextRig;
      scene.add(nextRig.root);
      renderer.compile(scene, camera);
    };
    rebuildModelRef.current = mountModel;
    mountModel();

    // Pre-allocated scratch vectors for zero-GC animation ticks
    const scratchVec = new THREE.Vector3();
    let rafId = 0;
    let dirty = true;
    let lastTime = performance.now();

    const triggerRender = () => {
      dirty = true;
    };
    requestRenderRef.current = triggerRender;
    controls.addEventListener('change', triggerRender);

    const handleResize = (w: number, h: number) => {
      camera.aspect = Math.max(1, w) / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(Math.max(1, w), Math.max(1, h));
      dirty = true;
    };

    let ro: ResizeObserver | null = null;
    const onWindowResize = () => {
      handleResize(container.clientWidth || 960, container.clientHeight || 580);
    };
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          handleResize(entry.contentRect.width, entry.contentRect.height);
        }
      });
      ro.observe(container);
    } else {
      window.addEventListener('resize', onWindowResize);
    }

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;

      let needsDraw = dirty || !isSoftwareGl;

      // Smooth exploded view damping
      const expDiff = Math.abs(explodeTargetRef.current - explodeCurrentRef.current);
      if (expDiff > 0.001) {
        explodeCurrentRef.current = THREE.MathUtils.damp(
          explodeCurrentRef.current,
          explodeTargetRef.current,
          8,
          dt
        );
        needsDraw = true;
      } else {
        explodeCurrentRef.current = explodeTargetRef.current;
      }

      if (activeRigRef.current) {
        const t = explodeCurrentRef.current;
        for (const p of activeRigRef.current.parts) {
          scratchVec.copy(p.explodeVec).multiplyScalar(t).add(p.restPos);
          p.mesh.position.copy(scratchVec);
        }
        // Subtle idle studio turntable float rotation when not exploding or flying
        if (!isSoftwareGl && !cameraFlyRef.current.active && t === 0) {
          activeRigRef.current.root.rotation.y += dt * 0.16;
        }
      }

      // Smooth camera preset damping
      if (cameraFlyRef.current.active) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraFlyRef.current.pos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraFlyRef.current.pos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraFlyRef.current.pos.z, 6, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraFlyRef.current.target.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraFlyRef.current.target.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraFlyRef.current.target.z, 6, dt);

        if (
          camera.position.distanceToSquared(cameraFlyRef.current.pos) < 0.0005 &&
          controls.target.distanceToSquared(cameraFlyRef.current.target) < 0.0005
        ) {
          cameraFlyRef.current.active = false;
        }
        needsDraw = true;
      }

      if (controls.update() || needsDraw) {
        renderer.render(scene, camera);
        dirty = false;
      }
    };

    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (ro) {
        ro.disconnect();
      } else {
        window.removeEventListener('resize', onWindowResize);
      }
      controls.removeEventListener('start', cancelFly);
      controls.removeEventListener('change', triggerRender);
      controls.dispose();
      if (activeRigRef.current) {
        activeRigRef.current.dispose();
        activeRigRef.current = null;
      }
      if (customTextureRef.current) {
        customTextureRef.current.dispose();
        customTextureRef.current = null;
      }
      floorGeo.dispose();
      floorMat.dispose();
      floorTex.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="space-y-3">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            3D Interactive Studio Hardware &amp; Print Showcase
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Drag to orbit · Scroll to zoom · Press H to hide controls · Inspect DSLR, Portrait Frame &amp; Smart NID Rig in 3D
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={portraitInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleLoadPortraitTexture(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => portraitInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
            {customTextureUrl ? 'Change Frame Photo' : 'Preview Photo in 3D Frame'}
          </button>
          <button
            type="button"
            onClick={() => setHudVisible((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            {hudVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {hudVisible ? 'Hide HUD' : 'Show HUD'}
          </button>
        </div>
      </div>

      {/* Canvas Wrapper (Canvas mount is strictly isolated from HUD overlays, NO backdrop-blur) */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-[#0f172a] dark:border-slate-800">
        {webglError ? (
          <div className="flex h-[320px] flex-col items-center justify-center p-6 text-center text-slate-200">
            <p className="text-sm font-semibold">{webglError}</p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="h-[540px] sm:h-[620px] w-full cursor-grab active:cursor-grabbing"
          />
        )}

        {/* Single Collapsible Bottom Control Dock */}
        {hudVisible && !webglError && (
          <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 flex w-[94%] max-w-4xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/95 px-3.5 py-2.5 text-xs text-slate-100 shadow-lg">
            {/* Hero Rig Switcher */}
            <div className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
              {(
                [
                  { id: 'camera', label: 'DSLR Camera' },
                  { id: 'frame', label: 'Portrait Frame' },
                  { id: 'idcard', label: 'Smart ID Rig' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setModelId(item.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    modelId === item.id
                      ? 'bg-[#0F4C81] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Finish Swatches */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">Finish</span>
              {FINISH_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  title={sw.label}
                  onClick={() => setSwatch(sw)}
                  className={`h-5 w-5 rounded-full border-2 cursor-pointer transition-transform ${
                    swatch.id === sw.id
                      ? 'scale-110 border-[#F4B400]'
                      : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: sw.primaryHex }}
                />
              ))}
            </div>

            {/* Exploded View Slider */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explodeFactor}
                onChange={(e) => setExplodeFactor(parseFloat(e.target.value))}
                className="w-20 accent-[#F4B400] cursor-pointer"
              />
            </div>

            {/* Camera Angle Presets + Reset */}
            <div className="flex items-center gap-1">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((presetKey) => (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => applyCameraPreset(presetKey)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    cameraPreset === presetKey
                      ? 'bg-slate-700 text-[#F4B400]'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {CAMERA_PRESETS[presetKey].label}
                </button>
              ))}
              <button
                type="button"
                title="Reset view & assembly"
                onClick={() => {
                  setExplodeFactor(0);
                  applyCameraPreset('hero');
                }}
                className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
