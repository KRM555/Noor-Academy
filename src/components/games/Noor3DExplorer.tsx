import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, ChevronDown, ChevronUp, Sun, Moon, Volume2, VolumeX, Compass, Target } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { soundFX, speakArabic } from '../../lib/audio';
import { apiFetch } from '../../lib/api';

interface LetterNodeInfo {
  letter: string;
  nameAr: string;
  nameEn: string;
  makhrajAr: string;
  makhrajEn: string;
  freq: number;
}

const LETTER_NODES: LetterNodeInfo[] = [
  { letter: 'أ', nameAr: 'الألف', nameEn: 'Alif', makhrajAr: 'الجوف — يخرج بامتداد الصوت من الفم والحلق', makhrajEn: 'Al-Jawf — Empty space of mouth & throat', freq: 440 },
  { letter: 'ع', nameAr: 'العين', nameEn: 'Ayn', makhrajAr: 'وسط الحلق — مخرج صافٍ معتدل', makhrajEn: 'Middle throat — clear smooth articulation', freq: 466.16 },
  { letter: 'ح', nameAr: 'الحاء', nameEn: 'Haa', makhrajAr: 'وسط الحلق — مهموس رخو', makhrajEn: 'Middle throat — soft breathy sound', freq: 493.88 },
  { letter: 'ق', nameAr: 'القاف', nameEn: 'Qaf', makhrajAr: 'أقصى اللسان مع الحنك اللحمي', makhrajEn: 'Deepest tongue against soft palate', freq: 523.25 },
  { letter: 'ج', nameAr: 'الجيم', nameEn: 'Jeem', makhrajAr: 'وسط اللسان مع الحنك الأعلى', makhrajEn: 'Middle tongue against upper palate', freq: 554.37 },
  { letter: 'ض', nameAr: 'الضاد', nameEn: 'Dad', makhrajAr: 'إحدى حافتي اللسان مع الأضراس العليا', makhrajEn: 'Side edge of tongue against upper molars', freq: 587.33 },
  { letter: 'ل', nameAr: 'اللام', nameEn: 'Laam', makhrajAr: 'أدنى حافة اللسان إلى منتهى طرفه', makhrajEn: 'Front edges of tongue toward upper gums', freq: 622.25 },
  { letter: 'ر', nameAr: 'الراء', nameEn: 'Raa', makhrajAr: 'طرف اللسان مائلاً إلى ظهره قليلاً', makhrajEn: 'Tip of tongue lightly curved to upper gum', freq: 659.25 },
  { letter: 'د', nameAr: 'الدال', nameEn: 'Daal', makhrajAr: 'طرف اللسان مع أصول الثنايا العليا', makhrajEn: 'Tip of tongue against upper front teeth roots', freq: 698.46 },
  { letter: 'ف', nameAr: 'الفاء', nameEn: 'Faa', makhrajAr: 'باطن الشفة السفلى مع أطراف الثنايا العليا', makhrajEn: 'Inner lower lip with upper front teeth', freq: 739.99 },
  { letter: 'ب', nameAr: 'الباء', nameEn: 'Baa', makhrajAr: 'الشفتان — بانطباقهما بلطف', makhrajEn: 'Both lips gently closing together', freq: 783.99 },
  { letter: 'م', nameAr: 'الميم', nameEn: 'Meem', makhrajAr: 'الشفتان مع غنة لطيفة من الخيشوم', makhrajEn: 'Both lips with gentle nasal resonance', freq: 830.61 },
];

const _vec3 = new THREE.Vector3();

function createPlaqueTexture(letter: string, label: string, bgHex: string, fgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#D99B26';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 124px Cairo, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 128, 114);

  ctx.fillStyle = '#2DD4BF';
  ctx.font = '600 26px Cairo, sans-serif';
  ctx.fillText(label, 128, 206);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 100 + Math.floor(Math.random() * 60);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 3, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function Noor3DExplorer({ onExit }: { onExit: () => void }) {
  const { lang, user, toast } = useApp();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedLetter, setSelectedLetter] = useState<LetterNodeInfo>(LETTER_NODES[0]);
  const [sceneMode, setSceneMode] = useState<'night' | 'day'>('night');
  const [orbitActive, setOrbitActive] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(soundFX.muted);

  // Interactive Challenge Mode
  const [challengeMode, setChallengeMode] = useState(false);
  const [challengeTarget, setChallengeTarget] = useState<LetterNodeInfo>(LETTER_NODES[3]);
  const [challengeScore, setChallengeScore] = useState(0);

  const stateRef = useRef({
    sceneMode: 'night' as 'night' | 'day',
    orbitActive: true,
    exploded: false,
    inspectedCount: 0,
    challengeMode: false,
    challengeTargetLetter: LETTER_NODES[3].letter,
    challengeScore: 0,
    onSelect: (_chosen: LetterNodeInfo) => {},
  });

  useEffect(() => {
    stateRef.current.sceneMode = sceneMode;
  }, [sceneMode]);

  useEffect(() => {
    stateRef.current.orbitActive = orbitActive;
  }, [orbitActive]);

  useEffect(() => {
    stateRef.current.exploded = exploded;
  }, [exploded]);

  useEffect(() => {
    stateRef.current.challengeMode = challengeMode;
    stateRef.current.challengeTargetLetter = challengeTarget.letter;
    stateRef.current.challengeScore = challengeScore;
  }, [challengeMode, challengeTarget, challengeScore]);

  useEffect(() => {
    stateRef.current.onSelect = (chosen: LetterNodeInfo) => {
      setSelectedLetter(chosen);
      soundFX.playTone(chosen.freq, 0.22, 'triangle', 0.1);
      speakArabic(chosen.nameAr, 0.88);
      stateRef.current.inspectedCount += 1;

      if (stateRef.current.challengeMode) {
        if (chosen.letter === stateRef.current.challengeTargetLetter) {
          soundFX.playSuccess();
          const nextScore = stateRef.current.challengeScore + 40;
          setChallengeScore(nextScore);
          const others = LETTER_NODES.filter((n) => n.letter !== chosen.letter);
          const nextTarget = others[Math.floor(Math.random() * others.length)];
          setChallengeTarget(nextTarget);
          toast(
            lang === 'ar' ? `ممتاز! أصبت ${chosen.nameAr} (+40 نقطة)` : `Great! Found ${chosen.nameEn} (+40 pts)`,
            'success'
          );
          if (user?.role === 'student') {
            apiFetch('/api/student/games/progress', {
              method: 'POST',
              body: JSON.stringify({
                game_slug: 'noor-3d-lantern',
                score: nextScore,
                stars: Math.min(9, Math.max(2, Math.floor(nextScore / 40))),
                completed_levels: nextScore >= 160 ? 2 : 1,
              }),
            }).catch(() => {});
          }
        } else {
          soundFX.playError();
          toast(
            lang === 'ar'
              ? `هذا حرف ${chosen.nameAr} — ابحث عن الحرف المطلوب في التحدي`
              : `That is ${chosen.nameEn} — keep looking for the target letter`,
            'info'
          );
        }
      } else if (user?.role === 'student') {
        apiFetch('/api/student/games/progress', {
          method: 'POST',
          body: JSON.stringify({
            game_slug: 'noor-3d-lantern',
            score: Math.min(300, stateRef.current.inspectedCount * 30),
            stars: Math.min(6, Math.max(1, Math.floor(stateRef.current.inspectedCount / 2))),
            completed_levels: 1,
          }),
        }).catch(() => {});
      }
    };
  }, [lang, toast, user]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const nightBg = new THREE.Color('#091529');
    const dayBg = new THREE.Color('#EAE4D3');
    scene.background = nightBg.clone();
    scene.fog = new THREE.FogExp2('#091529', 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 3.6, 9.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.9, 0);
    controls.minDistance = 4.2;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI * 0.48;

    const hemiLight = new THREE.HemisphereLight('#B8D4FF', '#2A1E12', 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFE4B5', 2.4);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#2DD4BF', 0.9);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    const lanternPointLight = new THREE.PointLight('#FFB347', 4.5, 10);
    lanternPointLight.position.set(0, 2.0, 0);
    scene.add(lanternPointLight);

    const stoneBump = createStoneBumpTexture();
    const floorGeo = new THREE.CylinderGeometry(18, 18, 0.2, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#132645',
      roughness: 0.85,
      metalness: 0.05,
      bumpMap: stoneBump,
      bumpScale: 0.03,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.1;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 128);
    const contactTex = new THREE.CanvasTexture(shadowCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.6 })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.02;
    scene.add(contactPlane);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: '#D99B26',
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.4,
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: '#4A3720',
      metalness: 0.72,
      roughness: 0.52,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#D8CFB8',
      roughness: 0.82,
      metalness: 0.04,
      bumpMap: stoneBump,
      bumpScale: 0.02,
    });
    const glassCoreMat = new THREE.MeshPhysicalMaterial({
      color: '#FFF3C4',
      emissive: '#FF9E2C',
      emissiveIntensity: 0.75,
      roughness: 0.12,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: isSoftwareGl ? 0.82 : 1,
      ior: 1.52,
    });

    const lanternGroup = new THREE.Group();
    scene.add(lanternGroup);

    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.35, 8), stoneMat);
    pedBase.position.y = 0.175;
    pedBase.castShadow = true;
    pedBase.receiveShadow = true;
    lanternGroup.add(pedBase);

    const pedCol = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.55, 8), darkBronzeMat);
    pedCol.position.y = 0.625;
    pedCol.castShadow = true;
    lanternGroup.add(pedCol);

    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.18, 8), brassMat);
    lanternBase.position.y = 0.99;
    lanternBase.castShadow = true;
    lanternGroup.add(lanternBase);

    const glassPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.42, 0.05),
      new THREE.Vector2(0.55, 0.55),
      new THREE.Vector2(0.45, 1.15),
      new THREE.Vector2(0.01, 1.2),
    ];
    const glassGeo = new THREE.LatheGeometry(glassPts, 16);
    const glassMesh = new THREE.Mesh(glassGeo, glassCoreMat);
    glassMesh.position.y = 1.08;
    lanternGroup.add(glassMesh);

    const cageGroup = new THREE.Group();
    cageGroup.position.y = 1.08;
    const ribGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.24, 8);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(ribGeo, darkBronzeMat);
      rib.position.set(Math.cos(angle) * 0.58, 0.62, Math.sin(angle) * 0.58);
      rib.castShadow = true;
      cageGroup.add(rib);
    }
    lanternGroup.add(cageGroup);

    const domePts = [
      new THREE.Vector2(0.66, 0),
      new THREE.Vector2(0.62, 0.15),
      new THREE.Vector2(0.44, 0.42),
      new THREE.Vector2(0.16, 0.68),
      new THREE.Vector2(0.04, 0.88),
    ];
    const domeMesh = new THREE.Mesh(new THREE.LatheGeometry(domePts, 16), brassMat);
    domeMesh.position.y = 2.28;
    domeMesh.castShadow = true;
    lanternGroup.add(domeMesh);

    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 10, 24), brassMat);
    ringMesh.position.y = 3.28;
    lanternGroup.add(ringMesh);

    const crescentShape = new THREE.Shape();
    crescentShape.absarc(0, 0, 0.28, -Math.PI * 0.65, Math.PI * 0.65, false);
    crescentShape.absarc(0.12, 0, 0.22, Math.PI * 0.58, -Math.PI * 0.58, true);
    const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    crescentGeo.center();
    const crescentMesh = new THREE.Mesh(crescentGeo, brassMat);
    crescentMesh.position.set(0, 3.65, 0);
    lanternGroup.add(crescentMesh);

    const starCount = 120;
    const starGeo = new THREE.OctahedronGeometry(0.05, 0);
    const starMat = new THREE.MeshStandardMaterial({ color: '#FFE599', emissive: '#D99B26', emissiveIntensity: 0.8 });
    const starInstances = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const r = 8 + Math.random() * 9;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      dummy.position.set(r * Math.cos(theta) * Math.cos(phi), 2 + r * Math.sin(phi), r * Math.sin(theta) * Math.cos(phi));
      const s = 0.6 + Math.random() * 0.9;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      starInstances.setMatrixAt(i, dummy.matrix);
    }
    starInstances.computeBoundingSphere();
    scene.add(starInstances);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 2.05;
    scene.add(orbitGroup);

    const plaqueMeshes: THREE.Mesh[] = [];
    const createdTextures: THREE.Texture[] = [stoneBump, contactTex];

    LETTER_NODES.forEach((node, idx) => {
      const tex = createPlaqueTexture(node.letter, node.nameAr, '#0F213E', '#F8F5EC');
      tex.anisotropy = maxAniso;
      createdTextures.push(tex);

      const plaqueGroup = new THREE.Group();
      const angle = (idx / LETTER_NODES.length) * Math.PI * 2;
      const radius = idx % 2 === 0 ? 3.25 : 3.75;
      plaqueGroup.position.set(Math.cos(angle) * radius, (idx % 2 === 0 ? 0.35 : -0.35), Math.sin(angle) * radius);

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.84, 0.08),
        [
          brassMat,
          brassMat,
          brassMat,
          brassMat,
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }),
        ]
      );
      frame.userData = { letterIndex: idx };
      frame.layers.enable(1);
      plaqueGroup.add(frame);
      plaqueMeshes.push(frame);
      orbitGroup.add(plaqueGroup);
    });

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(plaqueMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.letterIndex as number;
        const chosen = LETTER_NODES[idx];
        if (chosen) {
          stateRef.current.onSelect(chosen);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      const isNight = stateRef.current.sceneMode === 'night';
      const targetBg = isNight ? nightBg : dayBg;
      (scene.background as THREE.Color).lerp(targetBg, 1 - Math.exp(-5 * dt));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }
      starInstances.visible = isNight;
      lanternPointLight.intensity = THREE.MathUtils.damp(lanternPointLight.intensity, isNight ? 5.2 : 1.4, 5, dt);
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, isNight ? 2.1 : 3.2, 5, dt);

      const exp = stateRef.current.exploded ? 1 : 0;
      domeMesh.position.y = THREE.MathUtils.damp(domeMesh.position.y, 2.28 + exp * 0.85, 6, dt);
      ringMesh.position.y = THREE.MathUtils.damp(ringMesh.position.y, 3.28 + exp * 1.15, 6, dt);
      crescentMesh.position.y = THREE.MathUtils.damp(crescentMesh.position.y, 3.65 + exp * 1.35, 6, dt);
      glassMesh.position.y = THREE.MathUtils.damp(glassMesh.position.y, 1.08 + exp * 0.35, 6, dt);

      if (stateRef.current.orbitActive) {
        orbitGroup.rotation.y += dt * 0.22;
      }
      crescentMesh.rotation.y = elapsed * 0.6;
      plaqueMeshes.forEach((mesh, i) => {
        const baseY = i % 2 === 0 ? 0.35 : -0.35;
        mesh.parent!.position.y = baseY + Math.sin(elapsed * 1.3 + i) * 0.14;
        _vec3.copy(camera.position);
        mesh.lookAt(_vec3);
      });

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      soundFX.stopSpeech();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      createdTextures.forEach((t) => t.dispose());
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const toggleMute = () => {
    const nextMuted = !muted;
    soundFX.muted = nextMuted;
    if (nextMuted) soundFX.stopSpeech();
    setMuted(nextMuted);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091529] overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal Top Bar */}
      <div className="absolute top-4 inset-x-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <button
          onClick={() => {
            soundFX.stopSpeech();
            onExit();
          }}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold bg-[#0F213E] text-[#F8F5EC] border border-[#294A7D] hover:bg-[#162C4E] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          <span>{lang === 'ar' ? 'العودة للأكاديمية' : 'Exit 3D Observatory'}</span>
        </button>

        {challengeMode ? (
          <div className="pointer-events-auto rounded-xl px-4 py-2 bg-[#C98A1E] text-white border border-amber-300/60 text-sm font-bold flex items-center gap-3">
            <Target className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'ar'
                ? `ابحث واضغط على حرف: ${challengeTarget.nameAr} (${challengeTarget.letter})`
                : `Find & click: ${challengeTarget.nameEn} (${challengeTarget.letter})`}
            </span>
            <span className="font-mono-tabular bg-black/20 px-2 py-0.5 rounded-lg text-xs">★ {challengeScore}</span>
          </div>
        ) : (
          <div className="pointer-events-auto rounded-xl px-4 py-2 bg-[#0F213E] text-[#F8F5EC] border border-[#294A7D] text-sm font-semibold flex items-center gap-2">
            <span>
              {selectedLetter.letter} — {lang === 'ar' ? selectedLetter.nameAr : selectedLetter.nameEn}
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-xs font-normal text-teal-300">
              {lang === 'ar' ? selectedLetter.makhrajAr : selectedLetter.makhrajEn}
            </span>
            <button
              type="button"
              onClick={() => speakArabic(selectedLetter.nameAr, 0.85)}
              className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 cursor-pointer"
              title={lang === 'ar' ? 'استمع للنطق' : 'Pronounce'}
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 w-[min(860px,94vw)] transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1.5 rounded-t-xl px-4 py-1 text-xs font-semibold bg-[#0F213E] text-[#F8F5EC] border border-b-0 border-[#294A7D] cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? (lang === 'ar' ? 'إظهار التحكم' : 'Show Controls') : (lang === 'ar' ? 'إخفاء التحكم' : 'Hide Controls')}</span>
          </button>
        </div>

        <div className="rounded-2xl bg-[#0F213E] border border-[#294A7D] p-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-[#F8F5EC]">
          <button
            onClick={() => {
              const next = !challengeMode;
              setChallengeMode(next);
              if (next) {
                const rand = LETTER_NODES[Math.floor(Math.random() * LETTER_NODES.length)];
                setChallengeTarget(rand);
                speakArabic(`أين حرف ${rand.nameAr}`, 0.88);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 border cursor-pointer ${
              challengeMode
                ? 'bg-[#0F766E] border-teal-400 text-white'
                : 'bg-[#162C4E] hover:bg-[#1E3B68] border-[#294A7D]'
            }`}
          >
            <Target className="w-4 h-4 text-amber-300" />
            <span>{challengeMode ? (lang === 'ar' ? 'إيقاف التحدي' : 'Exit Challenge') : (lang === 'ar' ? 'تحدي العثور على الحرف' : 'Find Letter Challenge')}</span>
          </button>

          <button
            onClick={() => setSceneMode((m) => (m === 'night' ? 'day' : 'night'))}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 bg-[#162C4E] hover:bg-[#1E3B68] border border-[#294A7D] cursor-pointer"
          >
            {sceneMode === 'night' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-teal-300" />}
            <span>{sceneMode === 'night' ? (lang === 'ar' ? 'إضاءة نهارية' : 'Daylight') : (lang === 'ar' ? 'إضاءة ليلية' : 'Night Sky')}</span>
          </button>

          <button
            onClick={() => setOrbitActive((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 bg-[#162C4E] hover:bg-[#1E3B68] border border-[#294A7D] cursor-pointer"
          >
            <Compass className="w-4 h-4 text-teal-300" />
            <span>{orbitActive ? (lang === 'ar' ? 'إيقاف الدوران' : 'Pause Orbit') : (lang === 'ar' ? 'تشغيل الدوران' : 'Resume Orbit')}</span>
          </button>

          <button
            onClick={() => setExploded((e) => !e)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 border cursor-pointer ${
              exploded
                ? 'bg-[#C98A1E] border-[#D99B26] text-white'
                : 'bg-[#162C4E] hover:bg-[#1E3B68] border-[#294A7D]'
            }`}
          >
            <span>{exploded ? (lang === 'ar' ? 'تجميع الفانوس' : 'Assemble Lantern') : (lang === 'ar' ? 'تفكيك الفانوس' : 'Explode Parts')}</span>
          </button>

          <button
            onClick={toggleMute}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 bg-[#162C4E] hover:bg-[#1E3B68] border border-[#294A7D] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{muted ? (lang === 'ar' ? 'كتم' : 'Muted') : (lang === 'ar' ? 'صوت' : 'Audio')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
