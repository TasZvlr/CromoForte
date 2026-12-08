import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type FinishPresetKey = 'mirror_chrome' | 'hard_chrome' | 'raw_oxidized';

export interface Viewer3dController {
  setFinish(preset: FinishPresetKey): void;
  resetCamera(): void;
  dispose(): void;
}

function applyPresetToMaterial(mat: THREE.MeshPhysicalMaterial, preset: FinishPresetKey): void {
  if (preset === 'mirror_chrome') {
    mat.color.setHex(0xf8fafc);
    mat.metalness = 1.0;
    mat.roughness = 0.045;
    mat.clearcoat = 1.0;
    mat.clearcoatRoughness = 0.03;
    mat.envMapIntensity = 1.45;
  } else if (preset === 'hard_chrome') {
    mat.color.setHex(0xdbeafe);
    mat.metalness = 0.96;
    mat.roughness = 0.16;
    mat.clearcoat = 0.55;
    mat.clearcoatRoughness = 0.12;
    mat.envMapIntensity = 1.15;
  } else {
    mat.color.setHex(0x6b4f3a);
    mat.metalness = 0.52;
    mat.roughness = 0.72;
    mat.clearcoat = 0.0;
    mat.clearcoatRoughness = 0.9;
    mat.envMapIntensity = 0.45;
  }
  mat.needsUpdate = true;
}

function createProceduralAutomotiveWheelHub(
  primaryMat: THREE.MeshPhysicalMaterial,
  accentMat: THREE.MeshPhysicalMaterial
): THREE.Group {
  const group = new THREE.Group();

  // Aro externo chanfrado
  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.16, 28, 72), primaryMat);
  group.add(outerRim);

  // Barril cilindrico usinado
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.42, 0.62, 64, 1, true),
    primaryMat
  );
  barrel.rotation.x = Math.PI / 2;
  group.add(barrel);

  // Anel interno estrutural
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.075, 20, 64), primaryMat);
  innerRing.position.z = 0.12;
  group.add(innerRing);

  // Cubo central automotivo
  const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.36, 48), primaryMat);
  centerHub.rotation.x = Math.PI / 2;
  centerHub.position.z = 0.08;
  group.add(centerHub);

  // Anel central ciano anodizado CROMOFORTE
  const accentRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.038, 18, 48), accentMat);
  accentRing.position.z = 0.27;
  group.add(accentRing);

  // 6 Raios duplos usinados + parafusos
  const spokeCount = 6;
  for (let i = 0; i < spokeCount; i += 1) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spokeHolder = new THREE.Group();
    spokeHolder.rotation.z = angle;

    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.12), primaryMat);
    spokeA.position.set(-0.07, 0.82, 0.12);
    spokeA.rotation.z = -0.11;

    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.12), primaryMat);
    spokeB.position.set(0.07, 0.82, 0.12);
    spokeB.rotation.z = 0.11;

    const lugBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 6), accentMat);
    lugBolt.rotation.x = Math.PI / 2;
    lugBolt.position.set(0, 0.38, 0.24);

    spokeHolder.add(spokeA, spokeB, lugBolt);
    group.add(spokeHolder);
  }

  group.rotation.set(0.28, -0.45, 0.08);
  return group;
}

export async function mountViewer3d(
  container: HTMLElement,
  glbUrl: string
): Promise<Viewer3dController> {
  const scene = new THREE.Scene();

  const width = Math.max(container.clientWidth, 300);
  const height = Math.max(container.clientHeight, 300);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
  camera.position.set(0, 0.35, 4.35);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  container.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
  envScene.dispose();
  pmremGenerator.dispose();

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
  keyLight.position.set(4, 6, 5);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
  rimLight.position.set(-5, -2, -3);
  const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.45);
  scene.add(keyLight, rimLight, ambientLight);

  const primaryMaterial = new THREE.MeshPhysicalMaterial();
  applyPresetToMaterial(primaryMaterial, 'mirror_chrome');

  const accentMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x0ea5e9),
    metalness: 0.85,
    roughness: 0.18,
    clearcoat: 0.8,
  });

  const targetMaterials: THREE.MeshPhysicalMaterial[] = [primaryMaterial];
  let activeModelGroup: THREE.Object3D = createProceduralAutomotiveWheelHub(
    primaryMaterial,
    accentMaterial
  );
  scene.add(activeModelGroup);

  // Se houver um arquivo .glb real configurado no futuro, carrega com suporte Draco
  if (glbUrl.trim() !== '') {
    try {
      const loader = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath('/draco/');
      loader.setDRACOLoader(draco);

      const gltf = await loader.loadAsync(glbUrl.trim());
      scene.remove(activeModelGroup);

      gltf.scene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.material = primaryMaterial;
        }
      });
      activeModelGroup = gltf.scene;
      scene.add(activeModelGroup);
      draco.dispose();
    } catch {
      // Mantem a peca cromada procedural sem erro 404 visivel
    }
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.4;
  controls.maxDistance = 7.2;
  controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotateSpeed = 1.1;

  let isVisible = true;
  let isDisposed = false;
  let rafId = 0;

  function renderFrame(): void {
    if (isDisposed || !isVisible || document.hidden) {
      rafId = 0;
      return;
    }
    rafId = window.requestAnimationFrame(renderFrame);
    controls.update();
    renderer.render(scene, camera);
  }

  function ensureRunning(): void {
    if (!isDisposed && isVisible && !document.hidden && rafId === 0) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  const visObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      isVisible = entry.isIntersecting;
      if (isVisible) ensureRunning();
    },
    { threshold: 0.05 }
  );
  visObserver.observe(container);

  const onVisibilityChange = (): void => {
    if (!document.hidden) ensureRunning();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onResize = (): void => {
    const w = Math.max(container.clientWidth, 260);
    const h = Math.max(container.clientHeight, 260);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  ensureRunning();

  return {
    setFinish(preset: FinishPresetKey): void {
      targetMaterials.forEach((m) => applyPresetToMaterial(m, preset));
    },
    resetCamera(): void {
      camera.position.set(0, 0.35, 4.35);
      controls.target.set(0, 0, 0);
      controls.update();
    },
    dispose(): void {
      isDisposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      visObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
