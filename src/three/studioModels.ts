import * as THREE from 'three';
import {
  createBrushedMetalRoughnessTexture,
  createDefaultPortraitTexture,
  createKnurledGripBumpTexture,
  createSmartNidTexture,
} from './proceduralTextures';

export type ShowcaseModelId = 'camera' | 'frame' | 'idcard';

export interface FinishSwatch {
  id: string;
  label: string;
  primaryHex: string;
  accentHex: string;
}

export const FINISH_SWATCHES: FinishSwatch[] = [
  { id: 'navy', label: 'Studio Navy', primaryHex: '#183657', accentHex: '#F4B400' },
  { id: 'graphite', label: 'Matte Graphite', primaryHex: '#272c35', accentHex: '#94a3b8' },
  { id: 'brass', label: 'Heritage Brass', primaryHex: '#4b3621', accentHex: '#d4af37' },
  { id: 'silver', label: 'Pearl Silver', primaryHex: '#cbd5e1', accentHex: '#0F4C81' },
];

export interface ExplodablePart {
  mesh: THREE.Object3D;
  restPos: THREE.Vector3;
  explodeVec: THREE.Vector3;
}

export interface StudioRigBuild {
  root: THREE.Group;
  parts: ExplodablePart[];
  primaryMaterials: THREE.MeshStandardMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  portraitMaterial?: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function registerPart(
  parts: ExplodablePart[],
  obj: THREE.Object3D,
  explodeX: number,
  explodeY: number,
  explodeZ: number
) {
  parts.push({
    mesh: obj,
    restPos: obj.position.clone(),
    explodeVec: new THREE.Vector3(explodeX, explodeY, explodeZ),
  });
}

function normalizeToGroundAndScale(group: THREE.Group, targetMaxDim = 2.15) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxAxis = Math.max(size.x, size.y, size.z) || 1;
  const scale = targetMaxDim / maxAxis;
  group.scale.setScalar(scale);

  group.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(group);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  group.position.x -= scaledCenter.x;
  group.position.z -= scaledCenter.z;
  group.position.y -= scaledBox.min.y;
}

export function buildStudioShowcaseModel(
  modelId: ShowcaseModelId,
  swatch: FinishSwatch,
  anisotropy: number,
  customPortraitTexture?: THREE.Texture | null
): StudioRigBuild {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const parts: ExplodablePart[] = [];
  const primaryMaterials: THREE.MeshStandardMaterial[] = [];
  const accentMaterials: THREE.MeshStandardMaterial[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const bumpTex = createKnurledGripBumpTexture(anisotropy);
  const metalRoughTex = createBrushedMetalRoughnessTexture(anisotropy);
  textures.push(bumpTex, metalRoughTex);

  const primaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: swatch.primaryHex,
      roughness: 0.42,
      metalness: 0.52,
      roughnessMap: metalRoughTex,
    })
  );
  primaryMaterials.push(primaryMat);

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: swatch.accentHex,
      roughness: 0.28,
      metalness: 0.85,
    })
  );
  accentMaterials.push(accentMat);

  const matteGripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#171a21',
      roughness: 0.82,
      metalness: 0.08,
      bumpMap: bumpTex,
      bumpScale: 0.015,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#93c5fd',
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.55,
    })
  );

  let portraitMaterial: THREE.MeshStandardMaterial | undefined;

  if (modelId === 'camera') {
    // 1. Studio Pedestal Base
    const base = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.92, 1.02, 0.12, 48)),
      matteGripMat
    );
    base.position.set(0, 0.06, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    inner.add(base);
    registerPart(parts, base, 0, -0.25, 0);

    // 2. Quick-release tripod riser + accent collar
    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 32)),
      accentMat
    );
    collar.position.set(0, 0.23, 0);
    collar.castShadow = true;
    inner.add(collar);
    registerPart(parts, collar, 0, -0.1, 0);

    // 3. Main DSLR Chassis
    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.52, 0.96, 0.54)),
      primaryMat
    );
    body.position.set(0, 0.82, -0.05);
    body.castShadow = true;
    body.receiveShadow = true;
    inner.add(body);
    registerPart(parts, body, 0, 0.12, -0.28);

    // 4. Sculpted Knurled Grip
    const grip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.92, 24)),
      matteGripMat
    );
    grip.position.set(0.64, 0.81, 0.12);
    grip.castShadow = true;
    inner.add(grip);
    registerPart(parts, grip, 0.35, 0.1, 0.18);

    // 5. Pentaprism Viewfinder Housing + Hotshoe
    const prism = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.56, 0.28, 0.5)),
      primaryMat
    );
    prism.position.set(-0.04, 1.42, -0.04);
    prism.castShadow = true;
    inner.add(prism);
    registerPart(parts, prism, 0, 0.45, -0.05);

    // 6. Mode Dial + Shutter Button
    const dial = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24)),
      accentMat
    );
    dial.position.set(-0.48, 1.35, -0.02);
    dial.castShadow = true;
    inner.add(dial);
    registerPart(parts, dial, -0.22, 0.48, 0);

    // 7. Outer Lens Barrel
    const outerBarrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.39, 0.42, 0.56, 40)),
      matteGripMat
    );
    outerBarrel.rotation.x = Math.PI / 2;
    outerBarrel.position.set(-0.04, 0.8, 0.48);
    outerBarrel.castShadow = true;
    inner.add(outerBarrel);
    registerPart(parts, outerBarrel, 0, 0.08, 0.48);

    // 8. Gold/Accent Aperture Ring + Inner Telephoto Tube
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.38, 0.032, 16, 40)),
      accentMat
    );
    ring.position.set(-0.04, 0.8, 0.72);
    inner.add(ring);
    registerPart(parts, ring, 0, 0.08, 0.72);

    const innerTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.34, 36)),
      primaryMat
    );
    innerTube.rotation.x = Math.PI / 2;
    innerTube.position.set(-0.04, 0.8, 0.84);
    innerTube.castShadow = true;
    inner.add(innerTube);
    registerPart(parts, innerTube, 0, 0.08, 0.96);

    // 9. Coated Front Optic Glass
    const optic = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42)),
      glassMat
    );
    optic.rotation.x = Math.PI / 2;
    optic.position.set(-0.04, 0.8, 0.94);
    inner.add(optic);
    registerPart(parts, optic, 0, 0.08, 1.24);
  } else if (modelId === 'frame') {
    const portraitTex = customPortraitTexture || createDefaultPortraitTexture(anisotropy);
    if (!customPortraitTexture) textures.push(portraitTex);

    portraitMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        map: portraitTex,
        roughness: 0.42,
        metalness: 0.04,
      })
    );

    const matBoardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        roughness: 0.88,
        metalness: 0.02,
      })
    );

    // 1. Studio Display Plinth
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.56, 0.12, 0.96)),
      matteGripMat
    );
    plinth.position.set(0, 0.06, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    inner.add(plinth);
    registerPart(parts, plinth, 0, -0.22, 0);

    // 2. Engraved Studio Plaque
    const plaque = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.74, 0.06, 0.1)),
      accentMat
    );
    plaque.position.set(0, 0.14, 0.4);
    plaque.castShadow = true;
    inner.add(plaque);
    registerPart(parts, plaque, 0, -0.05, 0.35);

    // 3. Outer Hardwood / Anodized Frame
    const frameBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.24, 1.54, 0.11)),
      primaryMat
    );
    frameBody.position.set(0, 0.9, 0.02);
    frameBody.rotation.x = -0.1;
    frameBody.castShadow = true;
    inner.add(frameBody);
    registerPart(parts, frameBody, 0, 0.1, -0.18);

    // 4. Inner Accent Trim
    const innerTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.06, 1.34, 0.04)),
      accentMat
    );
    innerTrim.position.set(0, 0.9, 0.075);
    innerTrim.rotation.x = -0.1;
    inner.add(innerTrim);
    registerPart(parts, innerTrim, 0, 0.1, 0.04);

    // 5. White Mat Board
    const matBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.98, 1.24, 0.025)),
      matBoardMat
    );
    matBoard.position.set(0, 0.9, 0.092);
    matBoard.rotation.x = -0.1;
    inner.add(matBoard);
    registerPart(parts, matBoard, 0, 0.1, 0.24);

    // 6. 300 DPI Portrait Print Layer
    const printPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.76, 0.96)),
      portraitMaterial
    );
    printPlane.position.set(0, 0.9, 0.11);
    printPlane.rotation.x = -0.1;
    inner.add(printPlane);
    registerPart(parts, printPlane, 0, 0.1, 0.48);

    // 7. Anti-Glare Museum Glass Pane
    const frameGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.96, 1.22, 0.015)),
      glassMat
    );
    frameGlass.position.set(0, 0.9, 0.125);
    frameGlass.rotation.x = -0.1;
    inner.add(frameGlass);
    registerPart(parts, frameGlass, 0, 0.1, 0.76);

    // 8. Rear Easel Kickstand
    const kickstand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 1.05, 0.07)),
      matteGripMat
    );
    kickstand.position.set(0, 0.62, -0.26);
    kickstand.rotation.x = 0.42;
    kickstand.castShadow = true;
    inner.add(kickstand);
    registerPart(parts, kickstand, 0, 0.05, -0.52);
  } else {
    // 'idcard' — Smart NID & CR80 Laminated Card Dock Rig
    const nidTex = createSmartNidTexture(anisotropy);
    textures.push(nidTex);
    const nidFaceMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: nidTex,
        roughness: 0.3,
        metalness: 0.05,
      })
    );

    // 1. Heavy Aluminum Base
    const dockBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.85, 0.14, 0.95)),
      matteGripMat
    );
    dockBase.position.set(0, 0.07, 0);
    dockBase.castShadow = true;
    dockBase.receiveShadow = true;
    inner.add(dockBase);
    registerPart(parts, dockBase, 0, -0.24, 0);

    // 2. Anodized Card Cradle Slot
    const cradle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.56, 0.18, 0.24)),
      primaryMat
    );
    cradle.position.set(0, 0.22, 0.02);
    cradle.castShadow = true;
    inner.add(cradle);
    registerPart(parts, cradle, 0, -0.05, 0);

    // 3. CR80 Smart Card Core
    const cardCore = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.52, 0.96, 0.045)),
      primaryMat
    );
    cardCore.position.set(0, 0.72, 0.02);
    cardCore.rotation.x = -0.14;
    cardCore.castShadow = true;
    inner.add(cardCore);
    registerPart(parts, cardCore, 0, 0.12, -0.2);

    // 4. Printed Front Face Overlay
    const cardFront = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.48, 0.92)),
      nidFaceMat
    );
    cardFront.position.set(0, 0.72, 0.046);
    cardFront.rotation.x = -0.14;
    inner.add(cardFront);
    registerPart(parts, cardFront, 0, 0.12, 0.24);

    // 5. Raised Gold EMV Smart Chip
    const chip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.12, 0.02)),
      accentMat
    );
    chip.position.set(-0.24, 0.94, 0.052);
    chip.rotation.x = -0.14;
    inner.add(chip);
    registerPart(parts, chip, -0.25, 0.22, 0.56);

    // 6. Protective Lamination Pouch Layer
    const lamination = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.6, 1.04, 0.018)),
      glassMat
    );
    lamination.position.set(0, 0.72, 0.068);
    lamination.rotation.x = -0.14;
    inner.add(lamination);
    registerPart(parts, lamination, 0, 0.15, 0.78);

    // 7. Dual Studio Inspection Spot Pillars
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 16)),
        accentMat
      );
      post.position.set(side * 0.82, 0.39, 0.24);
      post.castShadow = true;
      inner.add(post);
      registerPart(parts, post, side * 0.35, 0.05, 0.22);
    }
  }

  normalizeToGroundAndScale(inner, 2.15);

  return {
    root,
    parts,
    primaryMaterials,
    accentMaterials,
    portraitMaterial,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
