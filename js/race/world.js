// 3D race world: track, scenery, karts with animated robot drivers, effects and camera.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const T = 3.4;        // length of one square (tile)
const LANE = 3.3;     // lane width
const ROAD_W = LANE * 5 + 2.4;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function canvasTex(w, h, draw, { repeat = null, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function noise(g, w, h, base, amount, n = 9000, size = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = Math.random() * amount;
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${v})`;
    g.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
}
function softDot() {
  return canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
}

export class World {
  constructor(container, teams, { tiles = 20, quality = 'high' } = {}) {
    this.container = container;
    this.teams = teams;
    this.tiles = tiles;
    this.quality = quality;
    this.karts = [];
    this.particles = [];
    this.tweens = [];
    this.timer = new THREE.Timer();
    this.cheer = 0;
    this.shake = 0;
    this.cam = { mode: 'overview', team: 0, teamB: null, orbit: 0 };
    this.itemRows = [];
  }

  // ---------------------------------------------------------------- setup
  async load(onProgress = () => {}) {
    const loader = new GLTFLoader();
    this.robotGltf = await new Promise((res, rej) => loader.load('assets/models/RobotExpressive.glb', res, e => e.total && onProgress(e.loaded / e.total), rej));
    try { await document.fonts.load('700 64px Fredoka'); } catch (e) { /* ignore */ }
  }

  init() {
    const hi = this.quality === 'high';
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, hi ? 1.75 : 1));
    r.setSize(this.container.clientWidth, this.container.clientHeight);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = hi;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.container.append(r.domElement);

    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.Fog(0xcfe9ff, 90, 330);
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.45;

    this.camera = new THREE.PerspectiveCamera(46, this.container.clientWidth / this.container.clientHeight, 0.1, 900);
    this.camera.position.set(8, 12, 22);
    this.camLook = new THREE.Vector3(0, 0, -8);
    this.camPos = this.camera.position.clone();

    this.dot = softDot();
    this.buildSky();
    this.buildLights();
    this.buildGround();
    this.buildTrack();
    this.buildScenery();
    this.buildKarts();

    addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(() => this.frame());
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setQuality(q) {
    this.quality = q;
    const hi = q === 'high';
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, hi ? 1.75 : 1));
    this.renderer.shadowMap.enabled = hi;
    this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  laneX(i) { return (i - 2) * LANE; }
  tileZ(t) { return -t * T; }

  buildSky() {
    const geo = new THREE.SphereGeometry(600, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#2f7fe0') }, mid: { value: new THREE.Color('#8cc8ff') }, bottom: { value: new THREE.Color('#e8f5ff') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.6, h)) : mix(mid, bottom, smoothstep(0.0, -0.2, h)); gl_FragColor = vec4(c, 1.0); }',
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.scene.add(this.sky);
    // clouds
    this.clouds = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xdde8ff, emissiveIntensity: 0.35 });
    const sg = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Group();
      const n = 4 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) {
        const m = new THREE.Mesh(sg, cm);
        m.position.set(k * 3.2 - n * 1.6, Math.random() * 1.6, Math.random() * 2);
        m.scale.setScalar(rnd(2.2, 4.2));
        c.add(m);
      }
      c.position.set(rnd(-160, 160), rnd(45, 80), rnd(-this.tiles * T - 200, 60));
      c.userData.v = rnd(0.6, 1.4);
      this.clouds.add(c);
    }
    this.scene.add(this.clouds);
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xd6ecff, 0x3f6a28, 0.85));
    const sun = this.sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    sun.position.set(25, 45, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 140;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    this.scene.add(sun); this.scene.add(sun.target);
  }

  buildGround() {
    const tex = canvasTex(512, 512, (g, w, h) => {
      noise(g, w, h, '#4fae3c', 0.09, 16000, 3);
      for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(30,90,20,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 7); }
    }, { repeat: [60, 90] });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 1300), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, -0.02, -200); m.receiveShadow = true;
    this.scene.add(m);
  }

  buildTrack() {
    const N = this.tiles, L = N * T;
    this.track = new THREE.Group();
    this.scene.add(this.track);
    // road (one texture tile = one square)
    const roadTex = canvasTex(1024, 220, (g, w, h) => {
      noise(g, w, h, '#3d424f', 0.08, 20000, 2);
      const lw = w * (LANE / ROAD_W), x0 = (w - lw * 5) / 2;
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(x0 - 8, 0, 8, h); g.fillRect(x0 + lw * 5, 0, 8, h);
      for (let i = 1; i < 5; i++) g.fillRect(x0 + lw * i - 4, h * 0.25, 8, h * 0.5);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x0, 0, lw * 5, 5);
    }, { repeat: [1, 1] });
    roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, N + 14);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, (N + 14) * T), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.82, metalness: 0.05 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 0);
    road.position.z = (6 * T) - ((N + 14) * T) / 2 - 0.5 * T;
    road.receiveShadow = true;
    this.track.add(road);

    // checkered start + finish
    const checker = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } }, { repeat: [1, 1] });
    const chk = (z, d = 1.4) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 5, d), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.02, z); m.receiveShadow = true; this.track.add(m); };
    chk(-T * 0.5); chk(-L + T * 0.5, 1.6);

    // coloured start boxes
    this.teams.forEach((t, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.6, T * 1.1), new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.7, transparent: true, opacity: 0.55 }));
      m.rotation.x = -Math.PI / 2; m.position.set(this.laneX(i), 0.015, 0);
      this.track.add(m);
    });

    // tile numbers painted on the road edge every square
    for (let t = 1; t < N; t++) {
      const big = t % 5 === 0;
      const tx = canvasTex(128, 128, (g) => { g.fillStyle = big ? 'rgba(255,210,63,.95)' : 'rgba(255,255,255,.55)'; g.font = `700 ${big ? 92 : 64}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 70); });
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; m.position.set(side * (ROAD_W / 2 + 1.1), 0.03, this.tileZ(t));
        this.track.add(m);
      }
    }

    // curbs
    const n = Math.ceil((L + 40) / 1.7);
    const cg = new RoundedBoxGeometry(0.9, 0.22, 1.6, 2, 0.06);
    const cm = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    const curbs = new THREE.InstancedMesh(cg, cm, n * 2);
    const M = new THREE.Matrix4(), col = new THREE.Color();
    let k = 0;
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
      M.makeTranslation(side * (ROAD_W / 2 + 0.2), 0.11, 12 - i * 1.7);
      curbs.setMatrixAt(k, M); curbs.setColorAt(k, col.set(i % 2 ? '#ffffff' : '#ff3b4d')); k++;
    }
    curbs.receiveShadow = true; curbs.castShadow = true;
    this.track.add(curbs);

    // arches
    this.startArch = this.arch(-T * 0.5, 'START', '#2e8fff');
    this.track.add(this.startArch);
    this.finishArch = this.arch(-L + T * 0.5, 'FINISH', '#ff4757');
    this.track.add(this.finishArch);

    // start lights on the start arch
    this.startLights = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000, emissiveIntensity: 2.2 }));
      m.position.set((i - 1) * 1.3, 7.35, -T * 0.5 + 0.35);
      this.startArch.add(m); m.position.z -= -T * 0.5; this.startLights.push(m);
    }

    // item boxes
    this.buildItemBoxes();
    this.buildPodium();
  }

  arch(z, text, color) {
    const g = new THREE.Group();
    const pm = new THREE.MeshStandardMaterial({ color: 0xf2f4fb, roughness: 0.4, metalness: 0.2 });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new RoundedBoxGeometry(0.9, 8.4, 0.9, 3, 0.2), pm);
      p.position.set(side * (ROAD_W / 2 + 1.0), 4.2, 0); p.castShadow = true; g.add(p);
    }
    const tex = canvasTex(1024, 160, (c, w, h) => {
      c.fillStyle = color; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.12)'; for (let x = -h; x < w; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 30, 0); c.lineTo(x + 30 + h, h); c.lineTo(x + h, h); c.fill(); }
      c.fillStyle = '#fff'; c.font = '700 110px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 6);
    });
    const banner = new THREE.Mesh(new RoundedBoxGeometry(ROAD_W + 2.8, 1.7, 0.5, 3, 0.15), [
      new THREE.MeshStandardMaterial({ color }), new THREE.MeshStandardMaterial({ color }), new THREE.MeshStandardMaterial({ color }),
      new THREE.MeshStandardMaterial({ color }), new THREE.MeshStandardMaterial({ map: tex }), new THREE.MeshStandardMaterial({ map: tex }),
    ]);
    banner.position.set(0, 8.2, 0); banner.castShadow = true;
    g.add(banner);
    g.position.z = z;
    return g;
  }

  buildItemBoxes() {
    const N = this.tiles;
    const rows = [];
    for (let t = 4; t < N; t += 5) rows.push(t);
    if (N >= 12 && !rows.includes(N - 2) && rows[rows.length - 1] < N - 3) rows.push(N - 2);
    const tex = canvasTex(128, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#ddd'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#1b1340'; g.font = '700 96px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2 + 6);
    });
    const geo = new RoundedBoxGeometry(1.1, 1.1, 1.1, 3, 0.16);
    this.itemRows = rows.map(t => ({
      tile: t,
      taken: new Set(),
      boxes: this.teams.map((tm, i) => {
        const mat = new THREE.MeshPhysicalMaterial({ map: tex, color: 0xffffff, roughness: 0.15, metalness: 0, clearcoat: 1, emissive: 0xff66cc, emissiveIntensity: 0.25, transparent: true, opacity: 0.92 });
        const b = new THREE.Mesh(geo, mat);
        b.position.set(this.laneX(i), 1.25, this.tileZ(t));
        b.castShadow = true;
        b.userData.phase = Math.random() * 6;
        this.track.add(b);
        return b;
      }),
    }));
  }

  buildScenery() {
    const N = this.tiles, L = N * T;
    // trees
    const trunkG = new THREE.CylinderGeometry(0.18, 0.28, 1.4, 7);
    const leafG = new THREE.ConeGeometry(1.3, 3.2, 8);
    const leafG2 = new THREE.IcosahedronGeometry(1.4, 0);
    const count = 160;
    const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x7a4b2a, roughness: 0.9 }), count);
    const leaves = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), count);
    const bushes = new THREE.InstancedMesh(leafG2, new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), count);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x; do { x = rnd(-90, 90); } while (Math.abs(x) < ROAD_W / 2 + 5 || (x < -14 && x > -30));
      const z = rnd(-L - 80, 40), s = rnd(0.8, 1.7);
      Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(0, 6));
      M.compose(P.set(x, 0.7 * s, z), Q, S.set(s, s, s)); trunks.setMatrixAt(i, M);
      M.compose(P.set(x, 2.8 * s, z), Q, S.set(s, s, s)); leaves.setMatrixAt(i, M);
      leaves.setColorAt(i, col.setHSL(rnd(0.26, 0.36), rnd(0.45, 0.65), rnd(0.28, 0.42)));
      M.compose(P.set(x + rnd(-3, 3), 0.6 * s, z + rnd(-3, 3)), Q, S.set(s * 0.8, s * 0.6, s * 0.8)); bushes.setMatrixAt(i, M);
      bushes.setColorAt(i, col.setHSL(rnd(0.22, 0.33), rnd(0.5, 0.7), rnd(0.32, 0.45)));
    }
    for (const m of [trunks, leaves, bushes]) { m.castShadow = true; m.receiveShadow = true; this.scene.add(m); }

    // grandstand with a cheering crowd (left side)
    const standZ0 = -L * 0.12, standZ1 = -L * 0.88 - 6, standLen = standZ0 - standZ1;
    const stand = new THREE.Group();
    const sm = new THREE.MeshStandardMaterial({ color: 0xdfe5f3, roughness: 0.6 });
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9 + s * 0.9, standLen), sm);
      step.position.set(-(ROAD_W / 2 + 4.4 + s * 2.2), (0.9 + s * 0.9) / 2, (standZ0 + standZ1) / 2);
      step.castShadow = true; step.receiveShadow = true; stand.add(step);
    }
    this.scene.add(stand);
    // ---- crowd: little chibi fans facing the track (instanced parts) ----
    const perRow = Math.floor(standLen / 0.8);
    const FN = perRow * 4;
    const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 });
    const mk = (geo, m, count = FN) => { const im = new THREE.InstancedMesh(geo, m, count); im.castShadow = this.quality === 'high'; this.scene.add(im); return im; };
    this.fan = {
      torso: mk(new THREE.CapsuleGeometry(0.27, 0.28, 3, 10), mat(0xffffff)),
      head: mk(new THREE.SphereGeometry(0.28, 12, 9), mat(0xffffff)),
      hair: mk(new THREE.SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(0xffffff)),
      eye: mk(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshStandardMaterial({ color: 0x1b1340, roughness: 0.3 }), FN * 2),
      cheek: mk(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.8 }), FN * 2),
      arm: mk(new THREE.CapsuleGeometry(0.075, 0.3, 2, 6), mat(0xffffff), FN * 2),
      hand: mk(new THREE.SphereGeometry(0.09, 6, 5), mat(0xffffff), FN * 2),
      cap: mk(new THREE.ConeGeometry(0.2, 0.42, 12), mat(0xffffff)),
    };
    this.crowdBase = [];
    const skins = ['#f6d0a8', '#e8b98a', '#c68642', '#8d5524', '#ffdcb4', '#d9a066'];
    const hairs = ['#2b1b12', '#4a2c1a', '#1a1a1a', '#7a4a22', '#d9a441', '#a0522d'];
    const shirts = this.teams.map(t => t.color).concat(['#ffffff', '#3a3f63', '#ff9f1c']);
    let k = 0;
    for (let s = 0; s < 4; s++) for (let i = 0; i < perRow; i++) {
      const x = -(ROAD_W / 2 + 4.4 + s * 2.2) + rnd(-0.3, 0.3), y = 0.9 + s * 0.9, z = standZ1 + 0.45 + i * 0.8 + rnd(-0.12, 0.12);
      const sc = rnd(0.85, 1.1);
      const hasCap = Math.random() < 0.28;
      this.crowdBase.push({ x, y, z, sc, ph: rnd(0, 6), sp: rnd(7, 11), hasCap, wave: Math.random() < 0.5 });
      const shirt = shirts[Math.floor(Math.random() * shirts.length)];
      const skin = skins[Math.floor(Math.random() * skins.length)];
      this.fan.torso.setColorAt(k, col.set(shirt));
      this.fan.head.setColorAt(k, col.set(skin));
      this.fan.hair.setColorAt(k, col.set(hairs[Math.floor(Math.random() * hairs.length)]));
      this.fan.cap.setColorAt(k, col.set(shirts[Math.floor(Math.random() * shirts.length)]));
      for (const a of [0, 1]) { this.fan.arm.setColorAt(k * 2 + a, col.set(shirt)); this.fan.hand.setColorAt(k * 2 + a, col.set(skin)); }
      k++;
    }
    this.crowdDummy = new THREE.Object3D();
    this.updateCrowd(0);

    // billboards on the right
    const signs = ['AS FAST AS LIGHTNING!', "NOT AS SLOW AS A SNAIL!", 'ABC GRAND PRIX', 'AS LOUD AS A LION!'];
    signs.forEach((txt, i) => {
      const tex = canvasTex(1024, 256, (c, w, h) => {
        const cols = ['#ffd23f', '#22d3bd', '#8b6cff', '#ff5d73'];
        c.fillStyle = cols[i % 4]; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,.18)'; for (let x = 0; x < w; x += 80) c.fillRect(x, 0, 40, h);
        c.fillStyle = '#1b1340'; c.font = '700 96px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2 + 6);
      });
      const b = new THREE.Group();
      const board = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 0.3), [sm, sm, sm, sm, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), sm]);
      board.position.y = 4.2; board.castShadow = true; b.add(board);
      for (const sx of [-4.5, 4.5]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4), sm); leg.position.set(sx, 1.6, 0); b.add(leg); }
      b.position.set(ROAD_W / 2 + 9, 0, -L * (0.15 + i * 0.24));
      b.rotation.y = -0.55;
      this.scene.add(b);
    });

    // mountains far away
    const mg = new THREE.ConeGeometry(30, 46, 6);
    const mmat = new THREE.MeshStandardMaterial({ color: 0x7b8fb0, roughness: 1, flatShading: true });
    const snow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(mg, mmat);
      const s = rnd(0.8, 1.7);
      m.scale.set(s, s * rnd(0.8, 1.3), s);
      m.position.set(rnd(-260, 260), 20 * s, -L - rnd(150, 260));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(9.8, 15, 6), snow);
      cap.position.y = 15.5; m.add(cap);
      this.scene.add(m);
    }

    // bunting (flat pennants on a rope) across the track
    const tri = new THREE.Shape(); tri.moveTo(-0.35, 0); tri.lineTo(0.35, 0); tri.lineTo(0, -0.75); tri.closePath();
    const triG = new THREE.ShapeGeometry(tri);
    for (let j = 0; j < 3; j++) {
      const z = -L * (0.3 + j * 0.25);
      const n = 16;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const x = -ROAD_W / 2 - 1 + (ROAD_W + 2) * i / (n - 1);
        const y = 7.6 - Math.sin(Math.PI * i / (n - 1)) * 1.1;
        pts.push(new THREE.Vector3(x, y, z));
        const f = new THREE.Mesh(triG, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(i / n, 0.85, 0.55), side: THREE.DoubleSide, roughness: 0.7 }));
        f.position.set(x, y, z);
        this.scene.add(f);
      }
      const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.03, 4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      this.scene.add(rope);
      for (const side of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.8), sm); p.position.set(side * (ROAD_W / 2 + 1), 3.9, z); this.scene.add(p); }
    }
  }

  // ---------------------------------------------------------------- karts
  buildKarts() {
    this.teams.forEach((team, i) => {
      const k = this.makeKart(team, i);
      k.tile = 0;
      k.root.position.set(this.laneX(i), 0, this.tileZ(0));
      this.scene.add(k.root);
      this.karts.push(k);
    });
  }

  makeKart(team, i) {
    const root = new THREE.Group();
    const body = new THREE.Group(); // tilts / spins
    root.add(body);
    const paint = new THREE.MeshPhysicalMaterial({ color: team.color, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 });
    const paintDark = new THREE.MeshPhysicalMaterial({ color: team.dark, roughness: 0.4, metalness: 0.2, clearcoat: 0.6 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23262f, roughness: 0.55, metalness: 0.3 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe6f2, roughness: 0.12, metalness: 1 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.85 });
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; body.add(m); return m; };

    add(new RoundedBoxGeometry(1.8, 0.34, 2.9, 3, 0.14), dark, 0, 0.42, 0);
    add(new RoundedBoxGeometry(1.62, 0.78, 1.95, 4, 0.3), paint, 0, 0.86, 0.15);
    add(new RoundedBoxGeometry(1.25, 0.42, 1.1, 4, 0.18), paint, 0, 0.62, -1.15);
    add(new RoundedBoxGeometry(1.95, 0.26, 0.34, 3, 0.1), dark, 0, 0.38, -1.62);
    add(new RoundedBoxGeometry(0.7, 0.1, 0.7, 2, 0.04), paintDark, 0, 0.86, -1.18);
    // racing stripe
    add(new RoundedBoxGeometry(0.28, 0.8, 1.97, 2, 0.08), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), 0, 0.865, 0.15);
    // spoiler
    add(new THREE.BoxGeometry(0.08, 0.55, 0.12), dark, -0.62, 1.2, 1.2);
    add(new THREE.BoxGeometry(0.08, 0.55, 0.12), dark, 0.62, 1.2, 1.2);
    add(new RoundedBoxGeometry(2.0, 0.1, 0.5, 2, 0.04), paintDark, 0, 1.5, 1.25);
    // exhausts
    const exG = new THREE.CylinderGeometry(0.11, 0.13, 0.5, 12);
    add(exG, chrome, -0.38, 0.5, 1.55, Math.PI / 2);
    add(exG, chrome, 0.38, 0.5, 1.55, Math.PI / 2);
    // steering wheel
    add(new THREE.TorusGeometry(0.24, 0.05, 8, 20), dark, 0, 1.28, -0.5, -0.9);
    // wheels
    const wheels = [];
    const tireG = new THREE.CylinderGeometry(0.42, 0.42, 0.42, 26);
    const hubG = new THREE.CylinderGeometry(0.22, 0.22, 0.44, 14);
    for (const [x, z, big] of [[-1.0, -0.95, 0], [1.0, -0.95, 0], [-1.05, 1.0, 1], [1.05, 1.0, 1]]) {
      const w = new THREE.Group();
      const s = big ? 1.12 : 1;
      const tire = new THREE.Mesh(tireG, rubber); tire.rotation.z = Math.PI / 2; tire.scale.set(s, s * (big ? 1.2 : 1), s); tire.castShadow = true;
      const hub = new THREE.Mesh(hubG, paintDark); hub.rotation.z = Math.PI / 2; hub.scale.set(s, s, s);
      w.add(tire, hub);
      w.position.set(x, 0.42 * s, z);
      body.add(w); wheels.push(w);
    }
    // number badges
    const badgeTex = canvasTex(128, 128, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = team.color; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 76px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 64, 70); });
    for (const side of [-1, 1]) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.4 })); b.position.set(side * 0.815, 0.9, 0.3); b.rotation.y = side * Math.PI / 2; body.add(b); }

    // flames (boost)
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa03a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const flames = [];
    for (const x of [-0.38, 0.38]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 10), flameMat); f.rotation.x = Math.PI / 2; f.position.set(x, 0.5, 2.1); f.visible = false; body.add(f); flames.push(f); }

    // robot driver
    const robot = skClone(this.robotGltf.scene);
    // RobotExpressive is about 4.6 units tall in its rest pose
    robot.scale.setScalar(0.47);
    robot.position.set(0, 0.58, 0.3);
    robot.rotation.y = Math.PI;
    let head = null;
    robot.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true;
        o.material = o.material.clone();
        if (o.material.name === 'Main') { o.material.color.set(team.color); o.material.color.multiplyScalar(0.92); }
        if (o.morphTargetDictionary && o.morphTargetDictionary.Sad !== undefined) head = o;
      }
    });
    body.add(robot);
    const mixer = new THREE.AnimationMixer(robot);
    const actions = {};
    for (const clip of this.robotGltf.animations) actions[clip.name] = mixer.clipAction(clip);
    actions.Idle.play();
    actions.Idle.time = Math.random() * 2;

    // floating team badge
    const tagTex = canvasTex(256, 128, (g) => {
      g.fillStyle = team.color; g.beginPath(); g.roundRect(8, 16, 240, 96, 48); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
      g.fillStyle = '#fff'; g.font = '700 58px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(team.short, 128, 70);
    });
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex, depthTest: false, transparent: true }));
    tag.scale.set(1.3, 0.65, 1); tag.position.set(0, 3.55, 0); tag.renderOrder = 10;
    root.add(tag);

    return {
      team, i, root, body, robot, head, mixer, actions, wheels, flames, tag,
      current: 'Idle', face: { Angry: 0, Surprised: 0, Sad: 0 }, faceTarget: { Angry: 0, Surprised: 0, Sad: 0 },
      yaw: Math.PI, yawTarget: Math.PI, boost: 0, fx: {},
    };
  }

  // ---------------------------------------------------------------- animation helpers
  play(k, name, { once = true, fade = 0.25, back = 'Idle', timeScale = 1 } = {}) {
    const a = k.actions[name]; if (!a) return;
    const prev = k.actions[k.current];
    a.reset(); a.timeScale = timeScale;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    if (prev && prev !== a) a.crossFadeFrom(prev, fade, false);
    a.play();
    k.current = name;
    clearTimeout(k._back);
    if (once && back) {
      k._back = setTimeout(() => { if (k.current === name) this.play(k, back, { once: false, fade: 0.35, back: null }); }, (a.getClip().duration / timeScale) * 1000 - 250);
    }
  }
  face(k, name, amount = 1, ms = 1800) {
    for (const key in k.faceTarget) k.faceTarget[key] = 0;
    if (name) k.faceTarget[name] = amount;
    clearTimeout(k._face);
    if (ms) k._face = setTimeout(() => { for (const key in k.faceTarget) k.faceTarget[key] = 0; }, ms);
  }
  faceCam(k) { k.yawTarget = 0.35 * Math.sign(this.camera.position.x - k.root.position.x || 1); }
  lookAt(k, other) {
    if (other == null) { k.yawTarget = Math.PI; return; }
    const o = this.karts[other];
    const dx = o.root.position.x - k.root.position.x, dz = o.root.position.z - k.root.position.z;
    k.yawTarget = Math.atan2(dx, dz);
  }

  // speech bubbles are HTML, positioned every frame
  bindBubbles(layer) { this.bubbleLayer = layer; this.bubbles = this.karts.map(k => { const b = document.createElement('div'); b.className = 'bubble'; b.style.setProperty('--c', k.team.color); layer.append(b); return b; }); }
  say(i, text, ms = 2600, big = false) {
    if (!this.bubbles) return;
    const b = this.bubbles[i];
    b.textContent = text;
    b.classList.toggle('big', big);
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove('show'), ms);
  }

  // ---------------------------------------------------------------- camera
  overview() { this.cam.mode = 'overview'; }
  follow(i) { this.cam.mode = 'follow'; this.cam.team = i; }
  duo(a, b) { this.cam.mode = 'duo'; this.cam.team = a; this.cam.teamB = b; }
  orbit(i) { this.cam.mode = 'orbit'; this.cam.team = i; this.cam.orbit = 0; }
  podiumCam() { this.cam.mode = 'podium'; this.cam.orbit = 0; }
  intro() { this.cam.mode = 'intro'; this.cam.t = 0; }

  updateCamera(dt) {
    const c = this.cam, ks = this.karts;
    const want = new THREE.Vector3(), look = new THREE.Vector3();
    if (c.mode === 'overview') {
      const zs = ks.map(k => k.root.position.z);
      const maxT = Math.max(...ks.map(k => k.tile)), minT = Math.min(...ks.map(k => k.tile));
      const zc = (Math.max(...zs) + Math.min(...zs)) / 2;
      const spread = (maxT - minT) * T;
      const dist = 15 + spread * 0.55;
      look.set(0, 0.5, zc - 4);
      want.set(9 + spread * 0.08, 8 + dist * 0.42, zc + dist);
    } else if (c.mode === 'follow') {
      const p = ks[c.team].root.position;
      look.set(p.x * 0.7, 1.2, p.z - 6);
      want.set(p.x * 0.6 + 4.5, 5.2, p.z + 9.5);
    } else if (c.mode === 'duo') {
      const a = ks[c.team].root.position, b = ks[c.teamB].root.position;
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const d = a.distanceTo(b);
      look.set(mid.x, 1.3, mid.z - 1);
      want.set(mid.x + 3 + d * 0.15, 5 + d * 0.35, mid.z + 9 + d * 0.65);
    } else if (c.mode === 'orbit') {
      const p = ks[c.team].root.position;
      c.orbit += dt * 0.35;
      look.set(p.x, 1.4, p.z);
      want.set(p.x + Math.sin(c.orbit) * 8, 4.2, p.z + Math.cos(c.orbit) * 8);
    } else if (c.mode === 'podium') {
      const p = this.podium.position;
      c.orbit += dt * 0.25;
      look.set(0, 2.2, p.z);
      want.set(Math.sin(c.orbit) * 5, 4.8, p.z + 12 + Math.cos(c.orbit) * 1.5);
    } else if (c.mode === 'fixed') {
      want.copy(c.pos); look.copy(c.look);
    } else if (c.mode === 'intro') {
      c.t += dt;
      const L = this.tiles * T;
      const u = Math.min(1, c.t / 7);
      const e = ease(u);
      look.set(0, 1, lerp(-L, -2, e));
      want.set(lerp(-14, 10, e), lerp(22, 10, e), lerp(-L + 30, 20, e));
      if (u >= 1) c.mode = 'overview';
      this.camPos.copy(want); this.camLook.copy(look);
    }
    const k = 1 - Math.exp(-dt * (c.mode === 'orbit' ? 6 : 2.6));
    this.camPos.lerp(want, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0.001) {
      this.camera.position.x += rnd(-1, 1) * this.shake;
      this.camera.position.y += rnd(-1, 1) * this.shake;
      this.shake *= Math.exp(-dt * 6);
    }
    this.camera.lookAt(this.camLook);
    // shadows follow the action
    this.sun.target.position.set(0, 0, this.camLook.z);
    this.sun.position.set(25, 45, this.camLook.z + 18);
  }

  // ---------------------------------------------------------------- frame loop
  frame() {
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    const t = this.timer.getElapsed();
    for (const k of this.karts) {
      k.mixer.update(dt * (k.fx.frozen ? 0 : 1));
      // face morphs
      if (k.head) {
        const inf = k.head.morphTargetInfluences, dict = k.head.morphTargetDictionary;
        for (const key in k.face) { k.face[key] = lerp(k.face[key], k.faceTarget[key], 1 - Math.exp(-dt * 10)); inf[dict[key]] = k.face[key]; }
      }
      // turn the robot
      let dy = k.yawTarget - k.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      k.yaw += dy * (1 - Math.exp(-dt * 7));
      k.robot.rotation.y = k.yaw;
      // idle engine vibration
      if (!k.fx.frozen) k.body.position.y = Math.sin(t * 38 + k.i) * 0.012 + (k.fx.lift || 0);
      // flames
      k.flames.forEach(f => { f.visible = k.boost > 0.02; f.scale.set(1, 0.6 + Math.random() * 0.8 * k.boost + 0.4, 1); f.material.opacity = 0.5 + k.boost * 0.5; });
      k.boost *= Math.exp(-dt * 1.2);
      // effect meshes
      if (k.fx.shieldMesh) { k.fx.shieldMesh.rotation.y += dt * 0.8; k.fx.shieldMesh.scale.setScalar(1 + Math.sin(t * 4) * 0.03); }
      if (k.fx.snailMesh) { k.fx.snailMesh.position.y = 4.4 + Math.sin(t * 3) * 0.1; }
    }
    // item boxes
    for (const row of this.itemRows) row.boxes.forEach((b, i) => {
      if (row.taken.has(i)) return;
      // a kart parked on or right next to the box: the box shrinks away so they never overlap
      const near = this.karts.some(k => Math.abs(k.root.position.x - b.position.x) < 1.6 && Math.abs(k.root.position.z - b.position.z) < 3.0);
      const s0 = b.userData.s ?? 1, s1 = near ? 0 : 1;
      const s = s0 + (s1 - s0) * Math.min(1, dt * 10);
      b.userData.s = s; b.scale.setScalar(Math.max(0.001, s)); b.visible = s > 0.02;
      if (!b.visible) return;
      b.rotation.y += dt * 1.4; b.rotation.x = Math.sin(t + b.userData.phase) * 0.3;
      b.position.y = 1.25 + Math.sin(t * 2 + b.userData.phase) * 0.18;
      b.material.emissive.setHSL((t * 0.25 + i * 0.13) % 1, 0.9, 0.5);
    });
    // clouds
    for (const c of this.clouds.children) { c.position.x += c.userData.v * dt; if (c.position.x > 200) c.position.x = -200; }
    // crowd
    this.cheer *= Math.exp(-dt * 0.6);
    this.updateCrowd(t);
    // particles
    this.updateParticles(dt);
    // tweens
    this.tweens = this.tweens.filter(tw => tw(dt));
    if (this.streaks) this.streaks = this.streaks.filter(s => { s.life -= dt; s.m.position.z += dt * 38; s.m.material.opacity = Math.max(0, s.life / 0.35) * 0.8; if (s.life <= 0) { this.scene.remove(s.m); s.m.material.dispose(); return false; } return true; });
    if (this.fovTarget && Math.abs(this.camera.fov - this.fovTarget) > 0.05) { this.camera.fov = lerp(this.camera.fov, this.fovTarget, 1 - Math.exp(-dt * 5)); this.camera.updateProjectionMatrix(); }
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.updateBubbles();
  }

  updateCrowd(t) {
    if (!this.fan) return;
    this.crowdFrame = (this.crowdFrame || 0) + 1;
    if (this.quality !== 'high' && this.crowdFrame % 2) return;
    const D = this.crowdDummy, F = this.fan;
    const lvl = 0.15 + Math.min(1, this.cheer) * 0.85;
    const set = (im, idx, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { D.position.set(x, y, z); D.rotation.set(rx, ry, rz); D.scale.setScalar(s); D.updateMatrix(); im.setMatrixAt(idx, D.matrix); };
    this.crowdBase.forEach((p, i) => {
      const b = Math.max(0, Math.sin(t * p.sp + p.ph));
      const j = b * lvl * 0.45;
      const s = p.sc, x = p.x, y = p.y + j, z = p.z;
      set(F.torso, i, x, y + 0.45 * s, z, 0, 0, 0, s);
      const hy = y + 1.02 * s;
      set(F.head, i, x, hy, z, 0, 0, 0, s);
      set(F.hair, i, x - 0.03 * s, hy + 0.02 * s, z, 0, 0, -0.25, s);
      set(F.cap, i, x - 0.02 * s, p.hasCap ? hy + 0.36 * s : -50, z, 0, 0, -0.15, s);
      for (const side of [-1, 1]) {
        const e = i * 2 + (side > 0 ? 1 : 0);
        set(F.eye, e, x + 0.255 * s, hy + 0.04 * s, z + side * 0.1 * s, 0, 0, 0, s);
        set(F.cheek, e, x + 0.235 * s, hy - 0.07 * s, z + side * 0.17 * s, 0, 0, 0, s * 0.9);
        const up = lvl * (p.wave ? 0.65 + 0.35 * Math.sin(t * p.sp * 0.7 + p.ph + side) : b);
        const a = 0.35 + up * 2.5;
        const sx = x, sy = y + 0.68 * s, sz = z + side * 0.3 * s;
        const dy = -Math.cos(a), dz = side * Math.sin(a);
        set(F.arm, e, sx, sy + dy * 0.2 * s, sz + dz * 0.2 * s, -side * a, 0, 0, s);
        set(F.hand, e, sx, sy + dy * 0.42 * s, sz + dz * 0.42 * s, 0, 0, 0, s);
      }
    });
    for (const k in F) F[k].instanceMatrix.needsUpdate = true;
  }

  updateBubbles() {
    if (!this.bubbles) return;
    const v = new THREE.Vector3();
    const w = this.renderer.domElement.clientWidth, h = this.renderer.domElement.clientHeight;
    this.karts.forEach((k, i) => {
      v.set(k.root.position.x, k.root.position.y + 3.9, k.root.position.z);
      v.project(this.camera);
      const b = this.bubbles[i];
      const vis = v.z < 1;
      b.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`;
      b.style.visibility = vis ? '' : 'hidden';
    });
  }

  // ---------------------------------------------------------------- particles
  emit(pos, { n = 20, color = 0xffffff, speed = 4, life = 0.9, size = 0.6, up = 2, gravity = -4, additive = false, spread = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: this.dot, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const s = new THREE.Sprite(m);
      s.position.copy(pos);
      const sz = size * rnd(0.6, 1.3); s.scale.set(sz, sz, 1);
      const a = rnd(0, Math.PI * 2);
      const vel = new THREE.Vector3(Math.cos(a) * speed * rnd(0.3, 1) * spread, rnd(0.5, 1) * up, Math.sin(a) * speed * rnd(0.3, 1) * spread);
      this.scene.add(s);
      this.particles.push({ s, vel, life, max: life, g: gravity, sz });
    }
  }
  updateParticles(dt) {
    this.particles = this.particles.filter(p => {
      p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.s); p.s.material.dispose(); return false; }
      p.vel.y += p.g * dt;
      p.s.position.addScaledVector(p.vel, dt);
      const u = p.life / p.max;
      p.s.material.opacity = u;
      p.s.scale.setScalar(p.sz * (1.4 - u * 0.4));
      return true;
    });
  }
  tween(dur, fn) { return new Promise(res => { let t = 0; this.tweens.push(dt => { t += dt; const u = Math.min(1, t / dur); fn(u); if (u >= 1) { res(); return false; } return true; }); }); }

  // ---------------------------------------------------------------- actions
  // Drive forward along the lane. Calls onPass(otherIndex) when overtaking and onItem(row) on item boxes.
  async drive(i, toTile, { onPass, onItem, speed = 1 } = {}) {
    const k = this.karts[i];
    const from = k.tile, to = Math.max(0, Math.min(this.tiles, toTile));
    if (to === from) return;
    const z0 = this.tileZ(from), z1 = this.tileZ(to);
    const dur = (0.6 + Math.abs(to - from) * 0.42) / speed;
    const passed = new Set();
    const items = new Set();
    k.boost = Math.max(k.boost, 0.6);
    let lastZ = z0;
    if (to > from) this.speeding(true);
    await this.tween(dur, u => {
      if (to > from && Math.sin(u * Math.PI) > 0.25) for (let s = 0; s < 2; s++) this.streak(k);
      k.boost = Math.max(k.boost, 0.5 + Math.sin(u * Math.PI) * 0.8);
      const e = ease(u);
      const z = lerp(z0, z1, e);
      k.root.position.z = z;
      const dz = z - lastZ; lastZ = z;
      k.wheels.forEach(w => { w.rotation.x -= dz / 0.42; });
      k.body.rotation.x = -Math.sin(u * Math.PI) * 0.06;
      if (Math.random() < 0.5) this.emit(new THREE.Vector3(k.root.position.x + rnd(-0.8, 0.8), 0.2, z + 1.6), { n: 1, color: 0xd8cbb0, speed: 0.6, up: 0.8, life: 0.6, size: 0.7, gravity: 0.5 });
      const curTile = from + (to - from) * e;
      // overtakes
      if (to > from) {
        this.karts.forEach((o, j) => { if (j !== i && !passed.has(j) && o.tile >= from && o.tile < to && curTile > o.tile + 0.15) { passed.add(j); onPass && onPass(j); } });
        for (const row of this.itemRows) if (!items.has(row) && row.tile > from && row.tile <= to && curTile >= row.tile - 0.1) { items.add(row); this.collect(i, row) && onItem && onItem(row); }
      }
    });
    k.tile = to;
    k.body.rotation.x = 0;
    this.speeding(false);
    this.popUnder(i);
  }

  // a kart that lands on a ? box (teleport, spin, tornado) just breaks it, no card
  popUnder(i) {
    const k = this.karts[i];
    for (const row of this.itemRows) if (row.tile === k.tile && !row.taken.has(i)) this.collect(i, row);
  }
  popAll() { this.karts.forEach((k, i) => this.popUnder(i)); }

  collect(i, row) {
    if (row.taken.has(i)) return false;
    row.taken.add(i);
    const b = row.boxes[i];
    this.emit(b.position.clone(), { n: 26, color: new THREE.Color().setHSL(Math.random(), 0.9, 0.6), speed: 5, up: 4, life: 0.9, size: 0.5, additive: true });
    this.tween(0.25, u => b.scale.setScalar(1 - u)).then(() => { b.visible = false; });
    return true;
  }

  // slide backwards with a spin (hit by an attack)
  async spinBack(i, toTile) {
    const k = this.karts[i];
    const to = Math.max(0, toTile);
    const z0 = k.root.position.z, z1 = this.tileZ(to);
    this.shake = 0.35;
    this.face(k, 'Surprised', 1, 2500);
    await this.tween(1.3, u => {
      const e = easeOut(u);
      k.root.position.z = lerp(z0, z1, e);
      k.body.rotation.y = e * Math.PI * 4;
      if (Math.random() < 0.6) this.emit(new THREE.Vector3(k.root.position.x, 0.3, k.root.position.z), { n: 1, color: 0x999999, speed: 1.5, up: 1, life: 0.7, size: 0.9, gravity: 0.3 });
    });
    k.body.rotation.y = 0;
    k.tile = to;
    this.popUnder(i);
    this.face(k, 'Sad', 1, 2200);
    this.play(k, 'No');
  }

  async teleport(i, toTile) {
    const k = this.karts[i];
    const p = k.root.position.clone(); p.y = 1;
    this.emit(p, { n: 40, color: 0xffffff, speed: 4, up: 3, life: 0.8, size: 1.2, gravity: 0 });
    await this.tween(0.25, u => k.root.scale.setScalar(1 - u));
    k.root.position.z = this.tileZ(toTile); k.tile = toTile;
    this.popUnder(i);
    const q = k.root.position.clone(); q.y = 1;
    this.emit(q, { n: 40, color: 0xfff2a8, speed: 4, up: 3, life: 0.8, size: 1.2, gravity: 0, additive: true });
    await this.tween(0.35, u => k.root.scale.setScalar(easeOut(u) * 1.0));
    k.root.scale.setScalar(1);
  }

  async projectile(from, to, color = 0xff5d73) {
    const a = this.karts[from].root.position.clone().add(new THREE.Vector3(0, 2.2, 0));
    const b = this.karts[to].root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4 }));
    this.scene.add(star);
    const d = a.distanceTo(b);
    await this.tween(0.5 + d * 0.035, u => {
      star.position.lerpVectors(a, b, u);
      star.position.y += Math.sin(u * Math.PI) * (2 + d * 0.15);
      star.rotation.x += 0.3; star.rotation.y += 0.4;
      if (Math.random() < 0.8) this.emit(star.position.clone(), { n: 1, color, speed: 0.3, up: 0.2, life: 0.4, size: 0.5, gravity: 0, additive: true });
    });
    this.scene.remove(star);
    this.emit(b, { n: 36, color, speed: 6, up: 4, life: 0.8, size: 0.6, additive: true });
  }

  async lightning(targets) {
    const bolts = [];
    for (const i of targets) {
      const k = this.karts[i];
      const pts = [];
      let x = k.root.position.x, y = 30;
      while (y > 1) { pts.push(new THREE.Vector3(x + rnd(-0.8, 0.8), y, k.root.position.z + rnd(-0.5, 0.5))); y -= rnd(2, 4); }
      pts.push(new THREE.Vector3(k.root.position.x, 1.2, k.root.position.z));
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.16, 6), new THREE.MeshBasicMaterial({ color: 0xfff8b0, transparent: true, blending: THREE.AdditiveBlending }));
      this.scene.add(m); bolts.push(m);
      this.emit(new THREE.Vector3(k.root.position.x, 1, k.root.position.z), { n: 30, color: 0xffee66, speed: 6, up: 5, life: 0.7, size: 0.6, additive: true });
    }
    this.shake = 0.5;
    await this.tween(0.6, u => bolts.forEach(b => { b.material.opacity = (1 - u) * (Math.random() < 0.7 ? 1 : 0.3); }));
    bolts.forEach(b => { this.scene.remove(b); b.geometry.dispose(); });
  }

  async tornado(newTiles) {
    const L = this.tiles * T;
    const funnel = new THREE.Mesh(new THREE.ConeGeometry(6, 18, 24, 6, true), new THREE.MeshStandardMaterial({ color: 0xb8c4d6, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    funnel.rotation.x = Math.PI;
    const zc = this.karts.reduce((s, k) => s + k.root.position.z, 0) / this.karts.length;
    funnel.position.set(-30, 9, zc);
    this.scene.add(funnel);
    this.shake = 0.3;
    await this.tween(1.2, u => { funnel.position.x = lerp(-30, 0, u); funnel.rotation.y += 0.4; });
    const starts = this.karts.map(k => k.root.position.z);
    await this.tween(2.2, u => {
      funnel.rotation.y += 0.5;
      this.karts.forEach((k, i) => {
        const z1 = this.tileZ(newTiles[i]);
        k.root.position.z = lerp(starts[i], z1, ease(u));
        k.fx.lift = Math.sin(u * Math.PI) * 5;
        k.body.rotation.y = u * Math.PI * 6;
        k.root.position.y = 0;
      });
    });
    this.karts.forEach((k, i) => { k.tile = newTiles[i]; k.fx.lift = 0; this.popUnder(i); k.body.rotation.y = 0; this.emit(new THREE.Vector3(k.root.position.x, 0.4, k.root.position.z), { n: 16, color: 0xd8cbb0, speed: 3, up: 2, life: 0.7, size: 0.8 }); });
    this.shake = 0.3;
    await this.tween(1.0, u => { funnel.position.x = lerp(0, 40, u); funnel.rotation.y += 0.4; funnel.material.opacity = 0.55 * (1 - u); });
    this.scene.remove(funnel);
  }

  setShield(i, on) {
    const k = this.karts[i];
    if (on && !k.fx.shieldMesh) {
      const g = new THREE.Group();
      const s = new THREE.Mesh(new THREE.SphereGeometry(2.3, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0x22d3bd, transparent: true, opacity: 0.18, roughness: 0.1, emissive: 0x22d3bd, emissiveIntensity: 0.4, depthWrite: false }));
      const w = new THREE.Mesh(new THREE.IcosahedronGeometry(2.35, 1), new THREE.MeshBasicMaterial({ color: 0x7ffff0, wireframe: true, transparent: true, opacity: 0.45 }));
      g.add(s, w); g.position.y = 1.3;
      k.root.add(g); k.fx.shieldMesh = g;
      this.emit(k.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)), { n: 30, color: 0x7ffff0, speed: 4, up: 3, life: 0.8, size: 0.5, additive: true });
    }
    if (!on && k.fx.shieldMesh) {
      const g = k.fx.shieldMesh; k.fx.shieldMesh = null;
      this.emit(k.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)), { n: 40, color: 0x7ffff0, speed: 7, up: 4, life: 0.7, size: 0.5, additive: true });
      k.root.remove(g);
    }
  }

  setFrozen(i, on) {
    const k = this.karts[i];
    k.fx.frozen = on;
    if (on && !k.fx.ice) {
      const ice = new THREE.Mesh(new RoundedBoxGeometry(2.5, 3.2, 3.4, 4, 0.3), new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.5, roughness: 0.08, metalness: 0, clearcoat: 1, emissive: 0x66ccff, emissiveIntensity: 0.25, depthWrite: false }));
      ice.position.y = 1.5;
      k.root.add(ice); k.fx.ice = ice;
      this.emit(k.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), { n: 40, color: 0xcff4ff, speed: 4, up: 3, life: 1, size: 0.6 });
    }
    if (!on && k.fx.ice) {
      k.root.remove(k.fx.ice); k.fx.ice = null;
      this.emit(k.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), { n: 50, color: 0xcff4ff, speed: 6, up: 4, life: 0.9, size: 0.5 });
    }
  }

  setSnail(i, on) {
    const k = this.karts[i];
    if (on && !k.fx.snailMesh) {
      const tex = canvasTex(128, 128, g => { g.font = '96px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🐌', 64, 70); });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      s.scale.set(1.4, 1.4, 1); s.position.y = 4.4; s.renderOrder = 11;
      k.root.add(s); k.fx.snailMesh = s;
      k.tag.position.y = 3.55;
    }
    if (!on && k.fx.snailMesh) { k.root.remove(k.fx.snailMesh); k.fx.snailMesh = null; }
  }

  boostFx(i) { const k = this.karts[i]; k.boost = 1.6; }

  startLight(n) { // 0..3 : 3 = green
    this.startLights.forEach((m, j) => {
      const on = n === 3 ? true : j < n;
      m.material.color.set(n === 3 ? 0x2ed573 : on ? 0xff3b3b : 0x222222);
      m.material.emissive.set(n === 3 ? 0x2ed573 : on ? 0xff2020 : 0x000000);
    });
  }

  liftStartArch() {
    const a = this.startArch;
    this.tween(1.6, u => { a.position.y = easeOut(u) * 14; }).then(() => { a.visible = false; });
  }

  // full reset of karts for a new race
  resetKarts() {
    this.karts.forEach((k, i) => {
      k.tile = 0; k.root.position.set(this.laneX(i), 0, this.tileZ(0)); k.root.scale.setScalar(1);
      this.setShield(i, false); this.setFrozen(i, false); this.setSnail(i, false);
      this.play(k, 'Idle', { once: false }); k.yawTarget = Math.PI;
    });
    this.startArch.visible = true; this.startArch.position.y = 0;
    for (const row of this.itemRows) { row.taken.clear(); row.boxes.forEach(b => { b.visible = true; b.scale.setScalar(1); b.userData.s = 1; }); }
  }

  placeAll(tiles) {
    this.karts.forEach((k, i) => { k.tile = tiles[i]; k.root.position.z = this.tileZ(tiles[i]); });
    this.popAll();
  }

  // ---------------------------------------------------------------- speed effects
  speeding(on) {
    this.fovTarget = on ? 60 : 46;
    document.body.classList.toggle('speeding', on);
  }
  streak(k) {
    const m = new THREE.Mesh(this.streakGeo || (this.streakGeo = new THREE.BoxGeometry(0.05, 0.05, 2.2)),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    const side = Math.random() < 0.5 ? -1 : 1;
    m.position.set(k.root.position.x + side * rnd(1.1, 2.6), rnd(0.3, 2.6), k.root.position.z - rnd(2, 6));
    this.scene.add(m);
    this.streaks = this.streaks || [];
    this.streaks.push({ m, life: 0.35 });
  }

  // ---------------------------------------------------------------- podium
  buildPodium() {
    const z = this.tileZ(this.tiles) - 11;
    const g = this.podium = new THREE.Group();
    g.position.set(0, 0, z);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.6, roughness: 0.3 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f6ff, roughness: 0.5 });
    const red = new THREE.MeshStandardMaterial({ color: 0xd62839, roughness: 0.8 });
    const steps = [[0, 1.8, 1], [-3.3, 1.2, 2], [3.3, 0.75, 3]];
    this.podiumSpots = {};
    for (const [x, h, n] of steps) {
      const s = new THREE.Mesh(new RoundedBoxGeometry(3.2, h, 3.0, 3, 0.18), white);
      s.position.set(x, h / 2, 0); s.castShadow = s.receiveShadow = true; g.add(s);
      const tex = canvasTex(128, 128, c => { c.fillStyle = n === 1 ? '#ffc83d' : n === 2 ? '#cfd6e6' : '#e09a5a'; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); c.fillStyle = '#1b1340'; c.font = '700 84px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 70); });
      const plate = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshStandardMaterial({ map: tex }));
      plate.position.set(x, h * 0.5, 1.52); g.add(plate);
      this.podiumSpots[n] = new THREE.Vector3(x, h, 0.2);
    }
    // red carpet
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3, 9), red);
    carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.02, 6); g.add(carpet);
    // the throne on top of step 1
    const th = new THREE.Group();
    const seat = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.35, 1.3, 3, 0.1), gold); seat.position.y = 0.55; th.add(seat);
    const cushion = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.18, 1.1, 3, 0.08), red); cushion.position.y = 0.8; th.add(cushion);
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.5, 2.2, 0.25, 3, 0.1), gold); back.position.set(0, 1.6, -0.55); th.add(back);
    const backC = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.6, 0.1, 3, 0.06), red); backC.position.set(0, 1.5, -0.41); th.add(backC);
    for (const sx of [-0.75, 0.75]) {
      const arm = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.5, 1.2, 2, 0.08), gold); arm.position.set(sx, 0.95, 0); th.add(arm);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.45), gold); leg.position.set(sx * 0.85, 0.2, 0.45); th.add(leg);
      const leg2 = leg.clone(); leg2.position.z = -0.45; th.add(leg2);
    }
    // crown on the back
    const crown = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20, 1, true), gold); crown.add(ring);
    for (let a = 0; a < 5; a++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 8), gold); sp.position.set(Math.cos(a / 5 * Math.PI * 2) * 0.42, 0.28, Math.sin(a / 5 * Math.PI * 2) * 0.42); crown.add(sp); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshStandardMaterial({ color: 0xff3b5c, emissive: 0xff3b5c, emissiveIntensity: 0.5 })); gem.position.set(0, 0, 0.42); crown.add(gem);
    crown.position.set(0, 2.95, -0.55); th.add(crown);
    th.traverse(o => { if (o.isMesh) o.castShadow = true; });
    th.position.copy(this.podiumSpots[1]); th.position.z -= 0.35;
    g.add(th);
    this.throne = th;
    this.scene.add(g);
  }

  async toPodium(i, place) {
    if (!this.podium) return;
    const k = this.karts[i];
    const r = k.robot;
    const start = new THREE.Vector3(); r.getWorldPosition(start);
    this.podium.attach(r);
    const spot = this.podiumSpots[place].clone();
    if (place === 1) { spot.y += 0.62; spot.z -= 0.2; }
    const p0 = r.position.clone();
    k.yawTarget = 0; k.onPodium = place;
    this.play(k, 'Jump', { once: true, back: null });
    await this.tween(1.3, u => {
      r.position.lerpVectors(p0, spot, easeOut(u));
      r.position.y += Math.sin(u * Math.PI) * 5;
      r.rotation.y = lerp(r.rotation.y, 0, 0.15);
    });
    r.position.copy(spot);
    this.emit(this.podium.localToWorld(spot.clone()), { n: 40, color: 0xffd23f, speed: 5, up: 4, life: 1, size: 0.5, additive: true });
    if (place === 1) { this.play(k, 'Sitting', { once: false }); this.face(k, null); }
    else { this.play(k, place === 2 ? 'ThumbsUp' : 'Wave'); }
    k.tag.visible = false;
  }
}

export { T as TILE_LEN };
