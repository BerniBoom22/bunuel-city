// ============================================================================
// BUÑUEL CITY — La ciudad sin ley. Sandbox 3D original en el navegador.
// Recreación estilizada de Calanda (Teruel), pueblo natal de Luis Buñuel,
// con Three.js. Todo procedural: sin assets externos (salvo Three.js por
// CDN) y sin IP de ninguna saga comercial. Historia y lugares reales del
// pueblo integrados en una cadena de misiones con Buñuel como hilo conductor.
// Coordenadas: X = este, Z = sur (el norte es -Z), Y = arriba. 1 unidad ≈ 1 m.
// ============================================================================
import * as THREE from 'three';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
let _seed = 1234567;
const srand = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const srange = (a, b) => a + srand() * (b - a);
function angLerp(a, b, t) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }

const SAVE_KEY = 'bunuel-city-v1';
const SETTINGS_KEY = 'bunuel-city-settings';
const DEFAULT_SETTINGS = { autoCam: true, vibrate: true, hudScale: 1, contrast: false,
  reduceMotion: false, touchScale: 1, battery: false, fx: true, fpsMeter: false,
  keys: { action: 'KeyE', punch: 'KeyF', jump: 'Space' } };
const settings = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (raw && typeof raw === 'object')
      return { ...DEFAULT_SETTINGS, ...raw, keys: { ...DEFAULT_SETTINGS.keys, ...(raw.keys || {}) } };
  } catch (e) {}
  return { ...DEFAULT_SETTINGS, keys: { ...DEFAULT_SETTINGS.keys } };
})();
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }
function vibrate(pattern = 18) {
  if (!settings.vibrate) return;
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
}
function applySettings() {
  if (document.documentElement) {
    document.documentElement.style.setProperty('--hud-scale', settings.hudScale);
    document.documentElement.style.setProperty('--touch-scale', settings.touchScale);
  }
  document.body.classList.toggle('hud-contrast', !!settings.contrast);
  syncSettingsUI();
}
function keyLabel(code) {
  return code === 'Space' ? 'Espacio' : code.replace(/^Key/, '').replace(/^Digit/, '');
}
function syncSettingsUI() {
  const set = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
  set('btn-set-autocam', `🎥 Cámara automática: ${settings.autoCam ? 'sí' : 'no'}`);
  set('btn-set-vibrate', `📳 Vibración: ${settings.vibrate ? 'sí' : 'no'}`);
  set('btn-set-hud', `🔎 Texto HUD: ${settings.hudScale < 1 ? 'pequeño' : settings.hudScale > 1 ? 'grande' : 'normal'}`);
  set('btn-set-contrast', `◐ Contraste HUD: ${settings.contrast ? 'alto' : 'normal'}`);
  set('btn-set-motion', `🌀 Reducir movimiento: ${settings.reduceMotion ? 'sí' : 'no'}`);
  set('btn-set-touch', `👆 Botones táctiles: ${settings.touchScale < 1 ? 'pequeños' : settings.touchScale > 1 ? 'grandes' : 'normales'}`);
  set('btn-set-battery', `🔋 Ahorro de batería: ${settings.battery ? 'sí (30 fps)' : 'no'}`);
  set('btn-set-fx', `🎬 Efectos de cámara: ${settings.fx ? 'sí' : 'no'}`);
  set('btn-set-fps', `📈 Medidor FPS: ${settings.fpsMeter ? 'sí' : 'no'}`);
  set('btn-key-action', `Acción: ${keyLabel(settings.keys.action)}`);
  set('btn-key-punch', `Puñetazo: ${keyLabel(settings.keys.punch)}`);
  set('btn-key-jump', `Saltar / derrape: ${keyLabel(settings.keys.jump)}`);
}
const MUTE_KEY = 'bunuel-city-muted';
// El objetivo/diálogo de misión arranca SIEMPRE oculto en cada sesión:
// no se recuerda «visible» entre sesiones (se limpia la preferencia antigua).
try { localStorage.removeItem('bunuel-city-mission-box'); } catch (e) {}
function loadMuted() { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; } }
const state = {
  playing: false, paused: false, bigmap: false, muted: loadMuted(),
  money: 60, health: 100, wanted: 0, wantedTimer: 0,
  time: 10.2, mission: 0, step: 0, missionTimer: -1, collected: 0,
  inCar: null, bust: 0, zone: '', poi: null, dialogQueue: [], dialogT: 0, camMode: 0,
  heat: 0, loot: 0, punchT: 0, punchCd: 0, sirenOn: false, shopCd: 0, recklessT: 0, recklessMsgT: 0,
  mohamedDone: false, // escena inicial del cigarro ya superada
  job: null, jobCd: 0, calibCd: 0, // turno repetible en La Calandina y minijuego de calibrado
  calandinaPermits: { lab: false, torba: false, vulca: false, calibrate: false, job: false, load: false }, // permisos por actividad de Don Manolito: duran una visita
  missionBoxOpen: false, lastDialog: null, dialogForce: false, // objetivo/diálogo ocultos por defecto; 📜/J los despliega
  eyes: new Set(), photos: new Set(), playTime: 0, // coleccionables y progreso
  radio: 1, fishCaught: 0, drumPlays: 0, petancaWins: 0, racesDone: 0, museumVisits: 0, cinemaSeen: false,
  crystalsMade: 0, // cristales minerales hechos con El Cristalero en el laboratorio
  pin: null, discovered: new Set(), // pin propio de destino y lugares descubiertos (diario)
};
let savedIndicatorT = 0, lastSaveIndicatorAt = 0;
function showSavedIndicator() {
  const now = performance.now();
  if (!state.playing || now - lastSaveIndicatorAt < 9000) return; // discreto: no parpadea
  lastSaveIndicatorAt = now;
  const el = $('saved-indicator');
  if (!el) return;
  el.classList.remove('hidden'); el.classList.add('show');
  savedIndicatorT = 1.8;
}
function save() {
  try {
    const car = state.inCar;
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      money: state.money, mission: state.mission, step: state.step, time: state.time,
      mohamed: state.mohamedDone, eyes: [...state.eyes], photos: [...state.photos],
      playTime: Math.round(state.playTime), fishCaught: state.fishCaught, drumPlays: state.drumPlays,
      petancaWins: state.petancaWins, racesDone: state.racesDone, museumVisits: state.museumVisits,
      cinemaSeen: state.cinemaSeen, crystalsMade: state.crystalsMade, health: Math.round(state.health), wanted: state.wanted, loot: state.loot,
      pin: state.pin, discovered: [...state.discovered],
      // Continuar donde lo dejaste: posición, rumbo y vehículo si ibas en uno
      pos: { x: Math.round((car ? car.x : playerState.x) * 10) / 10, z: Math.round((car ? car.z : playerState.z) * 10) / 10,
             heading: car ? car.heading : playerState.heading },
      vehicle: car ? { boat: !!car.boat, index: car.boat ? -1 : cars.indexOf(car),
                       x: car.x, z: car.z, heading: car.heading, health: car.health,
                       owned: !!car.owned, stolen: !!car.stolen, police: !!car.police } : null,
    }));
    showSavedIndicator();
  } catch (e) {}
}
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } }

const canvas = $('game');
// Calidad gráfica: Alta/Media/Baja (pausa) guardada; si el FPS cae, baja sola.
const QUALITY_KEY = 'bunuel-city-quality';
const QUALITY_LEVELS = ['baja', 'media', 'alta', 'ultra'];
// Presets medibles: cada nivel cambia de verdad resolución, sombras, niebla/
// distancia, partículas, reflejos de entorno, vegetación y efectos de cámara.
const QUALITY_PRESETS = {
  baja:  { label: 'Baja',  desc: 'máxima fluidez en móvil modesto', pixelRatio: 1,    shadow: 1024, shadowDist: 95,  fogFar: 0.72, particles: 0.3,  env: 0.25, clouds: 0,  grass: 0,    fx: false, clearcoat: 0,   lampLights: 0 },
  media: { label: 'Media', desc: 'equilibrio para móvil',           pixelRatio: 1.35, shadow: 1536, shadowDist: 125, fogFar: 0.88, particles: 0.65, env: 0.55, clouds: 12, grass: 900,  fx: false, clearcoat: 0.35, lampLights: 2 },
  alta:  { label: 'Alta',  desc: 'detalle completo en PC/móvil potente', pixelRatio: 2, shadow: 2048, shadowDist: 155, fogFar: 1, particles: 1, env: 0.9, clouds: 22, grass: 2600, fx: true, clearcoat: 0.8, lampLights: 4 },
  ultra: { label: 'Ultra', desc: 'todo al máximo, para PC potente', pixelRatio: 2.5, shadow: 3072, shadowDist: 195, fogFar: 1.18, particles: 1.45, env: 1.25, clouds: 22, grass: 5200, fx: true, clearcoat: 1, lampLights: 6 },
};
const qualityPreset = () => QUALITY_PRESETS[quality] || QUALITY_PRESETS.alta;
let quality = (() => { try { const q = localStorage.getItem(QUALITY_KEY); if (QUALITY_LEVELS.includes(q)) return q; } catch (e) {}
  // Detección inicial: móvil Media, PC Alta. Ultra solo si la elige el usuario.
  const mobile = innerWidth < 700 || ('ontouchstart' in window && innerWidth < 1024);
  return mobile ? 'media' : 'alta'; })();
let particleBudget = 1; // multiplicador de partículas según calidad
let fpsValue = 0; // FPS medidos (medidor opcional y bajada automática)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.6 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87bfe8);
scene.fog = new THREE.Fog(0xa8c8e8, 260, 900);
// Mapa de entorno procedural (PMREM desde un degradado equirectangular):
// da reflejos de cielo/tierra a coches, cristales y agua sin assets externos.
const envState = { ready: false, intensity: 0.9 };
try {
  const ec = document.createElement('canvas'); ec.width = 512; ec.height = 256;
  const eg = ec.getContext('2d');
  const grad = eg.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3f83cc'); grad.addColorStop(0.42, '#bcd9ee');
  grad.addColorStop(0.52, '#f2d9ae'); grad.addColorStop(0.62, '#9a8468'); grad.addColorStop(1, '#5d4c36');
  eg.fillStyle = grad; eg.fillRect(0, 0, 512, 256);
  const sunG = eg.createRadialGradient(360, 92, 4, 360, 92, 90);
  sunG.addColorStop(0, 'rgba(255,244,200,1)'); sunG.addColorStop(1, 'rgba(255,244,200,0)');
  eg.fillStyle = sunG; eg.fillRect(0, 0, 512, 256);
  const envTex = new THREE.CanvasTexture(ec);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(envTex).texture;
  envState.ready = true;
  envTex.dispose(); pmrem.dispose();
} catch (e) { /* sin entorno: los materiales siguen funcionando */ }
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1900);
camera.position.set(0, 30, 60);
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8a7a5a, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -130; sun.shadow.camera.right = 130;
sun.shadow.camera.top = 130; sun.shadow.camera.bottom = -130;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 700;
sun.shadow.bias = -0.0006;
sun.shadow.radius = 4; // sombras suaves (PCFSoft)
scene.add(sun); scene.add(sun.target);
const plazaLight = new THREE.PointLight(0xffc37a, 0, 70, 1.6);
plazaLight.position.set(0, 9, 6); scene.add(plazaLight);

// --- Texturas procedurales generadas por canvas (sin assets externos) ------
// Casi en blanco/gris para que el color del material tiña el resultado.
function canvasTex(draw, w = 256, h = 256, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const speckle = (g, w, h, n, cols, aMax = 0.16, rMax = 2.2) => {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.04 + srand() * aMax;
    g.fillStyle = cols[Math.floor(srand() * cols.length)];
    const r = 0.6 + srand() * rMax;
    g.beginPath(); g.arc(srand() * w, srand() * h, r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
};
const TEX = {
  // Enfoscado de fachada: manchas suaves, alguna grieta y zócalo de humedad
  facade: canvasTex((g, w, h) => {
    g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 900, ['#d8cdb8', '#c9bda6', '#ffffff', '#e6dcc8'], 0.14, 3);
    for (let i = 0; i < 7; i++) { // chorretones verticales
      const x = srand() * w; g.globalAlpha = 0.05 + srand() * 0.06; g.fillStyle = '#9a8a72';
      g.fillRect(x, srand() * h * 0.4, 2 + srand() * 5, 40 + srand() * 120);
    }
    g.globalAlpha = 1;
  }, 256, 256, 2, 2),
  // Sillería de piedra (iglesia, ayuntamiento, castillo, Los Arcos)
  stone: canvasTex((g, w, h) => {
    g.fillStyle = '#e9e0cd'; g.fillRect(0, 0, w, h);
    const bh = 42;
    for (let row = 0; row * bh < h; row++) {
      const off = row % 2 ? 44 : 0;
      for (let x = -88; x < w; x += 88) {
        g.fillStyle = ['#efe6d2', '#e2d5ba', '#eadfc6', '#dccdaa'][Math.floor(srand() * 4)];
        g.fillRect(x + off + 2, row * bh + 2, 84, bh - 4);
      }
    }
    g.strokeStyle = 'rgba(120,102,76,.55)'; g.lineWidth = 3;
    for (let row = 0; row * bh <= h; row++) { g.beginPath(); g.moveTo(0, row * bh); g.lineTo(w, row * bh); g.stroke(); }
    speckle(g, w, h, 700, ['#c9b892', '#ffffff', '#b3a07c'], 0.12, 2);
  }, 256, 256, 2, 2),
  // Ladrillo visto para algunos edificios
  brick: canvasTex((g, w, h) => {
    g.fillStyle = '#e8dcc8'; g.fillRect(0, 0, w, h);
    const bh = 21, bw = 62;
    for (let row = 0; row * bh < h; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -bw; x < w; x += bw) {
        g.fillStyle = ['#d9c2ae', '#cdb09a', '#e2cbb4', '#c4a58c'][Math.floor(srand() * 4)];
        g.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    speckle(g, w, h, 500, ['#b99a80', '#ffffff'], 0.1, 1.8);
  }, 256, 256, 2, 2),
  // Teja árabe: filas de canales con sombra
  roof: canvasTex((g, w, h) => {
    g.fillStyle = '#e6d6c8'; g.fillRect(0, 0, w, h);
    const tw = 32, th = 42;
    for (let row = 0; row * th < h + th; row++) for (let x = 0; x < w; x += tw) {
      const grad = g.createLinearGradient(x, 0, x + tw, 0);
      grad.addColorStop(0, '#b9a08e'); grad.addColorStop(0.45, '#f2e4d4'); grad.addColorStop(1, '#a8907a');
      g.fillStyle = grad;
      g.beginPath(); g.roundRect(x + 1, row * th - th * 0.35, tw - 2, th, 9); g.fill();
      g.strokeStyle = 'rgba(90,66,48,.4)'; g.lineWidth = 2; g.stroke();
    }
    speckle(g, w, h, 350, ['#9a8268', '#ffffff'], 0.1, 2);
  }, 256, 256, 3, 2),
  asphalt: canvasTex((g, w, h) => {
    g.fillStyle = '#d9d9dc'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, ['#a8a8ae', '#ffffff', '#8e8e96', '#c2c2c8'], 0.2, 1.6);
    for (let i = 0; i < 5; i++) { g.globalAlpha = 0.08; g.fillStyle = '#6a6a72';
      g.beginPath(); g.ellipse(srand() * w, srand() * h, 20 + srand() * 46, 12 + srand() * 26, srand() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }, 256, 256, 1, 1),
  sidewalk: canvasTex((g, w, h) => {
    g.fillStyle = '#efece4'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 900, ['#cfc9ba', '#ffffff', '#b8b2a2'], 0.13, 2);
    g.strokeStyle = 'rgba(110,102,88,.6)'; g.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke();
    }
  }, 256, 256, 1, 1),
  paving: canvasTex((g, w, h) => {
    g.fillStyle = '#f0e7d2'; g.fillRect(0, 0, w, h);
    const s = 85;
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      g.fillStyle = ['#f4ecd8', '#e9dcbe', '#efe3c8'][(x + y) % 3];
      g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
    }
    speckle(g, w, h, 800, ['#cbb894', '#ffffff'], 0.1, 2);
    g.strokeStyle = 'rgba(130,110,78,.55)'; g.lineWidth = 5;
    for (let i = 0; i <= 3; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke();
    }
  }, 256, 256, 6, 6),
  grass: canvasTex((g, w, h) => {
    g.fillStyle = '#eef0e2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      g.globalAlpha = 0.12 + srand() * 0.3;
      g.strokeStyle = ['#b9c49a', '#93a878', '#d4dcbc', '#7e9464'][Math.floor(srand() * 4)];
      const x = srand() * w, y = srand() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + srange(-2, 2), y - 3 - srand() * 5); g.stroke();
    }
    g.globalAlpha = 1;
  }, 256, 256, 110, 84),
  dirt: canvasTex((g, w, h) => {
    g.fillStyle = '#eee2cc'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1800, ['#c9ae84', '#ffffff', '#a98c62', '#dcc49c'], 0.18, 2.4);
    for (let i = 0; i < 26; i++) { g.globalAlpha = 0.25; g.fillStyle = '#9a7c58';
      g.beginPath(); g.ellipse(srand() * w, srand() * h, 3 + srand() * 7, 2 + srand() * 4, srand() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }, 256, 256, 1, 1),
  // Chapa industrial nervada (naves de La Calandina)
  sheet: canvasTex((g, w, h) => {
    g.fillStyle = '#eef1f2'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      const grad = g.createLinearGradient(x, 0, x + 32, 0);
      grad.addColorStop(0, '#c3cbce'); grad.addColorStop(0.4, '#ffffff'); grad.addColorStop(1, '#aeb8bc');
      g.fillStyle = grad; g.fillRect(x, 0, 32, h);
    }
    g.fillStyle = 'rgba(90,105,112,.5)'; g.fillRect(0, h - 4, w, 4);
    speckle(g, w, h, 260, ['#b6c0c4', '#ffffff'], 0.12, 2);
  }, 256, 256, 6, 2),
  // Ruido para el bump del agua (se desplaza en updateSky: brillo en movimiento)
  waterBump: canvasTex((g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      g.globalAlpha = 0.16 + srand() * 0.3;
      g.strokeStyle = srand() < 0.5 ? '#c8c8c8' : '#484848';
      g.lineWidth = 1 + srand() * 2.4;
      const x = srand() * w, y = srand() * h, len = 14 + srand() * 42;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y + srange(-4, 4), x + len, y); g.stroke();
    }
    g.globalAlpha = 1;
  }, 256, 256, 8, 8),
  // Halo suave para farolas de noche (sprite radial)
  glow: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,214,150,.95)');
    grad.addColorStop(0.35, 'rgba(255,190,110,.42)');
    grad.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })(),
};
TEX.waterBump.colorSpace = THREE.NoColorSpace;
// Relieve procedural (bump) para piedra, ladrillo, teja, asfalto y acera:
// se genera como altura en grises y se reutiliza compartido.
function bumpTex(kind, rx = 2, ry = 2) {
  return canvasTex((g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    if (kind === 'stone' || kind === 'brick') {
      const bh = kind === 'stone' ? 42 : 21, bw = kind === 'stone' ? 88 : 62;
      for (let row = 0; row * bh < h; row++) {
        const off = row % 2 ? bw / 2 : 0;
        for (let x = -bw; x < w; x += bw) {
          const v = 118 + Math.floor(srand() * 42);
          g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
        }
      }
      g.strokeStyle = '#383838'; g.lineWidth = 4;
      for (let row = 0; row * bh <= h; row++) { g.beginPath(); g.moveTo(0, row * bh); g.lineTo(w, row * bh); g.stroke(); }
    } else if (kind === 'roof') {
      for (let x = 0; x < w; x += 32) {
        const grad = g.createLinearGradient(x, 0, x + 32, 0);
        grad.addColorStop(0, '#3a3a3a'); grad.addColorStop(0.45, '#d8d8d8'); grad.addColorStop(1, '#2e2e2e');
        g.fillStyle = grad; g.fillRect(x, 0, 32, h);
      }
      g.fillStyle = 'rgba(40,40,40,.8)';
      for (let y = 0; y < h; y += 42) g.fillRect(0, y, w, 5);
    } else if (kind === 'sheet') {
      for (let x = 0; x < w; x += 32) {
        const grad = g.createLinearGradient(x, 0, x + 32, 0);
        grad.addColorStop(0, '#404040'); grad.addColorStop(0.4, '#e8e8e8'); grad.addColorStop(1, '#333');
        g.fillStyle = grad; g.fillRect(x, 0, 32, h);
      }
    } else { // asfalto / acera / enfoscado: grano y juntas
      speckle(g, w, h, 3200, ['#555', '#aaa', '#777', '#c8c8c8'], 0.5, 2);
      if (kind === 'sidewalk') {
        g.strokeStyle = '#2c2c2c'; g.lineWidth = 6;
        for (let i = 0; i <= 4; i++) {
          g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke();
          g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke();
        }
      }
    }
  }, 256, 256, rx, ry);
}
const BUMP = {
  facade: bumpTex('facade'), stone: bumpTex('stone'), brick: bumpTex('brick'),
  roof: bumpTex('roof', 3, 2), asphalt: bumpTex('asphalt', 1, 1),
  sidewalk: bumpTex('sidewalk', 1, 1), sheet: bumpTex('sheet', 6, 2),
};
for (const t of Object.values(BUMP)) t.colorSpace = THREE.NoColorSpace;
const MAT = {
  window: new THREE.MeshPhysicalMaterial({ color: 0x35506a, roughness: 0.08, metalness: 0.35, clearcoat: 0.7, envMapIntensity: 1.2, emissive: 0xffb45e, emissiveIntensity: 0 }),
  door: new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.85, map: TEX.dirt }),
  stone: new THREE.MeshStandardMaterial({ color: 0xb8a888, roughness: 0.96, map: TEX.stone, bumpMap: BUMP.stone, bumpScale: 0.9 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x8d7c62, roughness: 0.97, map: TEX.stone, bumpMap: BUMP.stone, bumpScale: 0.9 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.94, map: TEX.facade, bumpMap: BUMP.facade, bumpScale: 0.35 }),
  roof: new THREE.MeshStandardMaterial({ color: 0xa8512f, roughness: 0.92, map: TEX.roof, bumpMap: BUMP.roof, bumpScale: 1.1 }),
  roofDark: new THREE.MeshStandardMaterial({ color: 0x83402a, roughness: 0.93, map: TEX.roof, bumpMap: BUMP.roof, bumpScale: 1.1 }),
  asphalt: new THREE.MeshStandardMaterial({ color: 0x42454c, roughness: 0.94, map: TEX.asphalt, bumpMap: BUMP.asphalt, bumpScale: 0.55 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0xbfb8a8, roughness: 0.98, map: TEX.sidewalk, bumpMap: BUMP.sidewalk, bumpScale: 0.7 }),
  plazaPaving: new THREE.MeshStandardMaterial({ color: 0xd2bd96, roughness: 1, map: TEX.paving }),
  sand: new THREE.MeshStandardMaterial({ color: 0xdcc493, roughness: 1, map: TEX.dirt }),
  dirtRoad: new THREE.MeshStandardMaterial({ color: 0xa8895e, roughness: 1, map: TEX.dirt }),
  water: new THREE.MeshPhysicalMaterial({ color: 0x2e7fa8, roughness: 0.06, metalness: 0.1, clearcoat: 0.65, envMapIntensity: 1.5, transparent: true, opacity: 0.88, bumpMap: TEX.waterBump, bumpScale: 0.6 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1, map: TEX.dirt }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4d7c3a, roughness: 1, flatShading: true }),
  pine: new THREE.MeshStandardMaterial({ color: 0x2f5d3a, roughness: 1, flatShading: true }),
  olive: new THREE.MeshStandardMaterial({ color: 0x7d9070, roughness: 1, flatShading: true }),
  peachLeaf: new THREE.MeshStandardMaterial({ color: 0x5d9440, roughness: 1, flatShading: true }),
  lampHead: new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc37a, emissiveIntensity: 0 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x555c66, roughness: 0.45, metalness: 0.7 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x1d2f42, roughness: 0.05, metalness: 0.25, clearcoat: 1, envMapIntensity: 1.6 }),
};
// Fachadas con textura compartida por color (pocos materiales, muchos edificios)
const facadeMats = new Map();
function facadeMat(color, brick = false) {
  const k = color + (brick ? '/b' : '/f');
  if (!facadeMats.has(k))
    facadeMats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: brick ? TEX.brick : TEX.facade, bumpMap: brick ? BUMP.brick : BUMP.facade, bumpScale: brick ? 0.8 : 0.35 }));
  return facadeMats.get(k);
}
// Material de suelo con repetición según el tamaño del tramo (asfalto, acera…)
function groundMat(base, rx, ry) {
  const m = base.clone();
  if (base.map) {
    m.map = base.map.clone();
    m.map.repeat.set(Math.max(1, rx), Math.max(1, ry));
    m.map.needsUpdate = true;
  }
  if (base.bumpMap) {
    m.bumpMap = base.bumpMap.clone();
    m.bumpMap.repeat.set(Math.max(1, rx), Math.max(1, ry));
    m.bumpMap.needsUpdate = true;
  }
  return m;
}
const matCache = new Map();
function mat(color, rough = 0.95) {
  const k = color + '/' + rough;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough }));
  return matCache.get(k);
}
function textTexture(lines, { w = 512, h = 160, bg = '#f5efe0', fg = '#33241a', font = 'bold 64px Georgia,serif', border = '#8a6a44' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(6, 6, w - 12, h - 12); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
  const ls = Array.isArray(lines) ? lines : [lines];
  ls.forEach((ln, i) => g.fillText(ln, w / 2, h * (i + 1) / (ls.length + 1) + 2, w - 36));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function sign(lines, w, h, opts) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: textTexture(lines, opts), roughness: 0.85, side: THREE.DoubleSide }));
}
function box(w, h, d, material, x = 0, y = 0, z = 0, cast = true, recv = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Esfera achatada / cápsula: la base de todo lo «no poligonal»
function blob(r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function capsule(r, len, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 5, 12), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Caja con esquinas redondeadas (extrusión con bisel), geometrías cacheadas
const roundedGeoCache = new Map();
function roundedBox(w, h, d, material, x = 0, y = 0, z = 0, r = 0.12) {
  const key = [w, h, d, r].map(v => v.toFixed(2)).join('/');
  if (!roundedGeoCache.has(key)) {
    const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
    const shape = new THREE.Shape(), hw = w / 2 - rr, hh = h / 2 - rr;
    shape.moveTo(-hw, -h / 2);
    shape.lineTo(hw, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
    shape.lineTo(w / 2, hh); shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
    shape.lineTo(-hw, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
    shape.lineTo(-w / 2, -hh); shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.02, d - rr * 2), bevelEnabled: true, bevelThickness: rr, bevelSize: rr * 0.92, bevelSegments: 2, curveSegments: 5 });
    geo.translate(0, 0, -d / 2 + rr);
    roundedGeoCache.set(key, geo);
  }
  const m = new THREE.Mesh(roundedGeoCache.get(key), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Perfil lateral extruido con bisel: carrocerías curvadas de vehículos.
// pts = [[z, y], …] del morro a la trasera; width = anchura total.
function profileBody(pts, width, material, bevel = 0.14) {
  const shape = new THREE.Shape();
  pts.forEach(([z, y], i) => i ? shape.lineTo(z, y) : shape.moveTo(z, y));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.1, width - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 3, curveSegments: 6 });
  geo.translate(0, 0, -width / 2 + bevel);
  geo.rotateY(-Math.PI / 2); // el eje X del perfil (largo) pasa a Z; el extrudido, a X
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function prismRoof(w, h, d, material) {
  const hw = w / 2, hd = d / 2;
  const v = new Float32Array([
    -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,
    hw, 0, hd, -hw, 0, hd, 0, h, hd,
    -hw, 0, hd, -hw, 0, -hd, 0, h, -hd, -hw, 0, hd, 0, h, -hd, 0, h, hd,
    hw, 0, -hd, hw, 0, hd, 0, h, hd, hw, 0, -hd, 0, h, hd, 0, h, -hd,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
  const uv = [];
  for (let i = 0; i < v.length / 3; i++) uv.push((v[i * 3] + hw) / Math.max(w, 1) * 3, (v[i * 3 + 2] + hd) / Math.max(d, 1) * 3);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ============================================================ CARTOGRAFÍA ===
// Recreación estilizada pero reconocible de Calanda: norte arriba (-Z),
// Plaza de España en el origen. Distancias comprimidas para jugar el término.
const WORLD = { minX: -560, maxX: 905, minZ: -765, maxZ: 560 };
const colliders = [];
function addCollider(x, z, hw, hd, rot = 0) { colliders.push({ x, z, hw, hd, rot, cos: Math.cos(-rot), sin: Math.sin(-rot) }); }

const ROADS = [
  [-560, 120, -300, 96, 11, 'road', 'N-211'], [-300, 96, -120, 78, 11, 'road', 'N-211'],
  [-120, 78, 60, 74, 11, 'road', 'N-420'], [60, 74, 240, 86, 11, 'road', 'N-420'],
  [240, 86, 420, 110, 11, 'road', 'N-420'], [420, 110, 560, 130, 11, 'road', 'N-420'],
  [-60, 74, -86, -140, 10, 'road', 'A-1407'], [-86, -140, -120, -330, 10, 'road', 'A-1407'],
  [-120, -330, -150, -460, 10, 'road', 'A-1407 · a Andorra'],
  // Andorra (Teruel), tercer pueblo al noroeste: la A-1407 sigue hasta su plaza
  [-150, -460, -225, -545, 10, 'road', 'A-1407 · a Andorra'],
  [-225, -545, -298, -600, 10, 'road', 'A-1407 · a Andorra'],
  [-298, -600, -330, -618, 9, 'road', 'Entrada a Andorra'],
  [-402, -620, -258, -620, 8, 'street', 'Plaza de Andorra'],
  [-330, -692, -330, -556, 8, 'street', 'Calle Mayor de Andorra'],
  [-398, -574, -262, -574, 7, 'street', 'Calle del Museo Minero'],
  [-398, -664, -262, -664, 7, 'street', 'Calle de la Natividad'],
  [-262, -620, -246, -672, 6, 'track', 'Camino de San Macario'],
  [-402, -620, -396, -655, 7, 'track', 'Camino de la central térmica'],
  [44, 58, 150, 58, 7, 'street', 'Calle Virgen del Campo'],
  [240, 86, 330, 210, 10, 'road', 'A-226'], [330, 210, 430, 360, 10, 'road', 'A-226'],
  [430, 360, 500, 520, 10, 'road', 'A-226'],
  [60, 74, 96, 220, 8, 'road', 'Camino del embalse'], [96, 220, 70, 380, 8, 'road', 'Camino del embalse'],
  [-86, -140, -240, -210, 7, 'track', 'Camino del Desierto'], [-240, -210, -380, -270, 7, 'track', 'Camino del Desierto'],
  [-190, -6, -46, -4, 8, 'street', 'Calle Mayor'], [46, -4, 180, 2, 8, 'street', 'Calle Mayor'],
  [-46, -4, -52, -120, 7, 'street', 'Calle de la Iglesia'], [-52, -120, -86, -140, 7, 'street', ''],
  [30, 18, 44, 74, 7, 'street', 'Calle Zaragoza'],
  [-110, -6, -116, 78, 7, 'street', 'Calle San Roque'],
  [110, 0, 118, 80, 7, 'street', 'Calle del Pilar'],
  [-190, -6, -210, 80, 7, 'street', 'Calle de la Hoya'],
  [-210, 80, -120, 78, 7, 'street', ''],
  [-160, -70, 90, -84, 7, 'street', 'Calle del Calvario'],
  [-160, -70, -190, -6, 7, 'street', ''],
  [90, -84, 110, 0, 7, 'street', ''],
  [-52, -120, 60, -128, 7, 'street', 'Calle Alta'],
  [60, -128, 118, -60, 7, 'street', ''],
  [180, 2, 240, 86, 7, 'street', 'Avenida del Guadalope'],
  [240, 86, 330, 70, 9, 'bridge', 'Puente Nuevo'],
  [330, 70, 430, 40, 7, 'track', 'Camino de la huerta'],
  [118, 80, 180, 150, 7, 'track', 'Camino de la huerta'],
  [-116, 78, -180, 170, 7, 'track', 'Camino de los olivos'],
  [342, 365, 410, 359, 10, 'road', 'Acceso a La Calandina'],
  [410, 359, 438, 374, 9, 'road', 'A-226'],
  // Alcañiz, pueblo vecino al noreste: la N-420 sigue hasta su plaza
  [560, 130, 655, 82, 11, 'road', 'N-420 · a Alcañiz'],
  [655, 82, 722, 14, 11, 'road', 'N-420 · a Alcañiz'],
  [722, 14, 768, -10, 10, 'road', 'Entrada a Alcañiz'],
  [768, -10, 838, -10, 8, 'street', 'Plaza de Alcañiz'],
  [800, -78, 800, 58, 8, 'street', 'Calle Mayor de Alcañiz'],
  [752, -58, 858, -58, 7, 'street', 'Calle de la Colegiata'],
  [752, 42, 858, 42, 7, 'street', 'Calle de los Kebabs'],
];
const roadNameAt = (x, z) => {
  let best = '', bd = 14;
  for (const r of ROADS) {
    const dx = r[2] - r[0], dz = r[3] - r[1], L2 = dx * dx + dz * dz;
    const t = clamp(((x - r[0]) * dx + (z - r[1]) * dz) / L2, 0, 1);
    const d = dist2d(x, z, r[0] + dx * t, r[1] + dz * t);
    if (d < bd && r[6]) { bd = d; best = r[6]; }
  }
  return best;
};
const ZONES = [
  [96, 50, 46, 'Calle Virgen del Campo'],
  [-330, -620, 96, 'Andorra · pueblo minero ⛏️'],
  [-440, -668, 72, 'Central Térmica de Andorra'],
  [-246, -678, 52, 'Ermita de San Macario'],
  [800, -10, 92, 'Alcañiz · capital de los kebabs 🥙'],
  [255, 365, 98, 'La Calandina · complejo agroindustrial'],
  [0, 6, 52, 'Plaza de España'], [-120, -4, 70, 'Calle Mayor'], [70, -2, 60, 'Calle Mayor'],
  [150, -50, 70, 'Templo del Pilar'], [-150, 30, 60, 'Plaza de la Hoya'],
  [-116, 40, 45, 'Arco de San Roque'], [40, 45, 45, 'Calle Zaragoza'],
  [-40, -95, 65, 'Barrio Alto'], [0, -60, 70, 'Casco histórico'],
  [-215, -120, 95, 'Monte Calvario'], [300, 150, 130, 'Huerta del Guadalope'],
  [380, 20, 110, 'Huerta del Guadalope'], [-260, 220, 140, 'Olivares'],
  [210, 240, 90, 'Los Arcos'], [285, 78, 55, 'Puente Nuevo'],
  [40, 430, 150, 'Embalse de Calanda'], [-390, -285, 150, 'Desierto de Calanda'],
  [-150, -430, 100, 'A-1407 · a Andorra'], [-240, -560, 80, 'A-1407 · a Andorra'], [400, 320, 110, 'A-226 · a Mas de las Matas'],
  [-380, 105, 110, 'N-211'], [420, 115, 110, 'N-420 · a Alcañiz'],
  [150, 130, 70, 'Cooperativa del melocotón'], [-150, 168, 70, 'Almazara · aceite del Bajo Aragón'], [-60, 130, 80, 'Salida de Andorra'],
];
const POIS = [
  { x: 0, z: -26, r: 30, name: 'Ayuntamiento de Calanda', desc: 'Casa consistorial renacentista de piedra, con su lonja de arcos sobre la Plaza de España, corazón del pueblo.' },
  { x: 34, z: -30, r: 30, name: 'Iglesia de Nuestra Señora de la Esperanza', desc: 'Templo barroco sin torre: se remata con una espadaña. Su plaza es el escenario de la Rompida de la Hora.' },
  { x: -38, z: -22, r: 26, name: 'Casa Buñuel', desc: 'Aquí nació en 1900 Luis Buñuel, uno de los cineastas más influyentes del siglo XX. Los tambores de su pueblo suenan en varias de sus películas.' },
  { x: -84, z: -22, r: 28, name: 'Centro Buñuel Calanda (CBC)', desc: 'En la Casa Fortón-Cascajares, calle Mayor 48: museo y espacio dedicado a la obra de Luis Buñuel, con su famoso ojo de «Un perro andaluz» (1929).' },
  { x: 158, z: -78, r: 42, name: 'Templo del Pilar', desc: 'Levantado en memoria de Miguel Pellicer, el «cojo de Calanda», a quien la tradición atribuye el milagro del Pilar de 1640: recuperó la pierna amputada.' },
  { x: 132, z: -46, r: 30, name: 'Museo Miguel Pellicer', desc: 'Cuenta la historia de Pellicer y del milagro de 1640, uno de los relatos más conocidos de Aragón.' },
  { x: 182, z: -112, r: 46, name: 'Restos del castillo calatravo', desc: 'Calanda fue encomienda de la Orden de Calatrava. Del castillo que dominaba el Guadalope quedan lienzos y torres sobre el cerro.' },
  { x: -152, z: 34, r: 34, name: 'Plaza de la Hoya · Casa Allanegui', desc: 'Plaza recogida del casco con la Casa Allanegui, antigua casa del Conde de Sástago.' },
  { x: 52, z: 40, r: 26, name: 'La Nevera', desc: 'Pozo de nieve de la calle Zaragoza: aquí se guardaba el hielo recogido en invierno para conservar alimentos y refrescar el verano.' },
  { x: -116, z: 38, r: 28, name: 'Arco de San Roque', desc: 'Arco de entrada al casco histórico, dedicado a San Roque, protector frente a las epidemias.' },
  { x: -66, z: -108, r: 34, name: 'Casa de Cultura', desc: 'Antiguo convento de Capuchinos, hoy biblioteca y espacio cultural del pueblo.' },
  { x: 196, z: 44, r: 44, name: 'Plaza de toros', desc: 'Coso calandino, escenario de las fiestas del Pilar (12 de octubre) y de los festejos populares.' },
  { x: -222, z: -128, r: 70, name: 'Monte Calvario', desc: 'Cerro con ermita y vía crucis; mirador sobre el pueblo, la huerta y el Guadalope.' },
  { x: 212, z: 238, r: 60, name: 'Acueducto de Los Arcos', desc: 'Acueducto que salva el barranco para llevar el agua de riego a la huerta. Ingeniería al servicio del melocotón.' },
  { x: 288, z: 78, r: 44, name: 'Puente Nuevo', desc: 'Cruza el río Guadalope hacia la huerta de melocotoneros, la gran riqueza agrícola de Calanda.' },
  { x: 150, z: 128, r: 46, name: 'Cooperativa del melocotón', desc: 'El melocotón tardío de Calanda tiene denominación de origen: se embolsa en el árbol y madura hasta bien entrado el otoño.' },
  { x: 30, z: 418, r: 90, name: 'Embalse de Calanda', desc: 'Aguas del Guadalope entre las sierras de Peñas Blancas y la Ginebrosa: regadío, pesca y atardeceres.' },
  { x: -392, z: -288, r: 80, name: 'Desierto de Calanda', desc: 'Pinar y convento carmelita al noroeste del término: silencio, pinos y romero a un paseo del pueblo.' },
  { x: -150, z: 168, r: 44, name: 'Almazara · Aceite del Bajo Aragón', desc: 'El aceite de oliva virgen extra del Bajo Aragón tiene denominación de origen: empeltre y arbequina de los olivares que rodean Calanda, molidos en la almazara.' },
  { x: -196, z: -96, r: 40, name: 'Memoria de 1938', desc: 'Calanda sufrió la Guerra Civil en el frente de Aragón; la ofensiva de 1938 dejó huellas profundas. Este rincón invita a recordar con respeto.' },
  { x: 255, z: 365, r: 88, name: 'La Calandina', desc: 'Mega complejo agroindustrial de la cooperativa: naves enormes, muelles, báscula, cámaras frigoríficas, la línea de calibrado y la enorme TORBA. Manda Don Manolito, encargado supremo: para trabajar aquí hay que pedirle permiso con respeto.' },
  { x: 226, z: 380, r: 36, name: 'La TORBA', desc: 'La tolva enorme de La Calandina, con su rótulo gigante: recibe las cajas de melocotones y los deja caer rodando hacia la línea de calibrado. No se toca sin permiso de Don Manolito.' },
  { x: 250, z: 380, r: 30, name: 'VULCAPALOTS · Don Juanito 🦸', desc: 'La máquina que vuelca las cajas de melocotones sobre la cinta, justo antes de la calibradora. La vigila Don Juanito, encargado del melocotón, vestido de superhéroe. Para usarla, permiso de Don Manolito.' },
  { x: 176, z: 366, r: 30, name: 'Laboratorio · El Cristalero 🔬', desc: 'El laboratorio de La Calandina: vasos de precipitados, matraces burbujeantes y cristales minerales de colores en vitrinas. El Cristalero mezcla química de laboratorio escolar y te enseña a cristalizar sales. Para trabajar dentro, permiso de Don Manolito.' },
  { x: 96, z: 48, r: 34, name: 'Tu casa 🏠', desc: 'Tu casa en la calle Virgen del Campo de Calanda: entra, duerme para guardar partida y deja el coche en el garaje, que queda guardado entre sesiones.' },
  { x: -330, z: -620, r: 88, name: 'Andorra (Teruel) ⛏️', desc: 'Pueblo minero del Bajo Aragón, de la Ruta del Tambor y el Bombo: iglesia de la Natividad, Museo Minero MWINAS y la memoria del carbón. Y no, no es el país de los Pirineos.' },
  { x: -330, z: -666, r: 40, name: 'Iglesia de la Natividad', desc: 'Iglesia parroquial de Andorra, dedicada a la Natividad de Nuestra Señora, presidiendo la plaza con su torre.' },
  { x: -272, z: -574, r: 42, name: 'Museo Minero MWINAS', desc: 'El museo que guarda la memoria minera de Andorra: vagonetas, castillete y la historia de generaciones de mineros del carbón. Pulsa Acción en la puerta para la visita guiada.' },
  { x: -440, z: -668, r: 85, name: 'Central Térmica de Andorra', desc: 'Nave de turbinas visitable, torres de refrigeración, parque de carbón con cintas y la chimenea icónica de Endesa. Demolida en la realidad en 2022; aquí sigue en pie, como en la memoria de Andorra.' },
  { x: -246, z: -678, r: 46, name: 'Ermita de San Macario', desc: 'Ermita en alto sobre Andorra, mirador del pueblo, la chimenea y los olivares.' },
  { x: 800, z: -10, r: 78, name: 'Alcañiz 🥙', desc: 'Pueblo vecino, pequeño en esta recreación pero con lo importante: colegiata, castillo calatravo en alto y nada menos que 3 kebabs alrededor de la plaza. Entra y mira el rollo de carne girando.' },
];
// La Calandina: mega complejo agroindustrial al sureste, junto a la A-226
const CALANDINA = { cx: 255, cz: 365, minX: 166, maxX: 344, minZ: 306, maxZ: 424,
  gate: { x: 338, z: 365 }, scale: { x: 326, z: 365 }, office: { x: 316, z: 344 },
  dock: { x: 222, z: 365 }, line: { x: 258, z: 392 }, load: { x: 305, z: 376 },
  pallet: { x: 210, z: 374 }, lab: { x: 176, z: 366, door: { x: 188, z: 366 }, bench: { x: 171, z: 370 } }, manolito: { x: 326, z: 359 }, // frente al spawnpoint de la etiqueta (330,365), junto a la báscula y fuera del vial
  torba: { x: 226, z: 380, ix: 226, iz: 389 }, vulca: { x: 250, z: 380, ix: 250, iz: 390 }, juanito: { x: 241, z: 390 } };
const inCalandina = (x, z, m = 0) => x > CALANDINA.minX - m && x < CALANDINA.maxX + m && z > CALANDINA.minZ - m && z < CALANDINA.maxZ + m;
// Alcañiz: pueblo vecino pequeño al noreste, famoso aquí por sus 3 kebabs
const ALCANIZ = { cx: 800, cz: -10, plaza: { x: 800, z: -6 } };
// Andorra (Teruel): tercer pueblo, minero, al noroeste por la A-1407
const ANDORRA = { cx: -330, cz: -620, plaza: { x: -330, z: -614 },
  minX: -420, maxX: -238, minZ: -700, maxZ: -540,
  museum: { x: -272, z: -574, door: { x: -272, z: -560 } },
  chimney: { x: -452, z: -700 }, ermita: { x: -246, z: -678 } };
const ANDORRA_SPOTS = [[-330, -608], [-352, -620], [-308, -620], [-330, -592], [-300, -574], [-360, -574], [-330, -646]];
const kebabs = []; // locales visitables con rollo de carne girando (se rellenan al construir)
function groundHeight(x, z) {
  let h = 0;
  const hill = (cx, cz, r, hh) => { const d = dist2d(x, z, cx, cz); if (d < r) h = Math.max(h, hh * (0.5 + 0.5 * Math.cos(Math.PI * d / r))); };
  hill(-222, -128, 120, 17);
  hill(168, -92, 105, 13);
  hill(-420, 330, 190, 26); hill(430, 430, 210, 30); hill(-90, 520, 240, 22);
  hill(500, -260, 200, 20); hill(-500, -80, 180, 16);
  if (x > 238 && x < 332 && Math.abs(z - (86 - (x - 240) * 0.174)) < 7) h = Math.max(h, 3.2);
  // Andorra: casco nivelado para que plaza y calles queden planas
  if (x > ANDORRA.minX - 42 && x < ANDORRA.maxX + 42 && z > ANDORRA.minZ - 42 && z < ANDORRA.maxZ + 42) {
    const dx = Math.max(ANDORRA.minX - x, 0, x - ANDORRA.maxX);
    const dz = Math.max(ANDORRA.minZ - z, 0, z - ANDORRA.maxZ);
    const d = Math.hypot(dx, dz), t = clamp(d / 42, 0, 1);
    h *= t * t * (3 - 2 * t);
  }
  hill(ANDORRA.ermita.x, ANDORRA.ermita.z, 46, 9); // cerro de San Macario, sobre el casco
  // Explanada de la central térmica de Andorra, nivelada
  if (x > -492 && x < -392 && z > -728 && z < -628) {
    const dx = Math.max(-484 - x, 0, x + 398), dz = Math.max(-720 - z, 0, z + 636);
    const d = Math.hypot(dx, dz), t = clamp(d / 26, 0, 1);
    h *= t * t * (3 - 2 * t);
  }
  // Explanada industrial de La Calandina: terreno nivelado con transición suave
  if (inCalandina(x, z, 46)) {
    const dx = Math.max(CALANDINA.minX - x, 0, x - CALANDINA.maxX);
    const dz = Math.max(CALANDINA.minZ - z, 0, z - CALANDINA.maxZ);
    const d = Math.hypot(dx, dz), t = clamp(d / 46, 0, 1);
    h *= t * t * (3 - 2 * t);
  }
  return h;
}

// ============================================================ CONSTRUCCIÓN ==
const instanced = { window: [], windowFrame: [], balcony: [], trunk: [], canopy: [], pine: [], olive: [], peach: [], lampPole: [], lampHead: [], bench: [], bin: [], cone: [], dash: [], lampGlow: [] };
function pushInst(kind, x, y, z, rotY = 0, sx = 1, sy = 1, sz = 1) { instanced[kind].push({ x, y, z, rotY, sx, sy, sz }); }
function buildInstanced(kind, geo, material, cast = false) {
  const list = instanced[kind]; if (!list.length) return;
  const im = new THREE.InstancedMesh(geo, material, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((it, i) => {
    e.set(0, it.rotY, 0); q.setFromEuler(e); v.set(it.x, it.y, it.z); s.set(it.sx, it.sy, it.sz);
    m4.compose(v, q, s); im.setMatrixAt(i, m4);
  });
  im.castShadow = cast; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true;
  scene.add(im);
}
{
  const geo = new THREE.PlaneGeometry(1950, 1780, 110, 104);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const cDry = new THREE.Color(0xb59a68), cGreen = new THREE.Color(0x7d9a52),
        cHuerta = new THREE.Color(0x5f8f42), cRock = new THREE.Color(0x9a8468), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i) - 70;
    pos.setZ(i, z);
    const h = groundHeight(x, z);
    pos.setY(i, h - 0.08);
    tmp.copy(cDry);
    if (x > 190 && x < 620 && z > -40 && z < 320) tmp.lerp(cHuerta, 0.75);
    if (x < -160 && z > 90) tmp.lerp(cGreen, 0.45);
    if (x < -240 && z < -140) tmp.lerp(cGreen, 0.6);
    if (x > -520 && x < -180 && z < -500) tmp.lerp(new THREE.Color(0x8a7a5e), 0.55); // tierra minera de Andorra
    if (x > -470 && x < -190 && z > -730 && z < -510) tmp.lerp(cGreen, 0.28); // olivares andorranos
    if (h > 9) tmp.lerp(cRock, clamp((h - 9) / 18, 0, 0.85));
    const n = 0.94 + srand() * 0.12;
    colors.push(tmp.r * n, tmp.g * n, tmp.b * n);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: TEX.grass }));
  ground.receiveShadow = true;
  scene.add(ground);
}
for (let i = 0; i < 26; i++) {
  const x = srange(250, 500), z = srange(-30, 300), w = srange(34, 70), d = srange(26, 54);
  const p = box(w, 0.14, d, groundMat(new THREE.MeshStandardMaterial({ color: pick([0x679a44, 0x74a84c, 0x598a3c, 0x86b356]), roughness: 1, map: TEX.grass }), w / 7, d / 7), x, 0.02, z, false);
  p.rotation.y = srange(-0.06, 0.06); scene.add(p);
}
{
  const plaza = box(96, 0.18, 62, groundMat(MAT.plazaPaving, 18, 12), 0, 0.05, 4, false); scene.add(plaza);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8, 0.5, 26), MAT.stone);
  ring.position.set(0, 0.3, 10); ring.receiveShadow = true; scene.add(ring);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.25, 26), MAT.water);
  water.position.set(0, 0.55, 10); scene.add(water);
  scene.add(cyl(0.5, 0.8, 2.6, MAT.stone, 0, 1.6, 10));
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), MAT.stone);
  top.position.set(0, 3.3, 10); top.castShadow = true; scene.add(top);
  addCollider(0, 10, 8, 8);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pushInst('bench', Math.cos(a) * 13, 0.45, 10 + Math.sin(a) * 13, -a + Math.PI / 2); }
}
const waterMeshes = [];
function river(points, width) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, z1] = points[i], [x2, z2] = points[i + 1];
    const len = dist2d(x1, z1, x2, z2), ang = Math.atan2(x2 - x1, z2 - z1);
    const seg = box(width, 0.3, len + width * 0.6, MAT.water, (x1 + x2) / 2, 0.12, (z1 + z2) / 2, false);
    seg.rotation.y = ang; scene.add(seg); waterMeshes.push(seg);
    const bank = box(width + 7, 0.12, len + width * 0.6, mat(0x8fae62), (x1 + x2) / 2, 0.0, (z1 + z2) / 2, false);
    bank.rotation.y = ang; scene.add(bank);
  }
}
river([[300, -460], [292, -300], [300, -140], [288, 0], [292, 78], [262, 180], [215, 265], [150, 350], [70, 420]], 17);
river([[-560, -40], [-420, 6], [-300, 34], [-180, 58], [-60, 66], [80, 70], [200, 76], [292, 78]], 11);
{
  const embalse = new THREE.Mesh(new THREE.CircleGeometry(118, 36), MAT.water);
  embalse.rotation.x = -Math.PI / 2; embalse.position.set(28, 0.35, 452); embalse.scale.set(1.25, 0.82, 1);
  scene.add(embalse); waterMeshes.push(embalse);
  const dam = box(150, 7, 10, MAT.stoneDark, 28, 3, 362); dam.rotation.y = 0.08; scene.add(dam);
  addCollider(28, 362, 76, 6, 0.08);
}
{
  for (const [x1, z1, x2, z2, w, type] of ROADS) {
    const len = dist2d(x1, z1, x2, z2), ang = Math.atan2(x2 - x1, z2 - z1);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const yBase = type === 'bridge' ? 3.05 : 0.06;
    if (type === 'street' || type === 'road') {
      const sw = box(w + 4.6, 0.16, len + w * 0.5, groundMat(MAT.sidewalk, (w + 4.6) / 3.2, len / 3.2), mx, yBase, mz, false);
      sw.rotation.y = ang; scene.add(sw);
      for (const sd of [-1, 1]) { // bordillos
        const curb = box(0.32, 0.24, len + w * 0.5, MAT.stoneDark,
          mx + Math.cos(ang) * sd * (w / 2 + 0.16), yBase + 0.1, mz - Math.sin(ang) * sd * (w / 2 + 0.16), false);
        curb.rotation.y = ang; scene.add(curb);
      }
    }
    const road = box(w, type === 'bridge' ? 0.5 : 0.14, len + w * 0.55,
      type === 'track' ? groundMat(MAT.dirtRoad, w / 4, len / 4) : groundMat(MAT.asphalt, w / 3.6, len / 3.6), mx, yBase + 0.06, mz, false);
    road.rotation.y = ang; scene.add(road);
    if (type === 'bridge') {
      for (const s of [-1, 1]) {
        const rail = box(0.35, 1.05, len, MAT.metal, mx + Math.cos(ang) * s * (w / 2 - 0.3), yBase + 0.8, mz - Math.sin(ang) * s * (w / 2 - 0.3));
        rail.rotation.y = ang; scene.add(rail);
      }
      for (let i = 1; i < 4; i++) scene.add(cyl(1.6, 2.1, 3.4, MAT.stoneDark, lerp(x1, x2, i / 4), 1.2, lerp(z1, z2, i / 4)));
    }
    if (type !== 'track') {
      const n = Math.floor(len / 9);
      for (let i = 1; i < n; i++) { const t = i / n; pushInst('dash', lerp(x1, x2, t), yBase + 0.16, lerp(z1, z2, t), ang); }
    }
    if ((type === 'street' || type === 'road') && Math.abs(mx) < 300 && Math.abs(mz) < 220) {
      const n = Math.floor(len / 34);
      for (let i = 0; i <= n; i++) {
        const t = n ? i / n : 0.5, s = i % 2 ? 1 : -1;
        const lx = lerp(x1, x2, t) + Math.cos(ang) * s * (w / 2 + 1.6);
        const lz = lerp(z1, z2, t) - Math.sin(ang) * s * (w / 2 + 1.6);
        if (dist2d(lx, lz, 0, 10) < 12) continue;
        pushInst('lampPole', lx, 2.6, lz); pushInst('lampHead', lx, 5.3, lz); pushInst('lampGlow', lx, 5.3, lz);
      }
    }
  }
  const zebra = (x, z, rot) => {
    for (let i = -2; i <= 2; i++) {
      const s = box(0.75, 0.05, 3.6, MAT.white, x + Math.cos(rot) * i * 1.5, 0.2, z - Math.sin(rot) * i * 1.5, false);
      s.rotation.y = rot; scene.add(s);
    }
  };
  zebra(-52, 14, 0); zebra(52, 14, 0); zebra(-116, 62, Math.PI / 2); zebra(44, 58, 0); zebra(118, 64, 0); zebra(-160, -72, Math.PI / 2);
}

// --- Edificio genérico del casco -------------------------------------------
const FACADE_COLORS = [0xe8dcc4, 0xdfc9a8, 0xd9b48f, 0xcfa07e, 0xe6d3b3, 0xd8c3a5, 0xc9a689, 0xf0e6d2, 0xb98a68];
function building(x, z, w, d, h, rot = 0, opts = {}) {
  const g = new THREE.Group();
  const color = opts.color || pick(FACADE_COLORS);
  g.add(box(w, h, d, opts.material || facadeMat(color, opts.brick ?? srand() < 0.18), 0, h / 2, 0));
  if (opts.flat) g.add(box(w + 0.5, 0.4, d + 0.5, MAT.roofDark, 0, h + 0.2, 0));
  else {
    const r = prismRoof(w + 0.7, clamp(Math.min(w, d) * 0.34, 1.4, 3.4), d + 0.7, opts.roofMat || (srand() < 0.5 ? MAT.roof : MAT.roofDark));
    r.position.y = h; if (w < d) r.rotation.y = Math.PI / 2; g.add(r);
  }
  g.add(box(w + 0.24, 0.9, d + 0.24, MAT.stoneDark, 0, 0.45, 0, false));
  g.add(box(w + 0.3, 0.32, d + 0.3, MAT.white, 0, h - 0.15, 0, false));
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const baseY = (opts.onHill ? groundHeight(x, z) - 0.4 : 0);
  const toWorld = (lx, ly, lz) => [x + lx * cos + lz * sin, ly + baseY, z - lx * sin + lz * cos];
  g.add(roundedBox(1.7, 2.85, 0.16, MAT.white, opts.doorX || 0, 1.42, d / 2 + 0.04, 0.07));
  g.add(roundedBox(1.45, 2.6, 0.2, MAT.door, opts.doorX || 0, 1.3, d / 2 + 0.07, 0.06));
  g.add(blob(0.07, mat(0xc9a86a, 0.35), (opts.doorX || 0) + 0.48, 1.32, d / 2 + 0.2)); // pomo
  const floors = Math.max(1, Math.floor(h / 3));
  const cols = Math.max(1, Math.floor(w / 3.1));
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const lx = cols === 1 ? 0 : -w / 2 + (c + 0.5) * (w / cols);
    const ly = 2.1 + f * 2.9; if (ly > h - 0.8) continue;
    if (f === 0 && Math.abs(lx - (opts.doorX || 0)) < 1.4) continue;
    const [wx, wy, wz] = toWorld(lx, ly, d / 2 + 0.07);
    pushInst('window', wx, wy, wz, rot);
    const [fx, fy, fz] = toWorld(lx, ly, d / 2 + 0.035);
    pushInst('windowFrame', fx, fy, fz, rot);
    if (f > 0 && srand() < 0.55) { const [bx, by, bz] = toWorld(lx, ly - 1.05, d / 2 + 0.55); pushInst('balcony', bx, by, bz, rot); }
    if (w > 13 && srand() < 0.7) { const lz2 = srange(-d / 3, d / 3);
      const [sx2, sy2, sz2] = toWorld(w / 2 + 0.07, ly, lz2); pushInst('window', sx2, sy2, sz2, rot + Math.PI / 2);
      const [gx, gy, gz] = toWorld(w / 2 + 0.035, ly, lz2); pushInst('windowFrame', gx, gy, gz, rot + Math.PI / 2); }
  }
  if (opts.awning) {
    const aw = box(w * 0.8, 0.12, 2.1, awningMat(opts.awning), 0, 3.05, d / 2 + 1.0);
    aw.rotation.x = 0.32; g.add(aw);
    g.add(box(w * 0.72, 2.3, 0.16, MAT.window, 0, 1.35, d / 2 + 0.06, false));
  }
  if (opts.sign) { const s = sign(opts.sign, Math.min(w * 0.85, 11), 1.5, opts.signOpts); s.position.set(0, h - 1.1, d / 2 + 0.14); g.add(s); }
  g.position.set(x, baseY, z);
  g.rotation.y = rot;
  scene.add(g);
  if (!opts.noCollider) addCollider(x, z, w / 2 + 0.25, d / 2 + 0.25, rot);
  return g;
}
const awningMats = new Map();
function awningMat(color) {
  if (!awningMats.has(color)) {
    const hex = '#' + color.toString(16).padStart(6, '0');
    const tex = canvasTex((g, w, h) => {
      for (let x = 0; x < w; x += 64) { g.fillStyle = hex; g.fillRect(x, 0, 32, h); g.fillStyle = '#f6f1e2'; g.fillRect(x + 32, 0, 32, h); }
      speckle(g, w, h, 160, ['#00000022', '#ffffff'], 0.06, 2);
    }, 256, 128, 3, 1);
    awningMats.set(color, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  }
  return awningMats.get(color);
}
function streetRow(x1, z1, x2, z2, side, gap = 0) {
  const len = dist2d(x1, z1, x2, z2), ang = Math.atan2(x2 - x1, z2 - z1);
  let t = gap;
  while (t < len - 6) {
    const w = srange(8, 15), d = srange(8, 12), h = srange(6, 13.5);
    const cx = lerp(x1, x2, (t + w / 2) / len) + Math.cos(ang) * side * (d / 2 + 6.4);
    const cz = lerp(z1, z2, (t + w / 2) / len) - Math.sin(ang) * side * (d / 2 + 6.4);
    if (dist2d(cx, cz, 0, 4) > 58)
      building(cx, cz, w, d, h, ang + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
        { awning: srand() < 0.22 ? pick([0xb23a48, 0x2a7f62, 0xe9c46a, 0x457b9d]) : null });
    t += w + srange(0.4, 2.4);
  }
}
streetRow(-190, -6, -52, -5, -1); streetRow(-190, -6, -52, -5, 1, 14);
streetRow(52, -4, 180, 2, -1); streetRow(52, -4, 180, 2, 1, 10);
streetRow(-52, -110, -46, -16, -1); streetRow(-52, -110, -46, -16, 1);
streetRow(-160, -70, 90, -84, -1); streetRow(-160, -70, 90, -84, 1, 30);
streetRow(-116, 8, -116, 70, -1); streetRow(-116, 8, -116, 70, 1);
streetRow(36, 26, 44, 66, 1); streetRow(112, 10, 118, 72, -1);
streetRow(-204, 6, -210, 72, 1); streetRow(-52, -120, 56, -128, -1);
streetRow(-60, 84, 40, 80, 1, 8); streetRow(-60, 84, 40, 80, -1, 20);
for (let i = 0; i < 46; i++) {
  const x = srange(-205, 165), z = pick([srange(-118, -92), srange(-58, -34), srange(22, 58)]);
  if (dist2d(x, z, 0, 4) < 62) continue;
  let nearRoad = false;
  for (const r of ROADS) {
    const dx = r[2] - r[0], dz = r[3] - r[1], L2 = dx * dx + dz * dz;
    const tt = clamp(((x - r[0]) * dx + (z - r[1]) * dz) / L2, 0, 1);
    if (dist2d(x, z, r[0] + dx * tt, r[1] + dz * tt) < 13) { nearRoad = true; break; }
  }
  if (nearRoad) continue;
  building(x, z, srange(8, 14), srange(8, 12), srange(6, 12), pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]) + srange(-0.05, 0.05));
}


// --- Interiores visitables --------------------------------------------------
// Casco hueco con puerta abierta: paredes con colisión y hueco de puerta,
// suelo y tejado que se oculta al entrar (casa de muñecas, como los kebabs).
const interiors = [];
function interiorShell(name, cx, cz, rot, W, D, H, wallMaterial, opts = {}) {
  const g = new THREE.Group();
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const doorW = opts.doorW || 3.2, doorX = opts.doorX || 0, T = 0.45;
  const toWorld = (lx, lz) => [cx + lx * cos + lz * sin, cz - lx * sin + lz * cos];
  function wall(lx, lz, w, d, h, material = wallMaterial, y = null, collide = true) {
    const m = box(w, h, d, material, lx, y === null ? h / 2 : y, lz);
    g.add(m);
    if (collide) { const [wx, wz] = toWorld(lx, lz); addCollider(wx, wz, w / 2, d / 2, rot); }
    return m;
  }
  g.add(box(W, 0.18, D, opts.floorMat || mat(opts.floor || 0xcbb894), 0, 0.09, 0, false)); // suelo
  wall(0, -D / 2, W, T, H);                       // fondo
  wall(-W / 2, 0, T, D, H); wall(W / 2, 0, T, D, H); // laterales
  const leftW = (doorX - doorW / 2) + W / 2, rightW = W / 2 - (doorX + doorW / 2);
  if (leftW > 0.2) wall(-W / 2 + leftW / 2, D / 2, leftW, T, H);
  if (rightW > 0.2) wall(W / 2 - rightW / 2, D / 2, rightW, T, H);
  wall(doorX, D / 2, doorW, T, H - 3.4, wallMaterial, 3.4 + (H - 3.4) / 2, false); // dintel
  const openDoor = box(doorW * 0.48, 3.3, 0.12, mat(0x5a3a22), doorX - doorW / 2 + 0.35, 1.65, D / 2 - 0.8, false);
  openDoor.rotation.y = 0.95; g.add(openDoor); // puerta abierta de par en par
  g.add(box(W + 0.3, 0.5, D + 0.3, MAT.stoneDark, 0, 0.25, 0, false)); // zócalo
  const roofGroup = new THREE.Group();
  if (opts.flat) roofGroup.add(box(W + 0.8, 0.45, D + 0.8, MAT.roofDark, 0, H + 0.22, 0));
  else {
    const r = prismRoof(W + 0.8, opts.roofH || clamp(Math.min(W, D) * 0.34, 1.6, 4.2), D + 0.8, opts.roofMat || MAT.roof);
    if (W < D) r.rotation.y = Math.PI / 2;
    r.position.y = H; roofGroup.add(r);
  }
  g.add(roofGroup);
  if (opts.sign) {
    const sg = sign(opts.sign, Math.min(W * 0.92, 26), 2.6, opts.signOpts || {});
    sg.position.set(0, H - 1.7, D / 2 + 0.35); g.add(sg);
  }
  g.position.set(cx, opts.baseY || 0, cz); g.rotation.y = rot;
  scene.add(g);
  const interior = { name, cx, cz, rot, W, D, H, group: g, roofGroup, wasInside: false,
    toLocal: (x, z) => { const dx = x - cx, dz = z - cz;
      return [dx * cos - dz * sin, dx * sin + dz * cos]; },
    doorWorld: () => toWorld(doorX, D / 2) };
  interior.inside = (x, z, m = 0) => { const [lx, lz] = interior.toLocal(x, z);
    return Math.abs(lx) < W / 2 + m && Math.abs(lz) < D / 2 + m; };
  interiors.push(interior);
  return interior;
}
const interiorAt = (x, z, m = 0) => interiors.find(i => i.inside(x, z, m)) || null;

// --- Monumentos y edificios singulares ------------------------------------
// Ayuntamiento renacentista con lonja de arcos
{
  const g = new THREE.Group();
  g.add(box(34, 11, 13, mat(0xdcc7a2), 0, 5.5, 0));
  const r = prismRoof(35, 3.6, 14, MAT.roof); r.position.y = 11; g.add(r);
  for (let i = 0; i < 7; i++) {
    const x = -14.4 + i * 4.8;
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 16, 1, false, 0, Math.PI), MAT.stoneDark);
    arch.rotation.set(Math.PI / 2, 0, Math.PI / 2); arch.position.set(x, 3.6, 6.6); g.add(arch);
    g.add(box(3.2, 3.6, 0.3, mat(0x4a3826), x, 1.8, 6.55, false));
    if (i < 6) g.add(cyl(0.42, 0.5, 4.4, MAT.stone, x + 2.4, 2.2, 6.7));
    pushInst('window', -6 + x, 8.2, -19.4, 0, 1.25, 1.5, 1);
  }
  g.add(box(30, 0.5, 1.6, MAT.stone, 0, 5.4, 7));
  const s = sign('AYUNTAMIENTO', 13, 1.7, { font: 'bold 72px Georgia,serif' }); s.position.set(0, 10, 6.75); g.add(s);
  g.add(box(4.4, 7, 4.4, mat(0xdcc7a2), 0, 14, 0));
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.35, 24), mat(0xf8f4e6));
  clock.position.set(0, 15.4, 2.26); g.add(clock);
  const hand = box(0.12, 1.05, 0.06, mat(0x222222), 0.25, 15.65, 2.32, false); hand.rotation.z = -0.7; g.add(hand);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.2, 4), MAT.roofDark);
  cap.position.y = 19.1; cap.rotation.y = Math.PI / 4; cap.castShadow = true; g.add(cap);
  g.add(cyl(0.06, 0.06, 5, MAT.metal, -9, 14.5, 4));
  g.add(box(2.6, 1.5, 0.06, mat(0xf2c230), -7.6, 16.2, 4, false));
  g.add(box(2.6, 0.5, 0.08, mat(0xc0392b), -7.6, 16.2, 4, false));
  g.position.set(-6, 0, -26); scene.add(g); addCollider(-6, -26, 17.5, 7);
}
// Iglesia de Nuestra Señora de la Esperanza: SIN torre, con espadaña
{
  const iglesia = interiorShell('iglesia', 34, -42, 0, 17, 30, 14, mat(0xe2d2b2),
    { doorW: 4.4, roofH: 5, roofMat: MAT.roofDark, floorMat: groundMat(MAT.plazaPaving, 6, 10) });
  const g = iglesia.group;
  // Fachada barroca sobre el frente, con hueco de puerta libre
  g.add(box(4.3, 16.5, 2.2, mat(0xd8c49c), -4.35, 8.25, 15.4));
  g.add(box(4.3, 16.5, 2.2, mat(0xd8c49c), 4.35, 8.25, 15.4));
  g.add(box(4.4, 10.1, 2.2, mat(0xd8c49c), 0, 11.45, 15.4));
  addCollider(34 - 4.35, -42 + 15.4, 2.15, 1.1); addCollider(34 + 4.35, -42 + 15.4, 2.15, 1.1);
  const rose = new THREE.Mesh(new THREE.CircleGeometry(2.5, 24), mat(0x35507a));
  rose.position.set(0, 11.5, 16.56); g.add(rose);
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.28, 8, 24), MAT.stone);
  roseRing.position.copy(rose.position); g.add(roseRing);
  // (puerta abierta: se entra caminando a la nave)
  const archTop = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.5, 18, 1, false, 0, Math.PI), mat(0x4a2f1c));
  archTop.rotation.set(Math.PI / 2, 0, Math.PI / 2); archTop.position.set(0, 6.4, 16.5); g.add(archTop);
  g.add(box(9, 7.5, 1.6, mat(0xd8c49c), 0, 19.6, 15.2));
  for (const bx of [-2.4, 2.4]) {
    g.add(box(2.3, 3.6, 1.8, mat(0x3a2c1e), bx, 20.2, 15.2, false));
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.6, 12), mat(0x8a6a34, 0.45));
    bell.position.set(bx, 20.1, 15.9); bell.castShadow = true; g.add(bell);
  }
  const ped = prismRoof(10, 2.2, 2.2, MAT.roofDark); ped.position.set(0, 23.3, 15.2); g.add(ped);
  g.add(cyl(0.07, 0.07, 2.6, MAT.metal, 0, 26.4, 15.2));
  g.add(box(1.5, 0.14, 0.14, MAT.metal, 0, 26.9, 15.2, false));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(box(1.6, 10, 2.6, mat(0xd0ba92), s * 9, 5, -11 + i * 7.4));
  const s = sign(['NTRA. SRA. DE', 'LA ESPERANZA'], 9, 2.4, { font: 'bold 58px Georgia,serif' });
  s.position.set(0, 8.6, 16.62); g.add(s);
  const entra = sign('⛪ ENTRA · puerta abierta', 7.5, 1.3,
    { bg: '#3a2c1e', fg: '#ffd166', border: '#ffd166', font: 'bold 54px Arial,sans-serif' });
  entra.position.set(0, 4.6, 16.62); g.add(entra);
}
// Casa Buñuel y Centro Buñuel Calanda
building(-40, -24, 15, 12, 11, 0, { color: 0xe9d9bc, sign: 'CASA BUÑUEL', signOpts: { font: 'bold 76px Georgia,serif' } });
{
  const cbc = interiorShell('cbc', -84, -24, 0, 19, 13, 9, facadeMat(0xdcc39e),
    { doorW: 3.6, roofH: 3.2, floorMat: mat(0x4a2c3a) });
  const s = sign(['CENTRO BUÑUEL', 'CALANDA · CBC · 🎬 CINE'], 13, 2.6,
    { bg: '#1c2438', fg: '#f5efe0', border: '#e9c46a', font: 'bold 60px Georgia,serif' });
  s.position.set(0, 7.6, 6.72); cbc.group.add(s);
  const aw = box(15, 0.12, 2.2, awningMat(0x1c2438), 0, 3.9, 7.4); aw.rotation.x = 0.32; cbc.group.add(aw);
  for (const wx of [-6.5, 6.5]) cbc.group.add(box(3.4, 2.6, 0.16, MAT.window, wx, 2.1, 6.56, false));
}
{
  const eye = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 14), mat(0xf8f4ea, 0.35));
  eye.scale.set(1.35, 0.8, 0.55); eye.position.set(-84, 14.6, -16.6); eye.castShadow = true; scene.add(eye);
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), mat(0x2c4a73, 0.3));
  iris.position.set(-84, 14.6, -15.62); scene.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14), mat(0x101418, 0.3));
  pupil.position.set(-84, 14.6, -15.6); scene.add(pupil);
  const s = sign('BUÑUEL CITY', 12, 1.9, { bg: '#1c2438', fg: '#ffd166', border: '#e9c46a', font: 'bold 80px Georgia,serif' });
  s.position.set(0, 12.6, -18.9); scene.add(s);
}
for (const [x, z, rot] of [[-62, 12, Math.PI], [64, -20, 0], [88, 16, Math.PI], [-128, -22, 0], [128, -16, 0]]) {
  building(x, z, 16, 12, 12, rot, { color: 0xe3d0ac });
  const shield = cyl(0.85, 0.85, 0.22, mat(0x9c4a32), x, 8.6, z + (rot === 0 ? 6.2 : -6.2), 18);
  shield.rotation.x = Math.PI / 2; scene.add(shield);
}
// Templo del Pilar con cúpula y Museo Pellicer
{
  const g = new THREE.Group(); const baseY = groundHeight(158, -78);
  g.add(box(16, 11, 24, mat(0xe6d6b4), 0, 5.5, 0));
  const r = prismRoof(17, 4, 25, MAT.roof); r.rotation.y = Math.PI / 2; r.position.y = 11; g.add(r);
  g.add(cyl(4.6, 5.2, 4.5, mat(0xdcc7a2), 0, 14.5, -3, 18));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.7, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x4f7d8c, 0.55));
  dome.position.set(0, 16.7, -3); dome.castShadow = true; g.add(dome);
  g.add(cyl(0.5, 0.7, 2.4, mat(0xdcc7a2), 0, 22.2, -3));
  g.add(box(4, 6, 0.5, mat(0x4a2f1c), 0, 3, 12.1, false));
  const s = sign('TEMPLO DEL PILAR', 11, 1.7, { font: 'bold 64px Georgia,serif' }); s.position.set(0, 8.4, 12.2); g.add(s);
  g.position.set(158, baseY - 0.5, -78); g.rotation.y = -0.35; scene.add(g);
  addCollider(158, -78, 9, 13, -0.35);
  building(130, -44, 15, 11, 8.5, -0.3, { color: 0xe9dcc0, sign: ['MUSEO MIGUEL', 'PELLICER'], signOpts: { font: 'bold 60px Georgia,serif' }, onHill: true });
}
// Restos del castillo calatravo
{
  const wall = (x, z, w, h, rot) => { const m = box(w, h, 2.2, MAT.stoneDark, x, groundHeight(x, z) + h / 2 - 0.6, z); m.rotation.y = rot; scene.add(m); addCollider(x, z, w / 2, 1.4, rot); };
  wall(172, -104, 26, 7, 0.5); wall(196, -122, 24, 9, -0.9); wall(182, -132, 22, 6, 0.15);
  for (const [x, z, h] of [[164, -98, 13], [202, -112, 15], [190, -134, 11]]) {
    scene.add(cyl(4.2, 4.8, h, MAT.stoneDark, x, groundHeight(x, z) + h / 2 - 0.6, z, 12));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; scene.add(box(1.1, 1.4, 0.7, MAT.stoneDark, x + Math.cos(a) * 4.1, groundHeight(x, z) + h + 0.1, z + Math.sin(a) * 4.1)); }
    addCollider(x, z, 4.6, 4.6);
  }
  const s = sign('CASTILLO CALATRAVO', 10, 1.6, { font: 'bold 58px Georgia,serif' });
  s.position.set(176, groundHeight(186, -116) + 4.6, -100); s.rotation.y = 0.5; scene.add(s);
}
// Plaza de la Hoya y Casa Allanegui
{
  scene.add(box(44, 0.16, 36, groundMat(MAT.plazaPaving, 9, 7), -152, 0.05, 30, false));
  building(-152, 6, 20, 12, 13, 0, { color: 0xe8d8b8, sign: 'CASA ALLANEGUI', signOpts: { font: 'bold 62px Georgia,serif' } });
  building(-176, 32, 13, 11, 9, Math.PI / 2); building(-128, 34, 13, 11, 10, -Math.PI / 2);
}
// La Nevera
{
  scene.add(cyl(4.6, 5.2, 6.5, MAT.stone, 54, 3.25, 38, 18));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.6, 18), MAT.roofDark);
  cone.position.set(54, 8.3, 38); cone.castShadow = true; scene.add(cone);
  scene.add(box(1.7, 2.7, 0.4, MAT.door, 50.2, 1.35, 40.6, false));
  const s = sign('LA NEVERA', 6.5, 1.4, { font: 'bold 70px Georgia,serif' });
  s.position.set(49.6, 5.2, 41.4); s.rotation.y = -0.9; scene.add(s);
  addCollider(54, 38, 5.2, 5.2);
}
// Arco de San Roque
{
  const g = new THREE.Group();
  for (const sx of [-4.6, 4.6]) { g.add(box(2.6, 9.5, 3.2, mat(0xdcc7a2), sx, 4.75, 0)); addCollider(-116 + sx, 38, 1.5, 1.8); }
  g.add(box(12.4, 3.4, 3.2, mat(0xdcc7a2), 0, 10.6, 0));
  const arch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.85, 10, 20, Math.PI), MAT.stone);
  arch.position.set(0, 8.9, 0); arch.castShadow = true; g.add(arch);
  g.add(box(3, 3.6, 3.6, mat(0xe6d6b4), 0, 14, 0));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 2.4, 4), MAT.roofDark);
  cap.position.y = 17; cap.rotation.y = Math.PI / 4; g.add(cap);
  const s = sign('ARCO DE SAN ROQUE', 9.5, 1.5, { font: 'bold 60px Georgia,serif' }); s.position.set(0, 10.7, 1.75); g.add(s);
  g.position.set(-116, 0, 38); scene.add(g);
}
// Casa de Cultura (antiguo convento de Capuchinos)
{
  building(-66, -112, 26, 14, 10.5, 0.12, { color: 0xe2d0ae, sign: ['CASA DE CULTURA', 'ANTIGUO CONVENTO DE CAPUCHINOS'], signOpts: { font: 'bold 52px Georgia,serif' } });
  building(-92, -104, 12, 20, 8, 0.12, { color: 0xdcc7a2 });
  scene.add(cyl(2.2, 2.6, 9, mat(0xdcc7a2), -48, 4.5, -118, 12));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 3, 12), MAT.roofDark);
  cap.position.set(-48, 10.5, -118); cap.castShadow = true; scene.add(cap);
}
// Plaza de toros
{
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 8.5, 36, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xe0cda6, roughness: 1, side: THREE.DoubleSide }));
  wall.position.set(196, 4.25, 40); wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(27, 0.7, 8, 40), MAT.roof);
  rim.rotation.x = Math.PI / 2; rim.position.set(196, 8.6, 40); scene.add(rim);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(26.4, 36), MAT.sand);
  sand.rotation.x = -Math.PI / 2; sand.position.set(196, 0.16, 40); sand.receiveShadow = true; scene.add(sand);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; scene.add(box(2.2, 3.4, 0.4, MAT.window, 196 + Math.cos(a) * 27.1, 5.8, 40 + Math.sin(a) * 27.1, false)); }
  scene.add(box(6, 5.4, 0.6, mat(0x6e2b20), 169.2, 2.7, 40, false));
  const s = sign('PLAZA DE TOROS', 12, 1.8, { font: 'bold 68px Georgia,serif' });
  s.position.set(168.8, 7.4, 40); s.rotation.y = -Math.PI / 2; scene.add(s);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; addCollider(196 + Math.cos(a) * 27, 40 + Math.sin(a) * 27, 5.6, 1.6, -a); }
}
// Monte Calvario, vía crucis y memorial de 1938
{
  const y = groundHeight(-222, -128);
  building(-222, -128, 11, 15, 7, 0.5, { color: 0xf0e6d2, sign: 'ERMITA DEL CALVARIO', signOpts: { font: 'bold 54px Georgia,serif' }, onHill: true });
  scene.add(cyl(1.7, 2, 8, MAT.white, -214, y + 4, -120, 10));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.6, 10), MAT.roofDark);
  cap.position.set(-214, y + 9.3, -120); scene.add(cap);
  for (let i = 1; i <= 6; i++) {
    const t = i / 7, x = lerp(-168, -216, t), z = lerp(-84, -122, t);
    scene.add(box(0.5, 2.2, 0.5, MAT.stone, x, groundHeight(x, z) + 1.1, z));
    scene.add(box(1.1, 0.28, 0.3, MAT.stone, x, groundHeight(x, z) + 1.85, z, false));
  }
  const mem = box(5.5, 3.2, 0.7, MAT.stoneDark, -196, groundHeight(-196, -96) + 1.6, -96);
  mem.rotation.y = 0.6; scene.add(mem);
  const s = sign(['EN MEMORIA DE LAS VÍCTIMAS', 'DE LA GUERRA CIVIL · 1936-1939'], 7.5, 2,
    { bg: '#3a3f4a', fg: '#f0ead8', border: '#c9b98a', font: 'bold 46px Georgia,serif' });
  s.position.set(-194.6, groundHeight(-196, -96) + 1.9, -94.2); s.rotation.y = 0.6; scene.add(s);
  addCollider(-196, -96, 3, 0.8, 0.6);
}
// Acueducto de Los Arcos
{
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const x = -64 + i * 16;
    g.add(box(3.4, 13, 4.2, MAT.stone, x, 6.5, 0));
    if (i < 8) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(6.1, 1.25, 10, 22, Math.PI), MAT.stone);
      arch.position.set(x + 8, 8.6, 0); arch.castShadow = true; g.add(arch);
      g.add(box(16, 2.6, 4.2, MAT.stone, x + 8, 13.6, 0));
    }
    addCollider(212 + x * Math.cos(0.5), 238 - x * Math.sin(0.5), 2.2, 2.6, 0.5);
  }
  g.add(box(142, 1.1, 5.4, MAT.stoneDark, 0, 15.4, 0));
  const s = sign('LOS ARCOS', 10, 1.8, { font: 'bold 72px Georgia,serif' }); s.position.set(0, 12.4, 2.4); g.add(s);
  g.position.set(212, 0, 238); g.rotation.y = 0.5; scene.add(g);
}
// Servicios y convento del Desierto
building(150, 126, 30, 18, 9, -0.15, { color: 0xd8e2d0, flat: true, sign: ['COOPERATIVA', 'MELOCOTÓN TARDÍO D.O.'], signOpts: { bg: '#2a5d34', fg: '#ffffff', border: '#e9c46a', font: 'bold 58px Georgia,serif' } });
building(-70, 104, 22, 15, 7, 0, { color: 0xe8e2d4, flat: true, sign: 'TALLER · GASOLINERA', signOpts: { bg: '#8c2f26', fg: '#fff', border: '#fff', font: 'bold 60px Georgia,serif' } });
for (let i = 0; i < 3; i++) { scene.add(box(1.1, 1.7, 0.8, mat(0xc0392b), -80 + i * 6, 0.85, 116)); addCollider(-80 + i * 6, 116, 0.8, 0.6); }
building(18, 34, 14, 11, 8, Math.PI, { color: 0xf0e0c0, awning: 0x2a7f62, sign: 'TIENDA DEL PUEBLO', signOpts: { font: 'bold 60px Georgia,serif' } });
{
  const bar = interiorShell('bar', -24, 36, Math.PI, 14, 11, 7.5, facadeMat(0xe9d9bc),
    { doorW: 3.4, roofH: 2.8, floorMat: mat(0xd8c8a8) });
  const s = sign('BAR · CAFÉ · ENTRA ☕', 10.5, 1.7, { font: 'bold 62px Georgia,serif' });
  s.position.set(0, 6.2, 5.72); bar.group.add(s);
  const aw = box(11, 0.12, 2.1, awningMat(0xb23a48), 0, 3.85, 6.3); aw.rotation.x = 0.32; bar.group.add(aw);
  for (const wx of [-4.6, 4.6]) bar.group.add(box(3, 2.3, 0.16, MAT.window, wx, 2, 5.56, false));
}
building(96, -34, 16, 12, 8, 0, { color: 0xe6dcc8, sign: 'FARMACIA', signOpts: { bg: '#1e7a46', fg: '#fff', border: '#fff', font: 'bold 72px Georgia,serif' } });
building(-150, -52, 18, 13, 9, 0.2, { color: 0xe9dcc0, sign: 'COLEGIO', signOpts: { font: 'bold 72px Georgia,serif' } });
building(-392, -288, 24, 15, 10, 0.4, { color: 0xe8dcc0, sign: ['CONVENTO DEL', 'DESIERTO DE CALANDA'], signOpts: { font: 'bold 56px Georgia,serif' } });
scene.add(cyl(2.4, 2.8, 13, mat(0xe8dcc0), -378, 6.5, -278, 12));
{ const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.6, 12), MAT.roofDark); cap.position.set(-378, 14.8, -278); cap.castShadow = true; scene.add(cap); }
function roadSign(x, z, rot, lines, bg = '#14532d') {
  scene.add(cyl(0.09, 0.09, 3.4, MAT.metal, x, 1.7, z, 8));
  const s = sign(lines, 5.6, 2.1, { bg, fg: '#ffffff', border: '#ffffff', font: 'bold 56px Arial,sans-serif' });
  s.position.set(x, 3.9, z); s.rotation.y = rot; scene.add(s);
}
roadSign(-150, 88, Math.PI / 2, ['N-211 →', 'Alcañiz · Caspe']);
roadSign(330, 96, -Math.PI / 2, ['← N-420', 'Calanda · Alcorisa']);
roadSign(-74, -120, 0.3, ['A-1407 ↑', 'Andorra']);
roadSign(272, 128, -0.7, ['A-226 ↘', 'Mas de las Matas']);
roadSign(84, 96, 0, ['Embalse ↓', 'Los Arcos'], '#7a4a1e');
roadSign(-104, -126, 0.6, ['Desierto de', 'Calanda ←'], '#7a4a1e');
function streetSign(x, z, rot, name) {
  scene.add(cyl(0.07, 0.07, 2.9, MAT.metal, x, 1.45, z, 8));
  const s = sign(name, 4.6, 0.95, { bg: '#274156', fg: '#fff', border: '#fff', font: 'bold 64px Arial,sans-serif' });
  s.position.set(x, 3.1, z); s.rotation.y = rot; scene.add(s);
}
streetSign(-50, -12, Math.PI / 2, 'CALLE MAYOR'); streetSign(50, -12, Math.PI / 2, 'CALLE MAYOR');
streetSign(34, 24, 0, 'CALLE ZARAGOZA'); streetSign(-110, 16, 0, 'CALLE SAN ROQUE');
streetSign(-46, -30, 0, 'CALLE DE LA IGLESIA'); streetSign(112, 8, 0, 'CALLE DEL PILAR');
streetSign(-154, -64, Math.PI / 2, 'CALLE DEL CALVARIO'); streetSign(-196, -12, 0, 'CALLE DE LA HOYA');
streetSign(48, 52, Math.PI / 2, 'CALLE VIRGEN DEL CAMPO');
streetRow(44, 58, 74, 58, -1); streetRow(128, 58, 152, 58, -1); // casas de la calle (hueco para la casa del jugador y su garaje)

// --- Alcañiz: pueblo vecino pequeño… con 3 kebabs ---------------------------
// Al noreste por la N-420. Miniatura con gracia: plaza, colegiata de Santa
// María, castillo calatravo en alto y tres kebabs visitables alrededor de la
// plaza, cada uno con su rollo de carne girando en el asador.
function makeKebab(cx, cz, rot, name, accent, ownerName) {
  const W = 17, D = 13, H = 5.4;
  const g = new THREE.Group();
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const toWorld = (lx, lz) => [cx + lx * cos + lz * sin, cz - lx * sin + lz * cos];
  const wallMat = facadeMat(0xf3e3c2), trimMat = mat(accent, 0.7);
  function wall(lx, lz, w, d, h, material = wallMat, y = null, collide = true) {
    const m = box(w, h, d, material, lx, y === null ? h / 2 : y, lz);
    g.add(m);
    if (collide) {
      const [wx, wz] = toWorld(lx, lz);
      const swap = Math.abs(sin) > 0.5;
      addCollider(wx, wz, (swap ? d : w) / 2, (swap ? w : d) / 2);
    }
    return m;
  }
  // Suelo de baldosas a cuadros, bien de kebab de barrio
  g.add(box(W, 0.18, D, mat(0xe8dcc4), 0, 0.09, 0, false));
  for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 6; iz++)
    if ((ix + iz) % 2) g.add(box(W / 8 - 0.06, 0.05, D / 6 - 0.06, mat(accent, 0.85),
      -W / 2 + (ix + 0.5) * W / 8, 0.2, -D / 2 + (iz + 0.5) * D / 6, false));
  // Paredes: fondo y laterales macizos; frente con puerta abierta y escaparates
  wall(0, -D / 2, W, 0.45, H);
  wall(-W / 2, 0, 0.45, D, H);
  wall(W / 2, 0, 0.45, D, H);
  wall(-6.7, D / 2, 3.6, 0.45, H);
  wall(6.7, D / 2, 3.6, 0.45, H);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd4ee, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.34 });
  for (const sx of [-3.4, 3.4]) { // escaparates con zócalo y dintel
    wall(sx, D / 2, 3.0, 0.45, 1.0, trimMat);
    const glass = box(3.0, 2.4, 0.12, glassMat, sx, 2.2, D / 2, false, false);
    g.add(glass);
    wall(sx, D / 2, 3.0, 0.45, H - 3.4, wallMat, 3.4 + (H - 3.4) / 2, false);
    g.add(box(0.14, 2.4, 0.16, trimMat, sx, 2.2, D / 2 + 0.04, false));
  }
  wall(0, D / 2, 3.4, 0.45, H - 3.5, wallMat, 3.5 + (H - 3.5) / 2, false); // dintel de la puerta
  const openDoor = box(1.55, 3.4, 0.12, mat(0x5a3a22), -1.95, 1.7, D / 2 - 0.75, false);
  openDoor.rotation.y = 0.9; g.add(openDoor); // puerta abierta de par en par
  g.add(box(W + 0.3, 0.55, D + 0.3, trimMat, 0, H - 0.28, 0, false)); // franja de color
  // Tejado + rótulo + toldo a rayas (se ocultan al entrar, efecto casa de muñecas)
  const roofGroup = new THREE.Group();
  roofGroup.add(box(W + 1.1, 0.45, D + 1.1, mat(0x8c4a32), 0, H + 0.42, 0));
  roofGroup.add(box(W * 0.7, 0.8, D * 0.55, mat(0xa85a3c), 0, H + 0.95, -0.8));
  const signMesh = sign([name, '🥙 KEBAB · DÜRÜM · FALAFEL'], 13.5, 2.3,
    { bg: '#7a1f2b', fg: '#ffe9a8', border: '#ffd166', font: 'bold 84px Arial,sans-serif', w: 1024, h: 210 });
  signMesh.position.set(0, H + 0.1, D / 2 + 0.42); roofGroup.add(signMesh);
  for (let i = 0; i < 7; i++) {
    const stripe = box(2.15, 0.1, 2.5, mat(i % 2 ? 0xf6f2e8 : accent, 0.85), -6.45 + i * 2.15, 3.95, D / 2 + 1.15, false);
    stripe.rotation.x = 0.34; roofGroup.add(stripe);
  }
  g.add(roofGroup);
  // Mostrador con vitrina de ingredientes y caja registradora
  const counter = new THREE.Group(); counter.position.set(0.6, 0, -3.4); g.add(counter);
  counter.add(box(11, 1.12, 1.15, trimMat, 0, 0.56, 0));
  counter.add(box(11.3, 0.14, 1.4, mat(0xf6f2e8, 0.4), 0, 1.18, 0));
  const vitrine = box(7.6, 0.72, 0.08, glassMat, -1.2, 1.62, 0.62, false, false);
  counter.add(vitrine);
  [0x7dba4a, 0xd94f3d, 0xf2e6f0, 0xf2c14e, 0x9a5a34].forEach((c, i) => {
    counter.add(box(1.25, 0.3, 0.8, mat(0xd8dee2, 0.4), -4.1 + i * 1.45, 1.32, 0.1, false));
    counter.add(box(1.1, 0.22, 0.66, mat(c, 0.8), -4.1 + i * 1.45, 1.5, 0.1, false));
  });
  counter.add(box(1.1, 0.75, 0.9, mat(0x2b2f36, 0.5), 4.6, 1.6, -0.1, false)); // caja
  const tillScreen = box(0.85, 0.55, 0.08, new THREE.MeshStandardMaterial({ color: 0x123524, emissive: 0x2ea85c, emissiveIntensity: 0.8 }), 4.6, 2.25, -0.35, false);
  tillScreen.rotation.x = -0.25; counter.add(tillScreen);
  { const [wx, wz] = toWorld(0.6, -3.4); const swap = Math.abs(sin) > 0.5;
    addCollider(wx, wz, swap ? 0.75 : 5.7, swap ? 5.7 : 0.75); }
  // Menú en la pared del fondo, con precios de pueblo
  const menu = sign(['KEBAB 6 € · DÜRÜM 7 €', 'FALAFEL 6 € · PATATAS 3 €', 'SALSA BLANCA / PICANTE 🌶'],
    9.5, 2.5, { bg: '#1c2438', fg: '#ffe9a8', border: '#ffd166', font: 'bold 62px Arial,sans-serif', w: 1024, h: 300 });
  menu.position.set(1.6, 3.9, -D / 2 + 0.32); g.add(menu);
  for (const [lx, txt] of [[-W / 2 + 0.3, '🌶 PICANTE'], [W / 2 - 0.3, '🥙 6 €']]) {
    const poster = sign(txt, 3.4, 1.5, { bg: '#f5efe0', fg: '#7a1f2b', border: '#7a1f2b', font: 'bold 72px Arial,sans-serif' });
    poster.position.set(lx, 3.1, 1.2); poster.rotation.y = lx < 0 ? Math.PI / 2 : -Math.PI / 2; g.add(poster);
  }
  // EL ROLLO DE CARNE: asador vertical girando, resistencia al rojo vivo
  const asador = new THREE.Group(); asador.position.set(-5.4, 0, -5.0); g.add(asador);
  asador.add(box(1.7, 0.85, 1.5, mat(0x9fb2bc, 0.35), 0, 0.43, 0));
  asador.add(box(1.9, 0.16, 1.7, mat(0xd8dee2, 0.3), 0, 0.93, 0)); // bandeja
  for (let i = 0; i < 9; i++) // virutas de carne recién cortada en la bandeja
    asador.add(box(0.34, 0.07, 0.16, mat(i % 2 ? 0x8a4a26 : 0xa85a30, 0.8),
      rand(-0.65, 0.65), 1.05, rand(0.25, 0.7), false));
  const heatMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff4400, emissiveIntensity: 2.2 });
  asador.add(box(1.55, 2.5, 0.22, mat(0x3a3f46, 0.5), 0, 2.25, -0.72));
  for (let i = 0; i < 6; i++) {
    const coil = cyl(0.055, 0.055, 1.3, heatMat, 0, 1.35 + i * 0.37, -0.56, 8);
    coil.rotation.z = Math.PI / 2; asador.add(coil);
  }
  const roll = new THREE.Group(); roll.position.set(0, 1.02, 0); asador.add(roll);
  const meat = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.66, 2.15, 18), mat(0x7c3f1e, 0.75));
  meat.position.y = 1.12; meat.castShadow = true; roll.add(meat);
  for (let i = 0; i < 9; i++) { // capas de carne con el borde dorado
    const y = 0.22 + i * 0.23, r = 0.64 - i * 0.028;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.085, 8, 22),
      mat(i % 2 ? 0x96502a : 0x6e3718, 0.8));
    ring.rotation.x = Math.PI / 2; ring.position.y = y; roll.add(ring);
  }
  const topMeat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), mat(0x8a4a26, 0.75));
  topMeat.position.y = 2.24; topMeat.scale.y = 0.62; roll.add(topMeat);
  roll.add(cyl(0.045, 0.045, 2.9, MAT.metal, 0, 1.45, 0, 8)); // pincho
  const knife = new THREE.Group(); knife.position.set(0.95, 1.5, 0.55); knife.rotation.z = 0.5; asador.add(knife);
  knife.add(box(0.06, 1.15, 0.24, mat(0xd8dee2, 0.25), 0, 0.35, 0, false));
  knife.add(box(0.11, 0.5, 0.14, mat(0x2b2f36), 0, -0.45, 0, false));
  { const [wx, wz] = toWorld(-5.4, -5.0); addCollider(wx, wz, 1.05, 1.05); }
  // Nevera de bebidas con latas de colores
  const fridge = new THREE.Group(); fridge.position.set(6.6, 0, -5.1); g.add(fridge);
  fridge.add(box(2.3, 3.6, 1.15, mat(0xe8ecee, 0.4), 0, 1.8, 0));
  fridge.add(box(1.95, 3.1, 0.1, glassMat, 0, 1.85, 0.6, false, false));
  for (let shelf = 0; shelf < 4; shelf++) for (let i = 0; i < 5; i++)
    fridge.add(cyl(0.13, 0.13, 0.42, mat(pick([0xd94f3d, 0x2471a3, 0x27ae60, 0xf2c14e, 0x7d3c98]), 0.4),
      -0.72 + i * 0.36, 0.75 + shelf * 0.78, 0.42, 9));
  { const [wx, wz] = toWorld(6.6, -5.1); const swap = Math.abs(sin) > 0.5;
    addCollider(wx, wz, swap ? 0.75 : 1.3, swap ? 1.3 : 0.75); }
  // Mesas redondas con sillas y lámparas colgantes
  for (const [tx, tz] of [[-5.4, 2.6], [5.4, 2.6], [-5.4, -0.7], [5.4, -0.7]]) {
    g.add(cyl(0.95, 0.95, 0.12, mat(0xf6f2e8, 0.45), tx, 1.02, tz, 18));
    g.add(cyl(0.09, 0.13, 1.0, MAT.metal, tx, 0.5, tz, 8));
    g.add(cyl(0.3, 0.34, 0.16, mat(0xe8c98a, 0.7), tx + 0.3, 1.16, tz + 0.2, 12)); // dürüm en la mesa
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + tx;
      const chair = box(0.55, 0.95, 0.55, trimMat, tx + Math.sin(a) * 1.45, 0.48, tz + Math.cos(a) * 1.45, false);
      chair.rotation.y = a; g.add(chair);
    }
    const [wx, wz] = toWorld(tx, tz); addCollider(wx, wz, 0.85, 0.85);
  }
  for (const lx of [-4.5, 0, 4.5]) {
    g.add(cyl(0.03, 0.03, 1.1, MAT.metal, lx, H - 0.55, 0.8, 6));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9),
      new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc37a, emissiveIntensity: 1.5 }));
    lamp.position.set(lx, H - 1.25, 0.8); g.add(lamp);
  }
  for (const sx of [-2.6, 2.6]) { // macetas junto a la puerta
    g.add(cyl(0.42, 0.34, 0.65, mat(0x9c4a32), sx, 0.33, D / 2 + 0.85, 10));
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), MAT.leaf);
    bush.position.set(sx, 1.05, D / 2 + 0.85); bush.castShadow = true; g.add(bush);
  }
  g.position.set(cx, 0, cz); g.rotation.y = rot;
  scene.add(g);
  const [counterX, counterZ] = toWorld(0.6, -1.7);
  const [ownerX, ownerZ] = toWorld(2.2, -5.0);
  const kebab = { name, ownerName, cx, cz, rot, W, D, price: 6, roll, roofGroup, heatMat,
    counter: { x: counterX, z: counterZ }, ownerSpot: { x: ownerX, z: ownerZ },
    toLocal: (x, z) => { const dx = x - cx, dz = z - cz;
      return [dx * cos - dz * sin, dx * sin + dz * cos]; } };
  kebabs.push(kebab);
  return kebab;
}
const inKebab = (k, x, z, m = 0) => { const [lx, lz] = k.toLocal(x, z);
  return Math.abs(lx) < k.W / 2 + m && Math.abs(lz) < k.D / 2 + m; };
const kebabAt = (x, z, m = 0) => kebabs.find(k => inKebab(k, x, z, m)) || null;
{
  const { cx, cz } = ALCANIZ;
  scene.add(box(150, 0.14, 128, mat(0xcbb894), cx, 0.02, cz, false)); // explanada del pueblo
  scene.add(box(78, 0.2, 58, groundMat(MAT.plazaPaving, 14, 10), cx, 0.08, cz, false)); // plaza
  // Fuente central con bancos, farolas y árboles
  scene.add(cyl(4.6, 5.1, 0.8, MAT.stone, cx, 0.45, cz - 6, 22));
  const fw = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 0.3, 22), MAT.water);
  fw.position.set(cx, 0.82, cz - 6); scene.add(fw);
  scene.add(cyl(0.35, 0.55, 2.2, MAT.stone, cx, 1.6, cz - 6, 12));
  addCollider(cx, cz - 6, 5.2, 5.2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2;
    pushInst('bench', cx + Math.cos(a) * 8.5, 0.45, cz - 6 + Math.sin(a) * 8.5, -a + Math.PI / 2); }
  for (const [x, z] of [[cx - 34, cz - 24], [cx + 34, cz - 24], [cx - 34, cz + 14], [cx + 34, cz + 14], [cx - 18, cz + 20], [cx + 18, cz + 20]]) {
    pushInst('lampPole', x, 2.6, z); pushInst('lampHead', x, 5.3, z); pushInst('lampGlow', x, 5.3, z);
    pushInst('trunk', x + 3.2, 1.25, z + 2.4, 0, 1.1, 1.1, 1.1);
    pushInst('canopy', x + 3.2, 3.9, z + 2.4, 0, 1.1, 1.1, 1.1);
  }
  // Colegiata de Santa María al norte de la plaza, con torre alta
  {
    const g = new THREE.Group();
    g.add(box(20, 15, 24, mat(0xe2d2b2), 0, 7.5, 0));
    const r = prismRoof(21, 4.6, 25, MAT.roofDark); r.rotation.y = Math.PI / 2; r.position.y = 15; g.add(r);
    g.add(box(15, 17.5, 2.2, mat(0xd8c49c), 0, 8.75, 12.4));
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.7, 24), mat(0x35507a));
    rose.position.set(0, 12.4, 13.56); g.add(rose);
    g.add(box(4.6, 6.8, 0.5, mat(0x4a2f1c), 0, 3.4, 13.5, false));
    for (const sx of [-6, 6]) g.add(box(1.7, 9, 0.4, MAT.window, sx, 8, 13.5, false));
    const s = sign(['COLEGIATA', 'SANTA MARÍA'], 11, 2.6, { font: 'bold 62px Georgia,serif' });
    s.position.set(0, 9.6, 13.62); g.add(s);
    g.add(box(6.5, 30, 6.5, mat(0xdcc7a2), -14.5, 15, 8)); // torre
    g.add(box(7.3, 3.4, 7.3, mat(0xcbb28a), -14.5, 31.4, 8));
    for (const [ox, oz] of [[0, 3.7], [0, -3.7], [3.7, 0], [-3.7, 0]])
      g.add(box(2.2, 2.6, 0.4, mat(0x3a2c1e), -14.5 + ox, 31.4, 8 + oz, false));
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.9, 6.5, 4), MAT.roofDark);
    spire.position.set(-14.5, 36.4, 8); spire.rotation.y = Math.PI / 4; spire.castShadow = true; g.add(spire);
    g.position.set(cx, 0, cz - 72); scene.add(g);
    addCollider(cx, cz - 72, 10.5, 12.5); addCollider(cx - 14.5, cz - 64, 3.8, 3.8);
  }
  // Castillo calatravo en miniatura sobre su cerro, al noreste
  {
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(15, 21, 6, 20), mat(0x9a8468));
    hill.position.set(cx + 62, 3, cz - 70); hill.receiveShadow = true; scene.add(hill);
    scene.add(box(11, 13, 11, MAT.stoneDark, cx + 62, 12, cz - 70));
    for (const [ox, oz] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]]) {
      scene.add(cyl(2.6, 3, 16, MAT.stoneDark, cx + 62 + ox, 13.5, cz - 70 + oz, 12));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.2, 12), MAT.roofDark);
      cap.position.set(cx + 62 + ox, 23.2, cz - 70 + oz); cap.castShadow = true; scene.add(cap);
    }
    const s = sign('CASTILLO CALATRAVO', 11, 1.8, { font: 'bold 60px Georgia,serif' });
    s.position.set(cx + 62, 9, cz - 58.5); scene.add(s);
    addCollider(cx + 62, cz - 70, 10, 10);
  }
  // Los 3 kebabs protagonistas, alrededor de la plaza
  makeKebab(cx - 42, cz - 24, Math.PI / 2, 'KEBAB ALCAÑIZ', 0x2a7f62, 'Yusuf');
  makeKebab(cx + 42, cz - 24, -Math.PI / 2, 'DÖNER PALACE', 0xb23a48, 'Emre');
  makeKebab(cx, cz + 38, Math.PI, 'KEBAB EL CASTILLO', 0xe67e22, 'Karim');
  // Casitas del pueblo alrededor de las calles
  building(cx - 52, cz - 52, 15, 11, 9, Math.PI / 2);
  building(cx - 52, cz + 18, 14, 11, 8, Math.PI / 2);
  building(cx - 34, cz + 64, 15, 11, 10, Math.PI);
  building(cx + 34, cz + 64, 14, 11, 8.5, Math.PI);
  building(cx + 56, cz + 16, 15, 11, 9.5, -Math.PI / 2);
  building(cx + 56, cz - 44, 14, 11, 8, -Math.PI / 2);
  building(cx - 38, cz - 68, 15, 11, 9, 0);
  building(cx + 34, cz - 68, 14, 11, 11, 0);
  building(cx - 58, cz - 24, 12, 10, 7.5, Math.PI / 2);
  building(cx + 58, cz + 44, 13, 10, 8, -Math.PI / 2);
  building(cx - 58, cz + 46, 13, 10, 9, Math.PI / 2);
  // Arco de bienvenida y señales de carretera
  for (const dz of [-7, 7]) { scene.add(box(1.3, 7.5, 1.3, mat(0xdcc7a2), cx - 58, 3.75, cz + dz)); addCollider(cx - 58, cz + dz, 0.9, 0.9); }
  const welcome = sign(['ALCAÑIZ 🥙', 'pueblo pequeño · 3 kebabs'], 17, 3.4,
    { bg: '#7a1f2b', fg: '#ffe9a8', border: '#ffd166', font: 'bold 84px Arial,sans-serif', w: 1024, h: 240 });
  welcome.position.set(cx - 58, 8.6, cz); welcome.rotation.y = Math.PI / 2; scene.add(welcome);
  roadSign(575, 112, -Math.PI / 2, ['N-420 →', 'Alcañiz 🥙']);
  roadSign(700, 32, -0.7, ['Alcañiz →', '3 kebabs 🥙']);
  roadSign(cx - 66, cz + 12, Math.PI / 2, ['← N-420', 'Calanda']);
  streetSign(cx - 30, cz + 22, 0, 'PLAZA DE ALCAÑIZ');
  streetSign(cx + 12, cz - 46, 0, 'CALLE DE LA COLEGIATA');
}

// --- Vegetación -------------------------------------------------------------
const peachTrees = [];
function tree(x, z, kind, s = 1) {
  const y = groundHeight(x, z);
  pushInst('trunk', x, y + 1.1 * s, z, srand() * 3, s, s, s);
  if (kind === 'pine') pushInst('pine', x, y + 4.6 * s, z, srand() * 3, s, s, s);
  else if (kind === 'olive') pushInst('olive', x, y + 2.7 * s, z, srand() * 3, s, s * 0.8, s);
  else if (kind === 'peach') { pushInst('peach', x, y + 2.6 * s, z, srand() * 3, s, s * 0.85, s); peachTrees.push({ x, z }); }
  else pushInst('canopy', x, y + 3.4 * s, z, srand() * 3, s, s, s);
}
// --- Andorra (Teruel): pueblo minero al noroeste ----------------------------
// Tercer pueblo minero: plaza con iglesia de la Natividad,
// Museo Minero MWINAS con vagoneta y castillete, la chimenea de la térmica
// en el horizonte (demolida en la realidad, aquí sigue como guiño) y la
// ermita de San Macario en alto. También es de tambores: Ruta del Tambor.
let mineCart = null, mineWheel = null, mineCartT = 0;
const thermalSteam = [], beltCoal = [];
{
  const { cx, cz } = ANDORRA;
  scene.add(box(196, 0.14, 176, mat(0xc4b294), cx, 0.02, cz, false)); // explanada del pueblo
  scene.add(box(88, 0.2, 58, groundMat(MAT.plazaPaving, 15, 10), cx, 0.08, cz, false)); // plaza
  // Fuente central con bancos, farolas y árboles
  scene.add(cyl(4.2, 4.7, 0.8, MAT.stone, cx, 0.45, cz + 6, 22));
  const fw = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.3, 22), MAT.water);
  fw.position.set(cx, 0.82, cz + 6); scene.add(fw);
  scene.add(cyl(0.32, 0.5, 2.1, MAT.stone, cx, 1.55, cz + 6, 12));
  addCollider(cx, cz + 6, 4.8, 4.8);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2;
    pushInst('bench', cx + Math.cos(a) * 8, 0.45, cz + 6 + Math.sin(a) * 8, -a + Math.PI / 2); }
  for (const [x, z] of [[cx - 36, cz - 22], [cx + 36, cz - 22], [cx - 36, cz + 18], [cx + 36, cz + 18],
      [cx - 18, cz + 24], [cx + 18, cz + 24], [cx - 52, cz - 46], [cx + 52, cz - 46]]) {
    pushInst('lampPole', x, 2.6, z); pushInst('lampHead', x, 5.3, z); pushInst('lampGlow', x, 5.3, z);
    pushInst('trunk', x + 3.4, 1.25, z + 2.6, 0, 1.1, 1.1, 1.1);
    pushInst('canopy', x + 3.4, 3.9, z + 2.6, 0, 1.1, 1.1, 1.1);
  }
  // Iglesia de la Natividad de Nuestra Señora, al norte de la plaza, con torre
  {
    const g = new THREE.Group();
    g.add(box(19, 14, 23, mat(0xe4d4b4), 0, 7, 0));
    const r = prismRoof(20, 4.4, 24, MAT.roofDark); r.rotation.y = Math.PI / 2; r.position.y = 14; g.add(r);
    g.add(box(14.5, 16.5, 2.2, mat(0xdcc7a2), 0, 8.25, 11.9));
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.5, 24), mat(0x35507a));
    rose.position.set(0, 11.8, 13.06); g.add(rose);
    const roseRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.28, 8, 24), MAT.stone);
    roseRing.position.copy(rose.position); g.add(roseRing);
    g.add(box(4.4, 6.4, 0.5, mat(0x4a2f1c), 0, 3.2, 13.05, false));
    const archTop = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.5, 18, 1, false, 0, Math.PI), mat(0x4a2f1c));
    archTop.rotation.set(Math.PI / 2, 0, Math.PI / 2); archTop.position.set(0, 6.4, 13.05); g.add(archTop);
    for (const sx of [-5.4, 5.4]) g.add(box(1.6, 8.5, 0.4, MAT.window, sx, 7.6, 13.05, false));
    const s = sign(['IGLESIA DE LA', 'NATIVIDAD'], 10.5, 2.5, { font: 'bold 60px Georgia,serif' });
    s.position.set(0, 9.2, 13.12); g.add(s);
    // Torre campanario al este, con campanas y chapitel
    g.add(box(6.2, 27, 6.2, mat(0xdcc7a2), 13.4, 13.5, 7));
    g.add(box(7, 3.2, 7, mat(0xcbb28a), 13.4, 28.4, 7));
    for (const [ox, oz] of [[0, 3.55], [0, -3.55], [3.55, 0], [-3.55, 0]]) {
      g.add(box(2.1, 2.5, 0.4, mat(0x3a2c1e), 13.4 + ox, 28.4, 7 + oz, false));
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 12), mat(0x8a6a34, 0.45));
      bell.position.set(13.4 + ox * 1.02, 28.2, 7 + oz * 1.02); bell.castShadow = true; g.add(bell);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.7, 6, 4), MAT.roofDark);
    spire.position.set(13.4, 33.2, 7); spire.rotation.y = Math.PI / 4; spire.castShadow = true; g.add(spire);
    g.add(cyl(0.06, 0.06, 2.4, MAT.metal, 13.4, 37.2, 7));
    g.add(box(1.3, 0.13, 0.13, MAT.metal, 13.4, 37.7, 7, false));
    for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) g.add(box(1.5, 9.5, 2.4, mat(0xd0ba92), sd * 10, 4.75, -9 + i * 6.4));
    g.position.set(cx, 0, cz - 66); scene.add(g);
    addCollider(cx, cz - 66, 10.5, 12.5); addCollider(cx + 13.4, cz - 59, 3.6, 3.6);
  }
  // Ayuntamiento y bar con terraza flanqueando la plaza
  building(cx - 50, cz, 17, 12, 11, Math.PI / 2,
    { color: 0xe6d6b4, sign: ['AYUNTAMIENTO', 'DE ANDORRA'], signOpts: { font: 'bold 58px Georgia,serif' } });
  building(cx + 50, cz - 2, 16, 12, 9.5, -Math.PI / 2,
    { color: 0xe9d9bc, awning: 0x2a7f62, sign: 'BAR EL MINERO ⛏️', signOpts: { bg: '#274156', fg: '#fff', border: '#ffd166', font: 'bold 60px Georgia,serif' } });
  building(cx - 50, cz + 46, 15, 11, 8.5, Math.PI / 2,
    { color: 0xf0e0c0, awning: 0xb23a48, sign: 'TIENDA DE ANDORRA', signOpts: { font: 'bold 56px Georgia,serif' } });
  // Museo Minero MWINAS al sureste, con castillete y vagoneta en raíles
  {
    const mx = ANDORRA.museum.x, mz = -548;
    building(mx, mz, 30, 19, 10.5, Math.PI,
      { color: 0xd8c8a8, flat: true, sign: ['MUSEO MINERO', 'MWINAS ⛏️'],
        signOpts: { bg: '#2b2f36', fg: '#ffd166', border: '#ffd166', font: 'bold 66px Georgia,serif' } });
    // Castillete de mina: estructura metálica con rueda de extracción
    const cast = new THREE.Group();
    const steel = mat(0x4a4238, 0.55);
    for (const [lx, lz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) {
      const leg = box(0.55, 21, 0.55, steel, lx * 0.72, 10.5, lz * 0.72);
      leg.rotation.z = lx > 0 ? 0.1 : -0.1; leg.rotation.x = lz > 0 ? -0.1 : 0.1;
      cast.add(leg);
    }
    for (const y of [5, 10, 15, 19.6]) {
      cast.add(box(7.6 - y * 0.12, 0.4, 0.4, steel, 0, y, -3.1 + y * 0.045));
      cast.add(box(7.6 - y * 0.12, 0.4, 0.4, steel, 0, y, 3.1 - y * 0.045));
      cast.add(box(0.4, 0.4, 7.6 - y * 0.12, steel, -3.1 + y * 0.045, y, 0));
      cast.add(box(0.4, 0.4, 7.6 - y * 0.12, steel, 3.1 - y * 0.045, y, 0));
    }
    mineWheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.24, 10, 28), mat(0x8c2f26, 0.5));
    rim.castShadow = true; mineWheel.add(rim);
    for (let i = 0; i < 6; i++) {
      const spoke = box(0.24, 5.2, 0.24, steel, 0, 0, 0, false);
      spoke.rotation.z = i * Math.PI / 3; mineWheel.add(spoke);
    }
    mineWheel.add(cyl(0.5, 0.5, 0.8, steel, 0, 0, 0, 12));
    mineWheel.position.set(0, 20.6, 0); mineWheel.rotation.y = Math.PI / 2;
    cast.add(mineWheel);
    cast.add(box(4.6, 0.4, 4.6, MAT.roofDark, 0, 23.9, 0));
    cast.position.set(mx + 24, 0, mz + 2); scene.add(cast);
    addCollider(mx + 24, mz + 2, 4.2, 4.2);
    // Raíles con traviesas frente al museo y vagoneta cargada de carbón
    for (const dz of [-0.75, 0.75]) scene.add(box(46, 0.14, 0.16, MAT.metal, mx, 0.22, -562 + dz, false));
    for (let i = 0; i < 24; i++) scene.add(box(0.5, 0.1, 2.3, mat(0x5a4632), mx - 22 + i * 1.95, 0.13, -562, false));
    mineCart = new THREE.Group();
    mineCart.add(roundedBox(2.5, 1.25, 1.7, mat(0x6e3b22, 0.6), 0, 1.0, 0, 0.14));
    mineCart.add(box(2.7, 0.18, 1.9, mat(0x4a2c18), 0, 1.68, 0, false));
    for (let i = 0; i < 7; i++)
      mineCart.add(blob(rand(0.3, 0.48), mat(0x1c1e22, 0.45), rand(-0.9, 0.9), 1.82, rand(-0.5, 0.5)));
    for (const [wx, wz] of [[-0.85, -0.75], [0.85, -0.75], [-0.85, 0.75], [0.85, 0.75]]) {
      const wheel = cyl(0.36, 0.36, 0.16, mat(0x2b2f36, 0.4), wx, 0.36, wz, 14);
      wheel.rotation.x = Math.PI / 2; mineCart.add(wheel);
    }
    mineCart.position.set(mx, 0, -562); scene.add(mineCart);
    const ms = sign(['⛏️ VISITA GUIADA', 'pulsa Acción en la puerta'], 8.5, 2,
      { bg: '#2b2f36', fg: '#ffd166', border: '#ffd166', font: 'bold 52px Arial,sans-serif' });
    ms.position.set(mx - 10, 2.6, -559.5); ms.rotation.y = Math.PI; scene.add(ms);
    scene.add(cyl(0.07, 0.07, 2.6, MAT.metal, mx - 10, 1.3, -559.5, 8));
  }
  // Casitas del pueblo alrededor de las calles
  building(cx - 52, cz - 46, 15, 11, 9, Math.PI / 2);
  building(cx + 56, cz - 44, 14, 11, 8.5, -Math.PI / 2);
  building(cx - 38, cz + 68, 15, 11, 10, Math.PI);
  building(cx + 6, cz + 70, 14, 11, 8, Math.PI);
  building(cx - 66, cz + 22, 13, 10, 8, Math.PI / 2);
  building(cx + 66, cz + 26, 13, 10, 9, -Math.PI / 2);
  building(cx - 64, cz - 66, 14, 11, 9.5, 0);
  building(cx + 42, cz - 68, 13, 10, 8, 0);
  building(cx - 70, cz - 24, 12, 10, 7.5, Math.PI / 2);
  building(cx + 70, cz - 66, 12, 10, 8, -Math.PI / 2);
  building(cx - 24, cz + 44, 13, 10, 8.5, Math.PI,
    { color: 0xe9dcc0, sign: 'PANADERÍA', signOpts: { bg: '#8a5a2b', fg: '#fff', border: '#f5efe0', font: 'bold 62px Georgia,serif' } });
  // Arco de bienvenida y señales
  for (const dz of [-7, 7]) { scene.add(box(1.3, 7.5, 1.3, mat(0xdcc7a2), cx + 24, 3.75, cz + 14 + dz)); addCollider(cx + 24, cz + 14 + dz, 0.9, 0.9); }
  const welcome = sign(['ANDORRA ⛏️', 'de Teruel, no del país'], 17, 3.4,
    { bg: '#2b2f36', fg: '#ffd166', border: '#ffd166', font: 'bold 84px Arial,sans-serif', w: 1024, h: 240 });
  welcome.position.set(cx + 24, 8.6, cz + 14); welcome.rotation.y = 0.9; scene.add(welcome);
  roadSign(-186, -498, 0.6, ['A-1407 →', 'Andorra ⛏️']);
  roadSign(cx + 16, cz + 26, -0.9, ['← A-1407', 'Calanda']);
  streetSign(cx - 24, cz + 18, 0, 'PLAZA DE ANDORRA');
  streetSign(cx + 14, cz - 40, 0, 'CALLE DE LA NATIVIDAD');
  streetSign(cx + 34, cz + 40, 0, 'CALLE DEL MUSEO MINERO');
  // Chimenea de la térmica en el horizonte noroeste, con su cartel nostálgico
  {
    const { x: chx, z: chz } = ANDORRA.chimney;
    const base = groundHeight(chx, chz);
    const stack = cyl(4.4, 7.4, 96, new THREE.MeshStandardMaterial({ color: 0xb8a894, roughness: 0.85, map: TEX.facade }), chx, base + 48, chz, 22);
    scene.add(stack);
    for (let i = 0; i < 3; i++) // franjas rojas y blancas de la coronación
      scene.add(cyl(4.55 - i * 0.22, 4.75 - i * 0.22, 5.5, mat(i % 2 ? 0xf2f0e6 : 0xc0392b, 0.7), chx, base + 84 + i * 5.5, chz, 22));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xff4444, emissive: 0xff2222, emissiveIntensity: 2.4 }));
    beacon.position.set(chx, base + 97.5, chz); scene.add(beacon);
    addCollider(chx, chz, 8.2, 8.2);
    // ── Complejo de la CENTRAL TÉRMICA DE ANDORRA, visitable a pie y en coche ──
    const TH = { x: -440, z: -668 };
    const thY = groundHeight(TH.x, TH.z);
    { // explanada de hormigón del recinto
      const pad = box(86, 0.16, 74, new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 1, map: TEX.asphalt }), TH.x, thY + 0.06, TH.z);
      pad.receiveShadow = true; scene.add(pad);
    }
    // Nave de turbinas hueca y visitable, con su turbina dentro
    const hall = interiorShell('termica', TH.x + 4, TH.z - 2, 0.12, 42, 20, 15,
      new THREE.MeshStandardMaterial({ color: 0xcfd4d6, roughness: 0.8, map: TEX.facade }),
      { doorW: 6, doorH: 6.5, flat: true, floor: 0x8d9296,
        sign: ['CENTRAL TÉRMICA DE ANDORRA', 'nave de turbinas · entra 🚪'],
        signOpts: { bg: '#2b2f36', fg: '#ffd166', border: '#ffd166', font: 'bold 52px Arial,sans-serif' } });
    { // turbina y generador dentro de la nave
      const tg = new THREE.Group(); hall.group.add(tg);
      const turb = cyl(2.6, 2.6, 15, MAT.metal, -6, 3.2, 0, 18); turb.rotation.z = Math.PI / 2; tg.add(turb);
      for (let i = 0; i < 6; i++) tg.add(cyl(2.85 - i * 0.16, 2.85 - i * 0.16, 0.5, mat(0x7d8894, 0.5), -12 + i * 2.2, 3.2, 0, 18)).children;
      tg.children.slice(1).forEach(r => { r.rotation.z = Math.PI / 2; });
      tg.add(box(8, 4.4, 5.4, mat(0x3f6d8e, 0.55), 6.5, 2.2, 0));   // generador
      tg.add(box(4.5, 3, 4, mat(0xb3543a, 0.6), 14, 1.5, 0));        // transformador
      const ts = sign(['TURBINA · 350 MW', 'el carbón movía el Bajo Aragón'], 11, 2.4,
        { bg: '#2b2f36', fg: '#ffd166', border: '#ffd166', font: 'bold 52px Arial,sans-serif' });
      ts.position.set(0, 8.6, -9.4); tg.add(ts);
      for (let i = 0; i < 5; i++) { // tuberías de vapor
        const pipe = cyl(0.32, 0.32, 12, MAT.metal, -14 + i * 6.5, 9.5, -6.5, 10);
        pipe.rotation.x = 0.5; tg.add(pipe);
      }
    }
    // Torres de refrigeración con vapor
    [[TH.x - 30, TH.z + 18], [TH.x - 30, TH.z - 16]].forEach(([tx, tz]) => {
      const tower = cyl(6.4, 8.6, 21, new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.95, map: TEX.facade }), tx, thY + 10.5, tz, 20);
      scene.add(tower);
      scene.add(cyl(6.9, 6.9, 1.1, mat(0xb8a894, 0.9), tx, thY + 21.4, tz, 20));
      addCollider(tx, tz, 9.2, 9.2);
      thermalSteam.push({ x: tx, y: thY + 22.5, z: tz });
    });
    // Silos y parque de carbón con montañas negras
    for (let i = 0; i < 3; i++) {
      const sx = TH.x + 30, sz = TH.z - 22 + i * 11;
      scene.add(cyl(4.6, 4.6, 17, mat(0xc9ced2, 0.65), sx, thY + 8.5, sz, 16));
      const cap2 = new THREE.Mesh(new THREE.ConeGeometry(5, 2.6, 16), MAT.roofDark);
      cap2.position.set(sx, thY + 18.3, sz); cap2.castShadow = true; scene.add(cap2);
      addCollider(sx, sz, 5.2, 5.2);
    }
    const coalMat = mat(0x23262b, 1);
    [[TH.x + 18, TH.z + 26, 8, 5.5], [TH.x + 30, TH.z + 22, 6.4, 4.4], [TH.x + 8, TH.z + 29, 5.4, 3.8],
     [TH.x - 14, TH.z + 28, 7, 4.8], [TH.x - 24, TH.z + 30, 5.6, 4]].forEach(([px2, pz2, r2, h2]) => {
      const pile = new THREE.Mesh(new THREE.ConeGeometry(r2, h2, 18), coalMat);
      pile.position.set(px2, thY + h2 / 2, pz2); pile.castShadow = pile.receiveShadow = true;
      scene.add(pile); addCollider(px2, pz2, r2 * 0.82, r2 * 0.82);
    });
    const coalSign = sign(['PARQUE DE CARBÓN', 'de las minas de Andorra ⛏️'], 11, 2.4,
      { bg: '#23262b', fg: '#ffd166', border: '#ffd166', font: 'bold 54px Arial,sans-serif' });
    coalSign.position.set(TH.x + 16, thY + 3.2, TH.z + 34); coalSign.rotation.y = 0.25; scene.add(coalSign);
    // Cintas de carbón: del parque a la nave, con trozos en movimiento
    const belt = (x1, z1, x2, z2, y1, y2) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const bg2 = new THREE.Group();
      bg2.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      bg2.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      bg2.rotation.x = -Math.atan2(y2 - y1, len);
      bg2.add(box(1.7, 0.35, len, mat(0x3a3f46, 0.8), 0, 0, 0));
      bg2.add(box(0.18, 0.7, len, MAT.metal, -0.85, 0.3, 0));
      bg2.add(box(0.18, 0.7, len, MAT.metal, 0.85, 0.3, 0));
      for (let i = 0; i < 7; i++) {
        const lump = box(0.85, 0.5, 0.85, coalMat, rand(-0.3, 0.3), 0.45, -len / 2 + (i / 7) * len);
        bg2.add(lump); beltCoal.push({ mesh: lump, len, off: i / 7 });
      }
      scene.add(bg2);
      for (const f of [0.18, 0.5, 0.82]) { // patas de apoyo
        const lx = lerp(x1, x2, f), lz = lerp(z1, z2, f), ly = lerp(y1, y2, f);
        scene.add(cyl(0.22, 0.22, Math.max(1, ly - thY), MAT.metal, lx, (ly + thY) / 2, lz, 8));
      }
    };
    belt(TH.x + 16, TH.z + 24, TH.x + 8, TH.z + 8, thY + 2.2, thY + 11.5);
    belt(TH.x + 8, TH.z + 8, TH.x + 2, TH.z - 6, thY + 11.5, thY + 13.2);
    // Valla perimetral con puerta abierta al este (se entra en coche)
    const fenceMat = mat(0x6d7680, 0.6);
    const fenceRun = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(2, Math.round(len / 6));
      for (let i = 0; i <= n; i++)
        scene.add(cyl(0.09, 0.09, 2.6, fenceMat, lerp(x1, x2, i / n), thY + 1.3, lerp(z1, z2, i / n), 6));
      const rail = box(0.1, 0.12, len, fenceMat, (x1 + x2) / 2, thY + 2.45, (z1 + z2) / 2);
      rail.rotation.y = Math.atan2(x2 - x1, z2 - z1); scene.add(rail);
      const mesh2 = box(0.05, 2.1, len, new THREE.MeshStandardMaterial({ color: 0x8d97a1, roughness: 0.7, transparent: true, opacity: 0.4 }),
        (x1 + x2) / 2, thY + 1.25, (z1 + z2) / 2);
      mesh2.rotation.y = Math.atan2(x2 - x1, z2 - z1); scene.add(mesh2);
      const steps = Math.ceil(len / 3.4);
      for (let i = 0; i < steps; i++)
        addCollider(lerp(x1, x2, (i + 0.5) / steps), lerp(z1, z2, (i + 0.5) / steps), 1.9, 1.9);
    };
    fenceRun(TH.x - 43, TH.z - 37, TH.x + 43, TH.z - 37);   // norte
    fenceRun(TH.x - 43, TH.z + 37, TH.x + 43, TH.z + 37);   // sur
    fenceRun(TH.x - 43, TH.z - 37, TH.x - 43, TH.z + 37);   // oeste
    fenceRun(TH.x + 43, TH.z - 37, TH.x + 43, TH.z + 6);    // este, tramo norte
    fenceRun(TH.x + 43, TH.z + 20, TH.x + 43, TH.z + 37);   // este, tramo sur (puerta entre +6 y +20)
    const gate = sign(['CENTRAL TÉRMICA DE ANDORRA', 'ENDESA · 1979–2020 · puerta abierta'], 15, 3.2,
      { bg: '#2b2f36', fg: '#ffd166', border: '#ffd166', font: 'bold 52px Arial,sans-serif', w: 1024, h: 220 });
    gate.position.set(TH.x + 45, thY + 4.6, TH.z + 13); gate.rotation.y = Math.PI / 2; scene.add(gate);
    scene.add(cyl(0.16, 0.16, 4.6, MAT.metal, TH.x + 45, thY + 2.3, TH.z + 7.5, 8));
    scene.add(cyl(0.16, 0.16, 4.6, MAT.metal, TH.x + 45, thY + 2.3, TH.z + 18.5, 8));
    streetSign(-404, -622, -0.7, 'CENTRAL TÉRMICA →');
    const cs = sign(['CENTRAL TÉRMICA DE ANDORRA', 'demolida en la realidad (2022) · aquí sigue en pie'],
      15, 3.2, { bg: '#2b2f36', fg: '#ffd166', border: '#ffd166', font: 'bold 54px Arial,sans-serif', w: 1024, h: 220 });
    cs.position.set(-392, groundHeight(-392, -646) + 3.4, -646); cs.rotation.y = 1.15; scene.add(cs);
    scene.add(cyl(0.09, 0.09, 3.4, MAT.metal, -392, groundHeight(-392, -646) + 1.7, -646, 8));
  }
  // Ermita de San Macario en alto, al noreste del casco
  {
    const ex = ANDORRA.ermita.x, ez = ANDORRA.ermita.z, ey = groundHeight(ex, ez);
    building(ex, ez, 10, 14, 6.5, -0.5,
      { color: 0xf0e6d2, sign: 'ERMITA DE SAN MACARIO', signOpts: { font: 'bold 50px Georgia,serif' }, onHill: true });
    scene.add(cyl(1.5, 1.8, 7.5, MAT.white, ex + 7, ey + 3.4, ez + 4, 10));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.4, 10), MAT.roofDark);
    cap.position.set(ex + 7, ey + 8.4, ez + 4); cap.castShadow = true; scene.add(cap);
    addCollider(ex + 7, ez + 4, 1.9, 1.9);
  }
  // Olivares andorranos alrededor del pueblo
  for (let i = 0; i < 42; i++) {
    const x = cx + srange(-150, 150), z = cz + srange(-110, 120);
    if (x > ANDORRA.minX - 8 && x < ANDORRA.maxX + 8 && z > ANDORRA.minZ - 8 && z < ANDORRA.maxZ + 8) continue;
    if (dist2d(x, z, ANDORRA.chimney.x, ANDORRA.chimney.z) < 34) continue;
    tree(x, z, 'olive', srange(0.9, 1.3));
  }
}
// Vida de Andorra: la vagoneta va y viene y la rueda del castillete gira
function updateAndorra(dt, t) {
  if (mineWheel) mineWheel.rotation.x += dt * 0.55;
  for (const b of beltCoal) // trozos de carbón subiendo por las cintas
    b.mesh.position.z = -b.len / 2 + ((b.off + t * 0.045) % 1) * b.len;
  if (Math.random() < dt * 2.2) // vapor de las torres de refrigeración
    for (const st of thermalSteam)
      spawnPuff(st.x + rand(-2, 2), st.y, st.z + rand(-2, 2), 0xf4f7f9, 2.6, 3.2, 3.4, 2.6, 0.5);
  if (mineCart) {
    mineCartT += dt * 0.14;
    const u = 0.5 + 0.5 * Math.sin(mineCartT); // ida y vuelta por los raíles
    mineCart.position.x = ANDORRA.museum.x - 19 + u * 38;
    mineCart.position.y = Math.abs(Math.sin(t * 9)) * 0.03; // traqueteo
    mineCart.rotation.z = Math.sin(t * 9) * 0.012;
  }
}
// Visita guiada al Museo Minero MWINAS (actividad tranquila, con Acción)
let museumCd = 0;
function visitMuseum() {
  if (museumCd > 0) { toast('⛏️ El guía está con otro grupo… vuelve en un momento.', 2.4); return false; }
  museumCd = 20;
  const first = state.museumVisits === 0;
  state.museumVisits++;
  sfx.pickup();
  const lines = [
    '⛏️ Guía: «Bienvenidos al Museo Minero MWINAS. Andorra creció con el carbón…»',
    '⛏️ «La vagoneta que veis fuera bajaba cargada de la galería, turno tras turno.»',
    '⛏️ «Y la chimenea de la térmica marcaba el horizonte. Ya no está, pero la memoria sí.»',
    first ? '⛏️ Fin de la visita: te regalan una lamparita de minero. +40 € por la propina del grupo.'
          : '⛏️ Fin de la visita. El guía te guiña: «Tú ya eres de la casa.»',
  ];
  lines.forEach((line, i) => setTimeout(() => toast(line, 3.6), i * 1900));
  if (first) { state.money += 40; setTimeout(() => { sfx.money(); updateHUD(); }, lines.length * 1900); }
  spawnParticles(ANDORRA.museum.door.x, 2.2, ANDORRA.museum.door.z, 0xffd166, 14, 2.6, 0.9);
  save(); updateHUD();
  return true;
}


for (let row = 0; row < 9; row++) for (let col = 0; col < 12; col++) {
  const x = 345 + col * 13 + srange(-1.5, 1.5), z = -18 + row * 17 + srange(-2, 2);
  if (dist2d(x, z, 430, 40) < 14) continue;
  tree(x, z, 'peach', srange(0.9, 1.2));
}
for (let row = 0; row < 6; row++) for (let col = 0; col < 8; col++)
  tree(196 + col * 14 + srange(-2, 2), 168 + row * 16 + srange(-2, 2), 'peach', srange(0.9, 1.15));
for (let i = 0; i < 130; i++) tree(srange(-500, -170), srange(120, 360), 'olive', srange(0.9, 1.35));
for (let i = 0; i < 46; i++) tree(srange(360, 540), srange(150, 300), 'olive', srange(0.9, 1.3));
for (let i = 0; i < 240; i++) { const x = srange(-540, -210), z = srange(-440, -150); if (dist2d(x, z, -392, -288) < 30) continue; tree(x, z, 'pine', srange(1, 1.7)); }
for (let i = 0; i < 70; i++) { const x = srange(-520, 520), z = srange(400, 540); if (inCalandina(x, z, 14)) continue; tree(x, z, 'pine', srange(1, 1.6)); }
for (let i = 0; i < 40; i++) { const x = srange(-300, -140), z = srange(-210, -60); if (dist2d(x, z, -222, -128) < 22) continue; tree(x, z, 'pine', srange(0.9, 1.4)); }
for (const [x, z] of [[-40, 24], [40, 24], [-40, -14], [44, -14], [-152, 30], [-138, 44], [-166, 44], [20, 52], [-24, 52]]) tree(x, z, 'leaf', 1.15);
for (let i = 0; i < 60; i++) tree(srange(255, 320), srange(-320, 300), 'leaf', srange(1, 1.5));
for (let i = 0; i < 34; i++) tree(srange(-420, 220), srange(38, 56), 'leaf', srange(0.9, 1.3));
for (const [x, z] of [[-58, 18], [58, 18], [-120, 52], [48, 62], [122, 30], [-196, 52], [150, 108], [-70, 92]]) pushInst('bin', x, 0.65, z, srand() * 3);
for (const [x, z, r] of [[-30, 30, 0], [30, 30, Math.PI], [-152, 18, 0], [196, 10, 0], [84, -16, Math.PI / 2]]) pushInst('bench', x, 0.45, z, r);
for (let i = 0; i < 6; i++) pushInst('cone', -88 + i * 3.4, 0.4, 110, 0);
// Copa de árbol: esfera deformada con ruido (redonda pero orgánica)
function canopyGeo(r, seedOff = 0) {
  const geo = new THREE.SphereGeometry(r, 14, 10);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 2.1 + seedOff) * Math.cos(v.y * 1.7 + seedOff * 2) * Math.sin(v.z * 2.4);
    v.multiplyScalar(1 + n * 0.14);
    pos.setXYZ(i, v.x, v.y * 0.88, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
// Pino: perfil en pisos con lathe, como los del Desierto
const pineGeo = new THREE.LatheGeometry(
  [[0.01, 3.4], [0.75, 2.2], [0.42, 2.05], [1.25, 1.0], [0.7, 0.85], [1.85, -0.5], [1.1, -0.75], [2.05, -2.1], [0.4, -2.5], [0.01, -2.6]]
    .map(([x, y]) => new THREE.Vector2(x, y)), 12);
const lampGlowMat = new THREE.MeshBasicMaterial({ map: TEX.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
buildInstanced('windowFrame', new THREE.BoxGeometry(1.45, 1.9, 0.1), MAT.white);
buildInstanced('window', new THREE.BoxGeometry(1.22, 1.68, 0.14), MAT.window);
buildInstanced('balcony', roundedBox(1.9, 0.16, 0.95, MAT.metal, 0, 0, 0, 0.07).geometry, MAT.metal);
buildInstanced('trunk', new THREE.CylinderGeometry(0.15, 0.3, 2.3, 10), MAT.trunk, true);
buildInstanced('canopy', canopyGeo(2.05, 1.3), MAT.leaf, true);
buildInstanced('pine', pineGeo, MAT.pine, true);
buildInstanced('olive', canopyGeo(1.85, 4.1), MAT.olive, true);
buildInstanced('peach', canopyGeo(1.8, 7.7), MAT.peachLeaf, true);
buildInstanced('lampPole', new THREE.CylinderGeometry(0.08, 0.13, 5.3, 10), MAT.metal);
buildInstanced('lampHead', new THREE.SphereGeometry(0.34, 14, 10), MAT.lampHead);
{ // halo: dos planos cruzados por farola (instanciado, aditivo, solo de noche)
  const list = instanced.lampGlow;
  if (list.length) {
    const geo = new THREE.PlaneGeometry(3.4, 3.4);
    const im = new THREE.InstancedMesh(geo, lampGlowMat, list.length * 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((it, i) => {
      for (let k = 0; k < 2; k++) {
        e.set(0, k * Math.PI / 2, 0); q.setFromEuler(e);
        m4.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(1, 1, 1));
        im.setMatrixAt(i * 2 + k, m4);
      }
    });
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
    scene.add(im);
  }
}
buildInstanced('bench', roundedBox(2.2, 0.55, 0.7, mat(0x7a5230), 0, 0, 0, 0.16).geometry, mat(0x7a5230));
buildInstanced('bin', new THREE.CylinderGeometry(0.58, 0.5, 1.3, 14), mat(0x2e6b46));
buildInstanced('cone', new THREE.ConeGeometry(0.34, 0.8, 14), mat(0xe86a2a));
buildInstanced('dash', new THREE.BoxGeometry(0.32, 0.05, 3.2), mat(0xf5f2e4));
// Hierba instanciada que se mece con el cierzo (solo Media/Alta/Ultra; la
// cantidad visible la manda el preset). Matas en huerta, olivares y orillas.
const grassState = { mesh: null, total: 0 };
{
  const bladeGeo = new THREE.ConeGeometry(0.16, 0.85, 5);
  bladeGeo.translate(0, 0.42, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x6f9a48, roughness: 1, flatShading: true });
  const MAXG = 5200;
  const im = new THREE.InstancedMesh(bladeGeo, bladeMat, MAXG);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const zones = [[190, 620, -40, 320], [-430, -120, 90, 360], [-520, -120, -420, -120], [-120, 220, 300, 520], [-470, -190, -730, -510]];
  for (let i = 0; i < MAXG; i++) {
    const zn = zones[i % zones.length];
    const x = srange(zn[0], zn[1]), z = srange(zn[2], zn[3]);
    e.set(srange(-0.14, 0.14), srand() * 6.28, srange(-0.14, 0.14)); q.setFromEuler(e);
    v.set(x, groundHeight(x, z), z);
    const k = srange(0.7, 1.7); sc.set(k, k * srange(0.8, 1.5), k);
    m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    im.setColorAt(i, new THREE.Color().setHSL(0.26 + srand() * 0.05, 0.45, 0.3 + srand() * 0.18));
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.receiveShadow = true; im.frustumCulled = false;
  scene.add(im);
  grassState.mesh = im; grassState.total = MAXG;
}
// Espuma en la orilla del embalse y al pie de la presa (anillos translúcidos)
const foamMat = new THREE.MeshBasicMaterial({ color: 0xeaf6fb, transparent: true, opacity: 0.5, depthWrite: false });
const foamMeshes = [];
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(112, 118, 48), foamMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(28, 0.42, 452); ring.scale.set(1.25, 0.82, 1);
  scene.add(ring); foamMeshes.push(ring);
  const damFoam = new THREE.Mesh(new THREE.PlaneGeometry(140, 5), foamMat);
  damFoam.rotation.x = -Math.PI / 2; damFoam.rotation.z = 0.08; damFoam.position.set(28, 0.44, 370);
  scene.add(damFoam); foamMeshes.push(damFoam);
}
// Luces puntuales de farola: pool pequeño que sigue al jugador de noche
// (tiñen el suelo de verdad; la cantidad la manda el preset de calidad).
const lampLightPool = [];
let lampPoolT = 0, lampPoolCache = []; // reordenar farolas solo 2 veces/s
for (let i = 0; i < 6; i++) {
  const pl = new THREE.PointLight(0xffbe78, 0, 34, 1.8);
  scene.add(pl); lampLightPool.push(pl);
}
// Cielo: sol, luna, estrellas y nubes
const sunBall = new THREE.Mesh(new THREE.SphereGeometry(26, 18, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: false }));
scene.add(sunBall);
const moonBall = new THREE.Mesh(new THREE.SphereGeometry(15, 18, 12), new THREE.MeshBasicMaterial({ color: 0xe8ecf4, fog: false }));
scene.add(moonBall);
const starGeo = new THREE.BufferGeometry();
{ const pts = []; for (let i = 0; i < 700; i++) { const a = srand() * Math.PI * 2, e = Math.asin(srand() * 0.96); pts.push(Math.cos(a) * Math.cos(e) * 1100, Math.sin(e) * 1100, Math.sin(a) * Math.cos(e) * 1100); } starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); }
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
scene.add(new THREE.Points(starGeo, starMat));
const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.8, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.12 });
for (let i = 0; i < 22; i++) {
  const g = new THREE.Group();
  for (let j = 0; j < 7; j++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(srange(6, 14), 12, 9), cloudMat);
    s.position.set(j * srange(5, 9) - 18, srange(-2.5, 3.5), srange(-6, 6));
    s.scale.y = 0.5; g.add(s);
  }
  g.position.set(srange(-650, 650), srange(120, 175), srange(-550, 550));
  scene.add(g); clouds.push(g);
}

// Cúpula de cielo: degradado cenit/horizonte que sigue la hora del día
const skyUniforms = {
  topColor: { value: new THREE.Color(0x4a90d9) },
  horizonColor: { value: new THREE.Color(0xcfe4f2) },
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(1250, 24, 14),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; varying vec3 vP;' +
      'void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.12, 0.0, 1.0);' +
      ' gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.75)), 1.0); }',
  }));
skyDome.renderOrder = -10; skyDome.frustumCulled = false;
scene.add(skyDome);
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
sunGlow.scale.set(420, 420, 1); scene.add(sunGlow);

// --- Personajes articulados -------------------------------------------------
function makePerson({ skin = 0xe8b48c, shirt = 0xb23a48, pants = 0x2c3e63, hair = 0x3a2818, hat = null, dress = false, curly = false } = {}) {
  const g = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.98; g.add(hips);
  const skinMat = mat(skin, 0.65), shirtMat = mat(shirt, 0.9), pantsMat = mat(pants, 0.95);
  // Torso redondeado (cápsula achatada) + cintura y cuello
  const torso = capsule(0.3, 0.42, shirtMat, 0, 0.4, 0);
  torso.scale.set(1.08, 1, 0.72); hips.add(torso);
  if (dress) {
    const skirt = cyl(0.3, 0.56, 0.8, shirtMat, 0, -0.22, 0, 18);
    hips.add(skirt);
    hips.add(blob(0.56, shirtMat, 0, -0.6, 0, 1, 0.22, 1)); // bajo del vestido redondeado
  }
  const headG = new THREE.Group(); headG.position.y = 0.92; hips.add(headG);
  const head = blob(0.27, skinMat, 0, 0.22, 0, 0.94, 1.05, 0.98);
  headG.add(head);
  // Cara: ojos con brillo, cejas, nariz, boca y orejas
  for (const sd of [-1, 1]) {
    headG.add(blob(0.04, mat(0x1a1410, 0.3), sd * 0.1, 0.26, 0.24, 1, 1.3, 0.55)); // ojo
    const brow = roundedBox(0.11, 0.028, 0.03, mat(hair), sd * 0.1, 0.355, 0.245, 0.012);
    brow.rotation.z = sd * -0.12; headG.add(brow);
  }
  headG.add(blob(0.045, skinMat, 0, 0.17, 0.27, 0.8, 1.15, 0.9)); // nariz
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 14, Math.PI * 0.85), mat(0x8a4a3a, 0.7));
  mouth.position.set(0, 0.1, 0.245); mouth.rotation.z = Math.PI * 1.08; headG.add(mouth);
  // Pelo con volumen: casquete desplazado hacia atrás + laterales
  const hairMat = mat(hair, 0.95);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairM.position.set(0, 0.28, -0.035); hairM.scale.set(0.98, 1, 1.02); hairM.castShadow = true; headG.add(hairM);
  if (curly) { // pelo rizado: bolitas alrededor de la parte alta de la cabeza
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, ring = i % 3;
      const r = 0.245 - ring * 0.055, y = 0.35 + ring * 0.1;
      headG.add(blob(0.088, hairMat, Math.sin(a) * r, y, Math.cos(a) * r - 0.03));
    }
    headG.add(blob(0.14, hairMat, 0, 0.58, -0.03));
  }
  if (hat) {
    headG.add(cyl(0.44, 0.46, 0.045, mat(hat, 0.9), 0, 0.45, 0, 20));
    headG.add(blob(0.27, mat(hat, 0.9), 0, 0.5, 0, 1, 0.72, 1)); // copa abombada
  }
  const limbs = {};
  for (const sd of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sd * 0.37, 0.68, 0); hips.add(arm);
    arm.add(capsule(0.1, 0.42, shirtMat, 0, -0.34, 0)); // brazo (manga) redondeado
    arm.add(blob(0.095, skinMat, 0, -0.72, 0, 0.9, 1.1, 0.95)); // mano
    arm.rotation.z = sd * 0.09;
    const leg = new THREE.Group(); leg.position.set(sd * 0.16, 0.02, 0); hips.add(leg);
    leg.add(capsule(0.115, 0.55, dress ? skinMat : pantsMat, 0, -0.42, 0));
    const shoe = roundedBox(0.2, 0.13, 0.38, mat(0x2b2b2b, 0.7), 0, -0.93, 0.07, 0.055);
    leg.add(shoe);
    limbs[sd < 0 ? 'armL' : 'armR'] = arm; limbs[sd < 0 ? 'legL' : 'legR'] = leg;
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, hips, headG, ...limbs, phase: Math.random() * 6 };
}
function animatePerson(p, speed, dt, t) {
  p.phase += dt * (2.2 + speed * 1.55);
  const amp = clamp(speed / 5.5, 0, 1) * 0.85;
  const s = Math.sin(p.phase) * amp;
  p.legL.rotation.x = s; p.legR.rotation.x = -s;
  p.armL.rotation.x = -s * 0.8; p.armR.rotation.x = s * 0.8;
  p.hips.position.y = 0.98 + Math.abs(Math.cos(p.phase)) * 0.07 * amp + Math.sin(t * 1.7 + p.phase * 0.1) * 0.012;
  p.hips.rotation.z = Math.sin(p.phase) * 0.05 * amp;
  if (speed < 0.15) { p.armL.rotation.x *= 0.2; p.armR.rotation.x *= 0.2; p.legL.rotation.x *= 0.2; p.legR.rotation.x *= 0.2; }
}
const bubbleCache = new Map();
function makeBubble() {
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
  spr.scale.set(3.4, 1.25, 1); spr.position.y = 2.75; spr.visible = false;
  return spr;
}
function shout(ped, text, dur = 1.8) {
  if (!ped.bubble) return;
  if (!bubbleCache.has(text)) {
    const long = text.length > 22;
    const c = document.createElement('canvas'); c.width = long ? 560 : 384; c.height = long ? 210 : 140;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,252,240,.96)'; g.strokeStyle = '#7a1f2b'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(8, 8, c.width - 16, c.height - 36, 26); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(c.width / 2 - 24, c.height - 30); g.lineTo(c.width / 2, c.height - 4); g.lineTo(c.width / 2 + 24, c.height - 30); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#33241a'; g.font = `bold ${long ? 40 : 44}px Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!long) g.fillText(text, 192, 62);
    else { // preguntas de Don Síndrome: a dos o tres líneas
      const words = text.split(' '), lines = [];
      let line = '';
      for (const w of words) {
        if ((line + ' ' + w).trim().length > 24 && line) { lines.push(line); line = w; }
        else line = (line + ' ' + w).trim();
      }
      if (line) lines.push(line);
      lines.slice(0, 3).forEach((ln, i) => g.fillText(ln, c.width / 2, 52 + i * 46));
    }
    bubbleCache.set(text, new THREE.CanvasTexture(c));
  }
  ped.bubble.scale.set(text.length > 22 ? 4.6 : 3.4, text.length > 22 ? 1.72 : 1.25, 1);
  ped.bubble.material.map = bubbleCache.get(text);
  ped.bubble.material.needsUpdate = true;
  ped.bubble.visible = true;
  ped.shoutT = dur;
}
const player = makePerson({ shirt: 0x7a1f2b, pants: 0x27324a, hat: 0x1c2438 });
player.group.position.set(0, 0, 26);
scene.add(player.group);
const playerState = { x: 0, z: 26, y: 0, vy: 0, heading: Math.PI, speed: 0, grounded: true };
const PED_SPOTS = [[0, 26], [-30, 16], [30, 16], [-70, -10], [70, -8], [-116, 24], [40, 40], [-152, 30], [-50, -60], [100, -40], [150, 100], [-100, 60], [20, -70], [-180, -20]];
const peds = [];
for (let i = 0; i < 26; i++) {
  const p = makePerson({
    skin: pick([0xe8b48c, 0xd99e72, 0xc98a5e, 0xf0c8a0]),
    shirt: pick([0x457b9d, 0xe9c46a, 0x2a7f62, 0xd96c4f, 0x8e6cc8, 0xf2f0e6, 0x7a1f2b, 0x33415c]),
    pants: pick([0x2c3e63, 0x4a4a4a, 0x6b5a44, 0x222831]),
    hair: pick([0x2a1c10, 0x4a2f1c, 0x8a8a8a, 0xc9a86a]),
    dress: srand() < 0.35, hat: srand() < 0.25 ? pick([0xe9c46a, 0x8a6a44, 0xf2f0e6]) : null,
  });
  const spot = pick(PED_SPOTS);
  p.group.position.set(spot[0] + rand(-8, 8), 0, spot[1] + rand(-8, 8));
  scene.add(p.group);
  const bubble = makeBubble(); p.group.add(bubble);
  peds.push({ ...p, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false, x: p.group.position.x, z: p.group.position.z, tx: spot[0], tz: spot[1], heading: rand(0, 6.28), speed: rand(1.1, 1.9), wait: rand(0, 3), scared: 0, fallen: 0 });
}

for (let i = 0; i < 3; i++) {
  const gp = makePerson({ shirt: 0x14532d, pants: 0x14532d, hat: 0x0e3d21, hair: 0x1a1a1a });
  const spot = [[14, 30], [-64, -4], [118, 44]][i];
  gp.group.position.set(spot[0], 0, spot[1]);
  scene.add(gp.group);
  const bubble = makeBubble(); gp.group.add(bubble);
  peds.push({ ...gp, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: true,
    x: spot[0], z: spot[1], tx: spot[0], tz: spot[1], heading: rand(0, 6.28),
    speed: 1.5, wait: rand(0, 2), scared: 0, fallen: 0 });
}

// --- Mohamed, el vecino de la escena inicial --------------------------------
// Piel morena, pelo rizado negro y chándal con franja: inconfundible en la plaza.
const mohamedPerson = makePerson({ skin: 0x8a5a3b, shirt: 0x147d6f, pants: 0x232a35, hair: 0x14100c, curly: true });
mohamedPerson.hips.add(roundedBox(0.62, 0.12, 0.46, mat(0xf2f0e6), 0, 0.52, 0, 0.05)); // franja del chándal
for (const arm of [mohamedPerson.armL, mohamedPerson.armR])
  arm.add(capsule(0.105, 0.06, mat(0xf2f0e6), 0, -0.14, 0));
mohamedPerson.group.position.set(-7, 0, 4);
scene.add(mohamedPerson.group);
const mohamedBubble = makeBubble(); mohamedPerson.group.add(mohamedBubble);
{ // nombre visible sobre la cabeza
  const c = document.createElement('canvas'); c.width = 320; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,14,28,.72)'; g.beginPath(); g.roundRect(30, 10, 260, 58, 29); g.fill();
  g.fillStyle = '#ffd166'; g.font = 'bold 40px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Mohamed', 160, 41);
  const nameSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  nameSpr.scale.set(2.3, 0.58, 1); nameSpr.position.y = 2.42;
  mohamedPerson.group.add(nameSpr);
}
// El cigarro (aparece en su mano cuando se lo das, con brasa)
const cigarro = new THREE.Group();
{
  const body = cyl(0.022, 0.022, 0.34, mat(0xf6f2e8), 0, 0, 0, 8);
  body.rotation.x = Math.PI / 2; cigarro.add(body);
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xff7b2e, emissive: 0xff5a00, emissiveIntensity: 2.4 }));
  ember.position.z = 0.19; cigarro.add(ember);
  cigarro.position.set(0, -0.68, 0.14); cigarro.visible = false;
  mohamedPerson.armR.add(cigarro);
}
const mohamed = { ...mohamedPerson, bubble: mohamedBubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0,
  isGuard: false, isMohamed: true, greetCd: 0, x: -7, z: 4, tx: 0, tz: 20,
  heading: Math.PI, speed: 1.6, wait: 0, scared: 0, fallen: 0 };
peds.push(mohamed);
const MOHAMED_SPOTS = [[0, 20], [-34, -4], [-66, -6], [16, 28], [-14, 16]]; // plaza y Calle Mayor

// --- Alcañiz: dependientes de los kebabs y vecinos --------------------------
const ALCANIZ_SPOTS = [[800, -2], [782, -22], [818, -22], [800, 14], [776, 6], [824, 6], [800, -44]];
for (const kebab of kebabs) {
  const owner = makePerson({ skin: 0xa06a42, shirt: 0xf2f0e6, pants: 0x2b2f36, hair: 0x14100c, curly: true });
  owner.hips.add(roundedBox(0.56, 0.66, 0.14, mat(0x7a1f2b), 0, 0.3, 0.19, 0.06)); // delantal
  owner.group.position.set(kebab.ownerSpot.x, 0, kebab.ownerSpot.z);
  owner.group.rotation.y = kebab.rot;
  scene.add(owner.group);
  const bubble = makeBubble(); owner.group.add(bubble);
  const ped = { ...owner, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    isKebabOwner: true, kebab, stationary: true, greetCd: 0,
    x: kebab.ownerSpot.x, z: kebab.ownerSpot.z, tx: kebab.ownerSpot.x, tz: kebab.ownerSpot.z,
    heading: kebab.rot, speed: 0, wait: 999, scared: 0, fallen: 0 };
  kebab.owner = ped;
  peds.push(ped);
}
for (let i = 0; i < 7; i++) {
  const spot = ALCANIZ_SPOTS[i % ALCANIZ_SPOTS.length];
  const p = makePerson({
    skin: pick([0xe8b48c, 0xd99e72, 0xc98a5e, 0xa06a42]),
    shirt: pick([0x457b9d, 0xe9c46a, 0x2a7f62, 0xd96c4f, 0xf2f0e6, 0x7a1f2b]),
    pants: pick([0x2c3e63, 0x4a4a4a, 0x6b5a44]),
    hair: pick([0x2a1c10, 0x4a2f1c, 0x8a8a8a, 0x14100c]),
    dress: srand() < 0.3, curly: srand() < 0.25,
  });
  p.group.position.set(spot[0] + rand(-4, 4), 0, spot[1] + rand(-4, 4));
  scene.add(p.group);
  const bubble = makeBubble(); p.group.add(bubble);
  peds.push({ ...p, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    isAlcaniz: true, chatCd: rand(2, 9),
    x: p.group.position.x, z: p.group.position.z, tx: spot[0], tz: spot[1],
    heading: rand(0, 6.28), speed: rand(1.1, 1.8), wait: rand(0, 3), scared: 0, fallen: 0 });
}

// --- Andorra: vecinos mineros y tamborileros --------------------------------
for (let i = 0; i < 8; i++) {
  const spot = ANDORRA_SPOTS[i % ANDORRA_SPOTS.length];
  const p = makePerson({
    skin: pick([0xe8b48c, 0xd99e72, 0xc98a5e, 0xa06a42]),
    shirt: pick([0x457b9d, 0xe9c46a, 0x2a7f62, 0xd96c4f, 0xf2f0e6, 0x33415c, 0x7a1f2b]),
    pants: pick([0x2c3e63, 0x4a4a4a, 0x6b5a44]),
    hair: pick([0x2a1c10, 0x4a2f1c, 0x8a8a8a, 0x14100c]),
    dress: srand() < 0.3, curly: srand() < 0.2, hat: srand() < 0.2 ? 0x8a6a44 : null,
  });
  p.group.position.set(spot[0] + rand(-4, 4), 0, spot[1] + rand(-4, 4));
  scene.add(p.group);
  const bubble = makeBubble(); p.group.add(bubble);
  peds.push({ ...p, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    isAndorra: true, chatCd: rand(2, 9),
    x: p.group.position.x, z: p.group.position.z, tx: spot[0], tz: spot[1],
    heading: rand(0, 6.28), speed: rand(1.1, 1.8), wait: rand(0, 3), scared: 0, fallen: 0 });
}
const ANDORRA_LINES = ['¡De Andorra de Teruel, no del país!', 'Aquí también rompemos la hora 🥁',
  'La chimenea se echa de menos…', '¿Has visitado el Museo Minero? ⛏️',
  'Mi abuelo bajaba a la mina cada día.', 'En San Macario se ve todo el pueblo.',
  'Olivos y melocotón, como en Calanda.', '¡Aúpa Andorra!'];

// --- Coches detallados ------------------------------------------------------
const CAR_COLORS = [0xc0392b, 0x2471a3, 0xf2f0e6, 0x2b2b2b, 0x95a5a6, 0xe67e22, 0x27ae60, 0x7d3c98, 0xf1c40f, 0x5d8aa8];
const rimTex = canvasTex((g, w, h) => {
  g.fillStyle = '#394048'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.fillStyle = '#c7ced6';
  g.beginPath(); g.arc(0, 0, w * 0.48, 0, 7); g.fill();
  g.fillStyle = '#394048';
  for (let i = 0; i < 5; i++) {
    g.save(); g.rotate(i * Math.PI * 2 / 5);
    g.beginPath(); g.roundRect(-w * 0.09, -w * 0.44, w * 0.18, w * 0.3, 12); g.fill();
    g.restore();
  }
  g.fillStyle = '#e2e8ee'; g.beginPath(); g.arc(0, 0, w * 0.15, 0, 7); g.fill();
}, 128, 128, 1, 1);
const rimMat = new THREE.MeshStandardMaterial({ map: rimTex, roughness: 0.35, metalness: 0.5 });
function makeWheel(r = 0.37, width = 0.3) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.08, r - width * 0.36), width * 0.42, 10, 22), mat(0x17191c, 0.92));
  tire.rotation.y = Math.PI / 2; tire.castShadow = true; g.add(tire);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, width * 0.66, 18), rimMat);
  rim.rotation.z = Math.PI / 2; g.add(rim);
  return g;
}
const paintMats = []; // pinturas registradas: el clearcoat sigue a la calidad
function makeCar(color, { police = false, van = false, tractor = false } = {}) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: police ? 0xf4f6f8 : color, roughness: 0.28, metalness: 0.35,
    clearcoat: qualityPreset().clearcoat, clearcoatRoughness: 0.18, envMapIntensity: 1.15 });
  paintMats.push(paint);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x18242f, roughness: 0.06, metalness: 0.25, clearcoat: 1, envMapIntensity: 1.6 });
  const L = tractor ? 4.4 : van ? 5.4 : 4.5, W = tractor ? 2.2 : 1.95;
  if (tractor) {
    g.add(roundedBox(2.0, 1.05, 2.3, paint, 0, 1.28, 0.9, 0.3)); // capó redondeado
    g.add(blob(0.52, paint, 0, 1.32, 2.0, 1.7, 0.95, 0.7)); // morro
    g.add(roundedBox(1.85, 1.75, 1.85, glass, 0, 2.35, -1.1, 0.28)); // cabina acristalada
    g.add(roundedBox(2.0, 0.24, 2.0, paint, 0, 3.32, -1.1, 0.1));
    for (const sd of [-1, 1]) { // guardabarros traseros en arco
      const fender = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.16, 8, 18, Math.PI), paint);
      fender.position.set(sd * 0.92, 0.85, -1.25); fender.rotation.y = Math.PI / 2; fender.castShadow = true; g.add(fender);
    }
    g.add(cyl(0.09, 0.11, 1.5, MAT.metal, 0.7, 2.5, 0.7, 10));
    g.add(blob(0.13, mat(0x2b2f36, 0.6), 0.7, 3.28, 0.7)); // sombrerete del escape
  } else if (van) {
    // Furgoneta/autobús: perfil lateral curvado de una pieza
    g.add(profileBody([[2.72, 0.42], [2.74, 1.05], [2.42, 1.92], [1.75, 2.14], [-2.5, 2.14], [-2.72, 1.88], [-2.72, 0.42]], W, paint, 0.16));
    const shield = roundedBox(W - 0.34, 0.92, 0.1, glass, 0, 1.62, 2.56, 0.08);
    shield.rotation.x = -0.42; g.add(shield);
    for (const sd of [-1, 1]) {
      g.add(roundedBox(0.08, 0.72, 2.9, glass, sd * (W / 2 + 0.01), 1.66, -0.55, 0.06)); // ventanales laterales
      g.add(roundedBox(0.06, 0.3, 4.6, mat(0xffffff, 0.5), sd * (W / 2 + 0.02), 0.98, -0.2, 0.03)); // franja
      g.add(blob(0.13, paint, sd * (W / 2 + 0.14), 1.72, 2.28, 0.55, 1.5, 0.8)); // retrovisor
    }
    g.add(roundedBox(W - 0.5, 0.34, 0.14, mat(0x22262b), 0, 0.62, 2.76, 0.08));
  } else {
    // Turismo: carrocería y habitáculo por perfil extruido con bisel (curvado)
    g.add(profileBody([[2.3, 0.4], [2.34, 0.68], [2.12, 0.94], [1.25, 1.04], [-1.55, 1.06], [-2.2, 0.97], [-2.32, 0.64], [-2.3, 0.4]], W, paint, 0.15));
    g.add(profileBody([[1.12, 1.0], [0.58, 1.6], [-0.72, 1.67], [-1.48, 1.02]], W - 0.36, glass, 0.13));
    g.add(profileBody([[0.66, 1.58], [0.48, 1.75], [-0.78, 1.77], [-0.96, 1.6]], W - 0.28, paint, 0.09)); // techo
    for (const sd of [-1, 1]) {
      g.add(roundedBox(0.07, 0.62, 0.14, paint, sd * (W / 2 - 0.17), 1.34, -0.18, 0.03)); // pilar B
      g.add(blob(0.13, paint, sd * (W / 2 + 0.12), 1.3, 0.78, 0.6, 0.85, 1.5)); // retrovisor
      g.add(roundedBox(0.05, 0.07, 0.34, mat(0x22262b), sd * (W / 2 + 0.03), 0.98, -0.55, 0.03)); // manilla
    }
    g.add(roundedBox(W - 0.3, 0.3, 0.32, mat(0x22262b), 0, 0.44, L / 2 - 0.02, 0.12));
    g.add(roundedBox(W - 0.3, 0.3, 0.32, mat(0x22262b), 0, 0.44, -L / 2 + 0.02, 0.12));
    g.add(roundedBox(1.15, 0.28, 0.12, mat(0x1c1f24), 0, 0.78, L / 2 + 0.06, 0.08)); // calandra
  }
  if (police) {
    g.add(box(W + 0.02, 0.5, L * 0.62, mat(0x14532d), 0, 0.78, -0.2, false));
    const s = sign('GUARDIA CIVIL', 3.1, 0.62, { bg: '#14532d', fg: '#fff', border: '#fff', font: 'bold 72px Arial,sans-serif' });
    s.position.set(W / 2 + 0.03, 0.82, -0.2); s.rotation.y = Math.PI / 2; g.add(s);
    const s2 = s.clone(); s2.position.x = -W / 2 - 0.03; s2.rotation.y = -Math.PI / 2; g.add(s2);
  }
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe9a8, emissiveIntensity: 0 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x8c1f28, emissive: 0xd92b3a, emissiveIntensity: 0.25 });
  for (const s of [-1, 1]) {
    g.add(blob(0.21, headMat, s * (W / 2 - 0.4), tractor ? 1.42 : 0.84, L / 2 + 0.04, 1.35, 0.72, 0.5)); // faro ovalado
    g.add(roundedBox(0.52, 0.2, 0.12, tailMat, s * (W / 2 - 0.4), 0.88, -L / 2 - 0.04, 0.08));
  }
  const plateText = `${1000 + Math.floor(srand() * 9000)} ${'BCDFGHJKLMNPRSTVWXYZ'[Math.floor(srand() * 20)]}${'BCDFGHJKLMNPRSTVWXYZ'[Math.floor(srand() * 20)]}${'BCDFGHJKLMNPRSTVWXYZ'[Math.floor(srand() * 20)]}`;
  const plate = sign(plateText, 1.15, 0.3, { bg: '#ffffff', fg: '#1a1a1a', border: '#1a1a1a', font: 'bold 84px Arial,sans-serif' });
  plate.position.set(0, 0.48, -L / 2 - 0.14); plate.rotation.y = Math.PI; g.add(plate);
  const wheels = [], frontPivots = [];
  for (const [sx, sz, front] of [[-1, 1, 1], [1, 1, 1], [-1, -1, 0], [1, -1, 0]]) {
    const pivot = new THREE.Group();
    const r = tractor && !front ? 0.85 : tractor ? 0.55 : 0.37;
    pivot.position.set(sx * (W / 2 - 0.1), r, sz * (L / 2 - (tractor ? 0.95 : 0.85)));
    const wheel = makeWheel(r, tractor ? 0.46 : 0.32);
    pivot.add(wheel); g.add(pivot);
    wheels.push(wheel);
    if (front) frontPivots.push(pivot);
  }
  let beacon = null;
  if (police) {
    beacon = new THREE.Group();
    const b1 = roundedBox(0.55, 0.26, 0.5, new THREE.MeshStandardMaterial({ color: 0x2255ff, emissive: 0x2255ff, emissiveIntensity: 2 }), -0.42, 0, 0, 0.09);
    const b2 = roundedBox(0.55, 0.26, 0.5, new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0xff3333, emissiveIntensity: 0.2 }), 0.42, 0, 0, 0.09);
    beacon.add(b1, b2); beacon.position.set(0, 1.98, -0.28); g.add(beacon);
    beacon.userData = { b1, b2 };
  }
  const headlight = new THREE.SpotLight(0xffe6b0, 0, 55, 0.62, 0.55, 1.2);
  headlight.position.set(0, 1, L / 2); g.add(headlight); g.add(headlight.target);
  headlight.target.position.set(0, 0.2, L / 2 + 26);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, wheels, frontPivots, headMat, tailMat, beacon, headlight, L, W };
}
const ROUTES = [
  [[-520, 116], [-300, 92], [-120, 74], [60, 70], [240, 82], [420, 106], [520, 126], [420, 118], [240, 94], [60, 82], [-120, 86], [-300, 104], [-520, 128]],
  [[-64, 70], [-90, -140], [-124, -330], [-168, -468], [-232, -552], [-300, -602], [-330, -616], [-302, -588], [-228, -538], [-152, -452], [-124, -330], [-98, -140], [-52, 66]], // A-1407 · Calanda ↔ Andorra
  [[236, 90], [330, 210], [430, 360], [492, 500], [418, 352], [318, 202], [228, 96]],
  [[-186, -10], [-52, -8], [52, -8], [176, -2], [236, 82], [118, 76], [44, 70], [-116, 74], [-206, 76], [-192, 2]],
  [[60, 78], [96, 220], [72, 372], [56, 220], [48, 80]],
  [[420, 106], [560, 126], [655, 78], [722, 10], [764, -10], [722, 18], [655, 88], [560, 136], [420, 116]],
];
const cars = [];
function addCar(x, z, heading, opts = {}) {
  opts.color = opts.color || pick(CAR_COLORS);
  const c = makeCar(opts.color, opts);
  c.group.position.set(x, groundHeight(x, z), z);
  c.group.rotation.y = heading;
  scene.add(c.group);
  const car = { ...c, x, z, heading, speed: 0, vx: 0, vz: 0, steer: 0, health: 100, route: opts.route ?? -1, wp: opts.wp || 0, driver: opts.route !== undefined, police: !!opts.police, honkCd: 0, color: opts.color || 0xc0392b, van: !!opts.van, tractor: !!opts.tractor };
  cars.push(car);
  return car;
}
for (let i = 0; i < 13; i++) {
  const route = i % ROUTES.length, wp = Math.floor(srand() * ROUTES[route].length);
  const [x, z] = ROUTES[route][wp], [nx, nz] = ROUTES[route][(wp + 1) % ROUTES[route].length];
  addCar(x + rand(-4, 4), z + rand(-4, 4), Math.atan2(nx - x, nz - z),
    { route, wp: (wp + 1) % ROUTES[route].length, van: srand() < 0.18, tractor: srand() < 0.12 });
}
const PARKED = [[-34, 38, Math.PI / 2], [36, 38, -Math.PI / 2], [-96, -16, Math.PI / 2], [76, 6, Math.PI / 2],
  [-116, 58, 0], [118, 52, Math.PI], [-170, 44, Math.PI / 2], [150, 104, 0.4], [-70, 94, Math.PI / 2],
  [196, 8, 0], [-210, 92, Math.PI / 2], [44, -96, Math.PI / 2], [-140, -64, Math.PI / 2], [330, 62, Math.PI / 2],
  [-392, -262, 0.4], [70, 348, 0], [212, 214, 0.5], [-86, -180, 0.2], [-150, 150, 0.3],
  [780, 36, Math.PI / 2], [824, -46, 0], [756, 12, Math.PI / 2], [846, 24, Math.PI],
  [-368, -606, Math.PI / 2], [-292, -634, -Math.PI / 2], [-342, -566, 0], [-286, -588, Math.PI]];
for (const [x, z, h] of PARKED) addCar(x, z, h, { van: srand() < 0.15, tractor: srand() < 0.12 });
const policeCars = [];
for (let i = 0; i < 4; i++) {
  const c = addCar(-400, -400, 0, { police: true });
  c.group.visible = false; c.active = false;
  policeCars.push(c);
}
addCar(26, 46, Math.PI / 2, { police: true }); // patrulla aparcada: robable (2 ★, sirena con G)
// Almazara y aceite del Bajo Aragón (típico de Calanda)
building(-150, 168, 30, 18, 9.5, 0.18, { color: 0xdfe4cf, flat: true, sign: ['ALMAZARA', 'ACEITE DEL BAJO ARAGÓN D.O.'], signOpts: { bg: '#3d5a1e', fg: '#ffffff', border: '#e9c46a', font: 'bold 54px Georgia,serif' } });
for (let i = 0; i < 4; i++) {
  scene.add(cyl(1.7, 1.7, 5.5, mat(0xb9c0c8, 0.35), -172 + i * 5.2, 2.75, 182, 16));
  addCollider(-172 + i * 5.2, 182, 1.9, 1.9);
}
for (let i = 0; i < 8; i++) scene.add(box(1.3, 0.9, 1.3, mat(0x5a6e3a), -164 + (i % 4) * 3.4, 0.45 + Math.floor(i / 4) * 0.95, 150, false));
// --- La Calandina: mega complejo agroindustrial -----------------------------
// Naves enormes, muelles, báscula, cámaras, línea de calibrado, carretillas,
// camiones frigoríficos y trabajadores con chaleco. Al sureste, junto a la
// A-226, sin tapar ningún lugar clave del pueblo.
const forklifts = [], beltPeaches = [], torbaPeaches = [], vulcaPeaches = [];
let donPatricio = null, donGitano = null, donJuanito = null, vulcaCrate = null, vulcaCd = 0, vulcaAnimT = 0;
let manolito = null, calandinaBoss = null; // Don Manolito manda; el encargado le rinde cuentas
let calandinaTruck = null, calibZoneMat = null;
const CALANDINA_SPOTS = [[222, 364], [258, 394], [305, 376], [316, 352], [205, 372], [308, 358], [228, 402], [286, 402]];
function industrialShed(cx, cz, w, d, h, label, sub, wallColor = 0xdfe5e8) {
  const g = new THREE.Group();
  g.add(box(w, h, d, new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.62, metalness: 0.25, map: TEX.sheet }), 0, h / 2, 0));
  // tejado industrial a dos aguas suaves con lucernarios
  const roof = prismRoof(w + 1.2, Math.min(3.2, d * 0.09), d + 1.2, new THREE.MeshStandardMaterial({ color: 0x8fa3ad, roughness: 0.55, metalness: 0.35, map: TEX.sheet }));
  roof.position.y = h; g.add(roof);
  for (let i = 0; i < Math.floor(w / 14); i++)
    g.add(box(7, 0.35, d * 0.5, mat(0xbfe0ee, 0.3), -w / 2 + 9 + i * 14, h + Math.min(3.2, d * 0.09) * 0.55, 0, false));
  // franja corporativa verde y rótulo enorme en la fachada sur
  g.add(box(w + 0.3, 1.6, d + 0.3, mat(0x2a5d34, 0.7), 0, h - 2.4, 0, false));
  const s = sign(sub ? [label, sub] : label, Math.min(w * 0.82, 62), sub ? 6.4 : 4.6,
    { bg: '#14532d', fg: '#ffffff', border: '#e9c46a', font: 'bold 92px Arial,sans-serif', w: 1024, h: sub ? 220 : 160 });
  s.position.set(0, h - 2.4, d / 2 + 0.22); g.add(s);
  const s2 = s.clone(); s2.position.z = -d / 2 - 0.22; s2.rotation.y = Math.PI; g.add(s2);
  // ventanales altos y puertas de muelle seccionables
  const doors = Math.max(3, Math.floor(w / 22));
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (i + 0.5) * (w / doors);
    g.add(roundedBox(6.4, 5.6, 0.35, new THREE.MeshStandardMaterial({ color: 0x9fb2bc, roughness: 0.45, metalness: 0.4, map: TEX.sheet }), x, 2.8, d / 2 + 0.1, 0.12));
    for (let k = 0; k < 5; k++) g.add(box(6.4, 0.18, 0.1, mat(0x72868f, 0.5), x, 0.8 + k * 1.05, d / 2 + 0.3, false));
    g.add(box(2.2, 1.1, 0.2, MAT.window, x, h - 5.2, d / 2 + 0.12, false));
    const num = sign('MUELLE ' + (i + 1), 4.4, 1.05, { bg: '#f2c230', fg: '#33241a', border: '#33241a', font: 'bold 64px Arial,sans-serif' });
    num.position.set(x, 6.5, d / 2 + 0.16); g.add(num);
  }
  g.position.set(cx, 0, cz);
  scene.add(g);
  addCollider(cx, cz, w / 2 + 0.3, d / 2 + 0.3);
  return g;
}
function makeForklift(color = 0xf2a007) {
  const g = new THREE.Group();
  const body = mat(color, 0.5); // color propio de cada carretillero
  g.add(roundedBox(1.25, 0.85, 2.3, body, 0, 0.75, -0.25, 0.24));
  g.add(roundedBox(1.15, 0.55, 0.95, mat(0x2b2f36, 0.6), 0, 1.38, -0.78, 0.2)); // contrapeso/asiento
  for (const sx of [-0.55, 0.55]) for (const sz of [-0.95, 0.35])
    g.add(cyl(0.07, 0.07, 1.7, MAT.metal, sx, 2.0, sz, 8));
  g.add(box(1.3, 0.14, 1.55, MAT.metal, 0, 2.9, -0.3)); // tejadillo protector
  const mast = new THREE.Group(); mast.position.set(0, 0, 1.05); g.add(mast);
  for (const sx of [-0.52, 0.52]) mast.add(box(0.16, 3.6, 0.18, mat(0x3a3f46, 0.5), sx, 1.8, 0));
  mast.add(box(1.2, 0.22, 0.16, mat(0x3a3f46, 0.5), 0, 3.55, 0));
  const carriage = new THREE.Group(); carriage.position.set(0, 0.55, 0.12); mast.add(carriage);
  carriage.add(box(1.15, 0.85, 0.12, mat(0x555c66, 0.5), 0, 0.35, 0));
  for (const sx of [-0.38, 0.38]) carriage.add(box(0.16, 0.07, 1.25, mat(0xb9c0c8, 0.35), sx, -0.42, 0.62, false));
  const beaconM = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xff7b00, emissiveIntensity: 1.6 }));
  beaconM.position.set(0, 3.15, -0.3); g.add(beaconM);
  const wheels = [];
  for (const [sx, sz, r] of [[-0.62, 0.72, 0.42], [0.62, 0.72, 0.42], [-0.58, -1.05, 0.34], [0.58, -1.05, 0.34]]) {
    const w = makeWheel(r, 0.32); w.position.set(sx, r, sz); g.add(w); wheels.push(w);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, carriage, wheels, beaconM };
}
function makeTruck(label = 'LA CALANDINA') {
  const g = new THREE.Group();
  const cabPaint = new THREE.MeshStandardMaterial({ color: 0x2a5d34, roughness: 0.35, metalness: 0.4 });
  g.add(roundedBox(2.5, 2.1, 2.4, cabPaint, 0, 1.75, 5.6, 0.32));
  g.add(roundedBox(2.28, 1.05, 0.5, MAT.glass, 0, 2.28, 6.72, 0.18));
  g.add(box(2.55, 0.7, 0.5, mat(0x22262b), 0, 0.65, 6.85));
  g.add(roundedBox(2.6, 3.1, 10.5, new THREE.MeshStandardMaterial({ color: 0xf4f6f4, roughness: 0.5, map: TEX.sheet }), 0, 2.35, -1.2, 0.16)); // caja frigorífica
  g.add(box(2.65, 0.5, 10.55, mat(0x2a5d34, 0.6), 0, 3.65, -1.2, false));
  for (const sx of [-1, 1]) {
    const s = sign([label, 'MELOCOTÓN DE CALANDA D.O.'], 8.6, 2.1,
      { bg: '#ffffff', fg: '#14532d', border: '#e9c46a', font: 'bold 84px Arial,sans-serif', w: 1024, h: 250 });
    s.position.set(sx * 1.33, 2.5, -1.2); s.rotation.y = sx * Math.PI / 2; g.add(s);
    const peach = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), mat(0xf59b4c, 0.55));
    peach.position.set(sx * 1.36, 1.15, 2.6); g.add(peach);
  }
  g.add(box(2.4, 2.9, 0.25, mat(0xd8dee2, 0.5), 0, 2.3, -6.55, false)); // puertas traseras
  const wheels = [];
  for (const [sx, sz] of [[-1.15, 5.4], [1.15, 5.4], [-1.15, -3.4], [1.15, -3.4], [-1.15, -5.2], [1.15, -5.2]]) {
    const w = makeWheel(0.55, 0.42); w.position.set(sx, 0.55, sz); g.add(w); wheels.push(w);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, wheels };
}
{
  const { minX, maxX, minZ, maxZ } = CALANDINA;
  // Explanada asfaltada con marcas de circulación
  scene.add(box(maxX - minX + 8, 0.22, maxZ - minZ + 8, groundMat(MAT.asphalt, 42, 28), CALANDINA.cx, 0.08, CALANDINA.cz, false));
  for (let x = minX + 12; x < maxX - 6; x += 16) // línea central del vial interior
    scene.add(box(7, 0.06, 0.45, mat(0xf2c230), x, 0.23, 365, false));
  for (let i = 0; i < 7; i++) // paso de peatones junto a oficinas
    scene.add(box(0.9, 0.06, 5.5, MAT.white, 306 + i * 1.9, 0.23, 365, false));
  for (let i = 0; i < 8; i++) // plazas de aparcamiento de personal (oeste)
    scene.add(box(0.35, 0.06, 6, MAT.white, minX + 7, 0.23, 356 + i * 8, false));
  // Naves enormes
  industrialShed(230, 331, 128, 40, 14, 'LA CALANDINA', 'COOPERATIVA AGROALIMENTARIA · CALANDA');
  industrialShed(206, 398, 72, 34, 11.5, 'CÁMARAS FRIGORÍFICAS', 'MELOCOTÓN TARDÍO D.O.', 0xd4e2e8);
  industrialShed(302, 400, 66, 32, 12, 'EXPEDICIONES', null, 0xe2e6da);
  // Oficinas junto a la puerta
  building(CALANDINA.office.x, CALANDINA.office.z, 26, 15, 7.5, 0,
    { color: 0xe8e2d2, flat: true, sign: ['LA CALANDINA', 'OFICINAS'], signOpts: { bg: '#14532d', fg: '#fff', border: '#e9c46a', font: 'bold 64px Arial,sans-serif' } });
  // Silos y depósitos (esquina noreste, junto a oficinas)
  for (let i = 0; i < 3; i++) {
    const x = 298 + i * 9;
    scene.add(cyl(3.6, 3.6, 17, mat(0xc3ccd2, 0.35), x, 8.5, 318, 20));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.9, 2.6, 20), mat(0x8fa3ad, 0.5));
    cap.position.set(x, 18.3, 318); cap.castShadow = true; scene.add(cap);
    addCollider(x, 318, 3.9, 3.9);
  }
  scene.add(cyl(2.6, 2.6, 9, mat(0x2a5d34, 0.5), 334, 4.5, 318, 16)); addCollider(334, 318, 2.9, 2.9);
  // Muelles de carga frente a la nave principal + camiones frigoríficos
  scene.add(box(112, 1.15, 3, MAT.stoneDark, 230, 0.58, 352.5, false));
  for (const x of [196, 238, 280]) {
    const tr = makeTruck();
    tr.group.position.set(x, 0, 358); tr.group.rotation.y = Math.PI; // marcha atrás al muelle, cabina al sur
    scene.add(tr.group); addCollider(x, 358, 1.7, 7.2);
  }
  // Nave abierta de calibrado: cubierta sobre pilares y línea de maquinaria
  {
    const g = new THREE.Group();
    const roof = prismRoof(62, 2.6, 30, mat(0x7d97a5, 0.55)); roof.position.y = 8.6; g.add(roof);
    for (const sx of [-29, -15, 0, 15, 29]) for (const sz of [-13.5, 13.5])
      g.add(cyl(0.32, 0.38, 8.6, MAT.metal, sx, 4.3, sz, 10));
    const s = sign(['LÍNEA DE CALIBRADO', 'CLASIFICACIÓN POR CALIBRE'], 26, 3.4,
      { bg: '#14532d', fg: '#fff', border: '#e9c46a', font: 'bold 76px Arial,sans-serif', w: 1024, h: 240 });
    s.position.set(0, 7.2, 15.2); g.add(s);
    g.position.set(258, 0, 380); scene.add(g);
    for (const sx of [-29, 29]) for (const sz of [-13.5, 13.5]) addCollider(258 + sx, 380 + sz, 0.6, 0.6);
    // Cinta transportadora con rodillos y melocotones en movimiento
    const belt = box(46, 0.5, 2.6, mat(0x2b2f36, 0.7), 258, 1.55, 380);
    scene.add(belt); addCollider(258, 380, 23.5, 1.7);
    for (let i = 0; i < 23; i++) {
      const r = cyl(0.17, 0.17, 2.5, mat(0xb9c0c8, 0.35), 236.5 + i * 1.95, 1.86, 380, 10);
      r.rotation.x = Math.PI / 2; scene.add(r);
    }
    for (const sx of [-21, -7, 7, 21]) for (const sz of [-1.1, 1.1])
      scene.add(box(0.35, 1.5, 0.35, MAT.metal, 258 + sx, 0.75, 380 + sz, false));
    // LA TORBA: tolva ENORME de recepción, con rótulo gigante. Boca ancha
    // sobre patas metálicas, melocotones dentro y canaleta hacia la cinta.
    {
      const TX = CALANDINA.torba.x, TZ = CALANDINA.torba.z;
      const steel = new THREE.MeshStandardMaterial({ color: 0xd9820f, roughness: 0.45, metalness: 0.55, map: TEX.sheet });
      const darkSteel = mat(0x3a3f46, 0.5);
      // Cuerpo troncocónico gigante (boca de 12 m a 11,6 m de altura)
      const body = cyl(6.2, 1.7, 7.4, steel, TX, 7.9, TZ, 24); scene.add(body);
      const belly = cyl(1.7, 0.85, 2.2, darkSteel, TX, 3.1, TZ, 18); scene.add(belly);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.38, 10, 36), mat(0x2a5d34, 0.5));
      rim.rotation.x = Math.PI / 2; rim.position.set(TX, 11.65, TZ); rim.castShadow = true; scene.add(rim);
      const inner = cyl(5.7, 5.7, 0.35, mat(0x4a2c14, 0.95), TX, 11.25, TZ, 24); scene.add(inner);
      // Franjas de seguridad y remaches del cuerpo
      for (const [ry, rr] of [[5.2, 3.15], [8.6, 5.05], [10.9, 5.95]]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.17, 8, 32), mat(0xf2c230, 0.55));
        band.rotation.x = Math.PI / 2; band.position.set(TX, ry, TZ); band.castShadow = true; scene.add(band);
      }
      // Melocotones asomando por la boca
      for (let i = 0; i < 26; i++) {
        const a = srand() * Math.PI * 2, rr = Math.sqrt(srand()) * 4.7;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10),
          mat([0xf59b4c, 0xf7b267, 0xe86a4c, 0xf2c14e][i % 4], 0.55));
        p.position.set(TX + Math.sin(a) * rr, 11.55 + srand() * 0.35, TZ + Math.cos(a) * rr);
        p.castShadow = true; scene.add(p);
      }
      // Patas metálicas con arriostramientos
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const leg = cyl(0.34, 0.42, 6.4, darkSteel, TX + sx * 4.4, 3.2, TZ + sz * 4.4, 10);
        leg.rotation.z = sx * 0.16; leg.rotation.x = -sz * 0.16; scene.add(leg);
        scene.add(box(1.5, 0.4, 1.5, MAT.stoneDark, TX + sx * 4.9, 0.2, TZ + sz * 4.9, false));
      }
      for (const sz of [-4.4, 4.4]) {
        const brace = box(9.2, 0.28, 0.28, darkSteel, TX, 2.6, TZ + sz, false);
        brace.rotation.z = 0.32; scene.add(brace);
        const brace2 = box(9.2, 0.28, 0.28, darkSteel, TX, 2.6, TZ + sz, false);
        brace2.rotation.z = -0.32; scene.add(brace2);
      }
      // Rótulo gigante TORBA mirando al sur, con soportes
      const torbaSign = sign('TORBA', 13, 3.6,
        { bg: '#7a1f2b', fg: '#ffd166', border: '#ffd166', font: 'bold 190px Arial,sans-serif', w: 1024, h: 290 });
      torbaSign.position.set(TX, 8.9, TZ + 6.35); scene.add(torbaSign);
      const torbaSign2 = torbaSign.clone(); torbaSign2.position.z = TZ - 6.35; torbaSign2.rotation.y = Math.PI; scene.add(torbaSign2);
      for (const sx of [-4.6, 4.6]) scene.add(cyl(0.14, 0.14, 4.6, darkSteel, TX + sx, 6.2, TZ + 6.1, 8));
      const sub = sign('TOLVA DE RECEPCIÓN · NO TOCAR SIN PERMISO', 11, 1.5,
        { bg: '#14532d', fg: '#ffffff', border: '#e9c46a', font: 'bold 62px Arial,sans-serif', w: 1400, h: 190 });
      sub.position.set(TX, 6.35, TZ + 5.15); scene.add(sub);
      // Canaleta inclinada de la TORBA a la cinta de calibrado
      const chute = box(13.5, 0.45, 2.5, steel, TX + 6.2, 2.5, TZ, false);
      chute.rotation.z = -0.16; scene.add(chute);
      for (const sz of [-1.25, 1.25]) { const rail = box(13.5, 0.75, 0.22, darkSteel, TX + 6.2, 2.85, TZ + sz, false); rail.rotation.z = -0.16; scene.add(rail); }
      scene.add(box(0.35, 2.1, 0.35, darkSteel, TX + 11.5, 1.05, TZ - 1, false));
      scene.add(box(0.35, 2.1, 0.35, darkSteel, TX + 11.5, 1.05, TZ + 1, false));
      // Escalera de inspección con plataforma (visual)
      for (let i = 0; i < 9; i++)
        scene.add(box(1.7, 0.16, 0.55, darkSteel, TX - 6.8, 0.7 + i * 0.82, TZ + 4.6 - i * 0.42, false));
      scene.add(box(2.4, 0.25, 2.4, darkSteel, TX - 6.8, 8.05, TZ + 0.6, false));
      // Melocotones que caen rodando al usarla (ocultos hasta la animación)
      for (let i = 0; i < 14; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10),
          mat([0xf59b4c, 0xf7b267, 0xe86a4c, 0xf2c14e][i % 4], 0.55));
        p.castShadow = true; p.visible = false; scene.add(p);
        torbaPeaches.push(p);
      }
      addCollider(TX, TZ, 5.9, 5.9);
    }

    // LA VULCAPALOTS: máquina que vuelca las cajas de melocotones sobre la
    // cinta, justo ANTES de la calibradora (entre la TORBA y el calibrado).
    // Pórtico con brazos hidráulicos y caja basculante con rótulo gigante.
    {
      const VX = CALANDINA.vulca.x, VZ = CALANDINA.vulca.z;
      const frame = mat(0x274156, 0.45), accent = mat(0xd94f6a, 0.5), darkSteel = mat(0x3a3f46, 0.5);
      for (const sx of [-5.2, 5.2]) for (const sz of [-5.6, 5.6]) {
        scene.add(box(0.85, 7.6, 0.85, frame, VX + sx, 3.8, VZ + sz));
        scene.add(box(1.7, 0.5, 1.7, MAT.stoneDark, VX + sx, 0.25, VZ + sz, false));
        addCollider(VX + sx, VZ + sz, 0.7, 0.7);
      }
      for (const sz of [-5.6, 5.6]) scene.add(box(11.6, 0.9, 0.9, frame, VX, 7.6, VZ + sz));
      for (const sx of [-5.2, 5.2]) scene.add(box(0.9, 0.9, 12.1, frame, VX + sx, 7.6, VZ));
      scene.add(box(11.6, 0.55, 3.2, accent, VX, 8.35, VZ, false)); // travesaño superior
      // Brazos hidráulicos laterales que empujan la caja basculante
      for (const sx of [-4.4, 4.4]) {
        const arm = cyl(0.3, 0.38, 4.6, mat(0xb9c0c8, 0.3), VX + sx, 4.9, VZ, 12);
        arm.rotation.z = sx < 0 ? 0.5 : -0.5; scene.add(arm);
        const ram = cyl(0.18, 0.18, 3.2, mat(0xf2c230, 0.4), VX + sx * 0.82, 5.9, VZ, 10);
        ram.rotation.z = sx < 0 ? 0.5 : -0.5; scene.add(ram);
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.16, 8, 20), darkSteel);
        wheel.position.set(VX + sx, 6.4, VZ); wheel.rotation.y = Math.PI / 2; wheel.castShadow = true; scene.add(wheel);
      }
      // Caja basculante sobre la cinta: pivota y vuelca los melocotones
      vulcaCrate = new THREE.Group(); vulcaCrate.position.set(VX, 4.7, VZ); scene.add(vulcaCrate);
      vulcaCrate.add(roundedBox(4.6, 1.7, 3.6, mat(0x2a7f62, 0.75), 0, 0.85, 0, 0.14));
      vulcaCrate.add(box(4.85, 0.35, 3.85, mat(0x14532d, 0.7), 0, 1.78, 0, false));
      for (let i = 0; i < 12; i++) {
        const pk = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10),
          mat([0xf59b4c, 0xf7b267, 0xe86a4c, 0xf2c14e][i % 4], 0.55));
        pk.position.set(-1.7 + (i % 4) * 1.13, 1.95, -1.05 + Math.floor(i / 4) * 1.05);
        pk.castShadow = true; vulcaCrate.add(pk);
      }
      for (const sx of [-2.5, 2.5]) vulcaCrate.add(cyl(0.16, 0.16, 1.4, darkSteel, sx, 0.4, 0, 8));
      // Melocotones que caen al volcar (ocultos hasta la animación)
      for (let i = 0; i < 12; i++) {
        const pk = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10),
          mat([0xf59b4c, 0xf7b267, 0xe86a4c, 0xf2c14e][i % 4], 0.55));
        pk.castShadow = true; pk.visible = false; scene.add(pk);
        vulcaPeaches.push(pk);
      }
      // Rótulo gigante VULCAPALOTS mirando al sur y al norte
      const vs = sign('VULCAPALOTS', 12.5, 2.7,
        { bg: '#274156', fg: '#ffd166', border: '#ffd166', font: 'bold 150px Arial,sans-serif', w: 1400, h: 300 });
      vs.position.set(VX, 6.55, VZ + 6.15); scene.add(vs);
      const vs2 = vs.clone(); vs2.position.z = VZ - 6.15; vs2.rotation.y = Math.PI; scene.add(vs2);
      const vsub = sign('VUELCA LA FRUTA EN LA CALIBRADORA', 10.5, 1.35,
        { bg: '#d94f6a', fg: '#ffffff', border: '#ffffff', font: 'bold 62px Arial,sans-serif', w: 1400, h: 180 });
      vsub.position.set(VX, 4.85, VZ + 6.0); scene.add(vsub);
      // Caja de espera en el suelo, lista para el siguiente vuelco
      scene.add(box(2.5, 0.24, 2.1, mat(0xb08954), VX + 7.6, 0.32, VZ + 4.6, false));
      scene.add(box(2.4, 1.1, 2.0, mat(0x2a7f62, 0.8), VX + 7.6, 0.98, VZ + 4.6));
    }
    scene.add(box(9, 4.6, 5.4, mat(0x2a7f62, 0.5), 282, 2.3, 380)); addCollider(282, 380, 4.8, 3);
    const cs = sign('CALIBRADORA', 8, 1.7, { bg: '#0e3d21', fg: '#ffd166', border: '#ffd166', font: 'bold 76px Arial,sans-serif' });
    cs.position.set(282, 5.6, 382.85); scene.add(cs);
    for (let i = 0; i < 4; i++) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
        new THREE.MeshStandardMaterial({ color: [0x51d88a, 0xffd166, 0xff8c42, 0xd94f6a][i], emissive: [0x51d88a, 0xffd166, 0xff8c42, 0xd94f6a][i], emissiveIntensity: 1.5 }));
      lamp.position.set(279.6 + i * 1.7, 4.9, 382.8); scene.add(lamp);
    }
    // Zona verde del minijuego: pulsa E cuando el melocotón la cruza
    calibZoneMat = new THREE.MeshStandardMaterial({ color: 0x51d88a, emissive: 0x2ea85c, emissiveIntensity: 0.7, transparent: true, opacity: 0.75 });
    scene.add(box(5.5, 0.35, 3.4, calibZoneMat, 258, 2.05, 380, false));
    for (let i = 0; i < 15; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10),
        mat([0xf59b4c, 0xf7b267, 0xe86a4c, 0xf2c14e][i % 4], 0.55));
      p.castShadow = true; scene.add(p);
      beltPeaches.push({ obj: p, off: i / 15 });
    }
    // Salidas por calibre con cajas
    for (let i = 0; i < 4; i++) {
      const x = 244 + i * 9;
      scene.add(box(4.6, 0.4, 3.2, mat(0x8fa3ad, 0.5), x, 1.1, 387.5, false));
      const lbl = sign(['18-20', '21-23', '24-26', '27+'][i], 3.2, 1.15,
        { bg: '#f5efe0', fg: '#14532d', border: '#14532d', font: 'bold 80px Arial,sans-serif' });
      lbl.position.set(x, 2.5, 389.2); scene.add(lbl);
    }
  }
  // Báscula de camiones junto a la puerta, con display de peso
  scene.add(box(20, 0.35, 4.6, mat(0x5d6a72, 0.5), CALANDINA.scale.x, 0.32, CALANDINA.scale.z, false));
  for (let i = 0; i < 6; i++) scene.add(box(0.5, 0.1, 4.2, mat(0xf2c230), CALANDINA.scale.x - 8 + i * 3.2, 0.55, CALANDINA.scale.z, false));
  scene.add(cyl(0.12, 0.12, 4.4, MAT.metal, CALANDINA.scale.x + 6, 2.2, CALANDINA.scale.z - 5, 8));
  const disp = sign(['BÁSCULA', '24.860 kg'], 5.4, 2.2, { bg: '#101418', fg: '#51d88a', border: '#51d88a', font: 'bold 72px monospace', w: 640, h: 260 });
  disp.position.set(CALANDINA.scale.x + 6, 5, CALANDINA.scale.z - 5); disp.rotation.y = -0.5; scene.add(disp);
  // Valla perimetral con puerta abierta al este y arco de bienvenida
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x9fb2bc, roughness: 0.5, metalness: 0.6, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const fence = (x, z, len, rot) => {
    const f = box(len, 2.3, 0.12, fenceMat, x, 1.35, z, false);
    f.rotation.y = rot; scene.add(f);
    const rail = box(len, 0.14, 0.14, MAT.metal, x, 2.55, z, false); rail.rotation.y = rot; scene.add(rail);
    addCollider(x, z, rot === 0 ? len / 2 : 0.35, rot === 0 ? 0.35 : len / 2);
    const n = Math.floor(len / 12);
    for (let i = 0; i <= n; i++) {
      const t = n ? i / n - 0.5 : 0;
      scene.add(cyl(0.09, 0.09, 2.7, MAT.metal, x + (rot === 0 ? t * len : 0), 1.35, z + (rot === 0 ? 0 : t * len), 7));
    }
  };
  fence(CALANDINA.cx, minZ, maxX - minX, 0);
  fence(CALANDINA.cx, maxZ, maxX - minX, 0);
  fence(minX, CALANDINA.cz, maxZ - minZ, Math.PI / 2);
  fence(maxX, (minZ + 348) / 2, 348 - minZ, Math.PI / 2);   // este, al norte de la puerta
  fence(maxX, (382 + maxZ) / 2, maxZ - 382, Math.PI / 2);   // este, al sur de la puerta
  for (const z of [348, 382]) {
    scene.add(box(1.6, 8.5, 1.6, mat(0x2a5d34, 0.6), maxX, 4.25, z));
    addCollider(maxX, z, 1, 1);
  }
  const archSign = sign(['LA CALANDINA', '🍑 BIENVENIDOS · MELOCOTÓN DE CALANDA'], 34, 5.2,
    { bg: '#14532d', fg: '#ffffff', border: '#e9c46a', font: 'bold 96px Arial,sans-serif', w: 1400, h: 300 });
  archSign.position.set(maxX, 10.6, 365); archSign.rotation.y = Math.PI / 2; scene.add(archSign);
  scene.add(box(0.7, 1.1, 38, mat(0x2a5d34, 0.6), maxX, 8.9, 365, false));
  const gateSign = sign(['ENTRADA', 'CAMIONES →'], 7, 2.6, { bg: '#f2c230', fg: '#33241a', border: '#33241a', font: 'bold 72px Arial,sans-serif' });
  gateSign.position.set(maxX + 7, 3.4, 344); gateSign.rotation.y = Math.PI / 2; scene.add(gateSign);
  roadSign(maxX + 26, 348, Math.PI / 2, ['LA CALANDINA', '🍑 cooperativa']);
  // Palets y cajas de melocotones apiladas (instanciados)
  const crateT = [], palletT = [], peachT = [];
  const stack = (x, z, levels) => {
    palletT.push([x, 0.32, z]);
    for (let l = 0; l < levels; l++) {
      crateT.push([x, 0.85 + l * 0.78, z]);
      if (l === levels - 1) for (let i = 0; i < 6; i++)
        peachT.push([x - 0.75 + (i % 3) * 0.75, 1.32 + l * 0.78, z - 0.4 + Math.floor(i / 3) * 0.8]);
    }
  };
  for (let i = 0; i < 6; i++) stack(198 + i * 5.4, 368, 2 + (i % 3)); // al este del laboratorio
  for (let i = 0; i < 5; i++) stack(246 + i * 5, 404, 2 + ((i + 1) % 3));
  for (let i = 0; i < 4; i++) stack(272 + i * 5.4, 360, 3);
  for (let i = 0; i < 4; i++) stack(180 + i * 5.4, 420, 2 + (i % 2));
  addCollider(212, 368, 17, 2.2); addCollider(256, 404, 14, 2.2);
  addCollider(280, 360, 12, 2.2); addCollider(188, 420, 12, 2.2);
  const inst = (geo, material, list) => {
    const im = new THREE.InstancedMesh(geo, material, list.length);
    const m4 = new THREE.Matrix4();
    list.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true;
    scene.add(im);
  };
  inst(new THREE.BoxGeometry(2.5, 0.24, 2.1), mat(0xb08954), palletT);
  inst(new THREE.BoxGeometry(2.4, 0.72, 2.0), mat(0x2a7f62, 0.8), crateT);
  inst(new THREE.SphereGeometry(0.34, 10, 8), mat(0xf59b4c, 0.55), peachT);
  // Contenedores y farolas industriales
  for (const [x, z, c] of [[338, 392, 0xb23a48], [338, 404, 0x2a7f62]]) {
    scene.add(box(6.2, 2.7, 2.6, mat(c, 0.6), x, 1.55, z));
    addCollider(x, z, 3.3, 1.5);
  }
  for (const [x, z] of [[174, 360], [320, 392], [200, 418], [300, 418], [336, 330], [174, 404]]) {
    scene.add(cyl(0.14, 0.2, 10.5, MAT.metal, x, 5.25, z, 8));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), MAT.lampHead);
    head.position.set(x, 10.7, z); scene.add(head);
    addCollider(x, z, 0.4, 0.4);
  }
  for (const [x, z, txt] of [[300, 356, 'BÁSCULA →'], [268, 398, 'CALIBRADO'], [316, 380, 'EXPEDICIONES'], [206, 372, 'ALMACÉN']]) {
    const s = sign(txt, 6.4, 1.5, { bg: '#274156', fg: '#fff', border: '#fff', font: 'bold 68px Arial,sans-serif' });
    s.position.set(x, 3.4, z); scene.add(s);
    scene.add(cyl(0.08, 0.08, 3.2, MAT.metal, x, 1.6, z, 7));
  }
  // Carretillas elevadoras en ruta por el patio
  const forkRoutes = [ // por el vial norte y las franjas oeste/este, sin cruzar naves
    [[194, 372], [222, 372], [262, 372], [300, 374], [262, 372], [222, 372]],
    [[196, 376], [220, 376], [220, 364], [206, 364], [196, 368]],
    [[318, 380], [302, 372], [318, 360], [332, 374], [326, 384]],
  ];
  const FORKLIFT_DRIVERS = [ // carretilleros con nombre propio y carretilla distinguible
    { key: 'patricio', name: 'Don Patricio', color: 0xf2a007, shirt: 0x457b9d, pants: 0x33415c, skin: 0xd99e72, hair: 0x8a8a8a, hat: 0xf2c230 },
    { key: 'gitano', name: 'Don Gitano', color: 0x8e44ad, shirt: 0x2b2f36, pants: 0x222831, skin: 0xc98a5e, hair: 0x1a1410, hat: null },
    null,
  ];
  forkRoutes.forEach((route, i) => {
    const drv = FORKLIFT_DRIVERS[i];
    const f = makeForklift(drv ? drv.color : 0xf2a007);
    if (i < 2) { // palet con cajas en las horquillas
      f.carriage.add(box(2.0, 0.2, 1.7, mat(0xb08954), 0, -0.28, 0.75));
      f.carriage.add(box(1.9, 0.75, 1.6, mat(0x2a7f62, 0.8), 0, 0.2, 0.75));
      for (let k = 0; k < 5; k++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(0xf59b4c, 0.55));
        p.position.set(-0.6 + (k % 3) * 0.6, 0.78, 0.45 + Math.floor(k / 3) * 0.6);
        f.carriage.add(p);
      }
    }
    const [x, z] = route[0];
    f.group.position.set(x, 0.2, z);
    scene.add(f.group);
    const entry = { ...f, x, z, heading: 0, route, wp: 1, pause: i * 2.5, phase: i * 2.1,
      driver: null, driverName: drv ? drv.name : null, greetCd: 0, honkCd: 0, talkIdx: 0 };
    if (drv) { // conductor sentado, nombre sobre la carretilla y rótulo lateral
      const dp = makePerson({ skin: drv.skin, shirt: drv.shirt, pants: drv.pants, hair: drv.hair, hat: drv.hat });
      dp.group.position.set(0, 0.62, -0.62);
      dp.legL.rotation.x = -1.25; dp.legR.rotation.x = -1.25; // piernas dobladas en el asiento
      dp.armL.rotation.x = -0.85; dp.armR.rotation.x = -0.85; // manos al volante
      f.group.add(dp.group);
      const bubble = makeBubble(); bubble.position.y = 4.35; f.group.add(bubble);
      const ns = nameSprite([drv.name, 'CARRETILLERO'], 2.9); ns.position.y = 3.85; f.group.add(ns);
      for (const sx of [-1, 1]) {
        const plate = sign(drv.name.toUpperCase(), 2.1, 0.55,
          { bg: '#101418', fg: '#ffd166', border: '#ffd166', font: 'bold 64px Arial,sans-serif' });
        plate.position.set(sx * 0.68, 0.85, -0.25); plate.rotation.y = sx * Math.PI / 2; f.group.add(plate);
      }
      if (drv.key === 'gitano') { // calabaza de Halloween en el tejadillo, todo el año
        const pump = blob(0.34, mat(0xe8761e, 0.7), 0.42, 3.18, -0.95, 1, 0.88, 1);
        f.group.add(pump);
        f.group.add(cyl(0.05, 0.07, 0.22, mat(0x2a5d34, 0.8), 0.42, 3.52, -0.95, 7));
        for (const ex of [-0.13, 0.13]) f.group.add(blob(0.055, mat(0x1a1410, 0.4), 0.42 + ex, 3.24, -0.64, 1, 1.2, 0.5));
      }
      entry.driver = { ...dp, bubble, shoutT: 0, isForkliftDriver: true, key: drv.key, name: drv.name };
      if (drv.key === 'patricio') donPatricio = entry; else donGitano = entry;
    }
    forklifts.push(entry);
  });
  // Camión frigorífico que entra, pesa, carga y sale en bucle
  {
    const tr = makeTruck();
    scene.add(tr.group);
    calandinaTruck = { ...tr, x: 436, z: 362, heading: -Math.PI / 2, wp: 0, pause: 0,
      route: [
        { x: 392, z: 362 }, { x: 344, z: 365 }, { x: CALANDINA.scale.x, z: 365, pause: 3.2 },
        { x: 296, z: 365 }, { x: 296, z: 380 }, { x: 305, z: 380, pause: 4 },
        { x: 296, z: 365 }, { x: 344, z: 365 }, { x: 392, z: 362 }, { x: 436, z: 362, pause: 2.5 },
      ] };
    calandinaTruck.group.position.set(436, 0.2, 362);
    calandinaTruck.group.rotation.y = -Math.PI / 2;
  }
  // Trabajadores con chaleco reflectante y el encargado
  const workerSpots = [[222, 364], [258, 394], [305, 376], [205, 372], [308, 358], [228, 402]];
  workerSpots.forEach(([x, z], i) => {
    const w = makePerson({ shirt: i % 2 ? 0xff8c1a : 0xd7e021, pants: 0x2c3e63, hat: 0xf2f0e6,
      skin: pick([0xe8b48c, 0xd99e72, 0xc98a5e]), hair: pick([0x2a1c10, 0x4a2f1c, 0x8a8a8a]) });
    w.hips.add(box(0.58, 0.14, 0.34, mat(0xc0c8ce, 0.4), 0, 0.42, 0, false)); // banda reflectante
    w.group.position.set(x, 0.2, z);
    scene.add(w.group);
    const bubble = makeBubble(); w.group.add(bubble);
    peds.push({ ...w, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false, isWorker: true,
      x, z, tx: x, tz: z, heading: rand(0, 6.28), speed: rand(1.2, 1.8), wait: rand(0, 3), scared: 0, fallen: 0 });
  });
  {
    const boss = makePerson({ shirt: 0x14532d, pants: 0x33415c, hat: 0xf2c230, hair: 0x2a1c10 });
    boss.group.position.set(CALANDINA.office.x, 0.2, CALANDINA.office.z + 10);
    scene.add(boss.group);
    const bubble = makeBubble(); boss.group.add(bubble);
    const c = document.createElement('canvas'); c.width = 384; c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(10,14,28,.72)'; g.beginPath(); g.roundRect(22, 10, 340, 58, 29); g.fill();
    g.fillStyle = '#ffd166'; g.font = 'bold 36px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Encargado · La Calandina', 192, 41);
    const nameSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    nameSpr.scale.set(3.1, 0.65, 1); nameSpr.position.y = 2.42;
    boss.group.add(nameSpr);
    calandinaBoss = { ...boss, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false, isWorker: true, isBoss: true,
      x: CALANDINA.office.x, z: CALANDINA.office.z + 10, tx: CALANDINA.office.x, tz: CALANDINA.office.z + 10,
      heading: Math.PI, speed: 1.4, wait: 2, scared: 0, fallen: 0 };
    peds.push(calandinaBoss);
  }
  // DON MANOLITO, encargado supremo de La Calandina: gafas grandes redondas,
  // dientes de ratón (dos paletas), corbata, chaleco y portapapeles. Manda
  // él: sin su permiso no se trabaja en el complejo. Comedia con respeto.
  {
    const mp = makePerson({ skin: 0xe8b48c, shirt: 0xf2f0e6, pants: 0x33415c, hair: 0x5a4a3a });
    // Chaleco verde de encargado + banda reflectante
    mp.hips.add(roundedBox(0.66, 0.72, 0.5, mat(0x14532d, 0.85), 0, 0.38, -0.02, 0.16));
    mp.hips.add(box(0.68, 0.13, 0.52, mat(0xd7e021, 0.6), 0, 0.18, -0.02, false));
    // Corbata roja bien puesta
    mp.hips.add(blob(0.085, mat(0xb23a48, 0.7), 0, 0.74, 0.27, 1, 1.2, 0.6));
    const tie = roundedBox(0.15, 0.52, 0.06, mat(0xb23a48, 0.7), 0, 0.42, 0.28, 0.03);
    tie.rotation.x = 0.06; mp.hips.add(tie);
    // Gafas grandes redondas: aros, puente y patillas
    const glassesMat = mat(0x1c2438, 0.35);
    for (const sd of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.02, 8, 22), glassesMat);
      ring.position.set(sd * 0.105, 0.27, 0.265); ring.castShadow = true; mp.headG.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 20),
        new THREE.MeshStandardMaterial({ color: 0xbfe0ee, transparent: true, opacity: 0.28, roughness: 0.15 }));
      lens.position.set(sd * 0.105, 0.27, 0.26); mp.headG.add(lens);
      const temple = box(0.035, 0.035, 0.3, glassesMat, sd * 0.24, 0.31, 0.1, false);
      temple.rotation.y = sd * 0.18; mp.headG.add(temple);
    }
    mp.headG.add(box(0.09, 0.035, 0.035, glassesMat, 0, 0.3, 0.27, false)); // puente
    // Dientes de ratón: dos paletas delanteras prominentes
    for (const sd of [-1, 1]) {
      const tooth = roundedBox(0.082, 0.17, 0.04, mat(0xffffff, 0.35), sd * 0.047, -0.005, 0.255, 0.018);
      tooth.rotation.x = 0.1; mp.headG.add(tooth);
    }
    // Portapapeles bajo el brazo izquierdo, como buen encargado supremo
    const clip = roundedBox(0.44, 0.58, 0.06, mat(0x8a6a44, 0.8), 0, -0.66, 0.2, 0.03);
    clip.rotation.x = -0.35; mp.armL.add(clip);
    const paper = box(0.36, 0.48, 0.02, mat(0xffffff, 0.9), 0, -0.64, 0.24, false);
    paper.rotation.x = -0.35; mp.armL.add(paper);
    mp.group.position.set(CALANDINA.manolito.x, 0.2, CALANDINA.manolito.z);
    mp.group.rotation.y = Math.PI / 2; // de cara a quien llega por la puerta
    scene.add(mp.group);
    const bubble = makeBubble(); mp.group.add(bubble);
    { // nombre y cargo sobre la cabeza
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = 'rgba(10,14,28,.78)'; g.beginPath(); g.roundRect(36, 8, 440, 112, 34); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffd166'; g.font = 'bold 52px Arial,sans-serif';
      g.fillText('Manolito', 256, 42);
      g.fillStyle = '#ffffff'; g.font = 'bold 34px Arial,sans-serif';
      g.fillText('ENCARGADO SUPREMO', 256, 92);
      const nameSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
      nameSpr.scale.set(3.5, 0.88, 1); nameSpr.position.y = 2.62;
      mp.group.add(nameSpr);
    }
    manolito = { ...mp, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
      isWorker: true, isManolito: true, stationary: true, homeHeading: Math.PI / 2, greetCd: 0, // mirando al este, hacia la puerta/spawn
      x: CALANDINA.manolito.x, z: CALANDINA.manolito.z,
      tx: CALANDINA.manolito.x, tz: CALANDINA.manolito.z,
      heading: Math.PI / 2, speed: 0, wait: 999, scared: 0, fallen: 0 };
    peds.push(manolito);
    // Cartel junto a su puesto, que quede claro quién manda
    const post = sign(['ENCARGADO SUPREMO', 'Pida permiso antes de trabajar'], 6.4, 2.2,
      { bg: '#14532d', fg: '#ffffff', border: '#ffd166', font: 'bold 68px Arial,sans-serif', w: 1024, h: 350 });
    post.position.set(CALANDINA.manolito.x, 2.5, CALANDINA.manolito.z - 4.2); post.rotation.y = Math.PI / 2; // legible desde la puerta
    scene.add(post);
    scene.add(cyl(0.09, 0.09, 2.6, MAT.metal, CALANDINA.manolito.x, 1.3, CALANDINA.manolito.z - 4.2, 8));
  }
}
// --- Laboratorio de La Calandina: El Cristalero y Don Síndrome -------------
// Laboratorio clásico de cristales minerales y química escolar: vasos de
// precipitados, matraces burbujeantes y vitrinas de cristales de colores.
// El Cristalero mezcla y cristaliza sales; Don Síndrome pasea por el
// complejo preguntando tonterías de filósofo de pueblo.
let cristalero = null, donSindrome = null, labInterior = null;
const labBubbles = [], labSmoke = [], labDisplayCrystals = [];
let labFlame = null, labBigCrystal = null, labCd = 0, labMixStage = 0, labTalkIdx = 0, sindromeIdx = 0;
const CRISTALERO_LINES = [
  '¡Mira qué cristal de sulfato me ha salido! Azul como el cielo de Calanda.',
  'La cristalización es paciencia: disuelves, esperas… y la sal hace arquitectura.',
  'Este de aquí es de alumbre: transparente y con las aristas perfectas.',
  'Sin prisa y con gafas de seguridad, que la química se respeta.',
  'El melocotón madura en el árbol; el cristal, en el vaso. Cada uno a su ritmo.',
];
const SINDROME_QUESTIONS = [
  '¿El melocotón tiene hueso o el hueso tiene melocotón?',
  '¿La TORBA es una tolva con complejo de grandeza?',
  '¿Si Don Manolito pide permiso para pedir permiso, quién se lo da?',
  '¿Los kebabs de Alcañiz cuentan como patrimonio?',
  '¿Un cristal que crece en un vaso es una piedra con prisa?',
  '¿La báscula pesa camiones o los camiones pesan a la báscula?',
  '¿Si la carretilla lleva melocotones, es frutera o transportista?',
  '¿El ojo de Buñuel parpadea cuando nadie mira?',
  '¿Andorra es un pueblo o un país que se quedó a vivir aquí?',
  '¿El tambor suena o somos nosotros los que vibramos?',
];
function nameSprite(lines, scale = 2.6) {
  const c = document.createElement('canvas'); c.width = 512; c.height = lines.length > 1 ? 128 : 80;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,14,28,.78)'; g.beginPath(); g.roundRect(36, 8, 440, c.height - 16, 34); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffd166'; g.font = 'bold 50px Arial,sans-serif';
  g.fillText(lines[0], 256, lines.length > 1 ? 42 : 41);
  if (lines[1]) { g.fillStyle = '#ffffff'; g.font = 'bold 32px Arial,sans-serif'; g.fillText(lines[1], 256, 92); }
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  spr.scale.set(scale, scale * c.height / 512, 1); spr.position.y = 2.55;
  return spr;
}
{
  // Sala visitable en el extremo oeste del complejo, puerta al este (al patio)
  labInterior = interiorShell('laboratorio', CALANDINA.lab.x, CALANDINA.lab.z, Math.PI / 2, 20, 20, 7.5,
    facadeMat(0xdfe8e2), { doorW: 3.8, flat: true, floorMat: mat(0xb9c8c2),
      sign: ['LABORATORIO', 'Cristales y química 🔬'],
      signOpts: { bg: '#14532d', fg: '#ffffff', border: '#7dd3fc', font: 'bold 72px Arial,sans-serif', w: 1024, h: 240 } });
  const g = labInterior.group;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfeef5, transparent: true, opacity: 0.38, roughness: 0.12, metalness: 0.1 });
  const liquidMat = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.88, roughness: 0.25 });
  const benchTop = mat(0x3f5a52, 0.55), benchBody = mat(0xe8ece8, 0.8);
  function flask(x, y, z, color, s = 1) {
    const f = new THREE.Group();
    const body = blob(0.34 * s, glassMat, 0, 0.3 * s, 0, 1, 0.92, 1); body.castShadow = false; f.add(body);
    f.add(blob(0.29 * s, liquidMat(color), 0, 0.24 * s, 0, 1, 0.72, 1));
    f.add(cyl(0.11 * s, 0.13 * s, 0.5 * s, glassMat, 0, 0.78 * s, 0, 10));
    f.position.set(x, y, z); g.add(f);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
      b.position.set(x + rand(-0.14, 0.14) * s, y + 0.16 * s, z + rand(-0.14, 0.14) * s);
      g.add(b); labBubbles.push({ obj: b, baseY: y + 0.14 * s, top: 0.42 * s, ph: rand(0, 6) });
    }
    return f;
  }
  function beaker(x, y, z, color, s = 1) {
    const b = new THREE.Group();
    const cup = cyl(0.3 * s, 0.26 * s, 0.62 * s, glassMat, 0, 0.31 * s, 0, 14); cup.castShadow = false; b.add(cup);
    b.add(cyl(0.26 * s, 0.23 * s, 0.36 * s, liquidMat(color), 0, 0.2 * s, 0, 14));
    b.position.set(x, y, z); g.add(b);
    for (let i = 0; i < 2; i++) {
      const bub = new THREE.Mesh(new THREE.SphereGeometry(0.04 * s, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
      bub.position.set(x + rand(-0.12, 0.12) * s, y + 0.1 * s, z + rand(-0.12, 0.12) * s);
      g.add(bub); labBubbles.push({ obj: bub, baseY: y + 0.08 * s, top: 0.3 * s, ph: rand(0, 6) });
    }
    return b;
  }
  function crystalCluster(x, y, z, color, s = 1) {
    const cl = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.2, flatShading: true });
    for (let i = 0; i < 5; i++) {
      const h = (0.55 + (i % 3) * 0.28) * s;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.24 * s, 0), cm);
      shard.scale.set(0.75, h / 0.24, 0.75);
      shard.position.set((i - 2) * 0.24 * s, h * 0.42, rand(-0.14, 0.14) * s);
      shard.rotation.z = (i - 2) * 0.22; shard.castShadow = true; cl.add(shard);
    }
    cl.position.set(x, y, z); g.add(cl);
    return cl;
  }
  function bench(lx, lz, rotY = 0) {
    const b = new THREE.Group();
    b.add(roundedBox(6.4, 0.22, 1.7, benchTop, 0, 1.18, 0, 0.06));
    b.add(box(6.1, 1.05, 1.45, benchBody, 0, 0.56, 0));
    for (const dx of [-2, 0, 2]) b.add(box(1.5, 0.7, 0.08, mat(0x9fb8ae, 0.6), dx, 0.58, 0.76, false));
    b.position.set(lx, 0, lz); b.rotation.y = rotY; g.add(b);
    return b;
  }
  // Mesa central del Cristalero (local -4,-6.5) y mesas laterales
  bench(-4, -6.5); bench(4.5, -6.5); bench(-8.3, 1.5, Math.PI / 2); bench(8.3, 1.5, Math.PI / 2);
  addCollider(169.5, 370, 0.95, 3.3); addCollider(169.5, 361.5, 0.95, 3.3);
  addCollider(177.5, 374.3, 3.3, 0.95); addCollider(177.5, 357.7, 3.3, 0.95);
  // Cristalería por todas partes: matraces, vasos y probetas de colores
  flask(-5.6, 1.3, -6.5, 0x2e7fd9, 1.25); flask(-2.6, 1.3, -6.7, 0x37c978, 1.0);
  beaker(-4.1, 1.3, -6.1, 0x9b59d0, 1.15); beaker(-6.8, 1.3, -6.2, 0xf59b4c, 0.9);
  flask(3.4, 1.3, -6.5, 0xe14b7a, 1.1); beaker(5.6, 1.3, -6.4, 0x2ec4b6, 1.0);
  flask(-8.3, 1.3, -0.5, 0xf2c14e, 1.0); beaker(-8.3, 1.3, 2.6, 0x2e7fd9, 0.95);
  flask(8.3, 1.3, 0.4, 0x37c978, 1.05); beaker(8.3, 1.3, 3.0, 0xe14b7a, 0.9);
  for (let i = 0; i < 6; i++) { // probetas en su gradilla
    const tx = 1.8 + i * 0.42;
    g.add(cyl(0.11, 0.11, 0.85, glassMat, tx, 1.72, -6.9, 8));
    g.add(cyl(0.09, 0.09, 0.45, liquidMat([0x2e7fd9, 0xe14b7a, 0xf2c14e, 0x37c978, 0x9b59d0, 0xf59b4c][i]), tx, 1.52, -6.9, 8));
  }
  g.add(box(2.9, 0.14, 0.5, mat(0x8a6a44), 2.85, 1.38, -6.9, false));
  // Mechero con llama y humo suave de colores
  g.add(cyl(0.22, 0.3, 0.5, MAT.metal, -1.2, 1.55, -6.5, 10));
  labFlame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.72, 10),
    new THREE.MeshStandardMaterial({ color: 0x5ab0ff, emissive: 0x2e7fd9, emissiveIntensity: 2.4, transparent: true, opacity: 0.9 }));
  labFlame.position.set(-1.2, 2.15, -6.5); g.add(labFlame);
  flask(-1.2, 2.35, -6.5, 0x2ec4b6, 0.85);
  for (let i = 0; i < 7; i++) {
    const puff = blob(0.3, new THREE.MeshStandardMaterial({
      color: [0xbfe3ff, 0xffd6ec, 0xd8ffd0][i % 3], transparent: true, opacity: 0.4, roughness: 1 }),
      -1.2 + rand(-0.2, 0.2), 3.2, -6.5 + rand(-0.2, 0.2));
    puff.castShadow = false; g.add(puff);
    labSmoke.push({ obj: puff, ph: i / 7 });
  }
  // Pizarra con fórmulas y estanterías con frascos en la pared del fondo
  const board = sign(['CRISTALIZACIÓN', 'CuSO₄ · 5H₂O → 💎 azul', 'alumbre → 💎 transparente'], 8.6, 3.1,
    { bg: '#1e3a2f', fg: '#eafff2', border: '#8a6a44', font: 'bold 58px Georgia,serif', w: 1024, h: 370 });
  board.position.set(4.2, 4.6, -9.65); g.add(board);
  for (const sx of [-7.6, 8.6]) {
    for (let lvl = 0; lvl < 3; lvl++) {
      g.add(box(3.4, 0.16, 0.7, mat(0x8a6a44), sx, 2.1 + lvl * 1.35, -9.45, false));
      for (let i = 0; i < 5; i++)
        g.add(cyl(0.2, 0.22, 0.72, liquidMat([0x2e7fd9, 0xe14b7a, 0xf2c14e, 0x37c978, 0x9b59d0][(i + lvl) % 5]),
          sx - 1.3 + i * 0.65, 2.55 + lvl * 1.35, -9.45, 10));
    }
  }
  // Vitrinas de cristales minerales brillantes + cristal grande de la mesa
  for (const [vx, vz] of [[7.8, -3.4], [-7.8, -3.4]]) {
    g.add(box(2.6, 1.1, 1.3, mat(0x4a3826), vx, 0.55, vz));
    const caseGlass = box(2.6, 1.7, 1.3, glassMat, vx, 1.95, vz, false); caseGlass.castShadow = false; g.add(caseGlass);
    crystalCluster(vx - 0.65, 1.12, vz, 0x9b59d0, 0.9);
    crystalCluster(vx + 0.65, 1.12, vz, 0x2ec4b6, 0.8);
    const [wx, wz] = [176 + vz, 366 - vx]; addCollider(wx, wz, 0.8, 1.45);
  }
  labBigCrystal = crystalCluster(-4, 1.3, -5.55, 0x2e7fd9, 1.15);
  // Cristales hechos por el jugador, en la repisa de la vitrina sur
  for (let i = 0; i < 8; i++) {
    const cl = crystalCluster(-6.3 + i * 1.8, 0.35, 8.9,
      [0x2e7fd9, 0xe14b7a, 0xf2c14e, 0x37c978, 0x9b59d0, 0x2ec4b6, 0xf59b4c, 0x7dd3fc][i], 0.75);
    cl.visible = false; labDisplayCrystals.push(cl);
  }
  g.add(box(15, 0.3, 1.2, mat(0x4a3826), 0, 0.2, 8.9, false));
  const shelfSign = sign('💎 TUS CRISTALES', 5.4, 1.0,
    { bg: '#274156', fg: '#bfe3ff', border: '#7dd3fc', font: 'bold 58px Arial,sans-serif' });
  shelfSign.position.set(0, 1.7, 9.55); shelfSign.rotation.y = Math.PI; g.add(shelfSign);
  // Cartel interior y ventanales altos
  const inSign = sign(['LABORATORIO', 'Cristales y química 🔬'], 9, 2.4,
    { bg: '#14532d', fg: '#ffffff', border: '#7dd3fc', font: 'bold 72px Arial,sans-serif', w: 1024, h: 270 });
  inSign.position.set(-2, 5.9, -9.68); g.add(inSign);
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++)
    g.add(box(0.18, 2.4, 3.4, MAT.window, sd * 9.8, 5.4, -5 + i * 5.5, false));
  // Chimenea de ventilación en el tejado
  const vent = cyl(0.55, 0.7, 2.6, MAT.metal, 0, 0, 0, 12);
  vent.position.set(170, 9.2, 360); scene.add(vent);
  scene.add(cyl(0.95, 0.95, 0.35, mat(0x2a5d34, 0.6), 170, 10.6, 360, 12));
  // EL CRISTALERO: bata blanca, gafas de seguridad y guantes azules
  const cp = makePerson({ skin: 0xd99e72, shirt: 0xf6f8f6, pants: 0x33415c, hair: 0x6b5a44 });
  cp.hips.add(cyl(0.42, 0.58, 0.95, mat(0xf6f8f6, 0.85), 0, -0.18, 0, 16)); // faldón de la bata
  cp.hips.add(box(0.5, 0.34, 0.08, mat(0x7dd3fc, 0.6), 0, 0.52, 0.27, false)); // bolsillo con probetas
  for (const arm of [cp.armL, cp.armR]) arm.add(blob(0.11, mat(0x2e7fd9, 0.7), 0, -0.72, 0, 0.95, 1.15, 1)); // guantes
  const goggle = roundedBox(0.56, 0.2, 0.14, new THREE.MeshStandardMaterial({
    color: 0x9fdcff, transparent: true, opacity: 0.55, roughness: 0.15 }), 0, 0.28, 0.24, 0.07);
  cp.headG.add(goggle);
  cp.headG.add(box(0.58, 0.07, 0.4, mat(0x2e7fd9, 0.7), 0, 0.4, 0.02, false)); // cinta de las gafas
  cp.group.add(nameSprite(['El Cristalero', 'LABORATORIO 🔬'], 3.1));
  cp.group.position.set(168.2, 0.2, 370); cp.group.rotation.y = Math.PI / 2; // tras la mesa, mirando a la puerta
  scene.add(cp.group);
  const cbub = makeBubble(); cp.group.add(cbub);
  cristalero = { ...cp, bubble: cbub, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    isWorker: true, isCristalero: true, stationary: true, homeHeading: Math.PI / 2, greetCd: 0,
    x: 168.2, z: 370, tx: 168.2, tz: 370, heading: Math.PI / 2, speed: 0, wait: 999, scared: 0, fallen: 0 };
  peds.push(cristalero);
  // DON SÍNDROME: chaval joven con gorra y sudadera, dando vueltas por el
  // complejo y preguntando tonterías de filósofo de pueblo. Entrañable.
  const sp = makePerson({ skin: 0xe8b48c, shirt: 0xe9c46a, pants: 0x3a5a8c, hair: 0x2a1c10 });
  sp.hips.add(roundedBox(0.44, 0.3, 0.12, mat(0xd9a441, 0.9), 0, 0.12, 0.27, 0.08)); // bolsillo canguro
  sp.headG.add(blob(0.29, mat(0xb23a48, 0.85), 0, 0.47, -0.02, 1, 0.62, 1)); // gorra
  const brim = roundedBox(0.42, 0.06, 0.42, mat(0xb23a48, 0.85), 0, 0.42, 0.34, 0.03);
  brim.rotation.x = 0.16; sp.headG.add(brim);
  sp.group.add(nameSprite(['Don Síndrome'], 2.5));
  sp.group.position.set(300, 0.2, 372); scene.add(sp.group);
  const sbub = makeBubble(); sp.group.add(sbub);
  donSindrome = { ...sp, bubble: sbub, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    isWorker: true, isSindrome: true, greetCd: 0, chatCd: 5, followT: 0,
    x: 300, z: 372, tx: 258, tz: 394, heading: -Math.PI / 2, speed: 1.65, wait: 0, scared: 0, fallen: 0 };
  peds.push(donSindrome);
  // DON JUANITO, encargado del melocotón: superhéroe de la sección, con
  // capa, antifaz y emblema de melocotón. Vigila la VULCAPALOTS y la
  // calibradora; rinde cuentas a Don Manolito, como todo el mundo.
  const jp = makePerson({ skin: 0xe8b48c, shirt: 0x2745a8, pants: 0x2745a8, hair: 0x2a1c10 });
  // Emblema de melocotón en el pecho
  const emblem = cyl(0.21, 0.21, 0.07, mat(0xffd166, 0.5), 0, 0.52, 0.27, 20);
  emblem.rotation.x = Math.PI / 2; jp.hips.add(emblem);
  jp.hips.add(blob(0.13, mat(0xf59b4c, 0.55), 0, 0.52, 0.32, 1, 1, 0.55));
  jp.hips.add(blob(0.06, mat(0x2a7f62, 0.7), 0.05, 0.66, 0.32, 1.4, 0.5, 0.5)); // hojita
  jp.hips.add(box(0.62, 0.16, 0.5, mat(0xffd166, 0.6), 0, -0.02, 0, false)); // cinturón dorado
  for (const leg of [jp.legL, jp.legR]) leg.add(roundedBox(0.24, 0.42, 0.42, mat(0xb23a48, 0.65), 0, -0.78, 0.05, 0.07)); // botas rojas
  for (const arm of [jp.armL, jp.armR]) arm.add(blob(0.115, mat(0xb23a48, 0.65), 0, -0.72, 0, 0.95, 1.15, 1)); // guantes rojos
  // Antifaz de superhéroe
  const mask = roundedBox(0.56, 0.19, 0.16, mat(0xb23a48, 0.65), 0, 0.27, 0.22, 0.07);
  jp.headG.add(mask);
  for (const sd of [-1, 1]) jp.headG.add(blob(0.038, mat(0xffffff, 0.3), sd * 0.1, 0.27, 0.3, 1, 1.25, 0.5));
  // Capa roja que ondea (se anima en updateCalandina)
  const cape = new THREE.Group(); cape.position.set(0, 0.78, -0.24); jp.hips.add(cape);
  const capeMesh = roundedBox(0.78, 1.55, 0.07, mat(0xb23a48, 0.85), 0, -0.78, -0.1, 0.05);
  capeMesh.rotation.x = 0.14; cape.add(capeMesh);
  jp.group.add(nameSprite(['Don Juanito', 'ENCARGADO DEL MELOCOTÓN 🦸'], 3.2));
  jp.group.position.set(CALANDINA.juanito.x, 0.2, CALANDINA.juanito.z);
  jp.group.rotation.y = Math.PI; // mirando al norte, hacia la VULCAPALOTS y la cinta
  scene.add(jp.group);
  const jbub = makeBubble(); jp.group.add(jbub);
  donJuanito = { ...jp, bubble: jbub, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    isWorker: true, isJuanito: true, stationary: true, homeHeading: Math.PI, greetCd: 0, cape, talkIdx: 0,
    x: CALANDINA.juanito.x, z: CALANDINA.juanito.z, tx: CALANDINA.juanito.x, tz: CALANDINA.juanito.z,
    heading: Math.PI, speed: 0, wait: 999, scared: 0, fallen: 0 };
  peds.push(donJuanito);
}
const SINDROME_SPOTS = [[222, 364], [258, 394], [305, 376], [316, 352], [205, 372], [308, 358],
  [228, 402], [286, 402], [196, 366], [226, 392], [330, 368], [272, 360]];
function syncLabCrystals() {
  labDisplayCrystals.forEach((cl, i) => { cl.visible = i < Math.min(8, state.crystalsMade); });
}
function talkCristalero() {
  const line = CRISTALERO_LINES[labTalkIdx++ % CRISTALERO_LINES.length];
  if (cristalero) shout(cristalero, '¡Cristales! 🔬', 2);
  toast(`🔬 El Cristalero: «${line}»`, 4.4);
  sfx.shout();
  return true;
}
function helpCrystal() {
  if (!hasPermit('lab'))
    return denyCalandinaActivity('trabajar en el laboratorio', '¡El laboratorio no se toca sin permiso!', 'lab');
  if (labMixStage === 0) {
    if (labCd > 0) {
      toast(`🔬 El Cristalero: «El último cristal aún se está formando (${Math.ceil(labCd)} s). Paciencia, que la sal no tiene prisa.»`, 3.8);
      return true;
    }
    labMixStage = 1;
    if (cristalero) shout(cristalero, '¡A mezclar! 🧪', 2);
    toast('🔬 El Cristalero: «Primero, la sal azul en el agua caliente. Pulsa Acción cuando burbujee fuerte.»', 4.2);
    sfx.pickup();
    return true;
  }
  if (labMixStage === 1) {
    const phase = (performance.now() / 1500) % 1; // mismo ritmo que la calibradora
    if (phase <= 0.34 || phase >= 0.76) {
      sfx.whoosh();
      toast('🧪 Aún no burbuja fuerte… espera al momento justo y pulsa Acción.', 2.4);
      return true;
    }
    labMixStage = 2;
    spawnParticles(171, 2.6, 370, 0x2e7fd9, 16, 2.6, 0.9);
    sfx.splash();
    toast('🔬 «¡Ahora a remover despacio, sin salpicar! Pulsa Acción otra vez en el burbujeo fuerte.»', 4);
    return true;
  }
  const phase = (performance.now() / 1500) % 1;
  if (phase <= 0.34 || phase >= 0.76) {
    sfx.whoosh();
    toast('🧪 Removiendo… espera al burbujeo fuerte para el toque final.', 2.4);
    return true;
  }
  labMixStage = 0; labCd = 60; state.crystalsMade++;
  const reward = state.crystalsMade === 1 ? 40 : 20;
  state.money += reward;
  syncLabCrystals();
  if (cristalero) shout(cristalero, '¡Qué cristal! 💎', 2.6);
  spawnParticles(171, 3, 370, 0x7dd3fc, 26, 3.4, 1.2);
  sfx.collect(); setTimeout(() => sfx.money(), 350);
  toast(`💎 ¡Cristal formado! El Cristalero lo pone en tu vitrina (${state.crystalsMade} en total). +${reward} € de la cooperativa.`, 4.6);
  save(); updateHUD();
  return true;
}
function talkSindrome() {
  const q = SINDROME_QUESTIONS[sindromeIdx++ % SINDROME_QUESTIONS.length];
  if (donSindrome) { shout(donSindrome, q, 3.4); donSindrome.chatCd = rand(14, 24); }
  toast(`🤔 Don Síndrome pregunta: «${q}»`, 4.2);
  sfx.shout();
  return true;
}

const PATRICIO_LINES = [
  'Treinta años de carretilla y ni un palet caído. Bueno, uno. En el 98.',
  'Ojo al girar en el muelle, que la horquilla no perdona.',
  'La carretilla y yo nos entendemos sin hablar. Casi.',
  'Palet bien centrado, melocotón contento. Esa es la ley.',
  'Con permiso de Don Manolito, se mueve hasta la TORBA.',
];
const GITANO_LINES = [
  '¡Mañana es Halloween, mi día favorito del año! 🎃',
  'Mañana es Halloween. Ya tengo la calabaza en la carretilla, ¿la ves? 🎃',
  '¿Disfraz? Yo mañana de carretillero fantasma. Halloween es mi día. 🎃',
  'Mañana es Halloween, mi día favorito. Hoy a mover palets, mañana a pedir caramelos. 🎃',
];
const JUANITO_LINES = [
  '¡Ningún melocotón caerá mientras yo vigile la calibradora!',
  'La VULCAPALOTS vuelca la caja, la cinta la lleva y la calibradora decide su destino. ¡Así de heroico!',
  'El melocotón tardío se embolsa en el árbol… ¡y yo lo protejo hasta la caja!',
  'Con permiso de Don Manolito, ¡a calibrar! Sin permiso, ni mi capa se mueve.',
  'Calibre 24-26: el tamaño de los héroes. Ni grande ni pequeño: perfecto.',
];
function talkForkliftDriver(f) {
  if (!f || !f.driver) return false;
  const lines = f.driver.key === 'gitano' ? GITANO_LINES : PATRICIO_LINES;
  const line = lines[f.talkIdx++ % lines.length];
  shout(f.driver, line, 3.4);
  toast(`${f.driver.key === 'gitano' ? '🎃' : '🚜'} ${f.driverName}: «${line}»`, 4.2);
  f.greetCd = 25;
  sfx.shout();
  return true;
}
function talkJuanito() {
  if (!donJuanito) return false;
  const line = JUANITO_LINES[donJuanito.talkIdx++ % JUANITO_LINES.length];
  shout(donJuanito, '¡A calibrar! 🦸', 2.2);
  toast(`🦸 Don Juanito: «${line}»`, 4.4);
  sfx.shout();
  return true;
}
// Usar la VULCAPALOTS: vuelca una caja sobre la cinta, antes de calibrar
function useVulca() {
  if (!hasPermit('vulca'))
    return denyCalandinaActivity('usar la VULCAPALOTS', '¡La VULCAPALOTS no se toca sin permiso!', 'vulca');
  if (vulcaAnimT > 0) { toast('🍑 La VULCAPALOTS ya está volcando una caja…'); return true; }
  vulcaAnimT = 2.6;
  sfx.vulca();
  if (donJuanito) shout(donJuanito, '¡Vuelca, VULCAPALOTS, vuelca! 🦸', 2.6);
  if (vulcaCd <= 0) {
    vulcaCd = 25;
    state.money += 10;
    toast('🍑 ¡Caja volcada por la VULCAPALOTS! Los melocotones ruedan a la calibradora. +10 € de propina.', 4);
    setTimeout(() => sfx.money(), 900);
  } else toast('🍑 Otra caja volcada. Don Juanito supervisa cada melocotón.', 3.2);
  updateHUD();
  return true;
}
function updateLab(dt, t) {
  labCd = Math.max(0, labCd - dt);
  for (const b of labBubbles) {
    const u = (t * 0.55 + b.ph) % 1;
    b.obj.position.y = b.baseY + u * b.top;
    b.obj.material.opacity = 0.75 * (1 - u * 0.7);
  }
  for (const s of labSmoke) {
    const u = (t * 0.22 + s.ph) % 1;
    s.obj.position.y = 3.15 + u * 2.6;
    s.obj.position.x = -1.2 + Math.sin(t * 1.3 + s.ph * 9) * 0.35 * u;
    const sc = 0.7 + u * 1.5; s.obj.scale.set(sc, sc, sc);
    s.obj.material.opacity = 0.42 * (1 - u);
  }
  if (labFlame) labFlame.scale.set(1, 1 + Math.sin(t * 13) * 0.18, 1);
  if (labBigCrystal) {
    labBigCrystal.rotation.y += dt * 0.5;
    const grow = labMixStage ? 1.25 + Math.sin(t * 5) * 0.1 : 1;
    labBigCrystal.scale.setScalar(grow);
  }
  // El Cristalero mezcla sin parar: remueve, vierte y admira su obra
  if (cristalero && cristalero.fallen <= 0) {
    const cyc = Math.sin(t * 0.55);
    cristalero.armR.rotation.x = -1.05 + Math.sin(t * 4.6) * 0.34; // removiendo el matraz
    cristalero.armR.rotation.z = Math.cos(t * 4.6) * 0.3;
    cristalero.armL.rotation.x = cyc > 0.55 ? -1.7 : -0.55 + Math.sin(t * 1.8) * 0.14; // vierte de vez en cuando
    cristalero.headG.rotation.x = 0.24 + Math.sin(t * 1.4) * 0.07; // mirando la mezcla
  }
  // Don Síndrome: pasea, pregunta tonterías y a veces te sigue un rato
  if (donSindrome && state.playing) {
    const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
    const d = dist2d(donSindrome.x, donSindrome.z, px, pz);
    donSindrome.chatCd = Math.max(0, (donSindrome.chatCd || 0) - dt);
    donSindrome.followT = Math.max(0, (donSindrome.followT || 0) - dt);
    if (!state.inCar && inCalandina(px, pz, 6) && d < 11 && donSindrome.chatCd <= 0 && donSindrome.scared <= 0) {
      const q = SINDROME_QUESTIONS[sindromeIdx++ % SINDROME_QUESTIONS.length];
      shout(donSindrome, q, 3.4);
      donSindrome.chatCd = rand(16, 28);
      if (Math.random() < 0.45) donSindrome.followT = 9; // te sigue preguntando unos metros
    }
    if (donSindrome.followT > 0 && !state.inCar && inCalandina(px, pz, 10)) {
      if (d > 3.2) { donSindrome.tx = px; donSindrome.tz = pz; donSindrome.wait = 0; donSindrome.speed = 2.5; }
      else { donSindrome.tx = donSindrome.x; donSindrome.tz = donSindrome.z; donSindrome.speed = 1.65; }
    } else donSindrome.speed = 1.65;
  }
}
// Vida de los kebabs: el rollo gira, la resistencia brilla y el tejado se
// oculta cuando entras (casa de muñecas) para que la cámara no se rompa.
function updateKebabs(dt, t) {
  for (const k of kebabs) {
    k.roll.rotation.y += dt * 0.9;
    k.heatMat.emissiveIntensity = 2 + Math.sin(t * 6 + k.cx) * 0.55;
    const inside = state.playing && !state.inCar && inKebab(k, playerState.x, playerState.z, 0.4);
    k.roofGroup.visible = !inside;
  }
  if (playerKebabT > 0) {
    playerKebabT -= dt;
    player.armR.rotation.x = -2.15 + Math.sin(t * 7) * 0.16; // bocados
    if (playerKebabT <= 0) playerKebab.visible = false;
  }
}
// Vida del complejo: carretillas, camión, cinta de calibrado y turno repetible
function updateCalandina(dt, t) {
  updateLab(dt, t);
  if (permitBannerT > 0) {
    permitBannerT -= dt;
    if (permitBannerT <= 0) { const b = $('permit-banner'); if (b) b.classList.add('hidden'); }
  }
  for (const f of forklifts) {
    const fpx = state.inCar ? state.inCar.x : playerState.x;
    const fpz = state.inCar ? state.inCar.z : playerState.z;
    const dPlayerF = dist2d(f.x, f.z, fpx, fpz);
    if (f.driver) { // Don Patricio y Don Gitano saludan al acercarte
      if (f.driver.shoutT > 0) { f.driver.shoutT -= dt; if (f.driver.shoutT <= 0 && f.driver.bubble) f.driver.bubble.visible = false; }
      f.greetCd = Math.max(0, (f.greetCd || 0) - dt);
      f.honkCd = Math.max(0, (f.honkCd || 0) - dt);
      if (state.playing && !state.inCar && dPlayerF < 10 && f.greetCd <= 0) {
        // Don Gitano, sea la fecha que sea: mañana es Halloween 🎃
        shout(f.driver, f.driver.key === 'gitano'
          ? '¡Mañana es Halloween, mi día favorito del año! 🎃'
          : pick(['¡Ojo, que paso con el palet!', 'Buenas. Carretilla cargada, camino libre.', '¡Aúpa!']), 3.2);
        f.greetCd = 28;
      }
      // Conductor vivo: manos al volante y vistazo al jugador
      f.driver.armL.rotation.x = -0.85 + Math.sin(t * 2.1 + f.phase) * 0.08;
      f.driver.armR.rotation.x = -0.85 + Math.cos(t * 2.1 + f.phase) * 0.08;
      f.driver.headG.rotation.y = dPlayerF < 12
        ? clamp(Math.atan2(fpx - f.x, fpz - f.z) - f.heading, -0.7, 0.7) : Math.sin(t * 0.7 + f.phase) * 0.25;
    }
    // Si te pones en su ruta, frena y pita con gracia
    const aheadX = f.x + Math.sin(f.heading) * 4.6, aheadZ = f.z + Math.cos(f.heading) * 4.6;
    const blocked = state.playing && !state.inCar && dist2d(aheadX, aheadZ, fpx, fpz) < 3.4;
    if (blocked && f.driver && f.honkCd <= 0) {
      sfx.horn(f.x, f.z);
      shout(f.driver, f.driver.key === 'gitano' ? '¡Piiip! ¡Que mañana es Halloween! 🎃' : '¡Piiip! ¡Palet en camino!', 2.2);
      f.honkCd = 5;
    }
    if (f.pause > 0 || blocked) { f.pause = Math.max(0, f.pause - dt); f.carriage.position.y = 0.55 + Math.sin(t * 1.4 + f.phase) * 0.35; }
    else {
      const [tx, tz] = f.route[f.wp];
      const d = dist2d(f.x, f.z, tx, tz);
      if (d < 2.4) { f.wp = (f.wp + 1) % f.route.length; f.pause = 1.6; }
      else {
        const desired = Math.atan2(tx - f.x, tz - f.z);
        f.heading = angLerp(f.heading, desired, clamp(dt * 2.2, 0, 1));
        const sp = 3.4;
        f.x += Math.sin(f.heading) * sp * dt;
        f.z += Math.cos(f.heading) * sp * dt;
        f.wheels.forEach(w => { w.rotation.x += sp * dt / 0.42; });
        f.carriage.position.y = lerp(f.carriage.position.y, 0.95, clamp(dt * 2, 0, 1));
      }
    }
    f.group.position.set(f.x, 0.2, f.z);
    f.group.rotation.y = f.heading;
    f.beaconM.material.emissiveIntensity = Math.sin(t * 7 + f.phase) > 0 ? 2.6 : 0.3;
  }
  // Don Juanito: capa ondeando y pose heroica de vez en cuando
  if (donJuanito && donJuanito.fallen <= 0) {
    if (donJuanito.cape) donJuanito.cape.rotation.x = Math.sin(t * 2.3) * 0.14 + Math.sin(t * 5.1) * 0.04;
    const heroic = Math.sin(t * 0.45) > 0.35;
    donJuanito.armL.rotation.z = heroic ? -0.95 : -0.09;
    donJuanito.armR.rotation.z = heroic ? 0.95 : 0.09;
    if (heroic) { donJuanito.armL.rotation.x = -0.35; donJuanito.armR.rotation.x = -0.35; }
    donJuanito.headG.rotation.x = heroic ? -0.12 : 0.02; // barbilla alta de héroe
  }
  // VULCAPALOTS: la caja bascula y los melocotones caen a la cinta
  vulcaCd = Math.max(0, vulcaCd - dt);
  if (vulcaCrate) {
    if (vulcaAnimT > 0) {
      vulcaAnimT -= dt;
      const prog = clamp(1 - vulcaAnimT / 2.6, 0, 1);
      const tilt = Math.sin(clamp(prog * 1.25, 0, 1) * Math.PI) * 0.95;
      vulcaCrate.rotation.x = tilt; // vuelca hacia el sur, sobre la cinta
      vulcaCrate.position.y = 4.7 + Math.sin(clamp(prog * 1.4, 0, 1) * Math.PI) * 0.8;
      vulcaPeaches.forEach((pk, i) => {
        const u = clamp(prog * 1.5 - 0.25 - i * 0.04, 0, 1);
        pk.visible = u > 0 && vulcaAnimT > 0;
        pk.position.set(
          CALANDINA.vulca.x - 1.8 + (i % 4) * 1.2 + u * 2.2,
          6.6 - u * 4.25 + Math.sin(u * Math.PI) * 0.5,
          CALANDINA.vulca.z + 1.6 + u * 1.2 - Math.floor(i / 4) * 0.7);
        pk.rotation.z -= dt * 6;
      });
      if (vulcaAnimT <= 0) { vulcaPeaches.forEach(pk => { pk.visible = false; }); vulcaCrate.rotation.x = 0; vulcaCrate.position.y = 4.7; }
    } else {
      vulcaCrate.rotation.x = Math.sin(t * 0.8) * 0.02; // reposo con leve balanceo hidráulico
      vulcaCrate.position.y = 4.7 + Math.sin(t * 0.8) * 0.05;
    }
  }
  if (calandinaTruck) {
    const tr = calandinaTruck;
    if (tr.pause > 0) tr.pause -= dt;
    else {
      const wp = tr.route[tr.wp];
      const d = dist2d(tr.x, tr.z, wp.x, wp.z);
      if (d < 3) { tr.pause = wp.pause || 0; tr.wp = (tr.wp + 1) % tr.route.length; }
      else {
        const desired = Math.atan2(wp.x - tr.x, wp.z - tr.z);
        tr.heading = angLerp(tr.heading, desired, clamp(dt * 1.1, 0, 1));
        const sp = d < 14 ? 3.2 : 6.5;
        tr.x += Math.sin(tr.heading) * sp * dt;
        tr.z += Math.cos(tr.heading) * sp * dt;
        tr.wheels.forEach(w => { w.rotation.x += sp * dt / 0.55; });
      }
    }
    tr.group.position.set(tr.x, 0.2, tr.z);
    tr.group.rotation.y = tr.heading;
  }
  // Melocotones circulando por la cinta; la zona verde marca el momento de E
  const phase = (performance.now() / 1500) % 1;
  const inWindow = phase > 0.34 && phase < 0.76;
  if (calibZoneMat) calibZoneMat.emissiveIntensity = inWindow ? 2.2 : 0.55;
  for (const p of beltPeaches) {
    const u = (p.off + performance.now() / 9000) % 1;
    p.obj.position.set(236 + u * 44, 2.35 + Math.sin(u * 40) * 0.05, 380 + Math.sin(p.off * 37) * 0.55);
    p.obj.rotation.z -= dt * 3;
  }
  state.calibCd = Math.max(0, state.calibCd - dt);
  state.jobCd = Math.max(0, state.jobCd - dt);
  torbaCd = Math.max(0, torbaCd - dt);
  permitWarnCd = Math.max(0, permitWarnCd - dt);
  // El permiso de Don Manolito dura una visita: al salir del complejo caduca
  if (state.playing && anyPermit() && !manolitoChoiceOpen) {
    const px0 = state.inCar ? state.inCar.x : playerState.x;
    const pz0 = state.inCar ? state.inCar.z : playerState.z;
    if (!inCalandina(px0, pz0, 8)) {
      clearPermits();
      toast('🏭 Has salido de La Calandina: los permisos de Don Manolito han caducado. Al volver, a pedirlos con respeto.', 3.6);
    }
  }
  // Melocotones cayendo rodando por la TORBA hacia la cinta
  if (torbaAnimT > 0) {
    torbaAnimT -= dt;
    const prog = clamp(1 - torbaAnimT / 2.3, 0, 1);
    torbaPeaches.forEach((p, i) => {
      const u = clamp(prog * 1.35 - i * 0.035, 0, 1);
      p.visible = u > 0 && torbaAnimT > 0;
      p.position.set(
        CALANDINA.torba.x + u * 15,
        10.6 - u * 8.1 + Math.sin(u * Math.PI) * 0.7,
        CALANDINA.torba.z + Math.sin(i * 2.4) * (1 - u) * 2.4);
      p.rotation.z -= dt * 7;
    });
    if (torbaAnimT <= 0) torbaPeaches.forEach(p => { p.visible = false; });
  }
  // Turno repetible: palet del almacén al muelle de expediciones
  // Sin permiso de Don Manolito el turno no avanza dentro del complejo.
  if (state.job && state.playing && !introActive() && !hasPermit('job') &&
      inCalandina(state.inCar ? state.inCar.x : playerState.x, state.inCar ? state.inCar.z : playerState.z)) {
    denyCalandinaActivity('seguir con el turno', null, 'job');
  } else if (state.job && state.playing && !introActive()) {
    const target = state.job.stage === 0 ? CALANDINA.pallet : CALANDINA.load;
    const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
    if (dist2d(px, pz, target.x, target.z) < 6.5) {
      if (state.job.stage === 0) {
        state.job.stage = 1;
        marker.position.set(CALANDINA.load.x, 0, CALANDINA.load.z);
        sfx.pickup();
        toast('🏭 Palet cargado. Llévalo al muelle de expediciones de La Calandina.', 4);
      } else {
        state.job = null; state.jobCd = 75; marker.visible = false;
        state.money += 60; sfx.money();
        spawnParticles(px, 2.5, pz, 0xf59b4c, 18, 3.4, 1);
        state.calandinaPermits.job = false; // turno terminado: ese permiso se agota
        toast('🍑 Turno en La Calandina completado: +60 €. Don Manolito asiente: «Así, con respeto». Para otro turno, a pedir permiso.', 4.5);
        updateHUD();
      }
    }
  }
}
function startCalandinaJob() {
  if (state.job) { toast('🏭 Ya tienes un turno en marcha: sigue el marcador amarillo.'); return; }
  if (!hasPermit('job')) { // el encargado no decide: decide Don Manolito
    if (calandinaBoss) shout(calandinaBoss, 'Lo que diga Don Manolito.', 2.2);
    denyCalandinaActivity('empezar un turno', null, 'job');
    return;
  }
  if (state.jobCd > 0) { toast(`🏭 Don Manolito está organizando el siguiente turno (${Math.ceil(state.jobCd)} s).`); return; }
  state.job = { stage: 0 };
  marker.visible = true;
  marker.position.set(CALANDINA.pallet.x, 0, CALANDINA.pallet.z);
  toast('🏭 Turno en La Calandina: recoge un palet de melocotones en el almacén.', 4.5);
  sfx.pickup();
}
// --- Don Manolito: diálogo principal y permisos por actividad -------------
// Cada cosa interactuable de La Calandina tiene su permiso: laboratorio,
// TORBA, calibrado, turno/misión y carga/muelle. Se piden en el diálogo
// principal de Manolito, con respeto absoluto; duran una visita.
const PERMIT_ACTIVITIES = [
  { kind: 'lab', icon: '🔬', name: 'Trabajar en el laboratorio', detail: 'con El Cristalero' },
  { kind: 'torba', icon: '🍑', name: 'Usar la TORBA', detail: 'echar cajas a la tolva' },
  { kind: 'vulca', icon: '🦸', name: 'Usar la VULCAPALOTS', detail: 'volcar cajas a la calibradora' },
  { kind: 'calibrate', icon: '🍑', name: 'Calibrar melocotones', detail: 'línea de calibrado' },
  { kind: 'job', icon: '🏭', name: 'Turno de palets / misión', detail: 'trabajo de la cooperativa' },
  { kind: 'load', icon: '🚚', name: 'Cargar camión y muelle', detail: 'báscula, descarga y expediciones' },
];
const permitActivity = kind => PERMIT_ACTIVITIES.find(a => a.kind === kind);
function hasPermit(kind) { return !!(state.calandinaPermits && state.calandinaPermits[kind]); }
function anyPermit() { return PERMIT_ACTIVITIES.some(a => hasPermit(a.kind)); }
function clearPermits() { for (const a of PERMIT_ACTIVITIES) state.calandinaPermits[a.kind] = false; }
function missionPermitKind(stepIdx) {
  return stepIdx === 0 ? 'job' : stepIdx === 4 ? 'calibrate' : [2, 3, 5].includes(stepIdx) ? 'load' : null;
}
let manolitoChoiceOpen = false, manolitoSel = 0, manolitoMode = 'list', manolitoAskKind = null, manolitoAskSel = 0;
let permitWarnCd = 0, torbaCd = 0, torbaAnimT = 0, permitBannerT = 0;
function restoreCalandinaMarker() {
  const step = currentStep();
  if (step) { marker.visible = true; marker.position.set(step.x, groundHeight(step.x, step.z), step.z); }
  else if (state.job) {
    const t = state.job.stage === 0 ? CALANDINA.pallet : CALANDINA.load;
    marker.visible = true; marker.position.set(t.x, 0, t.z);
  } else marker.visible = false;
}
function showPermitBanner(kind) {
  const act = permitActivity(kind);
  const el = $('permit-banner');
  if (!el) return;
  el.textContent = `✋ Primero debes pedir permiso a Don Manolito${act ? ` · ${act.icon} ${act.name}` : ''}`;
  el.classList.remove('hidden');
  permitBannerT = 4.2;
}
function denyCalandinaActivity(what = 'hacer eso', shoutText = null, kind = null) {
  showPermitBanner(kind);
  if (permitWarnCd <= 0) { // aviso con su grito, sin repetir cada frame
    if (manolito) shout(manolito, shoutText || '¡Alto! ¡Respeto y permiso!', 2.4);
    sfx.shout();
    toast(`✋ Primero debes pedir permiso a Don Manolito para ${what}. Te espera frente a la puerta, junto a la báscula.`, 4);
    permitWarnCd = 5;
  }
  marker.visible = true; // el marcador apunta a Don Manolito hasta que dé permiso
  marker.position.set(CALANDINA.manolito.x, 0, CALANDINA.manolito.z);
  return false;
}
function renderManolitoMenu() {
  const list = $('manolito-permits');
  if (list) {
    list.innerHTML = '';
    PERMIT_ACTIVITIES.forEach((act, i) => {
      const b = document.createElement('button');
      b.className = 'permit-btn' + (manolitoMode === 'list' && manolitoSel === i ? ' selected' : '');
      b.textContent = `${hasPermit(act.kind) ? '✅' : '🔒'} ${act.icon} ${act.name} · ${act.detail}`;
      b.onclick = () => selectPermit(i);
      b.onmouseenter = () => { if (manolitoMode === 'list') { manolitoSel = i; renderManolitoMenu(); } };
      list.appendChild(b);
    });
    const close = document.createElement('button');
    close.className = 'permit-btn permit-close' + (manolitoMode === 'list' && manolitoSel === PERMIT_ACTIVITIES.length ? ' selected' : '');
    close.textContent = '↩ Gracias, Don Manolito (cerrar)';
    close.onclick = () => selectPermit(PERMIT_ACTIVITIES.length);
    close.onmouseenter = () => { if (manolitoMode === 'list') { manolitoSel = PERMIT_ACTIVITIES.length; renderManolitoMenu(); } };
    list.appendChild(close);
    list.classList.toggle('hidden', manolitoMode !== 'list');
  }
  $('manolito-buttons').classList.toggle('hidden', manolitoMode !== 'ask');
  if (manolitoMode === 'list') {
    $('manolito-text').innerHTML = '«Alto ahí. En La Calandina mando yo, y cada cosa se pide con <em>respeto absoluto</em>. ¿Para qué quiere permiso?»';
    $('manolito-hint').innerHTML = 'Elige con <kbd>↑</kbd><kbd>↓</kbd> o <kbd>1</kbd>–<kbd>7</kbd> y <kbd>Enter</kbd> · <kbd>Esc</kbd> cierra';
  } else {
    const act = permitActivity(manolitoAskKind);
    $('manolito-text').innerHTML = `«¿Permiso para <em>${act ? act.name.toLowerCase() : 'eso'}</em>? Pídalo como es debido.»`;
    $('manolito-hint').innerHTML = 'Pulsa <kbd>1</kbd> / <kbd>2</kbd> o elige con las flechas y <kbd>Enter</kbd>';
    $('manolito-yes').classList.toggle('selected', manolitoAskSel === 0);
    $('manolito-no').classList.toggle('selected', manolitoAskSel === 1);
  }
}
function setManolitoSel(sel) { // compatibilidad: en lista mueve el cursor; al pedir, elige respuesta
  if (manolitoMode === 'list') { const n = PERMIT_ACTIVITIES.length + 1; manolitoSel = ((sel % n) + n) % n; }
  else manolitoAskSel = sel === 0 ? 0 : 1;
  renderManolitoMenu();
}
function askManolito() {
  if (manolitoChoiceOpen) return;
  manolitoChoiceOpen = true; manolitoMode = 'list'; manolitoSel = 0; manolitoAskKind = null;
  renderManolitoMenu();
  $('manolito-choice').classList.remove('hidden');
  $('prompt').classList.add('hidden');
  if (manolito) shout(manolito, '¿Qué se le ofrece?', 2.2);
  sfx.shout();
}
function closeManolitoMenu() {
  manolitoChoiceOpen = false; manolitoMode = 'list'; manolitoAskKind = null;
  $('manolito-choice').classList.add('hidden');
  restoreCalandinaMarker();
}
function selectPermit(i) {
  if (!manolitoChoiceOpen) return;
  if (i >= PERMIT_ACTIVITIES.length) { closeManolitoMenu(); return; }
  const act = PERMIT_ACTIVITIES[i];
  manolitoSel = i;
  if (hasPermit(act.kind)) {
    if (manolito) shout(manolito, 'Permiso vigente. ¡A trabajar!', 2.2);
    toast(`👓 Don Manolito: «Permiso vigente para ${act.name.toLowerCase()} en esta visita. Y con respeto, ¿eh?»`, 3.4);
    renderManolitoMenu();
    return;
  }
  manolitoMode = 'ask'; manolitoAskKind = act.kind; manolitoAskSel = 0;
  renderManolitoMenu();
}
function chooseManolito(respectful) {
  if (!manolitoChoiceOpen) return;
  if (manolitoMode === 'list') { selectPermit(manolitoSel); return; }
  const act = permitActivity(manolitoAskKind);
  manolitoMode = 'list';
  if (respectful && act) {
    state.calandinaPermits[act.kind] = true;
    if (manolito) shout(manolito, 'Permiso concedido. Y con respeto, ¿eh?', 2.8);
    toast(`👓 Don Manolito concede el permiso: ${act.icon} ${act.name} desbloqueado para esta visita.`, 4);
    sfx.pickup();
    const banner = $('permit-banner'); if (banner) banner.classList.add('hidden');
    permitBannerT = 0;
  } else {
    if (manolito) shout(manolito, '¡¿Cómo?! ¡Respeto absoluto!', 2.8);
    toast('👓 Don Manolito se ajusta las gafas: «¡¿Cómo?! Aquí se pide permiso con respeto. Vuelve cuando sepas pedirlo.»', 4.6);
    sfx.shout();
  }
  manolitoAskKind = null;
  renderManolitoMenu(); // de vuelta a la lista, con los estados actualizados
  updateHUD();
}
function manolitoConfirm() { // Enter / A del mando según el modo
  if (manolitoMode === 'list') selectPermit(manolitoSel);
  else chooseManolito(manolitoAskSel === 0);
}
function manolitoMove(dir) {
  if (manolitoMode === 'list') setManolitoSel(manolitoSel + dir);
  else setManolitoSel(manolitoAskSel === 0 ? 1 : 0);
}
$('manolito-yes').onclick = () => chooseManolito(true);
$('manolito-no').onclick = () => chooseManolito(false);
$('manolito-yes').onmouseenter = () => setManolitoSel(0);
$('manolito-no').onmouseenter = () => setManolitoSel(1);
// Usar la TORBA: echar una caja y ver caer los melocotones rodando
function useTorba() {
  if (!hasPermit('torba'))
    return denyCalandinaActivity('tocar la TORBA', '¡La TORBA no se toca sin permiso!', 'torba');
  if (torbaAnimT > 0) { toast('🍑 La TORBA ya está tragando melocotones…'); return true; }
  torbaAnimT = 2.3;
  sfx.torba();
  spawnParticles(CALANDINA.torba.x, 11.8, CALANDINA.torba.z, 0xf59b4c, 20, 3.6, 1.1);
  if (torbaCd <= 0) {
    torbaCd = 25;
    state.money += 8;
    toast('🍑 Caja echada a la TORBA: los melocotones caen rodando a la cinta. +8 € de propina de la cooperativa.', 3.8);
    setTimeout(() => sfx.money(), 650);
  } else toast('🍑 Otra caja a la TORBA. Don Manolito vigila cada melocotón.', 3);
  updateHUD();
  return true;
}
// Marcador de misión 3D
const marker = new THREE.Group();
const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 42, 20, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
beam.position.y = 21; marker.add(beam);
const ringM = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.22, 10, 32), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
ringM.rotation.x = Math.PI / 2; ringM.position.y = 0.5; marker.add(ringM);
const coneM = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.4, 4),
  new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xcc8f1d, emissiveIntensity: 0.7 }));
coneM.rotation.x = Math.PI; coneM.position.y = 7; marker.add(coneM);
scene.add(marker);
// Resaltado sutil del objetivo actual del botón de Acción
const actionRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.07, 8, 28),
  new THREE.MeshBasicMaterial({ color: 0x7CFC9A, transparent: true, opacity: 0.85, depthWrite: false }));
actionRing.rotation.x = Math.PI / 2; actionRing.visible = false; scene.add(actionRing);
const actionDot = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4),
  new THREE.MeshBasicMaterial({ color: 0x7CFC9A, transparent: true, opacity: 0.9, depthWrite: false }));
actionDot.rotation.x = Math.PI; actionDot.visible = false; scene.add(actionDot);
let currentAction = null;
const pickupGroup = new THREE.Group(); scene.add(pickupGroup);
function makePickup(kind) {
  const g = new THREE.Group();
  if (kind === 'reel') {
    const disc = cyl(0.85, 0.85, 0.16, mat(0x2b2f36, 0.4), 0, 0, 0, 24); disc.rotation.x = Math.PI / 2; g.add(disc);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const hole = cyl(0.17, 0.17, 0.2, mat(0xd8d2c2), Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 10); hole.rotation.x = Math.PI / 2; g.add(hole); }
  } else if (kind === 'drum') {
    g.add(cyl(0.62, 0.62, 0.75, mat(0x7a1f2b), 0, 0, 0, 18));
    g.add(cyl(0.64, 0.64, 0.1, mat(0xf2ead6), 0, 0.42, 0, 18));
    for (const s of [-1, 1]) { const stick = cyl(0.045, 0.045, 1.15, mat(0xc9a86a), s * 0.35, 0.85, 0, 6); stick.rotation.z = s * 0.6; g.add(stick); }
  } else if (kind === 'peach') {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), mat(0xf59b4c, 0.55));
    p.scale.y = 0.92; p.castShadow = true; g.add(p);
    const leaf = box(0.5, 0.06, 0.22, MAT.peachLeaf, 0.22, 0.55, 0, false); leaf.rotation.z = 0.5; g.add(leaf);
  } else if (kind === 'olive') {
    g.add(box(1.15, 0.75, 1.15, mat(0x5a6e3a), 0, 0, 0));
    for (let i = 0; i < 9; i++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(i % 3 ? 0x3d4a22 : 0x6e7f3a, 0.5));
      o.position.set(rand(-0.4, 0.4), 0.48, rand(-0.4, 0.4)); g.add(o);
    }
  } else if (kind === 'peachbox') {
    g.add(box(1.5, 0.85, 1.25, mat(0x2a7f62, 0.8), 0, 0, 0));
    g.add(box(1.56, 0.16, 1.31, mat(0x1e5c46, 0.8), 0, 0.48, 0, false));
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), mat(i % 2 ? 0xf59b4c : 0xf7b267, 0.55));
      p.position.set(-0.45 + (i % 4) * 0.3, 0.62, -0.28 + Math.floor(i / 4) * 0.56);
      p.castShadow = true; g.add(p);
    }
  } else if (kind === 'oil') {
    g.add(cyl(0.34, 0.4, 1.25, mat(0x4a6b2a, 0.25), 0, 0, 0, 14));
    g.add(cyl(0.13, 0.2, 0.5, mat(0x4a6b2a, 0.25), 0, 0.85, 0, 12));
    g.add(cyl(0.15, 0.15, 0.16, mat(0xc9a227, 0.4), 0, 1.16, 0, 12));
    const label = sign(['ACEITE', 'BAJO ARAGÓN'], 0.62, 0.5, { bg: '#f5efe0', fg: '#3d5a1e', border: '#3d5a1e', font: 'bold 52px Georgia,serif' });
    label.position.set(0, 0, 0.42); g.add(label);
  } else if (kind === 'candle') {
    g.add(cyl(0.2, 0.24, 0.9, mat(0xf6efdd), 0, 0, 0, 12));
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 10),
      new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xff9d1c, emissiveIntensity: 2.4 }));
    flame.position.y = 0.72; g.add(flame);
  } else if (kind === 'flowers') {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      g.add(cyl(0.035, 0.035, 0.85, MAT.peachLeaf, Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22, 5));
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), mat(pick([0xd94f6a, 0xf2f0e6, 0xe9c46a])));
      f.position.set(Math.cos(a) * 0.3, 0.5, Math.sin(a) * 0.3); g.add(f);
    }
  } else if (kind === 'camera') {
    g.add(box(0.95, 0.62, 0.55, mat(0x22262b, 0.4), 0, 0, 0));
    const lens = cyl(0.24, 0.28, 0.5, mat(0x101418, 0.25), 0, 0, 0.5, 14); lens.rotation.x = Math.PI / 2; g.add(lens);
    g.add(box(0.3, 0.18, 0.3, mat(0x3a3f46), 0.2, 0.42, 0, false));
  } else {
    g.add(box(0.95, 0.8, 0.95, mat(0xb08954), 0, 0, 0));
    g.add(box(1.0, 0.14, 0.3, mat(0x8a6a44), 0, 0.42, 0, false));
  }
  return g;
}
// --- Mobiliario rompible: contenedores, cajas, conos y farolas -------------
const breakables = [];
function addBreakable(kind, x, z, rot = 0) {
  const g = new THREE.Group();
  const y = groundHeight(x, z);
  if (kind === 'bin') {
    g.add(box(1.35, 1.35, 1.1, mat(0x2e6b46), 0, 0.68, 0));
    g.add(box(1.45, 0.16, 1.2, mat(0x24543a), 0, 1.42, 0));
  } else if (kind === 'crate') {
    g.add(box(1.15, 1.15, 1.15, mat(0xb08954), 0, 0.58, 0));
    g.add(box(1.22, 0.16, 0.34, mat(0x8a6a44), 0, 1.18, 0, false));
  } else if (kind === 'cone') {
    g.add(cyl(0.08, 0.42, 0.95, mat(0xe67e22), 0, 0.48, 0, 12));
    g.add(cyl(0.3, 0.36, 0.22, mat(0xf2f0e6), 0, 0.5, 0, 12));
  } else { // farola: pivota desde la base al caer
    g.add(cyl(0.09, 0.13, 5.2, MAT.metal, 0, 2.6, 0, 8));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), MAT.lampHead);
    head.position.y = 5.35; g.add(head);
  }
  g.position.set(x, y, z); g.rotation.y = rot;
  scene.add(g);
  breakables.push({ obj: g, kind, x, z, y, rot, broken: false, fallT: 0, fallDir: 0, respawn: 0 });
}
for (const [x, z] of [[-24, 34], [24, 20], [-88, 4], [62, -18], [-140, 40], [108, 62], [18, 34], [-46, -34]]) addBreakable('bin', x, z, srand() * 3);
for (const [x, z] of [[14, 32], [-76, -20], [140, 96], [-158, 146], [44, 58]]) addBreakable('crate', x, z, srand() * 3);
for (let i = 0; i < 5; i++) addBreakable('cone', -60 + i * 4, 66, 0);
for (const [x, z] of [[-16, 24], [16, 2], [-104, -14], [88, 30]]) addBreakable('lamp', x, z, 0);

const freePeaches = [];
for (let i = 0; i < 16; i++) {
  const t = pick(peachTrees);
  const p = makePickup('peach');
  p.position.set(t.x + rand(-3, 3), 1.4, t.z + rand(-3, 3));
  scene.add(p);
  freePeaches.push({ obj: p, x: p.position.x, z: p.position.z, active: true, respawn: 0 });
}
const particles = [];
const particleGeo = new THREE.SphereGeometry(0.32, 8, 6);
function spawnParticles(x, y, z, color, n = 14, speed = 4, life = 1.1, gravity = -3) {
  n = Math.max(1, Math.round(n * particleBudget));
  for (let i = 0; i < n && particles.length < 460; i++) {
    const m = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    m.position.set(x, y, z);
    m.scale.setScalar(rand(0.5, 1.3));
    scene.add(m);
    particles.push({ m, vx: rand(-speed, speed), vy: rand(speed * 0.4, speed * 1.2), vz: rand(-speed, speed), life: rand(life * 0.6, life), t: 0, gravity });
  }
}

// Bocanada suave que crece y se desvanece: polvo de derrape, humo, salpicaduras
function spawnPuff(x, y, z, color, n = 3, scale = 1, life = 1.4, vy = 0.9, spread = 0.7) {
  n = Math.max(1, Math.round(n * particleBudget));
  for (let i = 0; i < n && particles.length < 460; i++) {
    const m = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false }));
    m.position.set(x + rand(-spread, spread), y + rand(-0.2, 0.3), z + rand(-spread, spread));
    m.scale.setScalar(scale * rand(0.7, 1.2));
    scene.add(m);
    particles.push({ m, vx: rand(-0.7, 0.7), vy: vy * rand(0.7, 1.3), vz: rand(-0.7, 0.7), life: life * rand(0.75, 1.25), t: 0, gravity: 0.55, puff: true, baseOpacity: 0.32 });
  }
}
// Hojas cayendo cerca del jugador (ambiente, solo calidad media/alta)
let leafT = 0, chimneyT = 0;
const CHIMNEYS = [[-58, 12, -34], [66, 11, -30], [-120, 12, -22], [96, 11, 22], [-160, 12, 52], [812, 10, -34]];
function updateAmbientFx(dt) {
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  leafT -= dt;
  if (leafT <= 0) {
    leafT = quality === 'ultra' ? 0.22 : quality === 'alta' ? 0.34 : 0.8;
    if (quality !== 'baja' && state.time > 6.5 && state.time < 20.5) {
      const a = rand(0, Math.PI * 2), r = rand(6, 26);
      const x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
      if (particles.length < 460) {
        const m = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color: pick([0x7da653, 0xa8b95e, 0xc9a84c]), transparent: true, opacity: 0.9 }));
        m.position.set(x, groundHeight(x, z) + rand(3.2, 5.5), z);
        m.scale.set(0.5, 0.16, 0.34);
        scene.add(m);
        particles.push({ m, vx: rand(-0.5, 0.5), vy: -0.55, vz: rand(-0.5, 0.5), life: rand(3, 5), t: 0, gravity: -0.12, leaf: true, baseOpacity: 0.9 });
      }
    }
  }
  chimneyT -= dt;
  if (chimneyT <= 0) {
    chimneyT = 0.55;
    for (const [cx, cy, cz] of CHIMNEYS)
      if (dist2d(px, pz, cx, cz) < 190) spawnPuff(cx, cy, cz, 0xd8dee2, 1, 0.85, 3.2, 1.15, 0.15);
  }
  // Niebla suave sobre el embalse al amanecer y polvo dorado en la huerta
  // al atardecer: partículas baratas, solo Media en adelante.
  if (quality !== 'baja') {
    const dawn = state.time > 6 && state.time < 9.5;
    const dusk = state.time > 18.5 && state.time < 21;
    if (dawn && dist2d(px, pz, 28, 452) < 240 && Math.random() < dt * 2.2)
      spawnPuff(rand(-70, 130), rand(1, 3.4), rand(380, 520), 0xe8f0f4, 1, 5.5, 5, 0.16, 6);
    if (dusk && px > 170 && px < 640 && pz > -60 && pz < 340 && Math.random() < dt * 3)
      spawnPuff(px + rand(-24, 24), rand(0.6, 2.6), pz + rand(-24, 24), 0xffd9a0, 1, 1.5, 2.6, 0.3, 3);
  }
}

// --- Mundo vivo y detallado + coleccionables --------------------------------
// Prioridad: mundo libre. Vecinos con rutinas, perros, niños, abuelos,
// terrazas, detalle urbano, pájaros, luces de Navidad, actividades tranquilas
// y 33 ojos de Buñuel 👁 escondidos (30 originales + 3 en Andorra). Todo procedural y con culling por
// distancia para cuidar el rendimiento en móvil.

// Coleccionables: ojos de Buñuel flotando y girando (guiño a «Un perro andaluz»)
const EYES = [
  ['plaza', 'Plaza de España', 0, 18], ['cbc', 'Plaza de España', -84, -4],
  ['casa-bunuel', 'Plaza de España', -40, -6], ['tienda', 'Plaza de España', 18, 24],
  ['hoya', 'Casco histórico', -152, 38], ['arco', 'Casco histórico', -116, 44],
  ['nevera', 'Casco histórico', 48, 30], ['cultura', 'Casco histórico', -66, -92],
  ['pilar', 'Pilar y castillo', 146, -58], ['castillo', 'Pilar y castillo', 176, -100],
  ['toros', 'Pilar y castillo', 166, 40], ['calvario', 'Calvario', -222, -114],
  ['memorial', 'Calvario', -196, -88], ['huerta', 'Huerta y cooperativa', 400, 60],
  ['cooperativa', 'Huerta y cooperativa', 150, 108], ['puente', 'Huerta y cooperativa', 288, 78],
  ['almazara', 'Olivares y aceite', -150, 144], ['olivar', 'Olivares y aceite', -280, 230],
  ['arcos', 'Los Arcos y embalse', 202, 222], ['embalse-orilla', 'Los Arcos y embalse', 178, 438],
  ['presa', 'Los Arcos y embalse', 28, 356], ['desierto', 'Desierto', -392, -262],
  ['calandina-puerta', 'La Calandina', 330, 365], ['calandina-muelle', 'La Calandina', 222, 358],
  ['calandina-linea', 'La Calandina', 258, 386], ['alcaniz-plaza', 'Alcañiz 🥙', 800, 4],
  ['alcaniz-oeste', 'Alcañiz 🥙', 782, -18], ['alcaniz-este', 'Alcañiz 🥙', 818, -18],
  ['alcaniz-sur', 'Alcañiz 🥙', 800, 18], ['n420', 'Carreteras', 430, 112],
  ['andorra-plaza', 'Andorra ⛏️', -330, -606], ['andorra-museo', 'Andorra ⛏️', -272, -556],
  ['andorra-ermita', 'Andorra ⛏️', -246, -668],
].map(([id, zone, x, z]) => ({ id, zone, x, z }));
const eyeObjs = [];
function makeEye() {
  const g = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12), mat(0xf8f4ea, 0.3));
  white.scale.set(1.35, 0.82, 0.62); white.castShadow = true; g.add(white);
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18),
    new THREE.MeshStandardMaterial({ color: 0x2c6e9e, emissive: 0x1c4a73, emissiveIntensity: 0.7, roughness: 0.3 }));
  iris.position.z = 0.4; g.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), mat(0x101418, 0.3));
  pupil.position.z = 0.42; g.add(pupil);
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.055, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  glint.position.set(0.1, 0.1, 0.44); g.add(glint);
  const lid = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 8, 24), mat(0xc98a5e, 0.8));
  lid.scale.set(1.25, 0.78, 1); g.add(lid);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.045, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.75 }));
  halo.rotation.x = Math.PI / 2.4; g.add(halo);
  return g;
}
for (const e of EYES) {
  const obj = makeEye();
  obj.position.set(e.x, groundHeight(e.x, e.z) + 1.8, e.z);
  scene.add(obj);
  eyeObjs.push({ ...e, obj, baseY: obj.position.y });
}
function syncEyes() {
  for (const e of eyeObjs) e.obj.visible = !state.eyes.has(e.id);
  const el = $('eyes');
  if (el) el.textContent = `👁 ${state.eyes.size}/${EYES.length}`;
}
function collectEye(e) {
  if (state.eyes.has(e.id)) return false;
  state.eyes.add(e.id);
  e.obj.visible = false;
  sfx.collect(); vibrate([18, 40, 18]);
  spawnParticles(e.x, e.baseY, e.z, 0xffd166, 18, 3.2, 1.1);
  spawnParticles(e.x, e.baseY, e.z, 0x7fc8e8, 10, 2.4, 0.9);
  if (state.eyes.size >= EYES.length) {
    state.money += 500; sfx.mission();
    toast(`👁 ¡Los ${EYES.length} ojos de Buñuel! Calanda, Alcañiz y Andorra te miran… +500 €. Eres leyenda de Buñuel City.`, 6);
  } else toast(`👁 Ojo de Buñuel recogido (${state.eyes.size}/${EYES.length}) · ${e.zone}`, 3);
  save(); updateHUD();
  return true;
}
function updateEyes(dt, t) {
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  for (const e of eyeObjs) {
    if (state.eyes.has(e.id)) continue;
    const d = dist2d(px, pz, e.x, e.z);
    e.obj.visible = d < 190; // culling: solo se dibujan los cercanos
    if (!e.obj.visible) continue;
    e.obj.rotation.y += dt * 1.6;
    e.obj.position.y = e.baseY + Math.sin(t * 2.2 + e.x * 0.1) * 0.28;
    if (d < 3.4 && state.playing && !introActive()) collectEye(e);
  }
}

// Detalle urbano: terrazas, tiendas con nombre, ropa tendida, macetas, grafiti
function terrace(cx, cz, rot, umbrellaColor) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const lx = -4.5 + i * 3, lz = (i % 2) * 2.6 - 1.3;
    g.add(cyl(0.62, 0.62, 0.08, mat(0xf2f0e6, 0.6), lx, 0.78, lz, 14));
    g.add(cyl(0.06, 0.06, 0.78, MAT.metal, lx, 0.39, lz, 8));
    g.add(cyl(0.05, 0.05, 2.5, MAT.metal, lx, 1.25, lz, 8));
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.62, 10), mat(umbrellaColor, 0.85));
    um.position.set(lx, 2.62, lz); um.castShadow = true; g.add(um);
    for (const s of [-1, 1]) {
      g.add(box(0.52, 0.08, 0.52, mat(0x8a6a44), lx + s * 0.95, 0.48, lz, false));
      g.add(box(0.52, 0.62, 0.08, mat(0x8a6a44), lx + s * 1.2, 0.82, lz, false));
    }
    g.add(cyl(0.09, 0.11, 0.24, mat(0xf7b267, 0.4), lx + 0.25, 0.95, lz + 0.18, 8)); // caña / café
  }
  g.position.set(cx, groundHeight(cx, cz), cz); g.rotation.y = rot;
  scene.add(g);
  return g;
}
terrace(-24, 22, 0, 0xb23a48); terrace(48, 20, 0.2, 0x2a7f62);
terrace(-292, -612, Math.PI / 2, 0x2a7f62); // terraza del Bar El Minero (Andorra)
terrace(-140, 24, 0, 0xe9c46a); terrace(792, 24, 0, 0xd96c4f);
for (const [x, z, rot, name, bg] of [
  [-58, 2, Math.PI, 'PANADERÍA · HORNO DE LEÑA', '#8a5a2b'], [62, 2, Math.PI, 'PELUQUERÍA MARI', '#7a3b69'],
  [-104, -18, 0, 'ESTANCO', '#5a3d1e'], [104, -18, 0, 'FERRETERÍA', '#33415c'],
  [-140, 14, Math.PI, 'CARNICERÍA', '#8c2f26'], [128, 14, Math.PI, 'PAPELERÍA', '#274156'],
  [776, -34, 0, 'BAR LOS KEBABS', '#7a1f2b'], [824, 28, Math.PI, 'HELADERÍA', '#2a7f8c'],
]) {
  const s = sign(name, 7.5, 1.25, { bg, fg: '#ffffff', border: '#f5efe0', font: 'bold 58px Arial,sans-serif' });
  s.position.set(x, 4.1, z); s.rotation.y = rot; scene.add(s);
  const aw = box(7.6, 0.12, 2, mat(0xb23a48), x, 3.15, z + (rot === 0 ? 1 : -1));
  aw.rotation.x = rot === 0 ? 0.3 : -0.3; scene.add(aw);
}
// Ropa tendida y macetas instanciadas (detalle sin castigar el móvil)
{
  const dummy = new THREE.Object3D();
  const instancedMesh = (geo, material, items) => {
    const im = new THREE.InstancedMesh(geo, material, items.length);
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (it.color) im.setColorAt(i, new THREE.Color(it.color));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
    return im;
  };
  const clothColors = [0xf2f0e6, 0x7fc8e8, 0xe9c46a, 0xd96c8a, 0x8be26b, 0xf59b4c];
  const lines = [], cloths = [];
  for (let i = 0; i < 14; i++) {
    const x = -150 + i * 21 + srange(-4, 4), z = pick([-16, 8]) + srange(-2, 2), y = srange(5.5, 8.5);
    lines.push({ x, y, z, rz: Math.PI / 2 });
    for (let j = 0; j < 4; j++)
      cloths.push({ x: x - 2.6 + j * 1.7, y: y - 0.65, z, sy: srange(0.9, 1.5),
        color: clothColors[(i + j) % clothColors.length] });
  }
  instancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 7, 5), MAT.metal, lines);
  instancedMesh(new THREE.BoxGeometry(1.05, 1, 0.05),
    new THREE.MeshStandardMaterial({ roughness: 0.95 }), cloths);
  const pots = [], bushes = [], flowers = [];
  for (let i = 0; i < 42; i++) {
    const spots = [[-34, 24], [30, 24], [-70, -2], [66, -2], [-120, 18], [800, 22], [-152, 18], [18, 24]];
    const [sx, sz] = spots[i % spots.length];
    const x = sx + srange(-9, 9), z = sz + srange(-3, 3), gy = groundHeight(x, z);
    pots.push({ x, y: gy + 0.25, z });
    bushes.push({ x, y: gy + 0.72, z });
    for (let j = 0; j < 3; j++)
      flowers.push({ x: x + srange(-0.3, 0.3), y: gy + srange(0.85, 1.05), z: z + srange(-0.3, 0.3),
        color: pick([0xd94f6a, 0xe63946, 0xf2f0e6]) });
  }
  instancedMesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 10), mat(0xb05a32), pots);
  instancedMesh(new THREE.SphereGeometry(0.42, 10, 8), mat(0x3f7d3a, 0.95), bushes);
  instancedMesh(new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }), flowers);
  // Grafiti surrealista de Buñuel en una pared de la Calle Mayor
  const mural = box(13, 6.5, 0.35, mat(0x2c3550), -96, 3.25, 10.5);
  scene.add(mural); addCollider(-96, 10.5, 6.7, 0.5);
  const mEye = makeEye(); mEye.scale.setScalar(2.6); mEye.position.set(-99, 3.9, 10.1); mEye.rotation.y = Math.PI; scene.add(mEye);
  const mSign = sign(['BUÑUEL', '1900 · CALANDA'], 6.4, 2.6, { bg: '#2c3550', fg: '#ffd166', border: '#ffd166', font: 'bold 64px Georgia,serif' });
  mSign.position.set(-91.5, 3.9, 10.25); mSign.rotation.y = Math.PI; scene.add(mSign);
}
// Luces de Navidad sobre la plaza y la Calle Mayor (instanciadas, brillan de noche)
let christmasLights = null;
{
  const pts = [];
  const garland = (x1, z1, x2, z2, y) => {
    const n = Math.max(8, Math.floor(dist2d(x1, z1, x2, z2) / 1.6));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([lerp(x1, x2, t), y - Math.sin(t * Math.PI) * 1.1, lerp(z1, z2, t)]);
    }
  };
  garland(-30, 18, 30, 18, 8.5); garland(-30, -8, 30, -8, 8.5);
  garland(-30, 18, -30, -8, 8.5); garland(30, 18, 30, -8, 8.5);
  for (let x = -140; x < 140; x += 28) garland(x, -14, x + 14, 4, 7.6);
  garland(776, 16, 824, 16, 7.5); garland(776, -30, 824, -30, 7.5);
  garland(-366, -600, -294, -600, 8); garland(-366, -640, -294, -640, 8);
  garland(-366, -600, -366, -640, 8); garland(-294, -600, -294, -640, 8); // plaza de Andorra
  const geo = new THREE.SphereGeometry(0.14, 8, 6);
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 });
  christmasLights = new THREE.InstancedMesh(geo, material, pts.length);
  const dummy = new THREE.Object3D(), colors = [0xffd166, 0xff6b6b, 0x7fc8e8, 0x8be26b, 0xf2a7d8];
  pts.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z); dummy.updateMatrix();
    christmasLights.setMatrixAt(i, dummy.matrix);
    christmasLights.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  });
  christmasLights.instanceMatrix.needsUpdate = true;
  if (christmasLights.instanceColor) christmasLights.instanceColor.needsUpdate = true;
  scene.add(christmasLights);
}
// Pájaros dando vueltas sobre el pueblo y el embalse
const birds = [];
for (let i = 0; i < 16; i++) {
  const g = new THREE.Group();
  const wingMat = mat(0x33415c, 0.9);
  const wl = box(1.15, 0.05, 0.34, wingMat, -0.58, 0, 0, false);
  const wr = box(1.15, 0.05, 0.34, wingMat, 0.58, 0, 0, false);
  const body = box(0.24, 0.2, 0.72, mat(0xe8e2d2), 0, 0, 0, false);
  g.add(wl, wr, body); scene.add(g);
  birds.push({ g, wl, wr, cx: pick([0, 40, 800, -220, -330]), cz: pick([0, 400, -10, -120, -620]),
    r: rand(35, 95), h: rand(38, 72), a: rand(0, 6.28), sp: rand(0.05, 0.11) * (i % 2 ? 1 : -1), ph: rand(0, 6) });
}

// Vecinos extra con rutinas: niños jugando, abuelos sentados, gente en terrazas
const seatedPeds = [], kidPeds = [], dogs = [];
function addLivingPed(x, z, opts, extra = {}) {
  const p = makePerson(opts);
  p.group.position.set(x, groundHeight(x, z), z);
  scene.add(p.group);
  const bubble = makeBubble(); p.group.add(bubble);
  const ped = { ...p, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    x, z, tx: x, tz: z, heading: rand(0, 6.28), speed: rand(1.1, 1.8), wait: rand(0, 3),
    scared: 0, fallen: 0, chatCd: rand(4, 14), ...extra };
  peds.push(ped);
  return ped;
}
for (let i = 0; i < 6; i++) {
  const kid = addLivingPed(rand(-18, 18), rand(8, 24), {
    skin: pick([0xe8b48c, 0xd99e72, 0xa06a42]), shirt: pick([0xe63946, 0xf1c40f, 0x2a9d8f, 0x7fc8e8]),
    pants: pick([0x2c3e63, 0xe67e22]), hair: pick([0x2a1c10, 0x14100c]),
  }, { isKid: true, speed: rand(2.6, 3.6) });
  kid.group.scale.setScalar(0.68);
  kidPeds.push(kid);
}
const kidBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), mat(0xf2f0e6, 0.55));
kidBall.castShadow = true; kidBall.position.set(6, 0.42, 16); scene.add(kidBall);
const SEATS = [
  [-12, 20, Math.PI], [12, 20, Math.PI], [-26, 23.5, Math.PI], [-20, 23.5, Math.PI],
  [44, 21.5, Math.PI], [52, 21.5, Math.PI], [-144, 25.5, Math.PI], [796, 25.5, Math.PI],
];
SEATS.forEach(([x, z, heading], i) => {
  // banco sencillo bajo cada sentado
  const bench = new THREE.Group();
  bench.add(box(2.2, 0.12, 0.62, mat(0x8a6a44), 0, 0.55, 0));
  bench.add(box(2.2, 0.55, 0.1, mat(0x8a6a44), 0, 0.95, 0.34));
  for (const s of [-0.9, 0.9]) bench.add(box(0.12, 0.55, 0.55, MAT.metal, s, 0.28, 0));
  bench.position.set(x, groundHeight(x, z), z); bench.rotation.y = heading + Math.PI;
  scene.add(bench);
  const elder = addLivingPed(x, z, {
    skin: pick([0xe8b48c, 0xd99e72]), shirt: pick([0x6b7a8f, 0x8a6a44, 0x5a6e5a, 0x7a5a7a]),
    pants: pick([0x4a4a4a, 0x2c3e63]), hair: 0xd8d8d8, hat: i % 3 === 0 ? 0x8a6a44 : null, dress: i % 2 === 0,
  }, { isElder: true, seat: { x, z, heading }, speed: 1.0 });
  seatedPeds.push(elder);
});
// Perros que acompañan a algunos vecinos
function makeDog(color) {
  const g = new THREE.Group();
  const fur = mat(color, 0.95);
  const body = capsule(0.24, 0.42, fur, 0, 0.54, 0); body.rotation.x = Math.PI / 2; g.add(body);
  g.add(blob(0.21, fur, 0, 0.74, 0.52)); // cabeza
  g.add(blob(0.12, mat(0xe8dcc4, 0.9), 0, 0.64, 0.72, 0.95, 0.8, 1.25)); // hocico
  g.add(blob(0.045, mat(0x1a1410, 0.4), 0, 0.7, 0.88)); // trufa
  for (const sd of [-1, 1]) {
    g.add(blob(0.035, mat(0x1a1410, 0.35), sd * 0.1, 0.82, 0.68)); // ojos
    const ear = blob(0.09, fur, sd * 0.17, 0.88, 0.44, 0.55, 1.5, 0.9); ear.rotation.z = sd * 0.25; g.add(ear);
  }
  const tail = capsule(0.045, 0.34, fur, 0, 0.78, -0.58);
  tail.rotation.x = -0.85; g.add(tail);
  const legs = [];
  for (const [lx, lz] of [[-0.14, 0.28], [0.14, 0.28], [-0.14, -0.28], [0.14, -0.28]]) {
    const leg = capsule(0.06, 0.3, fur, lx, 0.24, lz);
    g.add(leg); legs.push(leg);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(g);
  return { g, tail, legs, x: 0, z: 0, heading: 0, ph: rand(0, 6) };
}
{
  const owners = peds.filter(p => !p.isGuard && !p.isMohamed && !p.isKebabOwner && !p.isKid && !p.isElder && !p.isWorker && !p.isBoss);
  for (let i = 0; i < 6 && i < owners.length; i++) {
    const dog = makeDog(pick([0x8a6a44, 0x2b2b2b, 0xd9c9a8, 0xb05a32, 0xf2f0e6]));
    dog.owner = owners[i * 3 % owners.length];
    dog.x = dog.owner.x + 1.5; dog.z = dog.owner.z + 1.5;
    dogs.push(dog);
  }
}
// Rutinas según la hora: mañana de recados, tarde de plaza, noche a casa
const HOME_SPOTS = [[-60, 40], [70, 34], [-130, -30], [120, -26], [-40, -70], [40, -80], [-180, 20], [160, 70]];
function routineSpot(p) {
  const h = state.time;
  if (p.isKid) return h >= 8 && h < 21 ? [rand(-20, 20), rand(6, 26)] : pick(HOME_SPOTS);
  if (p.isAlcaniz) return h >= 22 || h < 7 ? [800 + rand(-34, 34), rand(-40, 30)] : pick(ALCANIZ_SPOTS);
  if (p.isAndorra) return h >= 22 || h < 7 ? [-330 + rand(-40, 40), -620 + rand(-36, 36)] : pick(ANDORRA_SPOTS);
  if (p.isSindrome) return pick(SINDROME_SPOTS);
  if (p.isWorker || p.isBoss) return pick(CALANDINA_SPOTS);
  if (h >= 22.5 || h < 6.5) return pick(HOME_SPOTS); // a casa, que mañana madruga el pueblo
  if (h < 10) return pick([[18, 24], [-24, 22], [96, -26], [0, 16], [-84, -4]]); // tienda, bar, farmacia, CBC
  if (h < 14) return pick(PED_SPOTS);
  if (h < 21) return pick([[0, 16], [-24, 22], [48, 20], [-152, 30], [0, 26], [-70, -10], [70, -8]]); // plaza y terrazas
  return pick([[0, 16], [-70, -10], [70, -8], [-116, 24]]);
}
const CHAT_LINES = ['¿Has visto el ojo del CBC? 👁', 'Este año el melocotón viene dulce.',
  'En La Calandina no paran ni un minuto.', '¿Un café en la terraza?', 'El cierzo hoy pega fuerte.',
  'Mi nieto toca el tambor que da gusto.', '¿Has ido a por un kebab a Alcañiz? 🥙',
  'Buñuel habría rodado aquí una escena rara.', 'La huerta está preciosa.', '¡Aúpa Calanda!'];

// Actividades tranquilas de mundo libre
const FISH_SPOTS = [{ x: 178, z: 438, name: 'orilla del embalse' }, { x: 34, z: 362, name: 'presa del embalse' }];
const DRUM_SPOT = { x: 8, z: 16 };
{ // tambor grande de la plaza, listo para redoblar
  const g = new THREE.Group();
  g.add(cyl(0.95, 0.95, 1.05, mat(0x7a1f2b), 0, 0.85, 0, 20));
  g.add(cyl(0.98, 0.98, 0.1, mat(0xf2ead6), 0, 1.42, 0, 20));
  for (const s of [-1, 1]) {
    const stick = cyl(0.05, 0.05, 1.3, mat(0xc9a86a), s * 0.45, 1.85, 0, 6);
    stick.rotation.z = s * 0.55; g.add(stick);
    g.add(box(0.12, 0.85, 0.12, MAT.metal, s * 0.7, 0.42, 0));
  }
  const s = sign('TOCA EL TAMBOR 🥁', 4.6, 1, { bg: '#7a1f2b', fg: '#fff', border: '#ffd166', font: 'bold 56px Arial,sans-serif' });
  s.position.set(0, 2.5, 0); g.add(s);
  g.position.set(DRUM_SPOT.x, 0, DRUM_SPOT.z); scene.add(g);
  addCollider(DRUM_SPOT.x, DRUM_SPOT.z, 1.1, 1.1);
}
const PHOTO_SPOTS = [
  // Apartado en la esquina suroeste de la plaza: lejos del punto de aparición
  // (0, 26), para que el cartel no tape al personaje al empezar la partida.
  { id: 'plaza', name: 'Plaza de España e iglesia sin torre', x: -42, z: 31, discreet: true, signRot: Math.PI * 0.75 },
  { id: 'arcos', name: 'Acueducto de Los Arcos', x: 196, z: 218 },
  { id: 'embalse', name: 'Embalse al atardecer', x: 172, z: 432 },
  { id: 'calvario', name: 'Calanda desde el Monte Calvario', x: -216, z: -108 },
  { id: 'pilar', name: 'Templo del Pilar y castillo', x: 146, z: -52 },
  { id: 'alcaniz', name: 'Alcañiz y sus kebabs 🥙', x: 800, z: 16 },
  { id: 'andorra', name: 'Andorra y la chimenea de la térmica ⛏️', x: -318, z: -600 },
  { id: 'termica', name: 'Central Térmica de Andorra 🏭', x: -388, z: -652 },
];
for (const ph of PHOTO_SPOTS) {
  const g = new THREE.Group();
  const poleH = ph.discreet ? 1.7 : 2.4;
  g.add(cyl(0.07, 0.07, poleH, MAT.metal, 0, poleH / 2, 0, 8));
  const s = sign('📸 FOTO', ph.discreet ? 1.7 : 2.6, ph.discreet ? 0.62 : 0.95,
    { bg: '#1c2438', fg: '#ffd166', border: '#ffd166', font: 'bold 62px Arial,sans-serif' });
  s.position.y = ph.discreet ? 1.95 : 2.7; g.add(s);
  g.position.set(ph.x, groundHeight(ph.x, ph.z), ph.z);
  g.rotation.y = ph.signRot || 0;
  scene.add(g);
}
const PETANCA = { x: -140, z: 44 };
{
  scene.add(box(16, 0.12, 5, MAT.sand, PETANCA.x, 0.08, PETANCA.z, false));
  const s = sign('PETANCA 🎯', 4.2, 1, { bg: '#3d5a1e', fg: '#fff', border: '#ffd166', font: 'bold 58px Arial,sans-serif' });
  s.position.set(PETANCA.x, 2.2, PETANCA.z - 3.4); scene.add(s);
}
const petancaBall = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat(0xb9c0c8, 0.3));
petancaBall.castShadow = true; petancaBall.visible = false; scene.add(petancaBall);
const RACE = { start: { x: 24, z: 34 }, points: [[-116, 44], [-84, -6], [0, 16], [120, 30], [24, 34]], idx: -1, t: 0, best: 0 };
{
  const s = sign(['🏁 CARRERA', 'TRANQUILA'], 5, 1.9, { bg: '#14532d', fg: '#fff', border: '#ffd166', font: 'bold 58px Arial,sans-serif' });
  s.position.set(RACE.start.x, 3.1, RACE.start.z); scene.add(s);
  scene.add(cyl(0.08, 0.08, 3.4, MAT.metal, RACE.start.x - 2.4, 1.7, RACE.start.z, 8));
  scene.add(cyl(0.08, 0.08, 3.4, MAT.metal, RACE.start.x + 2.4, 1.7, RACE.start.z, 8));
}
const raceMarker = new THREE.Group();
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.32, 10, 32), new THREE.MeshBasicMaterial({ color: 0x51d88a }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.6; raceMarker.add(ring);
  const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 36, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x51d88a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  beam2.position.y = 18; raceMarker.add(beam2);
  raceMarker.visible = false; scene.add(raceMarker);
}
// Caña de pescar en la mano durante la pesca
const fishingRod = new THREE.Group();
{
  const rod = cyl(0.025, 0.04, 3.4, mat(0x5a4632), 0, 1.5, 0.7, 6);
  rod.rotation.x = 0.62; fishingRod.add(rod);
  fishingRod.position.set(0, -0.7, 0.25); fishingRod.visible = false;
  player.armR.add(fishingRod);
}
const fishing = { phase: 'idle', t: 0, biteAt: 0, spot: null };
const FISH = [['carpa del Guadalope', 14], ['barbo', 18], ['lucio', 26], ['siluro pequeño', 34], ['trucha despistada', 22], ['una bota vieja', 2]];
function fishingPress() {
  if (fishing.phase === 'idle') {
    fishing.phase = 'waiting'; fishing.t = 0; fishing.biteAt = rand(2, 5.5);
    fishingRod.visible = true; sfx.splash();
    toast('🎣 Caña lanzada… espera a que pique y pulsa Acción/E en el momento justo.', 3.4);
  } else if (fishing.phase === 'waiting') {
    toast('🎣 Todavía no pica… paciencia, que el embalse es tranquilo.', 2);
  } else if (fishing.phase === 'bite') {
    const [name, value] = pick(FISH);
    state.fishCaught++; state.money += value;
    sfx.splash(); sfx.money();
    spawnParticles(playerState.x, 1.6, playerState.z, 0x9fd4ee, 14, 2.6, 0.9);
    toast(`🎣 ¡${name}! Lo vendes en el pueblo: +${value} € (peces: ${state.fishCaught})`, 3.8);
    fishing.phase = 'idle'; fishingRod.visible = false;
    save(); updateHUD();
  }
}
let drumCd = 0, petancaCd = 0, petancaAnim = null;
function playDrum() {
  if (drumCd > 0) { toast('🥁 Deja respirar el parche un momento…', 1.8); return; }
  drumCd = 6; state.drumPlays++;
  for (let i = 0; i < 14; i++) setTimeout(() => sfx.drum(), i * 150 + (i > 9 ? (i - 9) * 60 : 0));
  spawnParticles(DRUM_SPOT.x, 2.2, DRUM_SPOT.z, 0xb23a48, 18, 3, 1.1);
  let gathered = 0;
  for (const p of peds) {
    if (p.isGuard || p.stationary || p.isWorker || p.fallen > 0) continue;
    if (dist2d(p.x, p.z, DRUM_SPOT.x, DRUM_SPOT.z) < 55 && gathered < 8) {
      const a = gathered / 8 * Math.PI * 2;
      p.tx = DRUM_SPOT.x + Math.sin(a) * 5.5; p.tz = DRUM_SPOT.z + Math.cos(a) * 5.5;
      p.wait = 0; gathered++;
      if (gathered <= 3) setTimeout(() => shout(p, pick(['¡Rompida!', '🥁🥁🥁', '¡Así suena Calanda!']), 2), 700 + gathered * 350);
    }
  }
  toast('🥁 ¡Redoble en la Plaza de España! Los vecinos se acercan a escuchar.', 3.6);
  save();
}
function takePhoto(spot) {
  sfx.camera();
  const fade = $('fade'); fade.style.opacity = 0.55;
  setTimeout(() => { fade.style.opacity = 0; }, 130);
  if (!state.photos.has(spot.id)) {
    state.photos.add(spot.id); state.money += 25;
    toast(`📸 Foto nueva: ${spot.name} (+25 € · ${state.photos.size}/${PHOTO_SPOTS.length})`, 3.8);
    sfx.money(); save(); updateHUD();
  } else toast(`📸 ${spot.name}. Ya la tenías, pero la vista sigue siendo preciosa.`, 3);
}
function playPetanca() {
  if (petancaCd > 0) { toast('🎯 Los abuelos están midiendo la tirada anterior…', 2); return; }
  petancaCd = 5;
  const targetX = PETANCA.x + rand(-5.5, 5.5);
  petancaAnim = { t: 0, x0: playerState.x, z0: playerState.z, x1: targetX, z1: PETANCA.z + rand(-1.2, 1.2) };
  petancaBall.visible = true;
  toast('🎯 Bola lanzada… los abuelos miran con lupa.', 2.4);
}
function startRace() {
  RACE.idx = 0; RACE.t = 0;
  raceMarker.visible = true;
  raceMarker.position.set(RACE.points[0][0], groundHeight(RACE.points[0][0], RACE.points[0][1]), RACE.points[0][1]);
  toast('🏁 Carrera tranquila: pasa por los 5 aros verdes, sin prisas y sin fallar. A pie o en vehículo.', 4.2);
  sfx.pickup();
}

// --- Interiores amueblados + casa del jugador + barca -------------------------
// Iglesia de la Esperanza, Centro Buñuel (cine), bar de la plaza y la casa
// del jugador en la calle Virgen del Campo de Calanda, con garaje donde el
// coche que dejes queda guardado entre sesiones. Y una barca en el embalse.
const PLAYER_HOUSE = { cx: 96, cz: 42, door: { x: 96, z: 49 }, garage: { x: 117, z: 44 } };
const GARAGE_KEY = 'bunuel-city-garage';
let cinemaScreen = null, cinemaCtx = null, cinemaTex = null, tvScreenMat = null;
const BOAT_HOME = { x: 166, z: 424, heading: -1.2 };
let boat = null;
{
  // Iglesia: bancos, altar, vidrieras de colores, órgano y velas
  const iglesia = interiors.find(i => i.name === 'iglesia');
  const g = iglesia.group;
  const pewMat = mat(0x6e4a2c, 0.8);
  for (let row = 0; row < 6; row++) for (const sd of [-1, 1]) {
    const x = sd * 3.9, z = -4 + row * 2.7;
    g.add(roundedBox(5.6, 0.16, 0.85, pewMat, x, 0.72, z, 0.06));
    g.add(box(5.6, 0.85, 0.14, pewMat, x, 1.15, z + 0.48, false));
    for (const lx of [-2.4, 2.4]) g.add(box(0.18, 0.72, 0.7, pewMat, x + lx, 0.36, z, false));
    addCollider(34 + x, -42 + z, 2.9, 0.65);
  }
  g.add(box(3.4, 0.16, 20, mat(0x7a1f2b), 0, 0.2, 2, false)); // alfombra del pasillo
  // Altar mayor al fondo, con retablo dorado, cruz y velas
  g.add(box(11, 0.7, 5, MAT.stone, 0, 0.35, -12.2, false));
  g.add(roundedBox(5.4, 1.25, 1.5, mat(0xf2ead6), 0, 1.3, -11.6, 0.1));
  g.add(box(9.5, 8.5, 0.5, mat(0x8a6a34, 0.5), 0, 5.6, -14.4, false));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
    g.add(box(2.4, 3.2, 0.2, mat([0x7a3b69, 0x2c6e9e, 0xb23a48, 0x2a7f62, 0xe9c46a, 0x457b9d][i * 2 + j], 0.6),
      -3 + i * 3, 4 + j * 3.8, -14.1, false));
  g.add(cyl(0.09, 0.09, 2.6, mat(0xc9a227, 0.35), 0, 3.3, -11.6, 8));
  g.add(box(1.3, 0.16, 0.16, mat(0xc9a227, 0.35), 0, 3.9, -11.6, false));
  for (const sd of [-1, 1]) {
    g.add(cyl(0.16, 0.2, 1.5, mat(0xc9a227, 0.4), sd * 2.2, 1.45, -11.6, 10));
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xff9d1c, emissiveIntensity: 2.2 }));
    flame.position.set(sd * 2.2, 2.42, -11.6); flame.scale.y = 1.5; g.add(flame);
  }
  addCollider(34, -53.6, 3.2, 1.2);
  // Vidrieras de colores en los laterales, con luz emisiva suave
  const glassCols = [0x2c6e9e, 0xb23a48, 0xe9c46a, 0x2a7f62, 0x7a3b69, 0xd96c4f];
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
    const win = box(0.16, 6.4, 2.5, new THREE.MeshStandardMaterial({
      color: glassCols[(i + (sd > 0 ? 3 : 0)) % glassCols.length],
      emissive: glassCols[(i + (sd > 0 ? 3 : 0)) % glassCols.length], emissiveIntensity: 0.55, roughness: 0.3 }),
      sd * 8.28, 7.6, -9 + i * 6.2, false);
    g.add(win);
    g.add(box(0.2, 6.8, 0.28, MAT.stoneDark, sd * 8.28, 7.6, -9 + i * 6.2 - 1.35, false));
    g.add(box(0.2, 6.8, 0.28, MAT.stoneDark, sd * 8.28, 7.6, -9 + i * 6.2 + 1.35, false));
  }
  // Órgano en el coro, sobre la puerta
  g.add(box(9, 0.4, 3.4, mat(0x6e4a2c), 0, 5.6, 13.2, false));
  for (let i = 0; i < 11; i++)
    g.add(cyl(0.16, 0.2, 2.2 + Math.sin(i / 10 * Math.PI) * 2.4, mat(0xb9c0c8, 0.3), -3.4 + i * 0.68, 7.4, 14.2, 10));
  g.add(roundedBox(3.6, 1.5, 1.1, mat(0x4a2f1c), 0, 6.5, 12.6, 0.12));
  const orgSign = sign('🎵 ÓRGANO', 3.4, 0.9, { bg: '#3a2c1e', fg: '#ffd166', border: '#ffd166', font: 'bold 56px Arial,sans-serif' });
  orgSign.position.set(0, 4.6, 11.4); orgSign.rotation.y = Math.PI; g.add(orgSign);
}
{
  // Centro Buñuel: sala de cine con escena surrealista animada por código
  const cbc = interiors.find(i => i.name === 'cbc');
  const g = cbc.group;
  g.add(box(17, 0.16, 11, mat(0x2c2438), 0, 0.2, 0, false));
  // Pantalla al fondo (norte) con cortinas rojas
  cinemaCtx = document.createElement('canvas').getContext('2d');
  cinemaCtx.canvas.width = 512; cinemaCtx.canvas.height = 288;
  cinemaTex = new THREE.CanvasTexture(cinemaCtx.canvas);
  cinemaTex.colorSpace = THREE.SRGBColorSpace;
  cinemaScreen = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 6.4),
    new THREE.MeshBasicMaterial({ map: cinemaTex }));
  cinemaScreen.position.set(0, 4.6, -6.2); g.add(cinemaScreen);
  g.add(box(12.3, 7.2, 0.3, mat(0x14100c), 0, 4.6, -6.38, false));
  for (const sd of [-1, 1]) {
    g.add(box(1.7, 8.6, 0.5, mat(0x7a1f2b), sd * 6.9, 4.3, -6.1, false));
    for (let i = 0; i < 4; i++) g.add(cyl(0.24, 0.24, 8.6, mat(0x93262f), sd * (6.35 + i * 0.36), 4.3, -5.95, 8));
  }
  // Butacas en filas mirando a la pantalla
  const seatMat = mat(0x8c2f3a, 0.85);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
    const x = -6.6 + i * 2.2, z = -1.6 + row * 2.3;
    if (i === 3) continue; // pasillo central
    g.add(roundedBox(1.55, 0.32, 1.3, seatMat, x, 0.72, z, 0.12));
    const back = roundedBox(1.55, 1.5, 0.3, seatMat, x, 1.35, z + 0.62, 0.12);
    back.rotation.x = 0.14; g.add(back);
    g.add(box(0.2, 0.72, 1.1, mat(0x2b2f36), x - 0.85, 0.36, z, false));
    g.add(box(0.2, 0.72, 1.1, mat(0x2b2f36), x + 0.85, 0.36, z, false));
  }
  addCollider(-84 - 4.4, -24 + 0.7, 3.6, 3.2); addCollider(-84 + 4.4, -24 + 0.7, 3.6, 3.2);
  // Proyector con haz de luz y carteles surrealistas
  g.add(box(1.1, 0.8, 1.5, mat(0x22262b, 0.4), 0, 3.1, 5.6, false));
  const beam = new THREE.Mesh(new THREE.ConeGeometry(3.4, 11.5, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.set(0, 3.9, 0); beam.rotation.x = -Math.PI / 2 + 0.12; g.add(beam);
  for (const [lx, txt] of [[-9.2, '👁 UN PERRO ANDALUZ · 1929'], [9.2, '🎬 LOS OLVIDADOS · 1950']]) {
    const poster = sign(txt, 5.2, 1.5, { bg: '#f5efe0', fg: '#1c2438', border: '#7a1f2b', font: 'bold 46px Georgia,serif', w: 768, h: 220 });
    poster.position.set(lx, 4.4, 0); poster.rotation.y = lx < 0 ? Math.PI / 2 : -Math.PI / 2; g.add(poster);
  }
  const cineSign = sign('🎬 SIÉNTATE Y MIRA · Acción', 7.5, 1.2,
    { bg: '#1c2438', fg: '#ffd166', border: '#ffd166', font: 'bold 52px Arial,sans-serif' });
  cineSign.position.set(0, 2.2, 5.9); cineSign.rotation.y = Math.PI; g.add(cineSign);
}
{
  // Bar de la plaza: barra, mesas, vecinos de tertulia
  const bar = interiors.find(i => i.name === 'bar');
  const g = bar.group; // local: frente (+z) mira a la plaza; barra al fondo (-z)
  g.add(box(11, 1.15, 1.2, mat(0x6e4a2c), 0, 0.58, -4.2));
  g.add(box(11.4, 0.16, 1.5, mat(0xf2ead6, 0.4), 0, 1.22, -4.2, false));
  g.add(box(11, 2.6, 0.35, mat(0x4a2f1c), 0, 3.4, -5.25, false)); // estantería
  for (let i = 0; i < 14; i++)
    g.add(cyl(0.13, 0.16, rand(0.55, 0.85), mat(pick([0x2a7f62, 0xb23a48, 0xe9c46a, 0x457b9d]), 0.3),
      -5 + i * 0.78, 2.9 + (i % 2) * 0.95, -5.0, 8));
  const menu = sign(['☕ CAFÉ 1,50 € · BOCADILLO 5 €', 'TAPA DEL DÍA: OLIVAS DE CALANDA 🫒'], 8.5, 1.9,
    { bg: '#1c2438', fg: '#ffe9a8', border: '#ffd166', font: 'bold 52px Arial,sans-serif', w: 1024, h: 230 });
  menu.position.set(0, 5.6, -5.35); g.add(menu);
  addCollider(-24, 36 + 4.2, 5.7, 0.85); // barra (rot PI: el fondo local es +z mundial)
  for (const [lx, lz] of [[-4.4, 0.6], [0, 1.6], [4.4, 0.6], [-4.4, -1.8], [4.4, -1.8]]) {
    g.add(cyl(0.85, 0.85, 0.1, mat(0xf2f0e6, 0.5), lx, 0.95, lz, 16));
    g.add(cyl(0.08, 0.12, 0.95, MAT.metal, lx, 0.48, lz, 8));
    g.add(cyl(0.11, 0.13, 0.2, mat(0xf7b267, 0.4), lx + 0.3, 1.1, lz + 0.2, 8));
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + lx;
      const chair = box(0.52, 0.9, 0.52, mat(0x8a6a44), lx + Math.sin(a) * 1.35, 0.45, lz + Math.cos(a) * 1.35, false);
      chair.rotation.y = a; g.add(chair);
    }
    const [wx, wz] = [-24 - lx, 36 - lz]; // rot PI
    addCollider(wx, wz, 0.8, 0.8);
  }
  // Camarero tras la barra y dos vecinos de tertulia (estacionarios)
  const camarero = addLivingPed(-24 + 2.5, 36 + 5.0,
    { skin: 0xd99e72, shirt: 0xf2f0e6, pants: 0x2b2f36, hair: 0x2a1c10 },
    { stationary: true, isBarman: true, speed: 0, greetCd: 0 });
  camarero.heading = Math.PI; camarero.kebab = { rot: Math.PI };
  for (const [x, z, shirt] of [[-28.4, 34.2, 0x6b7a8f], [-19.6, 37.8, 0x8a6a44]]) {
    const v = addLivingPed(x, z, { skin: 0xe8b48c, shirt, pants: 0x4a4a4a, hair: 0xd8d8d8 },
      { stationary: true, isBarman: true, speed: 0, greetCd: rand(3, 9) });
    v.heading = rand(0, 6.28); v.kebab = { rot: v.heading };
  }
}
{
  // Tu casa en la calle Virgen del Campo (Calanda): base con garaje
  const casa = interiorShell('casa-jugador', PLAYER_HOUSE.cx, PLAYER_HOUSE.cz, 0, 16, 12, 7,
    facadeMat(0xf0e2c8), { doorW: 3.2, roofH: 3, floorMat: mat(0xc9a876) });
  const g = casa.group;
  const s = sign('🏠 TU CASA', 8.5, 1.5,
    { bg: '#274156', fg: '#ffd166', border: '#ffd166', font: 'bold 60px Georgia,serif' });
  s.position.set(0, 5.9, 6.22); g.add(s);
  const aw = box(9, 0.12, 2, awningMat(0x2a7f62), 0, 3.8, 6.9); aw.rotation.x = 0.32; g.add(aw);
  for (const wx of [-5.4, 5.4]) {
    g.add(box(2.8, 2.2, 0.16, MAT.window, wx, 2.2, 6.06, false));
    g.add(box(3.1, 0.24, 0.5, mat(0xb05a32), wx, 0.95, 6.25, false)); // jardinera
    for (let i = 0; i < 4; i++) g.add(blob(0.24, mat(pick([0xd94f6a, 0xe63946, 0x3f7d3a])), wx - 1.1 + i * 0.72, 1.28, 6.25));
  }
  // Jardín delantero con buzón y camino
  scene.add(box(18, 0.12, 7, mat(0x6d9a4e), PLAYER_HOUSE.cx, 0.06, PLAYER_HOUSE.cz + 9.5, false));
  scene.add(box(3, 0.16, 7, groundMat(MAT.plazaPaving, 2, 4), PLAYER_HOUSE.cx, 0.1, PLAYER_HOUSE.cz + 9.5, false));
  scene.add(box(0.7, 0.55, 0.5, mat(0xb23a48), PLAYER_HOUSE.cx + 2.6, 1.15, PLAYER_HOUSE.cz + 12.4));
  scene.add(cyl(0.06, 0.06, 1.1, MAT.metal, PLAYER_HOUSE.cx + 2.6, 0.55, PLAYER_HOUSE.cz + 12.4, 8));
  // Salón acogedor: sofá, tele, alfombra, mesa
  g.add(box(7.5, 0.14, 5.5, mat(0x7a3b4a), -3.4, 0.24, 1.4, false)); // alfombra
  const sofaMat = mat(0x3d6e8c, 0.9);
  g.add(roundedBox(4.6, 1.0, 1.7, sofaMat, -3.4, 0.75, 3.4, 0.28));
  g.add(roundedBox(4.6, 1.5, 0.55, sofaMat, -3.4, 1.45, 4.15, 0.24));
  for (const sd of [-1, 1]) g.add(roundedBox(0.65, 1.15, 1.8, sofaMat, -3.4 + sd * 2.45, 1.0, 3.4, 0.24));
  for (const sd of [-1, 1]) g.add(roundedBox(1.15, 0.85, 0.35, mat(sd < 0 ? 0xe9c46a : 0xd96c4f), -3.4 + sd * 1.5, 1.35, 3.85, 0.16));
  addCollider(PLAYER_HOUSE.cx - 3.4, PLAYER_HOUSE.cz + 3.4, 2.7, 1.1);
  g.add(roundedBox(2.6, 0.5, 1.1, mat(0x6e4a2c), -3.4, 0.45, 0.9, 0.1)); // mesa baja
  tvScreenMat = new THREE.MeshStandardMaterial({ color: 0x1c3a5e, emissive: 0x2c6e9e, emissiveIntensity: 0.9, roughness: 0.25 });
  g.add(box(4.4, 2.5, 0.22, mat(0x14181e, 0.35), -3.4, 2.2, -1.9, false));
  g.add(box(4.05, 2.15, 0.1, tvScreenMat, -3.4, 2.2, -1.76, false));
  g.add(box(4.8, 0.55, 0.9, mat(0x5a4632), -3.4, 0.45, -1.85, false));
  const tvSign = sign('📺 CINE DE BUÑUEL', 4.4, 0.8,
    { bg: '#14181e', fg: '#7fc8e8', border: '#2c6e9e', font: 'bold 50px Arial,sans-serif' });
  tvSign.position.set(-3.4, 3.85, -1.8); g.add(tvSign);
  // Cocina y rincón de lectura con estantería de libros
  g.add(box(5.5, 1.15, 1.3, mat(0xd8dee2, 0.5), 4.9, 0.58, -5.1));
  g.add(box(5.7, 0.14, 1.5, mat(0x8a6a44), 4.9, 1.22, -5.1, false));
  g.add(box(1.5, 2.6, 1.2, mat(0xe8ecee, 0.4), 7.1, 1.3, -3.6)); // nevera
  addCollider(PLAYER_HOUSE.cx + 4.9, PLAYER_HOUSE.cz - 5.1, 2.9, 0.85);
  const rack = new THREE.Group(); rack.position.set(7.2, 0, 1.8); g.add(rack);
  rack.add(box(1.3, 3.2, 1.1, mat(0x6e4a2c, 0.7), 0, 1.6, 0)); // estantería de madera
  const bookCols = [0xb23a48, 0x2a7f8c, 0xe9c46a, 0x3f7d3a, 0x7a3b4a, 0xd96c4f];
  for (let i = 0; i < 5; i++) {
    rack.add(box(1.14, 0.08, 0.9, mat(0x8a6a44, 0.7), 0, 0.42 + i * 0.58, 0.08, false)); // balda
    for (let j = 0; j < 6; j++)
      rack.add(box(0.13, 0.42, 0.62, mat(bookCols[(i * 6 + j) % bookCols.length], 0.8),
        -0.46 + j * 0.185, 0.67 + i * 0.58, 0.16, false)); // lomos de libros
  }
  const rackSign = sign('📚 LIBROS', 2.6, 0.8,
    { bg: '#274156', fg: '#ffd166', border: '#ffd166', font: 'bold 52px Arial,sans-serif' });
  rackSign.position.set(0, 3.7, 0.4); rack.add(rackSign);
  addCollider(PLAYER_HOUSE.cx + 7.2, PLAYER_HOUSE.cz + 1.8, 0.85, 0.75);
  // Cama para dormir y guardar partida
  const bed = new THREE.Group(); bed.position.set(-6.2, 0, -4.2); g.add(bed);
  bed.add(roundedBox(2.6, 0.75, 4.4, mat(0x6e4a2c), 0, 0.45, 0, 0.14));
  bed.add(roundedBox(2.4, 0.5, 4.1, mat(0xf2ead6), 0, 0.95, 0, 0.18));
  bed.add(roundedBox(2.45, 0.34, 2.7, mat(0x2a7f8c), 0, 1.12, 0.62, 0.16)); // manta
  bed.add(roundedBox(1.7, 0.42, 0.95, mat(0xffffff), 0, 1.28, -1.55, 0.2)); // almohada
  bed.add(box(2.6, 1.9, 0.3, mat(0x5a3a22), 0, 1.15, -2.25, false));
  addCollider(PLAYER_HOUSE.cx - 6.2, PLAYER_HOUSE.cz - 4.2, 1.5, 2.4);
  const sleepSign = sign('🛏 DORMIR · Acción', 4.2, 1,
    { bg: '#274156', fg: '#ffd166', border: '#ffd166', font: 'bold 54px Arial,sans-serif' });
  sleepSign.position.set(-6.2, 3.1, -5.7); g.add(sleepSign);
  // Garaje abierto junto a la casa: el coche que dejes queda guardado
  const gx = PLAYER_HOUSE.garage.x, gz = PLAYER_HOUSE.garage.z;
  scene.add(box(11, 0.16, 13, groundMat(MAT.asphalt, 3, 3.5), gx, 0.08, gz, false));
  scene.add(box(11, 5.6, 0.45, facadeMat(0xe2d2b2), gx, 2.8, gz - 6.5));
  scene.add(box(0.45, 5.6, 13, facadeMat(0xe2d2b2), gx - 5.5, 2.8, gz));
  scene.add(box(0.45, 5.6, 13, facadeMat(0xe2d2b2), gx + 5.5, 2.8, gz));
  const groof = box(12, 0.4, 14, MAT.roofDark, gx, 5.85, gz); scene.add(groof);
  const gsign = sign('🚗 GARAJE · tu coche se guarda aquí', 9.5, 1.5,
    { bg: '#274156', fg: '#ffd166', border: '#ffd166', font: 'bold 52px Arial,sans-serif' });
  gsign.position.set(gx, 4.9, gz + 6.7); scene.add(gsign);
  addCollider(gx, gz - 6.5, 5.7, 0.4); addCollider(gx - 5.5, gz, 0.4, 6.7); addCollider(gx + 5.5, gz, 0.4, 6.7);
  for (let i = 0; i < 3; i++) scene.add(box(1.1, 0.9, 1.1, mat(0xb08954), gx - 4.2, 0.45 + i * 0.92, gz - 5.2, false));
  scene.add(cyl(0.55, 0.55, 0.4, mat(0x17191c), gx + 4.4, 0.55, gz - 5.4, 14));
  scene.add(cyl(0.55, 0.55, 0.4, mat(0x17191c), gx + 4.4, 1.0, gz - 5.4, 14));
  // Coche guardado de sesiones anteriores, si lo hay
  try {
    const savedCar = JSON.parse(localStorage.getItem(GARAGE_KEY));
    if (savedCar) {
      const c = savedCar.bike
        ? addBike(gx, gz + 1, Math.PI, { color: savedCar.color, moto: savedCar.moto })
        : addCar(gx, gz + 1, Math.PI, { color: savedCar.color, van: savedCar.van, tractor: savedCar.tractor });
      c.owned = true; c.stolen = false; c.fromGarage = true;
    }
  } catch (e) {}
}
const inGarage = (x, z) => Math.abs(x - PLAYER_HOUSE.garage.x) < 5.4 && Math.abs(z - PLAYER_HOUSE.garage.z) < 6.4;
// Barca de remos en la orilla del embalse, cogible con Acción
{
  const g = new THREE.Group();
  const hullMat = mat(0x7a4a2c, 0.75);
  const hull = roundedBox(2.1, 0.85, 5.2, hullMat, 0, 0.45, 0, 0.34); g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.9, 4), hullMat);
  bow.position.set(0, 0.5, 3.35); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  bow.scale.set(1, 1, 0.62); bow.castShadow = true; g.add(bow);
  g.add(box(1.8, 0.14, 4.6, mat(0xc9a876), 0, 0.92, 0, false)); // cubierta/borde
  g.add(box(1.55, 0.3, 3.9, mat(0x5a3a22), 0, 0.72, 0, false)); // interior
  for (const bz of [-1.5, 0.1, 1.6]) g.add(box(1.6, 0.16, 0.55, mat(0xa87c50), 0, 0.95, bz, false));
  const oars = [];
  for (const sd of [-1, 1]) {
    const oar = new THREE.Group(); oar.position.set(sd * 1.0, 1.0, 0.1);
    const shaft = cyl(0.045, 0.045, 3.1, mat(0xc9a876), sd * 1.45, 0, 0, 8);
    shaft.rotation.z = Math.PI / 2; oar.add(shaft);
    oar.add(box(0.95, 0.07, 0.34, mat(0xa87c50), sd * 3.1, 0, 0, false));
    g.add(oar); oars.push(oar);
  }
  const bsign = sign('🛶 BARCA · Acción para remar', 5.4, 1.1,
    { bg: '#274156', fg: '#ffd166', border: '#ffd166', font: 'bold 50px Arial,sans-serif' });
  bsign.position.set(0, 2.6, -2.8); bsign.rotation.y = Math.PI; g.add(bsign);
  g.position.set(BOAT_HOME.x, 0.32, BOAT_HOME.z); g.rotation.y = BOAT_HOME.heading;
  scene.add(g);
  boat = { group: g, oars, x: BOAT_HOME.x, z: BOAT_HOME.z, heading: BOAT_HOME.heading,
    speed: 0, vx: 0, vz: 0, steer: 0, health: 100, route: -1, wp: 0, driver: false,
    police: false, honkCd: 0, boat: true, owned: true, L: 6.4, W: 2.2,
    wheels: [], frontPivots: [],
    headMat: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe9a8, emissiveIntensity: 0 }),
    tailMat: new THREE.MeshStandardMaterial({ color: 0x8c1f28, emissive: 0xd92b3a, emissiveIntensity: 0.4 }),
    beacon: null, headlight: { intensity: 0 } };
  cars.push(boat);
  // Embarcadero de madera en la orilla
  const dock = box(3.2, 0.28, 12, mat(0x8a6a44), 174, 0.55, 430);
  dock.rotation.y = 0.5; scene.add(dock);
  for (let i = 0; i < 5; i++)
    scene.add(cyl(0.16, 0.18, 1.3, mat(0x5a4632), 170 + i * 2.2, 0.3, 426 + i * 2.1, 8));
}
// Vida de interiores: tejados que se ocultan, cine animado, tele, barca
function drawCinema(t) {
  if (!cinemaCtx) return;
  const g = cinemaCtx, W = 512, H = 288;
  const phase = (t * 0.14) % 1;
  g.fillStyle = '#101018'; g.fillRect(0, 0, W, H);
  // Luna surrealista cruzando
  const mx = 60 + phase * 390, my = 78 - Math.sin(phase * Math.PI) * 34;
  g.fillStyle = '#f2ead6'; g.beginPath(); g.arc(mx, my, 34, 0, 7); g.fill();
  g.fillStyle = '#101018'; g.beginPath(); g.arc(mx + 16, my - 8, 30, 0, 7); g.fill();
  // El ojo de Buñuel, enorme, parpadeando
  const blink = Math.abs(Math.sin(t * 0.9)) > 0.92 ? 0.12 : 1;
  g.save(); g.translate(256, 168); g.scale(1, blink);
  g.fillStyle = '#f8f4ea'; g.beginPath(); g.ellipse(0, 0, 118, 62, 0, 0, 7); g.fill();
  g.fillStyle = '#2c6e9e'; g.beginPath(); g.arc(Math.sin(t * 0.7) * 26, 0, 34, 0, 7); g.fill();
  g.fillStyle = '#101418'; g.beginPath(); g.arc(Math.sin(t * 0.7) * 26, 0, 17, 0, 7); g.fill();
  g.restore();
  // Tambores de Calanda en la parte baja, botando al redoble
  for (let i = 0; i < 5; i++) {
    const x = 86 + i * 85, bounce = Math.abs(Math.sin(t * 7 + i * 1.3)) * 9;
    g.fillStyle = '#7a1f2b'; g.fillRect(x - 27, 232 - bounce, 54, 42);
    g.fillStyle = '#f2ead6'; g.beginPath(); g.ellipse(x, 232 - bounce, 27, 9, 0, 0, 7); g.fill();
    g.strokeStyle = '#c9a86a'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x - 22, 196 - bounce); g.lineTo(x - 6, 226 - bounce); g.stroke();
    g.beginPath(); g.moveTo(x + 22, 196 - Math.abs(Math.cos(t * 7 + i)) * 9); g.lineTo(x + 6, 226 - bounce); g.stroke();
  }
  g.fillStyle = 'rgba(255,209,102,.92)'; g.font = 'bold 25px Georgia,serif'; g.textAlign = 'center';
  g.fillText('UN OJO SOBRE CALANDA', 256, 38);
  cinemaTex.needsUpdate = true;
}
let cinemaDrawT = 0;
function updateInteriors(dt, t) {
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  for (const interior of interiors) {
    const inside = state.playing && !state.inCar && interior.inside(px, pz, 0.4);
    interior.roofGroup.visible = !inside;
    if (inside && !interior.wasInside && interior.name === 'iglesia') {
      sfx.bell(0.05);
      toast('⛪ Iglesia de la Esperanza. Silencio, vidrieras y olor a cera.', 3.4);
    }
    if (inside && !interior.wasInside && interior.name === 'cbc')
      toast('🎬 Centro Buñuel: siéntate con Acción y mira la escena surrealista.', 3.4);
    if (inside && !interior.wasInside && interior.name === 'casa-jugador')
      toast('🏠 Tu casa. Duerme en la cama para guardar y amanecer.', 3.4);
    interior.wasInside = inside;
  }
  cinemaDrawT -= dt;
  if (cinemaDrawT <= 0 && dist2d(px, pz, -84, -24) < 130) { drawCinema(t); cinemaDrawT = 0.12; }
  if (tvScreenMat) tvScreenMat.emissiveIntensity = 0.75 + Math.sin(t * 2.3) * 0.25;
  if (museumCd > 0) museumCd -= dt;
  if (boat && state.inCar !== boat) { // barca amarrada: balanceo suave
    boat.group.position.y = 0.32 + Math.sin(t * 1.6) * 0.06;
    boat.group.rotation.z = Math.sin(t * 1.3) * 0.03;
    boat.oars.forEach((oar, i) => { oar.rotation.z = Math.sin(t * 1.3 + i) * 0.05; });
  }
}
function watchCinema() {
  const first = !state.cinemaSeen;
  state.cinemaSeen = true;
  sfx.camera();
  toast(first
    ? '🎬 «Un ojo sobre Calanda»: luna, ojo y tambores. Surrealismo de pueblo. +30 € de inspiración.'
    : '🎬 Otra vez la escena surrealista. El ojo nunca parpadea igual.', 4.2);
  if (first) { state.money += 30; setTimeout(() => { sfx.money(); updateHUD(); }, 600); }
  save(); updateHUD();
  return true;
}
function buyCoffee() {
  if (state.money < 4) { toast('☕ El café cuesta 4 €. El camarero te mira con pena…', 3); return false; }
  state.money -= 4;
  const healed = Math.min(35, 100 - state.health);
  state.health = Math.min(100, state.health + 35);
  sfx.money();
  toast(`☕ Café y bocadillo en el bar de la plaza (-4 €). ${healed > 0 ? `+${Math.round(healed)} de salud. ` : ''}La tertulia sigue.`, 3.6);
  updateHUD();
  return true;
}
function sleepAtHome() {
  const fade = $('fade'); fade.style.opacity = 1;
  sfx.pickup();
  setTimeout(() => {
    state.time = 8.0; state.health = 100; state.wanted = 0; state.heat = 0;
    save(); updateHUD();
    fade.style.opacity = 0;
    toast('🛏 Has dormido en tu casa de la calle Virgen del Campo. Partida guardada, salud a tope y mañana en Calanda ☀️', 4.6);
  }, 650);
  return true;
}


// Vehículos extra: autobús con parada, tractores de huerta, camiones y bicis/motos
function makeBike(color, moto = false) {
  const g = new THREE.Group();
  const frame = mat(color, 0.45);
  const wheels = [], frontPivots = [];
  for (const [z, front] of [[0.85, 1], [-0.85, 0]]) {
    const pivot = new THREE.Group(); pivot.position.set(0, moto ? 0.42 : 0.38, z);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(moto ? 0.42 : 0.38, moto ? 0.11 : 0.045, 8, 20), mat(0x181a1c, 0.9));
    wheel.castShadow = true; pivot.add(wheel);
    for (let i = 0; i < 3; i++) {
      const spoke = box(0.035, (moto ? 0.8 : 0.72), 0.035, MAT.metal, 0, 0, 0, false);
      spoke.rotation.z = i * Math.PI / 3; pivot.add(spoke);
    }
    g.add(pivot); wheels.push(wheel); if (front) frontPivots.push(pivot);
  }
  const bar1 = cyl(0.045, 0.045, 1.15, frame, 0, 0.72, 0.18, 8); bar1.rotation.x = 1.15; g.add(bar1);
  const bar2 = cyl(0.045, 0.045, 1.05, frame, 0, 0.78, -0.28, 8); bar2.rotation.x = 0.5; g.add(bar2);
  g.add(blob(0.2, mat(0x2b2b2b, 0.7), 0, 1.04, -0.42, 0.95, 0.42, 1.6)); // sillín
  const handle = cyl(0.035, 0.035, 0.72, MAT.metal, 0, 1.18, 0.82, 8);
  handle.rotation.z = Math.PI / 2; g.add(handle);
  if (moto) {
    g.add(roundedBox(0.52, 0.62, 1.35, frame, 0, 0.78, -0.05, 0.22));
    g.add(blob(0.3, frame, 0, 0.98, 0.32, 0.85, 0.75, 1.5)); // depósito
    g.add(blob(0.3, MAT.glass, 0, 1.22, 0.66, 0.85, 1.05, 0.45)); // cúpula
  } else {
    g.add(roundedBox(0.62, 0.42, 0.5, new THREE.MeshStandardMaterial({ color: 0xb08954, roughness: 0.95, map: TEX.dirt }), 0, 0.82, 1.02, 0.1)); // cesta
  }
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe9a8, emissiveIntensity: 0 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x8c1f28, emissive: 0xd92b3a, emissiveIntensity: 0.4 });
  g.add(box(0.2, 0.18, 0.1, headMat, 0, 0.98, 1.02, false));
  g.add(box(0.18, 0.14, 0.08, tailMat, 0, 0.82, -1.12, false));
  const headlight = new THREE.SpotLight(0xffe6b0, 0, 40, 0.6, 0.55, 1.2);
  headlight.position.set(0, 1, 1); g.add(headlight); g.add(headlight.target);
  headlight.target.position.set(0, 0.2, 24);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, wheels, frontPivots, headMat, tailMat, beacon: null, headlight, L: 2.2, W: 0.7 };
}
function addBike(x, z, heading, opts = {}) {
  opts.color = opts.color || pick([0xb23a48, 0x2471a3, 0x2a7f62, 0xe67e22]);
  const b = makeBike(opts.color, !!opts.moto);
  b.group.position.set(x, groundHeight(x, z), z);
  b.group.rotation.y = heading;
  scene.add(b.group);
  const bike = { ...b, x, z, heading, speed: 0, vx: 0, vz: 0, steer: 0, health: 100,
    route: opts.route ?? -1, wp: opts.wp || 0, driver: opts.route !== undefined,
    police: false, honkCd: 0, bike: true, moto: !!opts.moto, color: opts.color || 0xb23a48 };
  if (bike.driver) { // conductor visible en las motos de tráfico
    const rider = makePerson({ shirt: pick([0x33415c, 0xb23a48, 0xe9c46a]), pants: 0x2c3e63, hat: 0xe63946 });
    rider.group.position.set(0, 0.62, -0.25);
    rider.legL.rotation.x = -1.15; rider.legR.rotation.x = -1.15;
    rider.armL.rotation.x = -0.85; rider.armR.rotation.x = -0.85;
    b.group.add(rider.group);
    bike.rider = rider.group;
  }
  cars.push(bike);
  return bike;
}
ROUTES.push([[292, 8], [392, 34], [448, 104], [402, 178], [316, 168], [282, 84]]); // huerta
ROUTES.push([[420, 112], [366, 228], [346, 352], [366, 240], [420, 120]]); // a La Calandina
addBike(14, 30, Math.PI / 2, { color: 0xb23a48 }); // bici en la plaza
addBike(-82, 2, Math.PI / 2, { color: 0x2471a3 });
addBike(806, 24, Math.PI / 2, { color: 0x2a7f62 });
addBike(330, 372, 0, { color: 0xe67e22 }); // bici en La Calandina
addBike(60, 72, Math.PI / 2, { moto: true, route: 3, wp: 2, color: 0x33415c });
addBike(420, 112, -1.2, { moto: true, route: 5, wp: 1, color: 0xb23a48 });
for (let i = 0; i < 3; i++) {
  const route = ROUTES.length - 2, wp = i * 2;
  const [x, z] = ROUTES[route][wp], [nx, nz] = ROUTES[route][(wp + 1) % ROUTES[route].length];
  addCar(x, z, Math.atan2(nx - x, nz - z), { route, wp: (wp + 1) % ROUTES[route].length, tractor: true, color: pick([0x2a7f62, 0xc0392b, 0x2471a3]) });
}
for (let i = 0; i < 2; i++) {
  const route = ROUTES.length - 1, wp = i * 2;
  const [x, z] = ROUTES[route][wp], [nx, nz] = ROUTES[route][(wp + 1) % ROUTES[route].length];
  const truck = addCar(x, z, Math.atan2(nx - x, nz - z), { route, wp: (wp + 1) % ROUTES[route].length, van: true, color: 0xf2f0e6 });
  truck.isTruck = true;
}
addCar(356, 96, Math.PI / 2, { tractor: true, color: 0x2a7f62 }); // tractor aparcado junto a la huerta
const bus = addCar(24, 72, Math.PI / 2, { route: 3, wp: 4, van: true, color: 0xe9c46a });
bus.isBus = true; bus.stopCd = 0; bus.stopT = 0; bus.group.scale.set(1.12, 1.28, 1.55);
{
  const s = sign(['AUTOBÚS', 'CALANDA · ALCAÑIZ'], 4.6, 1.5, { bg: '#14532d', fg: '#fff', border: '#fff', font: 'bold 54px Arial,sans-serif' });
  s.position.set(1.12, 1.75, 0); s.rotation.y = Math.PI / 2; bus.group.add(s);
  const stop = sign(['🚏 PARADA', 'Plaza de España'], 3.6, 1.5, { bg: '#274156', fg: '#fff', border: '#fff', font: 'bold 54px Arial,sans-serif' });
  stop.position.set(24, 3.2, 64); scene.add(stop);
  scene.add(cyl(0.07, 0.07, 3.2, MAT.metal, 24, 1.6, 64, 8));
}

// --- Sonido procedural ------------------------------------------------------
// Un solo AudioContext, creado/reanudado tras un gesto del usuario.
// Cadena: música y efectos -> master -> compresor/limitador -> salida.
// Sin percusión ambiental en bucle: el tambor solo suena en la misión de la
// Rompida. De fondo, una musiquita suave de guitarra española (cadencia
// andaluza Am-G-F-E arpegiada) a volumen bajo.
let AC = null, masterGain = null, musicGain = null, sfxGain = null, musicDelay = null;
let engineOsc = null, engineGain = null, sirenOsc = null, sirenGain = null;
function initAudio() {
  if (AC) { AC.resume(); startMusic(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const comp = AC.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 24; comp.ratio.value = 8;
    comp.attack.value = 0.003; comp.release.value = 0.24;
    comp.connect(AC.destination);
    masterGain = AC.createGain();
    masterGain.gain.value = state.muted ? 0 : 0.9;
    masterGain.connect(comp);
    musicGain = AC.createGain(); musicGain.gain.value = 0.55; musicGain.connect(masterGain);
    sfxGain = AC.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(masterGain);
    // Eco suave para que la guitarra respire sin embarrar
    musicDelay = AC.createDelay(1); musicDelay.delayTime.value = 0.34;
    const fb = AC.createGain(); fb.gain.value = 0.22;
    const wet = AC.createGain(); wet.gain.value = 0.35;
    musicDelay.connect(fb).connect(musicDelay);
    musicDelay.connect(wet).connect(musicGain);
    engineOsc = AC.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const filter = AC.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = AC.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(sfxGain); engineOsc.start();
    sirenOsc = AC.createOscillator(); sirenOsc.type = 'triangle'; sirenOsc.frequency.value = 760;
    sirenGain = AC.createGain(); sirenGain.gain.value = 0;
    sirenOsc.connect(sirenGain).connect(sfxGain); sirenOsc.start();
    startMusic();
  } catch (e) { AC = null; }
}
function setMuted(m) {
  state.muted = m;
  try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch (e) {}
  const btn = $('btn-mute');
  if (btn) { btn.textContent = m ? '🔇' : '🔊'; btn.title = m ? 'Activar sonido (M)' : 'Silencio (M)'; }
  if (AC && masterGain) masterGain.gain.setTargetAtTime(m ? 0 : 0.9, AC.currentTime, 0.05);
  if (m) {
    if (engineGain) engineGain.gain.value = 0;
    if (sirenGain) sirenGain.gain.value = 0;
  } else if (AC) { AC.resume(); startMusic(); }
}
function tone(freq, dur = 0.18, type = 'sine', vol = 0.12, slideTo = null, delay = 0, pan = 0) {
  if (!AC || state.muted) return;
  const t0 = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  // Ataque suave: sin el «clic» de empezar a volumen pleno
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.min(vol, 0.18), t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (pan && AC.createStereoPanner) {
    const p = AC.createStereoPanner(); p.pan.value = clamp(pan, -0.85, 0.85);
    o.connect(g).connect(p).connect(sfxGain || AC.destination);
  } else o.connect(g).connect(sfxGain || AC.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseBurst(dur = 0.25, vol = 0.18, freq = 900, pan = 0) {
  if (!AC || state.muted) return;
  const len = Math.max(1, Math.floor(AC.sampleRate * dur));
  const buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = AC.createGain(), t0 = AC.currentTime;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.min(vol, 0.22), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (pan && AC.createStereoPanner) {
    const p = AC.createStereoPanner(); p.pan.value = clamp(pan, -0.85, 0.85);
    src.connect(f).connect(g).connect(p).connect(sfxGain || AC.destination);
  } else src.connect(f).connect(g).connect(sfxGain || AC.destination);
  src.start();
}
// Volumen y paneo según distancia y dirección respecto a la cámara
function spatialAt(x, z, maxDist = 160) {
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) || 0.01;
  const rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
  return { vol: clamp(1 - d / maxDist, 0.04, 1), pan: clamp((dx * rightX + dz * rightZ) / d, -1, 1) * clamp(d / 26, 0, 1) };
}
const sfx = {
  pickup: () => { tone(880, 0.12, 'sine', 0.10); tone(1320, 0.16, 'sine', 0.09, null, 0.08); },
  money: () => { tone(1180, 0.1, 'triangle', 0.11); tone(1560, 0.18, 'triangle', 0.11, null, 0.09); },
  mission: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.12, null, i * 0.13)),
  horn: (x, z) => { const sp = x === undefined ? { vol: 1, pan: 0 } : spatialAt(x, z, 90);
    tone(392, 0.42, 'square', 0.045 * sp.vol, null, 0, sp.pan); tone(494, 0.42, 'square', 0.04 * sp.vol, null, 0, sp.pan); },
  crash: v => noiseBurst(0.3, clamp(v, 0.04, 0.22), 700),
  // Solo en la misión de la Rompida, nunca de ambiente en bucle
  drum: (x = DRUM_SPOT.x, z = DRUM_SPOT.z) => { const sp = spatialAt(x, z, 190);
    tone(96, 0.3, 'sine', 0.2 * sp.vol, 56, 0, sp.pan); noiseBurst(0.07, 0.06 * sp.vol, 2400, sp.pan); },
  jump: () => tone(320, 0.16, 'sine', 0.05, 560),
  door: () => { noiseBurst(0.1, 0.09, 500); tone(140, 0.14, 'sine', 0.09, 80); },
  step: () => noiseBurst(0.05, 0.015, 800),
  punch: () => { noiseBurst(0.12, 0.13, 420); tone(110, 0.14, 'sine', 0.11, 62); },
  whoosh: () => noiseBurst(0.14, 0.045, 1600),
  shout: () => tone(620, 0.22, 'sawtooth', 0.028, 880),
  alarm: () => { for (let i = 0; i < 6; i++) { tone(880, 0.16, 'square', 0.035, null, i * 0.34); tone(660, 0.16, 'square', 0.035, null, i * 0.34 + 0.17); } },
  register: () => { tone(1560, 0.09, 'triangle', 0.1); noiseBurst(0.16, 0.06, 3000); tone(1180, 0.2, 'triangle', 0.1, null, 0.12); },
  collect: () => { tone(1047, 0.14, 'triangle', 0.11); tone(1568, 0.22, 'triangle', 0.1, null, 0.09); tone(2093, 0.3, 'sine', 0.07, null, 0.18); },
  camera: () => { noiseBurst(0.06, 0.1, 3600); setTimeout(() => noiseBurst(0.05, 0.08, 2800), 90); },
  splash: () => noiseBurst(0.35, 0.07, 900),
  bell: (vol = 0.1) => { const sp = spatialAt(34, -26, 320); const v = vol * (0.35 + sp.vol * 0.85);
    tone(392, 1.8, 'sine', v, null, 0, sp.pan); tone(587, 1.3, 'sine', v * 0.55, null, 0, sp.pan); tone(784, 0.9, 'sine', v * 0.3, null, 0, sp.pan); },
  bird: () => { const f = rand(2400, 3400); tone(f, 0.11, 'sine', 0.022, f * 1.35); tone(f * 1.2, 0.09, 'sine', 0.018, f * 0.9, 0.13); },
  cricket: () => { for (let i = 0; i < 3; i++) tone(4300, 0.05, 'sine', 0.012, null, i * 0.09); },
  water: () => noiseBurst(0.8, 0.025, 650),
  torba: () => { noiseBurst(0.7, 0.09, 500); for (let i = 0; i < 7; i++) tone(rand(300, 620), 0.14, 'triangle', 0.05, null, i * 0.11); },
  vulca: () => { tone(180, 1.1, 'sawtooth', 0.035, 320); setTimeout(() => noiseBurst(0.9, 0.06, 420), 450); for (let i = 0; i < 8; i++) tone(rand(280, 640), 0.13, 'triangle', 0.05, null, 0.7 + i * 0.12); },
  teleport: () => { tone(392, 0.34, 'sine', 0.09, 1175); tone(784, 0.3, 'triangle', 0.07, 1568, 0.07); noiseBurst(0.22, 0.035, 3200); },
};

// --- Música de fondo: guitarra española suave (cadencia andaluza) -----------
// Am - G - F - E, arpegios tranquilos con una melodía sencilla por encima.
// Planificador con adelanto: programa notas por anticipado, sin depender del
// frame rate y sin disparar sonidos cada frame.
const MUSIC = { timer: null, step: 0, nextTime: 0, bpm: 84 };
const RADIO_STATIONS = ['📻 Radio apagada', '📻 Radio Bajo Aragón · jota y guitarra', '📻 Techno suave del Bajo Aragón', '📻 Tambores de Calanda'];
function cycleRadio() {
  initAudio();
  state.radio = (state.radio + 1) % RADIO_STATIONS.length;
  MUSIC.step = 0;
  if (AC) MUSIC.nextTime = AC.currentTime + 0.08;
  toast(state.inCar ? RADIO_STATIONS[state.radio] : RADIO_STATIONS[state.radio] + ' (sonará al subirte a un vehículo)', 2.8);
}
function musicTone(midi, t0, vol, dur, type = 'sawtooth', cutoff = 900) {
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  f.connect(g); g.connect(musicGain);
  const o = AC.createOscillator(); o.type = type; o.frequency.value = midiHz(midi);
  o.connect(f); o.start(t0); o.stop(t0 + dur + 0.05);
}
function musicNoise(t0, vol, dur, freq = 6000) {
  const len = Math.max(1, Math.floor(AC.sampleRate * dur));
  const buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
  const g = AC.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(musicGain); src.start(t0);
}
const MUSIC_CHORDS = [ // notas MIDI: fundamental, quinta, octava, tercera, novena
  [45, 52, 57, 60, 64], // Am
  [43, 50, 55, 59, 62], // G
  [41, 48, 53, 57, 60], // F
  [40, 47, 52, 56, 59], // E
];
const MUSIC_ARP = [0, 2, 1, 3, 2, 4, 3, 2]; // patrón de arpegio (corcheas)
const MUSIC_MELODY = [ // una frase por compás, 0 = silencio
  [69, 0, 0, 67, 0, 64, 0, 0],
  [67, 0, 0, 62, 0, 59, 0, 0],
  [65, 0, 0, 60, 0, 57, 0, 0],
  [64, 0, 0, 63, 0, 0, 59, 0],
];
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
function pluck(midi, t0, vol, dur) {
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900;
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  f.connect(g); g.connect(musicGain); if (musicDelay) g.connect(musicDelay);
  const o1 = AC.createOscillator(); o1.type = 'triangle'; o1.frequency.value = midiHz(midi);
  const o2 = AC.createOscillator(); o2.type = 'sine'; o2.frequency.value = midiHz(midi) * 2;
  const g2 = AC.createGain(); g2.gain.value = 0.3;
  o1.connect(f); o2.connect(g2).connect(f);
  o1.start(t0); o2.start(t0); o1.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
}
function scheduleMusic() {
  if (!AC || state.muted) return;
  const station = state.inCar ? state.radio : 1; // a pie: guitarra de ambiente
  if (station === 0) { MUSIC.nextTime = AC.currentTime + 0.3; return; }
  MUSIC.bpm = station === 2 ? 122 : station === 3 ? 96 : 84;
  const eighth = 60 / MUSIC.bpm / 2;
  while (MUSIC.nextTime < AC.currentTime + 0.7) {
    const bar = Math.floor(MUSIC.step / 8) % 4, beat = MUSIC.step % 8;
    const chord = MUSIC_CHORDS[bar], t0 = MUSIC.nextTime;
    if (station === 1) { // jota / guitarra española (cadencia andaluza)
      if (beat === 0) pluck(chord[0] - 12, t0, 0.075, 1.6);
      pluck(chord[MUSIC_ARP[beat]], t0, beat % 2 ? 0.038 : 0.05, 1.1);
      if (state.inCar && beat % 4 === 2) [0, 2, 3].forEach((n, i) => pluck(chord[n] + 12, t0 + i * 0.035, 0.03, 0.7)); // rasgueo
      const mel = MUSIC_MELODY[bar][beat];
      if (mel) pluck(mel, t0, 0.055, 1.4);
    } else if (station === 2) { // techno suave: bombo, bajo y charles, sin estridencias
      if (beat % 2 === 0) musicTone(36, t0, 0.16, 0.22, 'sine', 300);
      if (beat % 2 === 1) musicNoise(t0, 0.025, 0.05);
      musicTone(chord[0] - 12 + (beat % 4 === 3 ? 12 : 0), t0, 0.07, 0.2, 'sawtooth', 620);
      if (beat % 4 === 0) [0, 2, 3].forEach(n => musicTone(chord[n] + 12, t0, 0.022, 0.9, 'triangle', 2400));
    } else { // tambores de Calanda: redoble y bombo, a volumen de radio
      if (beat % 4 === 0) musicTone(41, t0, 0.15, 0.32, 'sine', 260);
      musicNoise(t0, beat % 2 ? 0.035 : 0.05, 0.06, 1800);
      if (beat === 7) for (let i = 1; i <= 3; i++) musicNoise(t0 + i * eighth / 4, 0.04, 0.05, 2000);
      if (beat === 0) pluck(chord[0], t0, 0.035, 1.2);
    }
    MUSIC.nextTime += eighth;
    MUSIC.step++;
  }
}
function startMusic() {
  if (!AC || MUSIC.timer) return;
  MUSIC.nextTime = AC.currentTime + 0.1;
  MUSIC.timer = setInterval(() => {
    if (!AC) return;
    if (state.muted) { MUSIC.nextTime = AC.currentTime + 0.1; return; }
    if (MUSIC.nextTime < AC.currentTime) MUSIC.nextTime = AC.currentTime + 0.05;
    scheduleMusic();
  }, 240);
  scheduleMusic();
}

// --- Cadena de misiones: la historia de Calanda, con Buñuel de hilo --------
const MISSIONS = [
  {
    title: '1 · El ojo de Buñuel', reward: 80,
    intro: [['Guía del CBC', 'Bienvenido a Buñuel City. Luis Buñuel nació en Calanda en 1900 y llevó el sonido de nuestros tambores al cine. Ayúdame a preparar la sesión de esta noche.']],
    steps: [
      { x: -84, z: -12, r: 7, text: 'Ve al Centro Buñuel Calanda (calle Mayor 48)', dialog: [['Guía del CBC', 'La Casa Fortón-Cascajares guarda su memoria. «Un perro andaluz» (1929) aún incomoda y fascina a partes iguales.']] },
      { x: -84, z: -12, r: 6, pickup: 'reel', text: 'Recoge la bobina de película', dialog: [['Guía del CBC', 'Cuidado con la bobina: es una copia de «Las Hurdes, tierra sin pan». Llévala a la Casa Buñuel.']] },
      { x: -40, z: -13, r: 7, text: 'Lleva la bobina a la Casa Buñuel', dialog: [['Vecina', 'Buñuel contaba que de niño le impresionaba el estruendo de los tambores en Semana Santa. Por eso suenan en «La edad de oro» y en «Nazarín».']] },
      { x: 0, z: 16, r: 9, text: 'Termina en la Plaza de España, frente a la iglesia sin torre', dialog: [['Guía del CBC', 'Fíjate: la Esperanza no tiene torre, solo espadaña. Como el cine de Buñuel, rompe lo que esperas.']] },
    ],
  },
  {
    title: '2 · El milagro de Pellicer', reward: 90,
    intro: [['Historiadora local', 'En 1640, Miguel Pellicer, el «cojo de Calanda», recuperó según la tradición la pierna que le habían amputado, tras encomendarse a la Virgen del Pilar.']],
    steps: [
      { x: 130, z: -34, r: 8, text: 'Sube al Museo Miguel Pellicer', dialog: [['Historiadora local', 'El caso se documentó con notarios y testigos; es uno de los milagros más famosos de Aragón.']] },
      { x: 130, z: -34, r: 6, pickup: 'candle', text: 'Recoge la vela de la ofrenda', dialog: [['Historiadora local', 'Lleva la vela al Templo del Pilar, en lo alto del cerro, junto a los restos del castillo.']] },
      { x: 152, z: -64, r: 9, text: 'Lleva la vela al Templo del Pilar', dialog: [['Historiadora local', 'Desde aquí se domina el Guadalope. Calanda fue encomienda calatrava: el castillo guardaba el paso del río.']] },
      { x: -152, z: 30, r: 10, text: 'Baja a la Plaza de la Hoya y cuenta la historia', dialog: [['Vecino', 'La Casa Allanegui ha escuchado esta historia durante siglos. Aquí cada piedra tiene algo que decir.']] },
    ],
  },
  {
    title: '3 · La Rompida de la Hora', reward: 120,
    intro: [['Tamborilera mayor', 'El Viernes Santo, a las 12:00 en punto, la Plaza de España rompe el silencio con cientos de tambores y bombos. Prepárate conmigo.']],
    steps: [
      { x: -66, z: -98, r: 8, text: 'Ve a la Casa de Cultura (antiguo convento de Capuchinos)', dialog: [['Tamborilera mayor', 'Aquí guardamos los tambores de la cuadrilla. Elige uno con buen parche.']] },
      { x: -66, z: -98, r: 6, pickup: 'drum', text: 'Recoge tu tambor', dialog: [['Tamborilera mayor', 'Sigue la ruta de la procesión: Arco de San Roque, Calle Mayor y plaza. ¡Que se oiga!']] },
      { x: -116, z: 38, r: 8, text: 'Pasa bajo el Arco de San Roque tocando', dialog: [['Tamborilera mayor', 'San Roque protege al pueblo; el arco marca la entrada al casco antiguo.']] },
      { x: -84, z: -6, r: 9, text: 'Avanza por la Calle Mayor', dialog: [['Tamborilera mayor', 'Las casas nobiliarias tiemblan con el redoble. Buñuel lo sabía: esto es puro cine sonoro.']] },
      { x: 0, z: 14, r: 10, text: '¡Rompida en la Plaza de España!', dialog: [['Tamborilera mayor', '¡Doce en punto! Así suena Calanda: un trueno hecho por su gente.']] },
    ],
  },
  {
    title: '4 · Melocotón tardío D.O.', reward: 140,
    intro: [['Cooperativa', 'Nuestro melocotón se embolsa en el árbol y madura hasta el otoño. Hoy toca cosecha en la huerta del Guadalope, sin prisas: el pueblo no se va a ninguna parte.']],
    steps: [
      { x: 150, z: 112, r: 10, text: 'Ve a la cooperativa del melocotón', dialog: [['Cooperativa', 'Cruza el Puente Nuevo y recoge 6 melocotones maduros. Con calma: si vas rápido hay bonus, pero nadie te va a regañar por tardar.']] },
      { x: 400, z: 60, r: 26, collect: 6, pickup: 'peach', timer: 150, text: 'Recoge 6 melocotones en la huerta', dialog: [['Agricultora', 'El embolsado protege cada pieza; por eso el melocotón de Calanda tiene denominación de origen.']] },
      { x: 150, z: 112, r: 11, timer: 120, text: 'Entrega la cosecha en la cooperativa', dialog: [['Cooperativa', '¡Perfectos! Dulces, firmes y con ese color que solo da el sol del Bajo Aragón.']] },
    ],
  },
  {
    title: '5 · Oro líquido: aceite del Bajo Aragón', reward: 150,
    intro: [['Maestro de almazara', 'Si el melocotón es la joya dulce, el aceite es nuestro oro líquido: empeltre y arbequina con denominación de origen del Bajo Aragón. Hoy es día de molienda.']],
    steps: [
      { x: -150, z: 150, r: 11, text: 'Ve a la almazara, entre los olivares', dialog: [['Maestro de almazara', 'Recoge 6 cajas de olivas en el olivar y tráelas a moler. El punto justo de maduración lo es todo.']] },
      { x: -280, z: 230, r: 30, collect: 6, pickup: 'olive', timer: 170, text: 'Recoge 6 cajas de olivas en el olivar', dialog: [['Olivarera', 'Estos olivos centenarios aguantan el cierzo y la sequía. De aquí sale un aceite suave y afrutado, inconfundible.']] },
      { x: -150, z: 150, r: 12, timer: 130, text: 'Lleva las olivas a la almazara', dialog: [['Maestro de almazara', 'A moler en frío. Y ahora, reparte el aceite nuevo: una botella para la tienda del pueblo.']] },
      { x: -150, z: 150, r: 8, pickup: 'oil', text: 'Recoge la botella de aceite nuevo', dialog: [['Maestro de almazara', 'Etiqueta de la D.O. Aceite del Bajo Aragón. Llévala con cuidado, que es oro.']] },
      { x: 18, z: 27, r: 9, text: 'Entrega el aceite en la tienda del pueblo', dialog: [['Tendera', '¡El primer aceite de la campaña! Con pan tostado y un tomate de la huerta, no hay manjar igual.']] },
    ],
  },
  {
    title: '6 · El agua de Los Arcos', reward: 110,
    intro: [['Guarda de riego', 'Sin agua no hay huerta ni olivos. El acueducto de Los Arcos lleva el riego salvando el barranco desde hace generaciones.']],
    steps: [
      { x: 288, z: 78, r: 10, text: 'Cruza el Puente Nuevo sobre el Guadalope', dialog: [['Guarda de riego', 'El Guadalope nace en la sierra de Gúdar y aquí riega una de las huertas más famosas de Teruel.']] },
      { x: 212, z: 224, r: 16, pickup: 'camera', text: 'Fotografía el acueducto de Los Arcos', dialog: [['Guarda de riego', 'Mira esos arcos: ingeniería sencilla y eterna al servicio del campo.']] },
      { x: 54, z: 30, r: 8, text: 'Vuelve a la Nevera, en la calle Zaragoza', dialog: [['Guarda de riego', 'Y cuando no había frigoríficos, la nieve se guardaba aquí. El agua, siempre el agua.']] },
    ],
  },
  {
    title: '7 · La encomienda calatrava', reward: 110,
    intro: [['Historiadora local', 'La Orden de Calatrava defendió esta frontera. Sube al castillo y mira el territorio como lo veían sus caballeros.']],
    steps: [
      { x: 118, z: 20, r: 9, text: 'Sube por la Calle del Pilar', dialog: [['Historiadora local', 'El cerro domina el río y los caminos a Alcañiz y Mas de las Matas.']] },
      { x: 176, z: -100, r: 12, text: 'Llega a los restos del castillo calatravo', dialog: [['Historiadora local', 'Quedan lienzos y torres. Abajo, el pueblo creció a su sombra durante siglos.']] },
      { x: -222, z: -114, r: 14, text: 'Cruza el pueblo hasta el Monte Calvario', dialog: [['Historiadora local', 'Desde el Calvario se entiende todo: plaza, huerta, río y sierras. Este es nuestro mapa.']] },
    ],
  },
  {
    title: '8 · Memoria de 1938', reward: 90,
    intro: [['Archivo municipal', 'Calanda vivió la Guerra Civil en el frente de Aragón y la ofensiva de 1938. Recordarlo con respeto también es hacer pueblo.']],
    steps: [
      { x: -66, z: -98, r: 8, text: 'Recoge las flores en la Casa de Cultura', dialog: [['Archivo municipal', 'Guardamos documentos y testimonios para que la historia no se repita.']] },
      { x: -66, z: -98, r: 6, pickup: 'flowers', text: 'Recoge el ramo', dialog: [['Archivo municipal', 'Llévalo al memorial del Monte Calvario, en silencio.']] },
      { x: -196, z: -92, r: 9, text: 'Deposita las flores en el memorial', dialog: [['Archivo municipal', 'En memoria de todas las víctimas. La paz también se construye recordando.']] },
    ],
  },
  {
    title: '9 · Del Desierto al embalse', reward: 180,
    intro: [['Tamborilera mayor', 'Última ruta: del silencio del Desierto de Calanda a las aguas del embalse. Coge un coche y a rodar por la ciudad sin ley.']],
    steps: [
      { x: -392, z: -268, r: 16, text: 'Conduce hasta el convento del Desierto de Calanda', dialog: [['Fraile carmelita', 'El pinar del Desierto es el pulmón y el retiro de Calanda. Respira.']] },
      { x: 28, z: 356, r: 18, text: 'Cruza el término hasta la presa del embalse', dialog: [['Guarda de riego', 'Entre Peñas Blancas y la Ginebrosa, el Guadalope se remansa para regar todo el Bajo Aragón.']] },
      { x: 0, z: 14, r: 11, text: 'Vuelve a la Plaza de España para la celebración', dialog: [['Tamborilera mayor', 'Buñuel, Pellicer, tambores, melocotones y aceite: ya conoces Buñuel City. ¡A tocar!']] },
    ],
  },
  {
    // Añadida al final para no romper guardados de la cadena de 9 misiones
    title: '10 · La Calandina: turno de melocotón', reward: 220,
    intro: [['Don Manolito', 'Alto ahí. Soy Don Manolito, encargado supremo de La Calandina. Aquí entra el melocotón de media comarca y mando yo: para trabajar, primero se pide permiso con respeto.']],
    steps: [
      { x: CALANDINA.office.x, z: CALANDINA.office.z + 12, r: 11, text: 'Ve a La Calandina, pide permiso a Don Manolito y preséntate en la oficina', dialog: [['Don Manolito', 'Permiso concedido, y con respeto. Primero, cosecha: trae 6 cajas de melocotones de la huerta del Guadalope. Al volver, pide el permiso que toque: cada cosa de La Calandina tiene el suyo.']] },
      { x: 400, z: 60, r: 26, collect: 6, pickup: 'peachbox', timer: 190, text: 'Recoge 6 cajas de melocotones en la huerta', dialog: [['Agricultora', 'Cajas llenas y sin golpear, que luego la calibradora lo nota todo. ¡A La Calandina con ellas!']] },
      { x: CALANDINA.scale.x, z: CALANDINA.scale.z, r: 13, timer: 170, text: 'Pasa por la báscula de La Calandina', dialog: [['Don Manolito', '24.860 kg de melocotón tardío. Registrado. Ahora al muelle de la nave principal, que las cámaras esperan.']] },
      { x: CALANDINA.dock.x, z: CALANDINA.dock.z, r: 11, text: 'Descarga en el muelle de la nave principal', dialog: [['Don Manolito', 'Perfecto. Y ahora lo fino: la línea de calibrado. Pulsa Acción/E cuando cada melocotón cruce la zona verde.']] },
      { x: CALANDINA.line.x, z: CALANDINA.line.z, r: 9, calibrate: 5, text: 'Calibra 5 melocotones en la línea (Acción/E en la zona verde)', dialog: [['Don Manolito', '¡Ni un calibre mal puesto! 18-20, 21-23, 24-26 y 27+: así sale el melocotón de Calanda al mundo. Carga el camión en expediciones.']] },
      { x: CALANDINA.load.x, z: CALANDINA.load.z, r: 11, text: 'Carga el camión en expediciones', dialog: [['Don Manolito', 'Camión frigorífico cargado y precintado. Último tramo: escolta la salida hacia Alcañiz por la N-420, a tu ritmo (bonus si llegas pronto).']] },
      { x: 430, z: 112, r: 17, timer: 190, text: 'Lleva la salida hasta la N-420, camino de Alcañiz', dialog: [['Don Manolito', '¡Turno completado como un profesional, y con respeto! Cuando quieras otro, ya sabes: primero, permiso.']] },
    ],
  },
];
let activePickups = [];
function clearPickups() { activePickups.forEach(p => pickupGroup.remove(p.obj)); activePickups = []; }
function setupStepPickups(step) {
  clearPickups();
  if (!step || !step.pickup) return;
  if (step.collect) {
    for (let i = 0; i < step.collect + 3; i++) {
      const obj = makePickup(step.pickup);
      const x = step.x + rand(-34, 34), z = step.z + rand(-30, 30);
      obj.position.set(x, groundHeight(x, z) + 1.5, z);
      pickupGroup.add(obj);
      activePickups.push({ obj, x, z });
    }
  } else {
    const obj = makePickup(step.pickup);
    obj.position.set(step.x, groundHeight(step.x, step.z) + 1.6, step.z);
    pickupGroup.add(obj);
    activePickups.push({ obj, x: step.x, z: step.z });
  }
}
function currentStep() {
  const m = MISSIONS[state.mission];
  return m ? m.steps[state.step] : null;
}

// --- Entrada ----------------------------------------------------------------
const keys = {};
let camYaw = 0, camPitch = 0.34, camDist = 11;
let camIdleT = 99; // tiempo sin tocar la cámara (para recolocarla sola)
let rebindingKey = null; // 'action' | 'punch' | 'jump' mientras se espera tecla
addEventListener('keydown', e => {
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (rebindingKey) { // capturando la tecla nueva desde Ajustes
    e.preventDefault();
    if (e.code !== 'Escape') {
      settings.keys[rebindingKey] = e.code;
      saveSettings(); syncSettingsUI();
      toast(`⌨️ Tecla guardada: ${keyLabel(e.code)}`, 2.2);
    }
    rebindingKey = null;
    return;
  }
  if (!state.playing) return;
  if (introActive()) { // escena de Mohamed: solo menú de opciones y silencio
    if (e.code === 'KeyM') toggleMute();
    if (intro.phase === 'choice') {
      if (e.code === 'Digit1' || e.code === 'Numpad1') chooseIntro(true);
      else if (e.code === 'Digit2' || e.code === 'Numpad2') chooseIntro(false);
      else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) setChoiceSel(intro.sel === 0 ? 1 : 0);
      else if (e.code === 'Enter' || e.code === 'Space') chooseIntro(intro.sel === 0);
    }
    return;
  }
  if (manolitoChoiceOpen) { // diálogo principal de Don Manolito: permisos por actividad
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'Escape') { if (manolitoMode === 'ask') { manolitoMode = 'list'; manolitoAskKind = null; renderManolitoMenu(); } else closeManolitoMenu(); }
    else if (/^(Digit|Numpad)[1-6]$/.test(e.code)) {
      const n = Number(e.code.slice(-1)) - 1;
      if (manolitoMode === 'list') selectPermit(n);
      else if (n < 2) chooseManolito(n === 0);
    }
    else if (e.code === 'ArrowDown' || e.code === 'ArrowRight') manolitoMove(1);
    else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') manolitoMove(-1);
    else if (e.code === 'Enter' || e.code === 'Space') manolitoConfirm();
    return;
  }
  if (state.bigmap) { // con el mapa abierto solo se teletransporta o se cierra
    if (e.code === 'Tab' || e.code === 'KeyP' || e.code === 'Escape') toggleBigmap();
    else if (e.code === 'KeyM') toggleMute();
    return;
  }
  if (state.paused) { if (e.code === 'KeyP' || e.code === 'Escape') togglePause(false); else if (e.code === 'KeyM') toggleMute(); return; }
  if (e.code === settings.keys.action) interact();
  if (e.code === settings.keys.punch) punch();
  if (e.code === 'KeyR') crimeInteract();
  if (e.code === 'KeyG') toggleSiren();
  if (e.code === 'KeyH') honk();
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyJ') toggleMissionBox();
  if (e.code === 'KeyQ') cycleRadio();
  if (e.code === 'KeyC') { state.camMode = (state.camMode + 1) % 3; toast(['Cámara normal', 'Cámara cercana', 'Cámara lejana'][state.camMode]); }
  if (e.code === 'Tab') toggleBigmap();
  if (e.code === 'KeyP' || e.code === 'Escape') { if (state.bigmap) toggleBigmap(); else togglePause(); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
let dragging = false, lastPX = 0, lastPY = 0, downT = 0, downX = 0, downY = 0;
canvas.addEventListener('pointerdown', e => { dragging = true; lastPX = downX = e.clientX; lastPY = downY = e.clientY; downT = performance.now(); canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  camIdleT = 0;
  camYaw -= (e.clientX - lastPX) * 0.0052;
  camPitch = clamp(camPitch + (e.clientY - lastPY) * 0.004, -0.12, 1.15);
  lastPX = e.clientX; lastPY = e.clientY;
});
canvas.addEventListener('pointerup', e => {
  dragging = false;
  // Clic corto sin apenas mover = puñetazo; si arrastras, solo gira la cámara
  if (state.playing && !state.paused && performance.now() - downT < 260 &&
      Math.hypot(e.clientX - downX, e.clientY - downY) < 7) punch();
});
addEventListener('wheel', e => { camIdleT = 0; if (state.playing) camDist = clamp(camDist + Math.sign(e.deltaY) * 1.6, 5, 26); }, { passive: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
const touchVec = { x: 0, y: 0 };
const touchBtn = {};
const padVec = { x: 0, y: 0 }; // stick izquierdo del mando
const padBtn = {}; // botones del mando en formato touchBtn
{
  const joy = $('joystick'), knob = $('joystick-knob'), zone = $('joystick-zone');
  let joyId = null, joyCx = 0, joyCy = 0;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; };
  const moveJoy = e => {
    let dx = e.clientX - joyCx, dy = e.clientY - joyCy;
    const d = Math.hypot(dx, dy); if (d > 48) { dx *= 48 / d; dy *= 48 / d; }
    touchVec.x = dx / 48; touchVec.y = dy / 48; setKnob(dx, dy);
  };
  const startJoy = e => {
    // Joystick flotante: aparece donde pones el dedo (mitad izquierda)
    joyId = e.pointerId; joyCx = e.clientX; joyCy = e.clientY;
    joy.style.left = (e.clientX - 64) + 'px';
    joy.style.top = (e.clientY - 64) + 'px';
    joy.style.bottom = 'auto';
    try { (zone || joy).setPointerCapture(joyId); } catch (err) {}
    moveJoy(e);
  };
  const endJoy = e => { if (e.pointerId === joyId) { joyId = null; touchVec.x = touchVec.y = 0; setKnob(0, 0); } };
  if (zone) {
    zone.addEventListener('pointerdown', e => { e.preventDefault(); startJoy(e); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === joyId) moveJoy(e); });
    zone.addEventListener('pointerup', endJoy); zone.addEventListener('pointercancel', endJoy);
  }
  joy.addEventListener('pointerdown', e => { e.preventDefault(); startJoy(e); });
  document.querySelectorAll('#touch-buttons button').forEach(btn => {
    const name = btn.dataset.btn;
    btn.addEventListener('pointerdown', e => {
      e.preventDefault(); touchBtn[name] = true;
      if (name === 'action') interact();
      if (name === 'horn') honk();
      if (name === 'punch') punch();
    });
    const off = () => { touchBtn[name] = false; };
    btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off); btn.addEventListener('pointerleave', off);
  });
  if ('ontouchstart' in window) $('touch').classList.remove('hidden');
}
// --- Mando / gamepad --------------------------------------------------------
// Stick izquierdo: moverse/conducir · derecho: cámara · A/Cruz: Acción ·
// X/Cuadrado: puñetazo · B/Círculo: saltar/derrape · gatillo: correr/acelerar
// Select: mapa · Start: pausa. Con detección de flanco para acciones únicas.
const padPrev = {};
function pollGamepad(dt) {
  let gp = null;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) if (g && g.connected) { gp = g; break; }
  } catch (e) {}
  if (!gp) { padVec.x = padVec.y = 0; return; }
  const dead = v => Math.abs(v) < 0.16 ? 0 : v;
  padVec.x = dead(gp.axes[0] || 0); padVec.y = dead(gp.axes[1] || 0);
  const camX = dead(gp.axes[2] || 0), camY = dead(gp.axes[3] || 0);
  if (camX || camY) {
    camIdleT = 0;
    camYaw -= camX * dt * 2.6;
    camPitch = clamp(camPitch + camY * dt * 1.9, -0.12, 1.15);
  }
  const btn = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const edge = (name, i) => { const now = btn(i); const was = !!padPrev[name]; padPrev[name] = now; return now && !was; };
  padBtn.run = btn(7) || btn(5); // gatillo derecho / R1
  padBtn.brake = btn(6) || btn(1); // gatillo izquierdo / B
  padBtn.jump = btn(1);
  if (!state.playing) return;
  if (manolitoChoiceOpen) { // diálogo de permisos también con mando
    if (edge('action', 0)) manolitoConfirm();
    if (edge('pad-down', 13) || edge('pad-right', 15)) manolitoMove(1);
    if (edge('pad-up', 12) || edge('pad-left', 14)) manolitoMove(-1);
    if (edge('pad-back', 1)) { if (manolitoMode === 'ask') { manolitoMode = 'list'; manolitoAskKind = null; renderManolitoMenu(); } else closeManolitoMenu(); }
    return;
  }
  if (edge('action', 0)) {
    if (introActive() && intro.phase === 'choice') chooseIntro(intro.sel === 0);
    else interact();
  }
  if (edge('punch', 2)) punch();
  if (edge('horn', 3)) honk();
  if (edge('map', 8)) toggleBigmap();
  if (edge('pause', 9)) { if (state.bigmap) toggleBigmap(); else togglePause(); }
  if (edge('cam', 4)) { state.camMode = (state.camMode + 1) % 3; toast(['Cámara normal', 'Cámara cercana', 'Cámara lejana'][state.camMode]); }
  if (edge('mission', 12)) toggleMissionBox();
}
function inputVector() {
  let x = 0, y = 0;
  if (keys.KeyW || keys.ArrowUp) y -= 1;
  if (keys.KeyS || keys.ArrowDown) y += 1;
  if (keys.KeyA || keys.ArrowLeft) x -= 1;
  if (keys.KeyD || keys.ArrowRight) x += 1;
  x += touchVec.x + padVec.x; y += touchVec.y + padVec.y;
  const d = Math.hypot(x, y);
  if (d > 1) { x /= d; y /= d; }
  return { x, y, mag: Math.min(1, d) };
}
const running = () => keys.ShiftLeft || keys.ShiftRight || touchBtn.run || padBtn.run;
const braking = () => keys[settings.keys.jump] || touchBtn.brake || padBtn.brake;

// --- HUD --------------------------------------------------------------------
let toastT = 0;
function toast(msg, dur = 3.2) { const el = $('toast'); el.textContent = msg; el.classList.remove('hidden'); toastT = dur; }
// Diálogos de misión: NO se muestran solos. Quedan guardados y solo se ven
// al desplegar con 📜/J. Con { force:true } (conversación activa, p. ej.
// Mohamed) se muestran mientras dura y luego se esconden solos.
function showDialog(lines, opts = {}) {
  for (const [name, text] of lines) {
    state.lastDialog = [name, text];
    state.dialogQueue.push({ name, text, force: !!opts.force });
  }
}
function updateHUD() {
  $('money').textContent = state.money + ' €' + (state.loot > 0 ? ` (botín ${state.loot} €)` : '');
  $('health-fill').style.width = clamp(state.health, 0, 100) + '%';
  $('health-text').textContent = Math.round(state.health);
  $('stars').textContent = state.wanted > 0 ? '★'.repeat(state.wanted) + '☆'.repeat(5 - state.wanted) : '';
  const hh = Math.floor(state.time), mm = Math.floor((state.time - hh) * 60);
  $('clock').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  $('eyes').textContent = `👁 ${state.eyes.size}/${EYES.length}`;
  const m = MISSIONS[state.mission], step = currentStep();
  $('mission-box').classList.toggle('hidden', introActive() || !state.missionBoxOpen);
  if (m && step) {
    $('mission-title').textContent = m.title;
    let txt = step.text;
    if (step.collect) txt += ` (${state.collected}/${step.collect})`;
    if (step.calibrate) txt += ` (${state.collected}/${step.calibrate})`;
    const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
    txt += ` · ${Math.round(dist2d(px, pz, step.x, step.z))} m`;
    $('mission-text').textContent = txt;
    $('mission-timer').textContent = state.missionTimer >= 0 ? '⏱ Bonus de rapidez: ' + Math.ceil(state.missionTimer) + ' s (sin castigo si se acaba)' : '';
  } else {
    $('mission-title').textContent = 'Buñuel City libre 🥁';
    $('mission-text').textContent = state.job
      ? 'Turno en La Calandina: sigue el marcador amarillo con el palet.'
      : `Mundo libre: pesca en el embalse, toca el tambor en la plaza, busca los ojos de Buñuel 👁 (${state.eyes.size}/${EYES.length}), haz fotos, petanca, carreras tranquilas, turnos en La Calandina o un kebab en Alcañiz. Tú mandas.`;
    $('mission-timer').textContent = '';
  }
  if (state.inCar) {
    $('speed').classList.remove('hidden');
    $('speed').textContent = Math.round(Math.abs(state.inCar.speed) * 3.6) + ' km/h';
  } else $('speed').classList.add('hidden');
}
function toggleMute() { initAudio(); setMuted(!state.muted); syncPauseSound(); }
let objectiveToastT = 0;
function objectiveToast(msg = '📜 Nuevo objetivo · pulsa 📜 o J para verlo') {
  if (state.missionBoxOpen) return;
  const el = $('objective-toast');
  el.textContent = msg; el.classList.remove('hidden'); objectiveToastT = 3.6;
  const btn = $('btn-mission');
  btn.classList.remove('has-new'); void btn.offsetWidth; btn.classList.add('has-new');
}
function toggleMissionBox(force) {
  state.missionBoxOpen = force !== undefined ? force : !state.missionBoxOpen;
  $('btn-mission').classList.remove('has-new');
  if (state.missionBoxOpen) {
    $('objective-toast').classList.add('hidden');
    // Al desplegar se ve también el diálogo de misión guardado, al instante
    if (state.dialogQueue.length && state.dialogT <= 0) updateMissions(0);
    else if (state.lastDialog && state.dialogT <= 0) {
      const [name, text] = state.lastDialog;
      $('dialog-name').textContent = name;
      $('dialog-text').textContent = text;
      $('dialog').classList.remove('hidden');
      state.dialogT = clamp(3.2 + text.length * 0.045, 4, 9);
    }
  } else {
    $('dialog').classList.add('hidden'); // al esconder, fuera también el diálogo
    state.dialogT = 0; state.dialogForce = false;
  }
  updateHUD();
}
function fmtPlayTime(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}
function renderProgress() {
  const doneMissions = Math.min(state.mission, MISSIONS.length);
  $('progress-summary').innerHTML =
    `<div class="stat"><b>${doneMissions}/${MISSIONS.length}</b>misiones</div>` +
    `<div class="stat"><b>👁 ${state.eyes.size}/${EYES.length}</b>ojos de Buñuel</div>` +
    `<div class="stat"><b>${state.money} €</b>dinero${state.loot ? ` (botín ${state.loot} €)` : ''}</div>` +
    `<div class="stat"><b>${fmtPlayTime(state.playTime)}</b>tiempo jugado</div>`;
  $('progress-missions').innerHTML = MISSIONS.map((m, i) => {
    const cls = i < state.mission ? 'done' : i === state.mission ? 'current' : 'pending';
    const st = i < state.mission ? '✅' : i === state.mission ? `▶ paso ${state.step + 1}/${m.steps.length}` : '·';
    return `<div class="row ${cls}"><span>${m.title}</span><span class="st">${st}</span></div>`;
  }).join('') + (state.mission >= MISSIONS.length ? '<div class="row done"><span>🥁 Historia completada: mundo libre</span><span class="st">✅</span></div>' : '');
  const byZone = {};
  for (const e of EYES) { byZone[e.zone] = byZone[e.zone] || [0, 0]; byZone[e.zone][1]++; if (state.eyes.has(e.id)) byZone[e.zone][0]++; }
  $('progress-eyes').innerHTML = Object.entries(byZone).map(([zone, [got, total]]) =>
    `<div class="row ${got === total ? 'done' : ''}"><span>${zone}</span><span class="st">👁 ${got}/${total}${got === total ? ' ✅' : ''}</span></div>`).join('');
  $('progress-activities').innerHTML =
    `<div class="row"><span>📸 Miradores fotografiados</span><span class="st">${state.photos.size}/${PHOTO_SPOTS.length}</span></div>` +
    `<div class="row"><span>🎣 Peces pescados</span><span class="st">${state.fishCaught}</span></div>` +
    `<div class="row"><span>🥁 Redobles en la plaza</span><span class="st">${state.drumPlays}</span></div>` +
    `<div class="row"><span>🎯 Petancas ganadas</span><span class="st">${state.petancaWins}</span></div>` +
    `<div class="row"><span>🏁 Carreras tranquilas</span><span class="st">${state.racesDone}</span></div>` +
    `<div class="row"><span>⛏️ Visitas al Museo Minero de Andorra</span><span class="st">${state.museumVisits}</span></div>` +
    `<div class="row"><span>🎬 Cine del Centro Buñuel</span><span class="st">${state.cinemaSeen ? '✅ vista' : '·'}</span></div>` +
    `<div class="row"><span>🔬 Cristales hechos con El Cristalero</span><span class="st">${state.crystalsMade}</span></div>`;
}
function renderDiary() {
  const el = $('diary-content'); if (!el) return;
  const eyesLeft = EYES.length - state.eyes.size;
  const photosLeft = PHOTO_SPOTS.length - state.photos.size;
  const placesTotal = POIS.length;
  const placesSeen = POIS.filter(p => state.discovered.has(p.name)).length;
  const row = (icon, txt, st, done = false) =>
    `<div class="row ${done ? 'done' : ''}"><span>${icon} ${txt}</span><span class="st">${st}</span></div>`;
  el.innerHTML =
    row('👁', eyesLeft ? `Quedan ${eyesLeft} ojos de Buñuel — busca en miradores, tejados bajos, kebabs y la TORBA` : 'Todos los ojos de Buñuel encontrados', `${state.eyes.size}/${EYES.length}`, !eyesLeft) +
    row('📸', photosLeft ? `Quedan ${photosLeft} miradores por fotografiar — sigue los carteles 📸` : 'Todos los miradores fotografiados', `${state.photos.size}/${PHOTO_SPOTS.length}`, !photosLeft) +
    row('📍', placesSeen < placesTotal ? `Lugares descubiertos paseando — acércate a los carteles del pueblo` : 'Todos los lugares descubiertos', `${placesSeen}/${placesTotal}`, placesSeen >= placesTotal) +
    row('🎬', state.cinemaSeen ? 'Escena surrealista vista en el Centro Buñuel' : 'Entra en el Centro Buñuel y siéntate a ver la escena', state.cinemaSeen ? '✅' : '·', state.cinemaSeen) +
    row('⛏️', state.museumVisits ? 'Museo Minero de Andorra visitado' : 'Haz la visita guiada del Museo Minero de Andorra', state.museumVisits ? '✅' : '·', !!state.museumVisits) +
    row('🔬', state.crystalsMade ? `Cristales de laboratorio hechos: ${state.crystalsMade}` : 'Ayuda a El Cristalero en el laboratorio de La Calandina (permiso de Don Manolito)', state.crystalsMade ? '💎' : '·', !!state.crystalsMade) +
    row('🎣', `Peces pescados en el embalse${state.fishCaught ? '' : ' — prueba en la orilla o desde la barca'}`, state.fishCaught, state.fishCaught > 0) +
    row('🥁', `Redobles en la Plaza de España${state.drumPlays ? '' : ' — toca el tambor junto a la iglesia'}`, state.drumPlays, state.drumPlays > 0) +
    row('🎯', `Petancas ganadas en la Plaza de la Hoya`, state.petancaWins, state.petancaWins > 0) +
    row('🏁', `Carreras tranquilas completadas`, state.racesDone, state.racesDone > 0) +
    row('📌', state.pin ? `Pin puesto: ${state.pin.name} — sigue la flecha morada del minimapa` : 'Pon un pin en el mapa (📌) y el minimapa te guía', state.pin ? 'activo' : '·', !!state.pin);
}
function showPauseSection(which) {
  // La info que antes iba en la pantalla inicial vive aquí, por secciones.
  for (const sec of ['menu', 'controls', 'world', 'progress', 'sound', 'quality', 'diary', 'settings'])
    $('pause-' + sec).classList.toggle('hidden', which !== sec);
  if (which === 'progress') renderProgress();
  if (which === 'diary') renderDiary();
  if (which === 'settings') syncSettingsUI();
  if (which === 'sound') syncPauseSound();
  if (which === 'quality') applyQuality();
}
function applyQuality() {
  const q = quality, P = qualityPreset();
  particleBudget = P.particles * (settings.battery ? 0.45 : 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, P.pixelRatio));
  if (sun.shadow.mapSize.x !== P.shadow) {
    sun.shadow.mapSize.set(P.shadow, P.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  const sd = P.shadowDist;
  sun.shadow.camera.left = -sd; sun.shadow.camera.right = sd;
  sun.shadow.camera.top = sd; sun.shadow.camera.bottom = -sd;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.radius = q === 'baja' ? 2 : q === 'ultra' ? 6 : 4;
  clouds.forEach((c, i) => { c.visible = i < P.clouds; });
  if (grassState.mesh) {
    grassState.mesh.count = Math.min(grassState.total, P.grass);
    grassState.mesh.visible = P.grass > 0;
  }
  envState.intensity = P.env;
  // Reflejos de entorno y clearcoat según nivel (materiales ya creados)
  scene.traverse(o => {
    const m = o.material;
    if (m && 'envMapIntensity' in m && m !== MAT.water && m !== MAT.glass && m !== MAT.window)
      m.envMapIntensity = P.env;
  });
  for (const pm of paintMats) { pm.clearcoat = P.clearcoat; pm.envMapIntensity = 0.35 + P.env; }
  MAT.water.envMapIntensity = 0.4 + P.env * 1.1;
  MAT.glass.envMapIntensity = 0.4 + P.env * 1.2;
  MAT.window.envMapIntensity = 0.3 + P.env;
  const maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy
    ? renderer.capabilities.getMaxAnisotropy() : 4;
  for (const t of Object.values(TEX)) if (t && 'anisotropy' in t) t.anisotropy = Math.min(maxAniso, q === 'ultra' ? 16 : q === 'alta' ? 8 : 4);
  updateFxOverlay(0);
  const b = $('btn-quality');
  if (b) b.textContent = '🎨 Gráficos: ' + P.label;
  const d = $('quality-desc');
  if (d) d.textContent = `${P.label}: ${P.desc}. Resolución ×${P.pixelRatio}, sombras ${P.shadow}px a ${P.shadowDist} m, ` +
    `partículas ${Math.round(P.particles * 100)} %, reflejos ${Math.round(P.env * 100)} %, hierba ${P.grass} matas` +
    `${P.fx ? ', efectos de cámara' : ''}. Ultra solo si la eliges tú; si el FPS cae, baja sola un escalón.`;
  try { localStorage.setItem(QUALITY_KEY, q); } catch (e) {}
}
// Viñeta + color cinematográfico + desenfoque de velocidad simulado:
// overlay CSS (sin postproceso pesado); solo Alta/Ultra y si no está desactivado.
let fxSpeed = 0;
function updateFxOverlay(speedFrac = fxSpeed) {
  fxSpeed = speedFrac;
  const el = $('vignette'); if (!el) return;
  const on = settings.fx && qualityPreset().fx && !settings.reduceMotion;
  const dialogBoost = state.missionBoxOpen || introActive() ? 0.12 : 0; // «profundidad de campo» simulada en diálogos
  const v = on ? 0.34 + clamp(speedFrac, 0, 1) * 0.3 + dialogBoost : 0.16;
  el.style.background =
    `radial-gradient(ellipse at center, transparent ${Math.round(68 - v * 26)}%, rgba(10,8,18,${v.toFixed(2)}) 100%)` +
    (on ? ', linear-gradient(rgba(255,176,92,0.05), rgba(38,52,96,0.07))' : '');
  el.style.filter = on && speedFrac > 0.72 ? 'blur(0.6px)' : '';
}
function cycleQuality() {
  quality = QUALITY_LEVELS[(QUALITY_LEVELS.indexOf(quality) + 1) % QUALITY_LEVELS.length];
  applyQuality();
  toast('🎨 Calidad gráfica: ' + qualityPreset().label + ' — ' + qualityPreset().desc, 2.6);
}
function syncPauseSound() {
  const b = $('btn-pause-sound');
  if (b) b.textContent = state.muted ? '🔇 Sonido: silenciado' : '🔊 Sonido: activado';
}
function togglePause(force) {
  if (introActive() && force === undefined) return;
  state.paused = force !== undefined ? force : !state.paused;
  $('pause-screen').classList.toggle('hidden', !state.paused);
  if (state.paused) { showPauseSection('menu'); syncPauseSound(); applyQuality(); resetRestartBtn(); }
}
function teleportBlockedReason() {
  if (!state.playing) return 'Empieza la partida para usar el mapa.';
  if (introActive()) return 'Ahora no: Mohamed está esperando tu respuesta…';
  if (state.paused) return 'Cierra la pausa para abrir el mapa.';
  if (state.dialogForce && state.dialogT > 0) return 'Espera a que termine la conversación para teletransportarte.';
  return '';
}
function toggleBigmap() {
  if (!state.bigmap) {
    const blocked = teleportBlockedReason();
    if (blocked) { toast('🗺 ' + blocked); return false; }
  }
  state.bigmap = !state.bigmap;
  $('bigmap-screen').classList.toggle('hidden', !state.bigmap);
  if (state.bigmap) { updateBigmapDestUI(); drawBigmap(); }
  return true;
}
$('btn-mute').onclick = toggleMute;
setMuted(state.muted); // refleja el estado guardado en el botón 🔊/🔇
$('btn-pause').onclick = () => togglePause();
$('btn-mission').onclick = () => toggleMissionBox();
$('btn-radio').onclick = () => cycleRadio();
$('btn-progress').onclick = () => showPauseSection('progress');
$('btn-controls').onclick = () => showPauseSection('controls');
$('btn-world').onclick = () => showPauseSection('world');
$('btn-sound').onclick = () => showPauseSection('sound');
$('btn-quality-menu').onclick = () => showPauseSection('quality');
$('btn-progress-back').onclick = () => showPauseSection('menu');
$('btn-controls-back').onclick = () => showPauseSection('menu');
$('btn-world-back').onclick = () => showPauseSection('menu');
$('btn-sound-back').onclick = () => showPauseSection('menu');
$('btn-quality-back').onclick = () => showPauseSection('menu');
$('btn-diary').onclick = () => showPauseSection('diary');
$('btn-settings').onclick = () => showPauseSection('settings');
$('btn-diary-back').onclick = () => showPauseSection('menu');
$('btn-settings-back').onclick = () => showPauseSection('menu');
{
  const flip = (key, msg) => () => { settings[key] = !settings[key]; saveSettings(); applySettings(); toast(msg(settings[key]), 2); };
  $('btn-set-autocam').onclick = flip('autoCam', v => '🎥 Cámara automática: ' + (v ? 'sí' : 'no'));
  $('btn-set-vibrate').onclick = flip('vibrate', v => '📳 Vibración: ' + (v ? 'sí' : 'no'));
  $('btn-set-contrast').onclick = flip('contrast', v => '◐ Contraste HUD: ' + (v ? 'alto' : 'normal'));
  $('btn-set-motion').onclick = flip('reduceMotion', v => '🌀 Reducir movimiento: ' + (v ? 'sí' : 'no'));
  $('btn-set-battery').onclick = flip('battery', v => '🔋 Ahorro de batería: ' + (v ? 'sí (30 fps, menos partículas)' : 'no'));
  const fxBtn = $('btn-set-fx'); if (fxBtn) fxBtn.onclick = () => { settings.fx = !settings.fx; saveSettings(); applySettings(); updateFxOverlay(); toast('🎬 Efectos de cámara: ' + (settings.fx ? 'sí (Alta/Ultra)' : 'no'), 2); };
  const fpsBtn = $('btn-set-fps'); if (fpsBtn) fpsBtn.onclick = () => { settings.fpsMeter = !settings.fpsMeter; saveSettings(); applySettings(); syncFpsMeter(); toast('📈 Medidor FPS: ' + (settings.fpsMeter ? 'sí' : 'no'), 2); };
  const cycle = (key, vals, msg) => () => {
    const i = vals.indexOf(settings[key]);
    settings[key] = vals[(i + 1) % vals.length];
    saveSettings(); applySettings(); toast(msg(settings[key]), 2);
  };
  $('btn-set-hud').onclick = cycle('hudScale', [1, 1.25, 0.85], v => '🔎 Texto HUD: ' + (v > 1 ? 'grande' : v < 1 ? 'pequeño' : 'normal'));
  $('btn-set-touch').onclick = cycle('touchScale', [1, 1.25, 0.85], v => '👆 Botones táctiles: ' + (v > 1 ? 'grandes' : v < 1 ? 'pequeños' : 'normales'));
  for (const [id, key] of [['btn-key-action', 'action'], ['btn-key-punch', 'punch'], ['btn-key-jump', 'jump']])
    $(id).onclick = () => { rebindingKey = key; $(id).textContent = 'Pulsa la tecla nueva… (Esc cancela)'; };
}
$('btn-pause-sound').onclick = () => toggleMute();
$('btn-quality').onclick = () => cycleQuality();
$('btn-map').onclick = toggleBigmap;
$('btn-camera').onclick = () => { state.camMode = (state.camMode + 1) % 3; };
$('btn-resume').onclick = () => togglePause(false);
// Tocar el fondo del mapa lo cierra; tocar el mapa en sí marca destino
$('bigmap-screen').onclick = e => { if (e.target === $('bigmap-screen')) toggleBigmap(); };
let restartArmed = false;
function resetRestartBtn() {
  restartArmed = false;
  const b = $('btn-restart');
  b.textContent = '↺ Reiniciar historia'; b.classList.remove('confirm');
}
$('btn-restart').onclick = () => {
  if (!restartArmed) { // confirmación en dos toques, sin ventanas del navegador
    restartArmed = true;
    const b = $('btn-restart');
    b.textContent = '⚠ ¿Seguro? Se borra el progreso (misiones y ojos). Toca otra vez';
    b.classList.add('confirm');
    return;
  }
  localStorage.removeItem(SAVE_KEY);
  togglePause(false);
  startIntro(); // de cero otra vez… Mohamed incluido
  toast('Historia reiniciada. ¡A por Buñuel!');
};

// --- Misiones e interacción -------------------------------------------------
function startMission(idx) {
  state.mission = idx; state.step = 0; state.collected = 0;
  const m = MISSIONS[idx];
  if (!m) { marker.visible = false; clearPickups(); save(); return; }
  showDialog(m.intro);
  beginStep();
  objectiveToast('📜 Nueva misión (secundaria, sin prisas): ' + m.title + ' · pulsa 📜 o J');
  if (state.missionBoxOpen) toast('Nueva misión: ' + m.title, 4);
}
function beginStep() {
  const step = currentStep();
  if (step && state.playing && !introActive()) objectiveToast();
  state.collected = 0;
  state.missionTimer = step && step.timer ? step.timer : -1;
  setupStepPickups(step);
  if (step) {
    marker.visible = true;
    marker.position.set(step.x, groundHeight(step.x, step.z), step.z);
  } else marker.visible = false;
  save();
}
function completeStep() {
  const m = MISSIONS[state.mission], step = currentStep();
  if (step && step.timer && state.missionTimer > 0) { // bonus por rapidez, nunca castigo
    state.money += 20; toast('⏱ Bonus de rapidez: +20 €', 2.6);
  }
  state.missionTimer = -1;
  if (step && step.dialog) showDialog(step.dialog);
  state.step++;
  if (state.step >= m.steps.length) {
    if (state.mission === 9) clearPermits(); // turno de misión terminado
    state.money += m.reward;
    sfx.mission(); vibrate([25, 50, 25, 50, 60]);
    toast(`✅ Misión completada: ${m.title} · +${m.reward} €`, 4.5);
    spawnParticles(playerState.x, 3, playerState.z, 0xffd166, 26, 5, 1.6, -4);
    spawnParticles(playerState.x, 3, playerState.z, 0xb23a48, 18, 4, 1.6, -4);
    if (state.mission === 2) for (let i = 0; i < 8; i++) setTimeout(() => sfx.drum(), i * 260);
    startMission(state.mission + 1);
  } else {
    sfx.pickup();
    beginStep();
  }
  updateHUD();
}
// Recoger un objeto de misión (al pasar por encima o con el botón de Acción)
function collectMissionPickup(i) {
  const step = currentStep(), p = activePickups[i];
  if (!step || !p) return false;
  pickupGroup.remove(p.obj); activePickups.splice(i, 1);
  spawnParticles(p.x, 2, p.z, 0xffd166, 12, 3, 0.9);
  if (step.collect) {
    state.collected++; sfx.pickup();
    const what = step.pickup === 'olive' ? '🫒 Caja de olivas'
      : step.pickup === 'peachbox' ? '🍑 Caja de melocotones' : '🍑 Melocotón';
    toast(`${what} ${state.collected}/${step.collect}`);
    if (state.collected >= step.collect) completeStep();
  } else completeStep();
  return true;
}
function updateMissions(dt) {
  const step = currentStep();
  // Solo se muestra el diálogo si el jugador lo desplegó (📜/J) o si es una
  // conversación activa forzada (Mohamed). Si no, espera guardado, invisible.
  if (state.dialogQueue.length && state.dialogT <= 0 &&
      (state.missionBoxOpen || state.dialogQueue[0].force)) {
    const d = state.dialogQueue.shift();
    state.dialogForce = d.force;
    $('dialog-name').textContent = d.name;
    $('dialog-text').textContent = d.text;
    $('dialog').classList.remove('hidden');
    state.dialogT = clamp(3.2 + d.text.length * 0.045, 4, 9);
  }
  if (state.dialogT > 0) {
    state.dialogT -= dt;
    if (state.dialogT <= 0) {
      state.dialogForce = false;
      if (!state.dialogQueue.length || !(state.missionBoxOpen || state.dialogQueue[0].force))
        $('dialog').classList.add('hidden');
    }
  }
  if (!step) return;
  if (state.missionTimer >= 0) {
    state.missionTimer -= dt;
    if (state.missionTimer <= 0) {
      state.missionTimer = -1; // solo se pierde el bonus: el paso sigue, sin prisas
      toast('⏱ Bonus de rapidez agotado. Sigue a tu ritmo, sin penalización.', 3.4);
    }
  }
  const px = state.inCar ? state.inCar.x : playerState.x;
  const pz = state.inCar ? state.inCar.z : playerState.z;
  for (let i = activePickups.length - 1; i >= 0; i--) {
    const p = activePickups[i];
    p.obj.rotation.y += dt * 2.2;
    p.obj.position.y = groundHeight(p.x, p.z) + 1.55 + Math.sin(performance.now() * 0.003 + i) * 0.22;
    if (dist2d(px, pz, p.x, p.z) < 3.4) { collectMissionPickup(i); return; }
  }
  // Misión 10 dentro de La Calandina: sin permiso de Don Manolito no avanza
  const stepPermitKind = state.mission === 9 ? missionPermitKind(state.step) : null;
  if (stepPermitKind && !hasPermit(stepPermitKind)) {
    if (inCalandina(px, pz, 4) && dist2d(px, pz, step.x, step.z) < step.r + 6)
      denyCalandinaActivity('seguir con el turno de la misión', null, stepPermitKind);
    return;
  }
  if (!step.pickup && !step.calibrate && dist2d(px, pz, step.x, step.z) < step.r) completeStep();
}
// Puntuación de objetivo: cerca y delante de la mirada gana a cerca y detrás
function facingScore(x, z) {
  const dx = x - playerState.x, dz = z - playerState.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.01) return 0;
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw); // hacia dónde mira la cámara
  const dot = (dx * fx + dz * fz) / d;
  return d - dot * 2.6;
}
function nearestCar(maxD = 5.6) {
  let best = null, bd = 1e9;
  for (const c of cars) {
    if (policeCars.includes(c) && !c.active) continue;
    const d = dist2d(playerState.x, playerState.z, c.x, c.z);
    if (d >= maxD) continue;
    const score = facingScore(c.x, c.z);
    if (score < bd) { bd = score; best = c; }
  }
  return best;
}
// --- Botón único de Acción/Interactuar (E en teclado, botón grande en móvil)
// Todas las interacciones genéricas pasan por aquí, con prompt contextual que
// dice qué va a pasar. Prioridad de contexto (de mayor a menor):
//   1. misión (calibradora, recoger objeto de misión, turno de La Calandina)
//   2. coche (entrar / robar, también ocupado o patrulla)
//   3. robo (atraco en el lateral de la tienda, carterismo SOLO por detrás)
//   4. servicios y recoger (tienda, repartos, melocotón libre, hablar)
// Así ningún delito se activa por accidente al pasar: el atraco exige estar
// en el lateral de la tienda y el carterismo, colocarse a la espalda.
// Separadas quedan solo: puñetazo (F/👊), saltar/derrapar, claxon y sirena.
const isBehindPed = p => Math.cos(Math.atan2(playerState.x - p.x, playerState.z - p.z) - p.heading) < -0.35;
// Dürüm en la mano tras comprar en un kebab de Alcañiz (unos segundos)
const playerKebab = new THREE.Group();
{
  const wrap = cyl(0.13, 0.17, 0.62, mat(0xe8c98a, 0.7), 0, 0, 0, 10);
  wrap.rotation.x = 0.7; playerKebab.add(wrap);
  const filling = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(0x7dba4a, 0.8));
  filling.position.set(0, 0.28, 0.12); playerKebab.add(filling);
  playerKebab.position.set(0, -0.72, 0.22);
  playerKebab.visible = false;
  player.armR.add(playerKebab);
}
let playerKebabT = 0;
function buyKebab(kebab) {
  const owner = kebab.owner;
  if (state.money < kebab.price) {
    if (owner) shout(owner, '¡Sin dinero no hay kebab, amigo!', 2.4);
    sfx.shout();
    toast(`🥙 ${kebab.name}: el kebab cuesta ${kebab.price} € y llevas ${state.money} €. A recoger melocotones…`, 3.6);
    return false;
  }
  state.money -= kebab.price;
  const healed = Math.min(45, 100 - state.health);
  state.health = Math.min(100, state.health + 45);
  playerKebab.visible = true; playerKebabT = 4;
  sfx.money(); setTimeout(() => sfx.pickup(), 220);
  spawnParticles(playerState.x, 2, playerState.z, 0xe8c98a, 12, 2.2, 0.9);
  if (owner) shout(owner, pick(['¡Buen provecho, amigo!', '¡Con salsa blanca!', '¡El mejor de Alcañiz!']), 2.4);
  toast(`🥙 Te comes un kebab de ${kebab.name} (-${kebab.price} €). ${healed > 0 ? `+${Math.round(healed)} de salud. ` : ''}¡De categoría!`, 3.8);
  updateHUD();
  return true;
}
function calibratePress() {
  const step = currentStep();
  if (!step || !step.calibrate || state.calibCd > 0) return;
  if (!hasPermit('calibrate')) { denyCalandinaActivity('calibrar melocotones', null, 'calibrate'); return; }
  state.calibCd = 0.55;
  const phase = (performance.now() / 1500) % 1;
  if (phase > 0.34 && phase < 0.76) {
    state.collected++;
    sfx.pickup();
    spawnParticles(CALANDINA.line.x, 2.8, CALANDINA.line.z - 12, 0x51d88a, 12, 2.6, 0.8);
    const calibre = ['18-20', '21-23', '24-26', '27+', '24-26'][state.collected - 1] || '24-26';
    toast(`🍑 Calibre ${calibre} perfecto (${state.collected}/${step.calibrate})`, 2.2);
    if (state.collected >= step.calibrate) completeStep(); else updateHUD();
  } else {
    sfx.whoosh();
    toast('🍑 Fuera de la zona verde… espera a que el melocotón la cruce.', 2.2);
  }
}
function contextAction() {
  if (state.inCar) return state.inCar.boat
    ? { label: 'Desembarcar / bajar de la barca 🛶 (F: pescar desde la barca)', run: () => exitCar() }
    : { label: 'Salir del coche', run: () => exitCar() };
  const px = playerState.x, pz = playerState.z, step = currentStep();
  // 0 · Don Manolito y la TORBA mandan en La Calandina
  if (dist2d(px, pz, CALANDINA.manolito.x, CALANDINA.manolito.z) < 7.5) // prompt ya desde el spawnpoint de la puerta
    return { x: CALANDINA.manolito.x, z: CALANDINA.manolito.z, label: 'Hablar con Don Manolito 👓 · pedir permisos, encargado supremo', run: askManolito };
  if (dist2d(px, pz, CALANDINA.torba.ix, CALANDINA.torba.iz) < 5.5)
    return { x: CALANDINA.torba.ix, z: CALANDINA.torba.iz, label: hasPermit('torba') ? 'Echar una caja de melocotones a la TORBA 🍑' : 'La TORBA 🍑 (🔒 pide permiso a Don Manolito)', run: useTorba };
  if (cristalero && dist2d(px, pz, cristalero.x, cristalero.z) < 6.2)
    return { x: cristalero.x, z: cristalero.z,
      label: labMixStage ? '🧪 Seguir mezclando con El Cristalero (en el burbujeo fuerte)'
        : hasPermit('lab') ? 'Ayudar a El Cristalero a hacer un cristal 🔬'
        : 'Laboratorio 🔬 (🔒 pide permiso a Don Manolito para trabajar)',
      run: () => (hasPermit('lab') || labMixStage) ? helpCrystal() : denyCalandinaActivity('trabajar en el laboratorio', '¡El laboratorio no se toca sin permiso!', 'lab') };
  if (donSindrome && dist2d(px, pz, donSindrome.x, donSindrome.z) < 4.4)
    return { x: donSindrome.x, z: donSindrome.z, label: 'Escuchar la pregunta de Don Síndrome 🤔', run: talkSindrome };
  if (donJuanito && dist2d(px, pz, donJuanito.x, donJuanito.z) < 5)
    return { x: donJuanito.x, z: donJuanito.z, label: 'Hablar con Don Juanito 🦸 · encargado del melocotón', run: talkJuanito };
  if (dist2d(px, pz, CALANDINA.vulca.ix, CALANDINA.vulca.iz) < 5.5)
    return { x: CALANDINA.vulca.ix, z: CALANDINA.vulca.iz, label: hasPermit('vulca') ? 'Volcar una caja con la VULCAPALOTS 🍑' : 'La VULCAPALOTS 🍑 (🔒 pide permiso a Don Manolito)', run: useVulca };
  for (const f of forklifts)
    if (f.driver && dist2d(px, pz, f.x, f.z) < 6)
      return { x: f.x, z: f.z, label: `Hablar con ${f.driverName} 🚜 · carretillero`, run: () => talkForkliftDriver(f) };
  // 1 · Misión y trabajo
  if (step && step.calibrate && dist2d(px, pz, CALANDINA.line.x, CALANDINA.line.z) < 11)
    return hasPermit('calibrate')
      ? { label: `Calibrar melocotón en la zona verde (${state.collected}/${step.calibrate})`, run: calibratePress }
      : { label: 'Calibrar melocotones (🔒 pide permiso a Don Manolito 👓)', run: () => denyCalandinaActivity('calibrar melocotones', null, 'calibrate') };
  {
    let bi = -1, bs = 1e9;
    for (let i = 0; i < activePickups.length; i++) {
      const p = activePickups[i];
      if (dist2d(px, pz, p.x, p.z) >= 5) continue;
      const score = facingScore(p.x, p.z);
      if (score < bs) { bs = score; bi = i; }
    }
    if (bi >= 0) {
      const p = activePickups[bi];
      const what = step && step.pickup === 'peachbox' ? 'Recoger caja de melocotones'
        : step && step.pickup === 'olive' ? 'Recoger caja de olivas'
        : step && step.pickup === 'peach' ? 'Recoger melocotón' : 'Recoger objeto de misión';
      return { x: p.x, z: p.z, label: what, run: () => collectMissionPickup(bi) };
    }
  }
  if (!step && dist2d(px, pz, CALANDINA.office.x, CALANDINA.office.z + 12) < 13)
    return { label: state.job ? 'Turno en marcha: sigue el marcador'
      : hasPermit('job') ? 'Hablar con el encargado · turno en La Calandina (+60 €)'
      : 'Turno en La Calandina (🔒 pide permiso a Don Manolito 👓)', run: startCalandinaJob };
  // 1b · Kebab de Alcañiz: en el mostrador se compra con el mismo botón
  for (const kebab of kebabs)
    if (dist2d(px, pz, kebab.counter.x, kebab.counter.z) < 4.4)
      return { label: `Comprar kebab en ${kebab.name} (${kebab.price} €, +salud)`, run: () => buyKebab(kebab) };
  if (dist2d(px, pz, ANDORRA.museum.door.x, ANDORRA.museum.door.z) < 6)
    return { label: state.museumVisits ? 'Visita guiada al Museo Minero MWINAS ⛏️' : 'Visita guiada al Museo Minero MWINAS ⛏️ (primera vez: +40 €)', run: visitMuseum };
  // 1b2 · Interiores: cine, bar y casa del jugador
  if (dist2d(px, pz, -84, -20) < 7.5 && interiorAt(px, pz, 1)?.name === 'cbc')
    return { label: state.cinemaSeen ? 'Sentarse a ver la escena surrealista 🎬' : 'Sentarse a ver la escena surrealista 🎬 (primera vez: +30 €)', run: watchCinema };
  if (dist2d(px, pz, -24, 40.2) < 4.6 && interiorAt(px, pz, 1)?.name === 'bar')
    return { label: 'Pedir café y bocadillo en la barra ☕ (4 €, +salud)', run: buyCoffee };
  if (dist2d(px, pz, PLAYER_HOUSE.cx - 6.2, PLAYER_HOUSE.cz - 4.2) < 5 && interiorAt(px, pz, 1)?.name === 'casa-jugador')
    return { label: 'Dormir en tu cama 🛏 (guardar partida y amanecer)', run: sleepAtHome };
  if (boat && dist2d(px, pz, boat.x, boat.z) < 6.5)
    return { label: 'Coger la barca de remos 🛶', run: () => enterCar(boat) };
  // 1c · Actividades tranquilas de mundo libre
  if (fishing.phase !== 'idle')
    return { label: fishing.phase === 'bite' ? '🎣 ¡Tira de la caña!' : '🎣 Esperando a que pique…', run: fishingPress };
  for (const spot of FISH_SPOTS)
    if (dist2d(px, pz, spot.x, spot.z) < 7)
      return { label: `Pescar en la ${spot.name} 🎣`, run: () => { fishing.spot = spot; fishingPress(); } };
  if (dist2d(px, pz, DRUM_SPOT.x, DRUM_SPOT.z) < 4.6)
    return { label: 'Tocar el tambor en la plaza 🥁', run: playDrum };
  for (const spot of PHOTO_SPOTS)
    if (dist2d(px, pz, spot.x, spot.z) < 4.6)
      return { label: `Hacer foto: ${spot.name} 📸${state.photos.has(spot.id) ? '' : ' (+25 €)'}`, run: () => takePhoto(spot) };
  if (dist2d(px, pz, PETANCA.x, PETANCA.z) < 7)
    return { label: 'Jugar a la petanca con los abuelos 🎯', run: playPetanca };
  if (dist2d(px, pz, RACE.start.x, RACE.start.z) < 5.5)
    return RACE.idx >= 0
      ? { label: 'Cancelar la carrera tranquila 🏁', run: () => { RACE.idx = -1; raceMarker.visible = false; toast('🏁 Carrera cancelada. A pasear.'); } }
      : { label: 'Carrera tranquila por el pueblo 🏁 (sin prisas)', run: startRace };
  // 2 · Coche
  const car = nearestCar();
  if (car) return {
    x: car.x, z: car.z,
    label: car.police && !car.owned ? 'Robar coche patrulla (2 ★)'
      : car.bike && car.driver ? 'Robar la moto (con conductor)'
      : car.bike ? (car.moto ? 'Coger la moto' : 'Coger la bici 🚲')
      : car.isBus ? 'Coger el autobús 🚌 (no es tuyo…)'
      : car.driver ? 'Robar coche con conductor'
      : car.owned ? 'Conducir' : 'Coger coche (no es tuyo…)',
    run: () => enterCar(car),
  };
  // 3 · Robo (solo en su contexto exacto, nunca por accidente)
  if (dist2d(px, pz, 27.5, 31) < 5.5)
    return { x: 27.5, z: 31, label: 'Atracar la tienda (2 ★)', run: () => crimeInteract('shop') };
  let victim = null, vd = 1e9;
  for (const p of peds) {
    if (p.fallen > 0 || p.robbedCd > 0 || p.isKid || p.isManolito || p.isBoss || p.isCristalero || p.isSindrome || p.isJuanito || !isBehindPed(p)) continue;
    const d = dist2d(p.x, p.z, px, pz);
    if (d < 2.7 && facingScore(p.x, p.z) < vd) { vd = facingScore(p.x, p.z); victim = p; }
  }
  if (victim) return { x: victim.x, z: victim.z, label: victim.isGuard ? 'Carterismo a un guardia (muy mala idea)' : 'Carterismo por la espalda', run: () => crimeInteract('pickpocket') };
  // 4 · Servicios, recoger y hablar
  if (dist2d(px, pz, 15, 26) < 8) return {
    label: state.health < 100 ? 'Tienda: recuperar salud (10 €)' : 'Tienda del pueblo',
    run: () => {
      if (state.money >= 10 && state.health < 100) { state.money -= 10; state.health = 100; sfx.money(); toast('🛒 Salud recuperada en la tienda (-10 €)'); updateHUD(); }
      else toast(state.health >= 100 ? 'Estás en plena forma. (El atraco, por el lateral…)' : 'Necesitas 10 € para comprar.');
    },
  };
  if (!step && dist2d(px, pz, -150, 150) < 13)
    return { label: 'Almazara: reparto de aceite (+40 €)', run: () => { state.money += 40; sfx.money(); toast('🫒 Reparto de aceite entregado desde la almazara: +40 €'); updateHUD(); } };
  if (!step && dist2d(px, pz, 150, 108) < 13)
    return { label: 'Cooperativa: reparto de melocotones (+35 €)', run: () => { state.money += 35; sfx.money(); toast('📦 Reparto entregado en la cooperativa: +35 €'); updateHUD(); } };
  for (const p of freePeaches) if (p.active && dist2d(px, pz, p.x, p.z) < 4)
    return { label: 'Recoger melocotón (+4 €)', run: () => {
      p.active = false; p.obj.visible = false; p.respawn = 45;
      state.money += 4; sfx.money(); toast('🍑 Melocotón recogido: +4 €', 1.8); updateHUD();
    } };
  let talker = null, td = 1e9;
  for (const p of peds) {
    if (p.fallen > 0 || p.isKid) continue;
    const d = dist2d(p.x, p.z, px, pz);
    if (d < 3 && facingScore(p.x, p.z) < td) { td = facingScore(p.x, p.z); talker = p; }
  }
  if (talker) return {
    x: talker.x, z: talker.z,
    label: talker.isJuanito ? 'Hablar con Don Juanito 🦸' : talker.isCristalero ? 'Hablar con El Cristalero 🔬' : talker.isSindrome ? 'Escuchar a Don Síndrome 🤔' : talker.isManolito ? 'Hablar con Don Manolito 👓' : talker.isMohamed ? 'Hablar con Mohamed' : talker.isKebabOwner ? `Hablar con ${talker.kebab.ownerName} (${talker.kebab.name})` : talker.isBoss ? 'Hablar con el encargado' : talker.isWorker ? 'Hablar con el trabajador' : talker.isGuard ? 'Hablar con el guardia' : 'Hablar',
    run: () => {
      shout(talker, talker.isJuanito ? '¡A calibrar! 🦸' : talker.isCristalero ? '¡Cristales! 🔬' : talker.isSindrome ? '¿Eh? 🤔' : talker.isManolito ? '¡Respeto absoluto!' : talker.isMohamed ? '¡Amego!' : talker.isKebabOwner ? '¡Pasa, amigo! ¡Kebab recién hecho!' : talker.isBoss ? 'Lo que diga Don Manolito.' : talker.isWorker ? pick(['¡Ojo con la carretilla!', '¡Que viene Don Manolito!', 'La TORBA no para hoy.']) : talker.isGuard ? 'Buenos días.' : talker.isAlcaniz ? pick(['¡Tres kebabs tenemos!', 'El mío, con picante.', 'Alcañiz, capital del kebab.']) : talker.isAndorra ? pick(ANDORRA_LINES) : pick(['¡Hola!', 'Buen día, ¿eh?', '¡Aúpa Calanda!']), 1.9);
      sfx.shout();
    },
  };
  return null;
}
function interact() {
  if (!state.playing || state.paused || introActive() || manolitoChoiceOpen) return;
  initAudio();
  const action = contextAction();
  if (action) { action.run(); vibrate(14); }
}
function updateActionHighlight(action) {
  const show = !!(action && action.x !== undefined && !state.inCar);
  actionRing.visible = show; actionDot.visible = show;
  if (!show) return;
  const y = groundHeight(action.x, action.z);
  const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.12;
  actionRing.scale.setScalar(pulse);
  actionRing.position.set(action.x, y + 0.16, action.z);
  actionDot.position.set(action.x, y + 2.55 + Math.sin(performance.now() * 0.005) * 0.16, action.z);
  actionDot.rotation.y += 0.04;
}
// --- Delitos: testigos, calor policial y botín ------------------------------
// Cada delito suma «calor»: con testigos suma entero y sin testigos solo una
// parte. Cada 3 puntos de calor sube una estrella. El calor se enfría solo.
function countWitnesses(x, z, exclude = null) {
  let n = 0;
  for (const p of peds) {
    if (p === exclude || p.fallen > 0) continue;
    const r = p.isGuard ? 48 : 27;
    if (dist2d(p.x, p.z, x, z) < r) n++;
  }
  for (const c of policeCars) if (c.active && dist2d(c.x, c.z, x, z) < 65) n += 2;
  return n;
}
function commitCrime(points, msg, x = playerState.x, z = playerState.z, exclude = null, force = false) {
  const witnesses = countWitnesses(x, z, exclude);
  // force: delitos con alarma/radio (patrulla, tienda) siempre cuentan enteros
  const effective = (force || witnesses > 0) ? points : points * 0.34;
  state.heat += effective;
  let rose = false;
  while (state.heat >= 3 && state.wanted < 5) { state.heat -= 3; state.wanted++; rose = true; }
  if (state.wanted >= 5) state.heat = Math.min(state.heat, 2.9);
  if (state.wanted > 0) state.wantedTimer = Math.max(state.wantedTimer, 24);
  if (msg) toast((rose ? '🚔 ' : '') + msg + (witnesses === 0 && !rose ? ' (sin testigos… de momento)' : ''), 3.6);
  updateHUD();
  return witnesses;
}
function addLoot(n) { state.money += n; state.loot += n; updateHUD(); }
function spawnDriver(car) {
  const d = makePerson({ shirt: pick([0x457b9d, 0xe9c46a, 0xd96c4f, 0x33415c]), pants: 0x2c3e63 });
  const side = car.heading + Math.PI / 2;
  const x = car.x + Math.sin(side) * 2.6, z = car.z + Math.cos(side) * 2.6;
  d.group.position.set(x, groundHeight(x, z), z);
  scene.add(d.group);
  const bubble = makeBubble(); d.group.add(bubble);
  const ped = { ...d, bubble, shoutT: 0, hits: 0, stagger: 0, robbedCd: 0, isGuard: false,
    x, z, tx: x, tz: z, heading: side, speed: 1.5, wait: 0, scared: 4, fallen: 0 };
  peds.push(ped);
  shout(ped, '¡Mi coche!', 2.2); sfx.shout();
  return ped;
}
function enterCar(car) {
  const occupied = !!car.driver;
  if (occupied && Math.abs(car.speed) > 8) { toast('🚗 Va demasiado rápido para asaltarlo. Espera a que frene.'); return; }
  if (car.police && !car.stolen) {
    car.stolen = true;
    if (policeCars.includes(car)) car.active = false; // sale de la persecución: ahora es tuyo
    commitCrime(6, '¡Has robado un coche patrulla! La Guardia Civil te busca. Sirena con G.', car.x, car.z, null, true);
    car.alarmT = 3; sfx.alarm();
  } else if (occupied) {
    spawnDriver(car);
    car.alarmT = 4; sfx.alarm();
    commitCrime(3, 'Has robado un coche con conductor. ¡A correr!', car.x, car.z);
  } else if (!car.owned && !car.stolen) {
    car.stolen = true;
    if (Math.random() < 0.55) { car.alarmT = 3.5; sfx.alarm(); }
    commitCrime(2, 'Has cogido un coche que no es tuyo…', car.x, car.z);
  }
  if (car.rider) { car.group.remove(car.rider); car.rider = null; spawnDriver(car); }
  car.driver = false; car.route = -1; car.owned = true; car.speed = Math.min(car.speed, 2);
  { const fade = $('fade'); if (fade && !settings.reduceMotion) { fade.style.opacity = 0.35; setTimeout(() => { fade.style.opacity = 0; }, 110); } }
  state.inCar = car;
  player.group.visible = false;
  sfx.door();
  camYaw = car.heading + Math.PI;
  toast(car.boat ? '🛶 Remando por el embalse · E desembarcar · F pescar desde la barca' : car.police ? '🚔 Patrulla robada · G sirena · E salir' : car.bike ? (car.moto ? '🏍 Moto · E bajar · Q radio' : '🚲 Bici · pedalea con W · E bajar') : car.isBus ? '🚌 Autobús de Calanda · E bajar · Q radio' : '🚗 Conduciendo · E para salir · Espacio derrape · H claxon · Q radio', 3);
  updateHUD();
}
function toggleSiren() {
  if (!state.inCar || !state.inCar.police) { if (state.playing) toast('La sirena solo funciona en una patrulla robada.'); return; }
  state.sirenOn = !state.sirenOn;
  toast(state.sirenOn ? '🚔 Sirena activada. ¡Apartaos, vecinos!' : 'Sirena apagada.');
  if (state.sirenOn) for (const p of peds) if (dist2d(p.x, p.z, state.inCar.x, state.inCar.z) < 22) p.scared = 1.6;
}
// Puñetazo a pie (F, clic corto o botón 👊): comedia, sin sangre
function punch() {
  if (state.inCar && state.inCar.boat && state.playing && !state.paused && !introActive()) {
    initAudio();
    if (fishing.phase === 'idle') fishing.spot = { x: state.inCar.x, z: state.inCar.z, name: 'barca' };
    fishingPress(); // pescar desde la barca con F / 👊
    return;
  }
  if (!state.playing || state.paused || state.inCar || state.punchCd > 0 || introActive()) return;
  initAudio();
  state.punchCd = 0.42; state.punchT = 0.3;
  const fx = Math.sin(playerState.heading), fz = Math.cos(playerState.heading);
  let best = null, bd = 2.7;
  for (const p of peds) {
    if (p.fallen > 0 || p.isKid) continue;
    const d = dist2d(p.x, p.z, playerState.x, playerState.z);
    if (d >= bd) continue;
    const dot = d < 0.01 ? 1 : ((p.x - playerState.x) * fx + (p.z - playerState.z) * fz) / d;
    if (dot > 0.15) { bd = d; best = p; }
  }
  if (best && best.isManolito) { // a Don Manolito no se le pega: respeto absoluto
    sfx.whoosh();
    clearPermits();
    shout(best, '¡Respeto absoluto!', 2.6); sfx.shout();
    toast('👓 Don Manolito esquiva el puñetazo y te retira todos los permisos: «¡Respeto absoluto! Sin permiso no hay trabajo.»', 4);
    return;
  }
  if (best) {
    sfx.punch();
    best.hits++; best.stagger = 0.85; best.scared = 3.2;
    best.x += fx * 1.1; best.z += fz * 1.1;
    spawnParticles(best.x, 1.9, best.z, 0xffd166, 7, 1.8, 0.55);
    if (best.hits >= 3 || (best.isGuard && best.hits >= 2)) { best.fallen = 3.4; best.hits = 0; }
    shout(best, best.isGuard ? '¡Alto ahí!' : pick(['¡Eh!', '¡Ay!', '¡Pero bueno!', '¡A la Guardia Civil!']), 1.9);
    sfx.shout();
    playerState.heading = Math.atan2(best.x - playerState.x, best.z - playerState.z);
    if (best.isGuard) commitCrime(6, '¡Has pegado a un guardia civil! Esto se pone serio.', best.x, best.z, best, true);
    else commitCrime(3, 'Has pegado a un vecino. La ciudad sin ley, sí, pero con testigos…', best.x, best.z, best);
    return;
  }
  // Si no hay nadie, el puño puede romper mobiliario
  for (const b of breakables) {
    if (!b.broken && dist2d(b.x, b.z, playerState.x, playerState.z) < 2.6) { breakProp(b, fx, fz, true); return; }
  }
  sfx.whoosh();
}
function breakProp(b, dirX, dirZ, byHand = false) {
  if (b.broken) return;
  b.broken = true; b.fallT = 0.0001; b.respawn = 75;
  b.fallDir = Math.atan2(dirX, dirZ);
  sfx.crash(byHand ? 0.16 : 0.3);
  spawnParticles(b.x, 1, b.z, b.kind === 'lamp' ? 0xffc94d : 0xcbb894, 12, 3, 0.8);
  const names = { bin: 'un contenedor', crate: 'una caja', cone: 'un cono', lamp: 'una farola' };
  commitCrime(1.6, `Has roto ${names[b.kind]}. Vandalismo de pueblo.`, b.x, b.z);
}
// Robo contextual (botón de Acción/E; R queda como alias en teclado):
// carterismo solo por la espalda y atraco solo en el lateral de la tienda,
// para que nunca se activen por accidente al pasar.
function crimeInteract(mode = null) {
  if (!state.playing || state.paused || state.inCar || introActive()) return;
  initAudio();
  let best = null, bd = 2.7;
  if (mode !== 'shop') for (const p of peds) {
    if (p.fallen > 0 || p.robbedCd > 0 || p.isKid || !isBehindPed(p)) continue;
    const d = dist2d(p.x, p.z, playerState.x, playerState.z);
    if (d < bd) { bd = d; best = p; }
  }
  if (best) {
    best.robbedCd = 45;
    if (!best.isGuard && Math.random() < 0.78) {
      const n = Math.round(rand(6, 26));
      addLoot(n); sfx.money();
      toast(`👜 Carterismo fino: +${n} € de botín. Ni se ha enterado.`, 3);
      commitCrime(1.2, '', best.x, best.z, best);
    } else {
      shout(best, best.isGuard ? '¡Te he pillado!' : '¡Ladrón!', 2.1); sfx.shout();
      best.scared = 3;
      commitCrime(best.isGuard ? 6 : 3, best.isGuard ? '¡Has intentado robar a un guardia civil!' : 'Te han pillado metiendo la mano en el bolsillo ajeno.', best.x, best.z, best, best.isGuard);
    }
    return;
  }
  if (mode !== 'pickpocket' && dist2d(playerState.x, playerState.z, 27.5, 31) < 5.5) {
    if (state.shopCd > 0) { toast('🛒 La tienda está en alerta tras el último atraco. Espera un poco.'); return; }
    state.shopCd = 100;
    const n = Math.round(rand(55, 125));
    addLoot(n); sfx.register(); sfx.alarm();
    spawnParticles(18, 2.2, 27, 0xffd166, 18, 3.4, 1);
    commitCrime(6, `¡Atraco a la tienda! Botín: +${n} €. La alarma suena y la Guardia Civil viene.`, 18, 27, null, true);
    return;
  }
  toast('Acción/E: ponte a la espalda de alguien para el carterismo, o ve al lateral de la tienda para atracarla.');
}
function exitCar(force = false) {
  const car = state.inCar;
  if (!car) return;
  if (!force && Math.abs(car.speed) > 6) { toast('Frena antes de salir del coche.'); return; }
  const side = car.heading + Math.PI / 2;
  playerState.x = car.x + Math.sin(side) * 2.4;
  playerState.z = car.z + Math.cos(side) * 2.4;
  playerState.y = deepWater(playerState.x, playerState.z) ? -0.72 : groundHeight(playerState.x, playerState.z);
  playerState.heading = car.heading;
  state.inCar = null;
  player.group.visible = true;
  player.group.position.set(playerState.x, playerState.y, playerState.z);
  { const fade = $('fade'); if (fade && !settings.reduceMotion) { fade.style.opacity = 0.3; setTimeout(() => { fade.style.opacity = 0; }, 100); } }
  save();
  car.speed = 0;
  sfx.door();
  if (!force && !car.police && !car.boat && typeof inGarage === 'function' && inGarage(car.x, car.z)) {
    try { localStorage.setItem(GARAGE_KEY, JSON.stringify(
      { color: car.color, van: !!car.van, tractor: !!car.tractor, bike: !!car.bike, moto: !!car.moto })); } catch (e) {}
    car.owned = true; car.fromGarage = true;
    toast('🚗 Coche guardado en tu garaje de la calle Virgen del Campo: seguirá aquí la próxima vez.', 4);
  }
  updateHUD();
}
function honk() {
  if (!state.inCar) return;
  sfx.horn();
  for (const p of peds) if (dist2d(p.x, p.z, state.inCar.x, state.inCar.z) < 17) p.scared = 1.6;
}
function addWanted(n, msg) {
  const before = state.wanted;
  state.wanted = clamp(state.wanted + n, 0, 5);
  state.wantedTimer = 26;
  if (msg && state.wanted > before) toast('🚔 ' + msg, 3.6);
  updateHUD();
}
function bustPlayer() {
  const fine = 40 + state.wanted * 25;
  const lostLoot = state.loot;
  state.money = Math.max(0, state.money - fine - lostLoot);
  state.loot = 0; state.heat = 0; state.sirenOn = false;
  state.wanted = 0; state.bust = 0;
  exitCar(true);
  const fade = $('fade'); fade.style.opacity = 1;
  setTimeout(() => {
    playerState.x = 0; playerState.z = 26; playerState.y = 0; camYaw = 0;
    fade.style.opacity = 0;
    toast(`🚔 Detenido por la Guardia Civil. Multa: ${fine} €${lostLoot ? ` y botín confiscado: ${lostLoot} €` : ''}. De vuelta a la Plaza de España.`, 5);
    updateHUD();
  }, 480);
}

// --- Escena inicial: Mohamed y el cigarro -----------------------------------
// Al empezar de cero, Mohamed se acerca en la plaza: «Amego, ¿tienes un
// segarro?». Si le das uno, estás a salvo; si no… HAS MUERTO y a empezar.
const intro = { phase: 'none', t: 0, sel: 0, flags: {} };
const introActive = () => intro.phase !== 'none';
function resetProgress() {
  state.money = 60; state.health = 100; state.wanted = 0; state.heat = 0; state.loot = 0;
  state.sirenOn = false; state.shopCd = 0; state.bust = 0;
  state.mission = 0; state.step = 0; state.collected = 0; state.missionTimer = -1;
  state.job = null; state.jobCd = 0; state.calibCd = 0;
  state.eyes = new Set(); state.photos = new Set(); state.playTime = 0;
  state.fishCaught = 0; state.drumPlays = 0; state.petancaWins = 0; state.racesDone = 0; state.museumVisits = 0; state.cinemaSeen = false; state.crystalsMade = 0;
  if (typeof syncEyes === 'function') syncEyes();
  if (typeof syncLabCrystals === 'function') syncLabCrystals();
  state.dialogQueue = []; state.dialogT = 0; state.lastDialog = null; state.dialogForce = false; state.missionBoxOpen = false;
  $('dialog').classList.add('hidden'); $('choice').classList.add('hidden');
  $('death-screen').classList.add('hidden'); $('fade').style.opacity = 0;
  exitCar(true); clearPickups(); marker.visible = false;
  playerState.x = 0; playerState.z = 26; playerState.y = 0; playerState.vy = 0;
  playerState.heading = Math.PI; playerState.speed = 0; playerState.grounded = true;
  player.group.rotation.set(0, Math.PI, 0); player.group.visible = true;
  mohamed.x = -7; mohamed.z = 4; mohamed.heading = Math.PI; mohamed.fallen = 0;
  mohamed.scared = 0; mohamed.hits = 0; mohamed.stagger = 0; mohamed.wait = 0;
  mohamed.group.rotation.set(0, Math.PI, 0);
  cigarro.visible = false;
  camYaw = 0; camPitch = 0.34;
}
function startIntro(keepProgress = false) {
  if (!keepProgress) { resetProgress(); state.mohamedDone = false; state.time = 10.2; }
  else { // partida guardada sin superar la escena: recoloca a los actores
    playerState.x = 0; playerState.z = 26; playerState.heading = Math.PI;
    player.group.rotation.set(0, Math.PI, 0);
    mohamed.x = -7; mohamed.z = 4; mohamed.fallen = 0; mohamed.scared = 0;
    cigarro.visible = false; camYaw = 0; camPitch = 0.34;
    $('death-screen').classList.add('hidden'); $('fade').style.opacity = 0;
  }
  intro.phase = 'approach'; intro.t = 0; intro.sel = 0; intro.flags = {};
  $('mission-box').classList.add('hidden');
  $('prompt').classList.add('hidden');
  toast('Plaza de España. Un vecino se acerca…', 3.4);
  updateHUD();
}
function setChoiceSel(sel) {
  intro.sel = sel;
  $('choice-yes').classList.toggle('selected', sel === 0);
  $('choice-no').classList.toggle('selected', sel === 1);
}
function showChoice() {
  intro.phase = 'choice'; intro.t = 0;
  setChoiceSel(0);
  $('choice').classList.remove('hidden');
  shout(mohamed, '¡Amego!', 2.4); sfx.shout();
}
function chooseIntro(yes) {
  if (intro.phase !== 'choice') return;
  initAudio();
  $('choice').classList.add('hidden');
  intro.t = 0; intro.flags = {};
  if (yes) {
    intro.phase = 'give';
  } else {
    intro.phase = 'angry';
    showDialog([['Mohamed', '¿Cómo que no, amigo?']], { force: true });
    shout(mohamed, '¿Cómo que no?', 2.2); sfx.shout();
  }
}
$('choice-yes').onclick = () => chooseIntro(true);
$('choice-no').onclick = () => chooseIntro(false);
$('choice-yes').onmouseenter = () => setChoiceSel(0);
$('choice-no').onmouseenter = () => setChoiceSel(1);
function finishIntro() {
  intro.phase = 'none';
  state.mohamedDone = true;
  save();
  mohamed.tx = -34; mohamed.tz = -4; mohamed.wait = 0; mohamed.greetCd = 25;
  showDialog([['Mohamed', 'Gracias, amigo.']], { force: true });
  showDialog([['Buñuel City', 'Mundo libre: pasea, pesca, toca el tambor, busca los 33 ojos de Buñuel 👁 o haz lo que quieras. Las misiones de la historia son secundarias y sin prisas: el objetivo va oculto y lo ves con 📜 o la tecla J.']]);
  startMission(0); // la historia queda en segundo plano
}
function syncMohamed(sp, dt, t) {
  mohamed.group.position.set(mohamed.x, groundHeight(mohamed.x, mohamed.z), mohamed.z);
  mohamed.group.rotation.y = mohamed.heading;
  animatePerson(mohamed, sp, dt, t);
}
function updateIntro(dt, t) {
  intro.t += dt;
  // El jugador espera quieto, mirando a Mohamed
  playerState.speed = 0;
  playerState.heading = angLerp(playerState.heading,
    Math.atan2(mohamed.x - playerState.x, mohamed.z - playerState.z), clamp(dt * 6, 0, 1));
  player.group.position.set(playerState.x, playerState.y, playerState.z);
  if (intro.phase !== 'dead') player.group.rotation.y = playerState.heading;
  animatePerson(player, 0, dt, t);
  mohamed.heading = angLerp(mohamed.heading,
    Math.atan2(playerState.x - mohamed.x, playerState.z - mohamed.z), clamp(dt * 6, 0, 1));

  if (intro.phase === 'approach') {
    const tx = 0, tz = playerState.z - 2.3; // se planta justo delante
    const d = dist2d(mohamed.x, mohamed.z, tx, tz);
    if (d > 0.25) {
      const sp = 3.3;
      mohamed.x += (tx - mohamed.x) / d * sp * dt;
      mohamed.z += (tz - mohamed.z) / d * sp * dt;
      syncMohamed(sp, dt, t);
    } else { syncMohamed(0, dt, t); showChoice(); }
  } else if (intro.phase === 'choice') {
    syncMohamed(0, dt, t);
    mohamed.armR.rotation.x = -0.85 + Math.sin(t * 2.6) * 0.14; // gesto de pedir
    mohamed.headG.rotation.z = Math.sin(t * 1.8) * 0.07;
  } else if (intro.phase === 'give') {
    syncMohamed(0, dt, t);
    const tt = intro.t;
    // El jugador extiende el brazo y le entrega el cigarro
    const reach = Math.sin(clamp(tt / 1.1, 0, 1) * Math.PI);
    player.armR.rotation.x = -1.55 * reach;
    player.hips.rotation.y = -0.3 * reach;
    if (tt > 0.55 && !intro.flags.given) {
      intro.flags.given = true;
      cigarro.visible = true;
      toast('🚬 Le has dado un cigarro. Estás a salvo.', 4.2);
      sfx.pickup();
    }
    // Mohamed se lo lleva a la boca: brasa y humito
    const toMouth = clamp((tt - 0.9) / 0.7, 0, 1) * (tt > 2.5 ? clamp(1 - (tt - 2.5) / 0.6, 0, 1) : 1);
    mohamed.armR.rotation.x = -2.35 * toMouth;
    mohamed.headG.rotation.x = -0.16 * toMouth;
    if (tt > 1.7 && tt < 3.1 && Math.random() < dt * 7)
      spawnParticles(mohamed.x, groundHeight(mohamed.x, mohamed.z) + 2.15, mohamed.z + 0.35, 0xd8dee6, 1, 0.25, 1.3, 1.6);
    if (tt >= 3.4) { mohamed.headG.rotation.x = 0; finishIntro(); }
  } else if (intro.phase === 'angry') {
    syncMohamed(0, dt, t);
    const k = clamp(intro.t / 0.85, 0, 1);
    mohamed.armR.rotation.x = 0.95 * k; // coge impulso hacia atrás…
    mohamed.hips.rotation.y = 0.6 * k;
    mohamed.headG.rotation.z = 0;
    if (intro.t >= 0.85) { // …y puñetazo fulminante
      intro.phase = 'dead'; intro.t = 0; intro.flags = {};
      sfx.punch(); sfx.shout();
      state.health = 0; updateHUD();
      spawnParticles(playerState.x, 2, playerState.z, 0xffd166, 14, 2.6, 0.8);
      shout(mohamed, '¡Amigo!', 2.4);
    }
  } else if (intro.phase === 'dead') {
    syncMohamed(0, dt, t);
    mohamed.armR.rotation.x = lerp(mohamed.armR.rotation.x, -1.9, clamp(dt * 16, 0, 1));
    mohamed.hips.rotation.y = lerp(mohamed.hips.rotation.y, -0.5, clamp(dt * 10, 0, 1));
    // El jugador cae de espaldas, sin gore, como en los sandbox de siempre
    player.group.rotation.x = lerp(player.group.rotation.x, -Math.PI / 2 + 0.1, clamp(dt * 5, 0, 1));
    player.group.position.y = lerp(player.group.position.y, playerState.y + 0.35, clamp(dt * 5, 0, 1));
    if (intro.t > 0.8 && !intro.flags.shown) {
      intro.flags.shown = true;
      $('death-screen').classList.remove('hidden');
      $('fade').style.opacity = 0.45;
    }
    if (intro.t >= 3.8) { // vuelta a empezar, con la escena otra vez
      localStorage.removeItem(SAVE_KEY);
      startIntro();
    }
  }
}

// --- Colisiones y jugador ---------------------------------------------------
function collideCircle(pos, radius) {
  let hit = false;
  for (const c of colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z;
    if (Math.abs(dx) > c.hw + c.hd + radius || Math.abs(dz) > c.hw + c.hd + radius) continue;
    const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
    const cx = clamp(lx, -c.hw, c.hw), cz = clamp(lz, -c.hd, c.hd);
    let px = lx - cx, pz = lz - cz;
    const d2 = px * px + pz * pz;
    if (d2 > radius * radius) continue;
    hit = true;
    if (d2 < 0.0001) {
      if (c.hw - Math.abs(lx) < c.hd - Math.abs(lz)) px = (lx >= 0 ? 1 : -1) * (c.hw + radius - Math.abs(lx)), pz = 0;
      else px = 0, pz = (lz >= 0 ? 1 : -1) * (c.hd + radius - Math.abs(lz));
      pos.x += px * c.cos + pz * c.sin;
      pos.z += -px * c.sin + pz * c.cos;
    } else {
      const d = Math.sqrt(d2), push = (radius - d) / d;
      px *= push; pz *= push;
      pos.x += px * c.cos + pz * c.sin;
      pos.z += -px * c.sin + pz * c.cos;
    }
  }
  pos.x = clamp(pos.x, WORLD.minX, WORLD.maxX);
  pos.z = clamp(pos.z, WORLD.minZ, WORLD.maxZ);
  return hit;
}
const deepWater = (x, z) => { // embalse: aquí se nada (sin ahogarse, de comedia)
  const ex = (x - 28) / 146, ez = (z - 452) / 96;
  return ex * ex + ez * ez < 0.62;
};
const inWater = (x, z) => {
  if (dist2d(x, z, 28, 452) < 105) return true;
  if (x > 262 && x < 322 && z > -420 && z < 330 && !(x > 238 && x < 332 && Math.abs(z - (86 - (x - 240) * 0.174)) < 8)) return true;
  return false;
};
let stepSoundT = 0;
function updatePlayer(dt, t) {
  const iv = inputVector();
  const swimming = deepWater(playerState.x, playerState.z);
  const maxSpeed = running() ? 8.6 : 4.6;
  let moving = 0;
  if (iv.mag > 0.08) {
    const fwdX = -Math.sin(camYaw), fwdZ = -Math.cos(camYaw);
    const rightX = -fwdZ, rightZ = fwdX;
    let mx = fwdX * -iv.y + rightX * iv.x;
    let mz = fwdZ * -iv.y + rightZ * iv.x;
    const md = Math.hypot(mx, mz) || 1; mx /= md; mz /= md;
    playerState.heading = angLerp(playerState.heading, Math.atan2(mx, mz), clamp(dt * 11, 0, 1));
    const sp = maxSpeed * iv.mag * (swimming ? 0.42 : inWater(playerState.x, playerState.z) ? 0.45 : 1);
    playerState.x += mx * sp * dt;
    playerState.z += mz * sp * dt;
    moving = sp;
    stepSoundT -= dt * sp;
    if (stepSoundT <= 0 && playerState.grounded) { sfx.step(); stepSoundT = 2.4; }
  }
  collideCircle(playerState, 0.55);
  const gy = groundHeight(playerState.x, playerState.z);
  if (swimming) { // nadando: cuerpo sumergido, brazada y salpicaduras
    playerState.y = -0.72 + Math.sin(t * 2.6) * 0.09;
    playerState.vy = 0; playerState.grounded = false;
    if (moving > 0.4 && Math.random() < dt * 14)
      spawnPuff(playerState.x, 0.55, playerState.z, 0xbfe2f2, 2, 0.6, 0.8, 1.2, 0.7);
    if (!playerState.swimToast) {
      playerState.swimToast = true;
      toast('🏊 Nadando en el embalse. Sin ahogarse: esto es Buñuel City.', 3);
    }
  } else playerState.swimToast = false;
  if (!swimming && (keys[settings.keys.jump] || touchBtn.jump || padBtn.jump) && playerState.grounded && !state.inCar) {
    playerState.vy = 7.6; playerState.grounded = false; sfx.jump();
    keys[settings.keys.jump] = false; touchBtn.jump = false; padBtn.jump = false;
  }
  if (swimming) { /* la flotación manda */ }
  else if (!playerState.grounded || playerState.y > gy) {
    playerState.vy -= 22 * dt;
    playerState.y += playerState.vy * dt;
    if (playerState.y <= gy) { playerState.y = gy; playerState.vy = 0; playerState.grounded = true; }
  } else playerState.y = gy;
  playerState.speed = moving;
  if (moving > 1.6 && inWater(playerState.x, playerState.z) && Math.random() < dt * 10)
    spawnPuff(playerState.x, playerState.y + 0.25, playerState.z, 0xbfe2f2, 2, 0.55, 0.7, 1.1, 0.5); // salpicaduras al vadear
  player.group.position.set(playerState.x, playerState.y, playerState.z);
  player.group.rotation.y = playerState.heading;
  animatePerson(player, swimming ? moving * 1.6 : playerState.grounded ? moving : 2.5, dt, t);
  if (swimming) { // brazada de crol y patada, cuerpo casi horizontal
    player.hips.rotation.x = 0.92;
    player.armL.rotation.x = Math.sin(t * 5.2) * 2.6;
    player.armR.rotation.x = Math.sin(t * 5.2 + Math.PI) * 2.6;
    player.legL.rotation.x = Math.sin(t * 8) * 0.55;
    player.legR.rotation.x = Math.sin(t * 8 + Math.PI) * 0.55;
  } else player.hips.rotation.x = 0;
  if (!swimming && !playerState.grounded) { player.legL.rotation.x = 0.65; player.legR.rotation.x = -0.4; player.armL.rotation.x = -2.4; player.armR.rotation.x = -2.4; }
  state.punchCd = Math.max(0, state.punchCd - dt);
  if (state.punchT > 0) {
    state.punchT -= dt;
    const k = Math.sin(clamp(1 - state.punchT / 0.3, 0, 1) * Math.PI);
    player.armR.rotation.x = -1.95 * k;
    player.armL.rotation.x = 0.55 * k;
    player.hips.rotation.y = -0.55 * k;
  } else player.hips.rotation.y = 0;
  for (const p of freePeaches) {
    if (!p.active) { p.respawn -= dt; if (p.respawn <= 0) { p.active = true; p.obj.visible = true; } continue; }
    p.obj.rotation.y += dt * 2;
    p.obj.position.y = 1.4 + Math.sin(t * 2.4 + p.x) * 0.18;
    if (dist2d(playerState.x, playerState.z, p.x, p.z) < 2.6) {
      p.active = false; p.obj.visible = false; p.respawn = 45;
      state.money += 4; sfx.money(); toast('🍑 Melocotón recogido: +4 €', 1.8);
      spawnParticles(p.x, 1.8, p.z, 0xf59b4c, 10, 2.6, 0.8);
      updateHUD();
    }
  }
  const prompt = $('prompt');
  const action = contextAction();
  currentAction = action;
  if (action) {
    prompt.textContent = ('ontouchstart' in window ? '✋ · ' : keyLabel(settings.keys.action) + ' · ') + action.label;
    prompt.classList.remove('hidden');
  } else prompt.classList.add('hidden');
  updateActionHighlight(action);
}
function syncCarMesh(car, dt) {
  const y = car.boat ? 0.32 + Math.sin(performance.now() / 1000 * 1.7) * 0.05 : groundHeight(car.x, car.z);
  car.group.position.set(car.x, y, car.z);
  car.group.rotation.y = car.heading;
  car.group.rotation.z = lerp(car.group.rotation.z, -car.steer * clamp(Math.abs(car.speed) / 34, 0, 1) * 0.16, dt * 6);
  const spin = car.speed * dt / 0.37;
  car.wheels.forEach(w => { w.rotation.x += spin; });
  car.frontPivots.forEach(p => { p.rotation.y = car.steer; });
  if (car.health < 45 && Math.random() < dt * (car.health < 20 ? 22 : 9))
    spawnPuff(car.x + Math.sin(car.heading) * 2, y + 1.35, car.z + Math.cos(car.heading) * 2, car.health < 20 ? 0x3c4148 : 0x8a929c, 1, 0.8, 1.9, 1.5, 0.25);
}
function updateDriving(dt, t = performance.now() / 1000) {
  const car = state.inCar;
  const iv = inputVector();
  const throttle = -iv.y;
  const steerInput = -iv.x;
  const maxF = car.boat ? 7.5 : car.bike ? (car.moto ? 25 : 13.5) : car.isBus || car.isTruck ? 28 : 38, maxR = car.boat ? 2.5 : car.bike ? 4 : 11;
  if (throttle > 0.05) car.speed += (car.boat ? 4.2 : car.bike && !car.moto ? 8.5 : 17) * throttle * dt * (1 - clamp(car.speed / maxF, 0, 1) * 0.75);
  else if (throttle < -0.05) {
    if (car.speed > 0.6) car.speed -= 30 * dt;
    else car.speed = Math.max(car.speed + 11 * throttle * dt, -maxR);
  }
  const drag = braking() ? 1.5 : 0.32;
  car.speed -= car.speed * drag * dt * (Math.abs(car.speed) > 1 ? 1 : 2.2);
  if (Math.abs(car.speed) < 0.04 && Math.abs(throttle) < 0.05) car.speed = 0;
  const steerMax = 0.62 / (1 + Math.abs(car.speed) * 0.055);
  car.steer = lerp(car.steer, steerInput * steerMax, clamp(dt * 9, 0, 1));
  if (Math.abs(car.speed) > 0.15) {
    const turn = car.steer * clamp(Math.abs(car.speed) / 7, 0, 1.6) * (braking() ? 1.55 : 1);
    car.heading += turn * dt * Math.sign(car.speed) * 1.55;
  }
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
  const grip = braking() ? 2.1 : 8.5;
  car.vx = lerp(car.vx, fx * car.speed, clamp(dt * grip, 0, 1));
  car.vz = lerp(car.vz, fz * car.speed, clamp(dt * grip, 0, 1));
  car.x += car.vx * dt; car.z += car.vz * dt;
  if (car.boat) { // la barca se queda en el embalse, con estela y remos
    const ex = (car.x - 28) / 138, ez = (car.z - 452) / 88, e2 = ex * ex + ez * ez;
    if (e2 > 1) {
      const k = 1 / Math.sqrt(e2);
      car.x = 28 + (car.x - 28) * k; car.z = 452 + (car.z - 452) * k;
      car.speed *= 0.55;
      if (Math.random() < dt * 2) toast('🛶 La orilla: desembarca con E o sigue remando.', 2);
    }
    if (Math.abs(car.speed) > 0.8 && Math.random() < dt * 22) {
      const bx = car.x - Math.sin(car.heading) * 3.2, bz = car.z - Math.cos(car.heading) * 3.2;
      spawnPuff(bx, 0.5, bz, 0xeaf6fc, 2, 0.85, 1.3, 0.55, 0.9); // estela
    }
    car.oars.forEach((oar, i) => {
      oar.rotation.x = Math.sin(t * (1.6 + Math.abs(car.speed) * 0.55) + i * 0.2) * clamp(Math.abs(car.speed) / 4, 0, 1) * 0.7;
    });
  }
  const hitWall = car.boat ? false : collideCircle(car, 1.85);
  if (hitWall && Math.abs(car.speed) > 4) {
    const dmg = Math.abs(car.speed) * 0.55;
    car.health = Math.max(0, car.health - dmg);
    state.health = Math.max(5, state.health - dmg * 0.22);
    sfx.crash(Math.abs(car.speed) / 60); vibrate([35, 30, 55]);
    spawnParticles(car.x + fx * 2, 1, car.z + fz * 2, 0xffc94d, 12, 3.4, 0.6);
    if (Math.abs(car.speed) > 9) commitCrime(2, 'Choque sonado contra el mobiliario del pueblo.', car.x, car.z);
    car.speed *= -0.22; car.vx *= -0.2; car.vz *= -0.2;
    updateHUD();
  }
  if (inWater(car.x, car.z)) { car.speed *= (1 - dt * 1.6); if (Math.random() < dt * 9) spawnPuff(car.x, 0.55, car.z, 0xbfe2f2, 3, 0.8, 0.8, 1.5, 1.4); }
  if ((braking() && Math.abs(car.speed) > 7) || (throttle > 0.7 && Math.abs(car.speed) < 5 && Math.abs(car.speed) > 0.5)) {
    if (Math.random() < dt * 26) { // polvo tras las ruedas al derrapar/arrancar
      const bx = car.x - fx * (car.L / 2 - 0.6), bz = car.z - fz * (car.L / 2 - 0.6);
      spawnPuff(bx, groundHeight(bx, bz) + 0.4, bz, 0xcbb894, 2, 0.85, 1.15, 0.75, 0.9);
    }
  }
  syncCarMesh(car, dt);
  for (const p of peds) {
    if (p.fallen > 0) continue;
    if (dist2d(p.x, p.z, car.x, car.z) < 2.3 && Math.abs(car.speed) > 2.5) {
      p.fallen = 3.2; p.scared = 2;
      shout(p, '¡Ay, mi cadera!', 2);
      commitCrime(p.isGuard ? 6 : 3, p.isGuard ? '¡Has atropellado a un guardia civil!' : '¡Has atropellado a un vecino! (se está levantando)', p.x, p.z, p, p.isGuard);
      sfx.crash(0.18);
    }
  }
  for (const other of cars) {
    if (other === car || (other.police && !other.active)) continue;
    if (dist2d(other.x, other.z, car.x, car.z) < 4.1) {
      const rel = Math.abs(car.speed - other.speed);
      if (rel > 3.5) {
        car.health = Math.max(0, car.health - rel * 0.7);
        other.health = Math.max(0, other.health - rel * 0.7);
        sfx.crash(rel / 55);
        spawnParticles((car.x + other.x) / 2, 1, (car.z + other.z) / 2, 0xffc94d, 14, 3.6, 0.6);
        if (rel > 8) commitCrime(2, 'Accidente provocado. El otro conductor ya está llamando…', car.x, car.z);
      }
      const push = Math.atan2(other.x - car.x, other.z - car.z);
      other.x += Math.sin(push) * 2.4 * dt * 8; other.z += Math.cos(push) * 2.4 * dt * 8;
      car.speed *= 0.72;
    }
  }
  // Conducción temeraria cerca de vecinos/guardias: calor poco a poco
  state.recklessMsgT = Math.max(0, state.recklessMsgT - dt);
  if (Math.abs(car.speed) > 16) {
    const near = peds.some(p => p.fallen <= 0 && dist2d(p.x, p.z, car.x, car.z) < 7);
    if (near) {
      state.recklessT += dt;
      if (state.recklessT > 1.6) {
        state.recklessT = 0;
        commitCrime(1.2, state.recklessMsgT <= 0 ? 'Conducción temeraria: los vecinos se apartan y toman nota.' : '', car.x, car.z);
        state.recklessMsgT = 14;
      }
    } else state.recklessT = Math.max(0, state.recklessT - dt);
  }
  for (const b of breakables) {
    if (!b.broken && Math.abs(car.speed) > 3 && dist2d(b.x, b.z, car.x, car.z) < 2.5) {
      breakProp(b, Math.sin(car.heading), Math.cos(car.heading));
      car.speed *= 0.82;
    }
  }
  playerState.x = car.x; playerState.z = car.z;
  const prompt = $('prompt');
  prompt.textContent = ('ontouchstart' in window ? '✋ · ' : keyLabel(settings.keys.action) + ' · ') +
    (car.boat ? 'Desembarcar 🛶' : 'Salir del vehículo');
  prompt.classList.remove('hidden');
  updateActionHighlight(null);
}
function updateTraffic(dt) {
  for (const car of cars) {
    if (car === state.inCar || car.police || car.route < 0) continue;
    const route = ROUTES[car.route];
    const [tx, tz] = route[car.wp];
    if (dist2d(car.x, car.z, tx, tz) < 9) { car.wp = (car.wp + 1) % route.length; continue; }
    const desired = Math.atan2(tx - car.x, tz - car.z);
    let dh = (desired - car.heading) % (Math.PI * 2);
    if (dh > Math.PI) dh -= Math.PI * 2; if (dh < -Math.PI) dh += Math.PI * 2;
    car.steer = clamp(dh * 1.4, -0.55, 0.55);
    car.heading += clamp(dh, -dt * 1.15, dt * 1.15) * clamp(Math.abs(car.speed) / 6, 0.25, 1);
    let target = Math.abs(dh) > 0.65 ? 5.5 : 11.5;
    if (car.bike) target = Math.abs(dh) > 0.65 ? 6 : 13;
    if (car.isBus) target = Math.abs(dh) > 0.65 ? 4.5 : 8.5;
    if (car.isTruck) target = Math.abs(dh) > 0.65 ? 4.5 : 9;
    if (car.route === ROUTES.length - 2) target = Math.min(target, 5.2); // tractores de la huerta
    if (car.isBus) {
      car.stopCd = Math.max(0, (car.stopCd || 0) - dt);
      if (car.stopT > 0) { car.stopT -= dt; target = 0; }
      else if (car.stopCd <= 0 && dist2d(car.x, car.z, 24, 72) < 7) {
        car.stopT = 5; car.stopCd = 50; target = 0;
        const px2 = state.inCar ? state.inCar.x : playerState.x, pz2 = state.inCar ? state.inCar.z : playerState.z;
        if (state.playing && dist2d(px2, pz2, 24, 64) < 42) toast('🚏 El autobús para en la Plaza de España: Calanda · Alcañiz.', 3.4);
      }
    }
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const lookAhead = 8 + Math.abs(car.speed) * 0.9; // mira más lejos si va rápido
    const aheadX = car.x + fx * lookAhead, aheadZ = car.z + fz * lookAhead;
    const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
    if (dist2d(aheadX, aheadZ, px, pz) < 6.4) {
      target = Math.min(target, 1.2); // frena con margen, sin clavar de golpe
      car.honkCd -= dt;
      if (car.honkCd <= 0 && dist2d(car.x, car.z, px, pz) < 34) { sfx.horn(car.x, car.z); car.honkCd = 4; }
    }
    for (const p of peds) if (p.fallen <= 0 && dist2d(aheadX, aheadZ, p.x, p.z) < 5) target = Math.min(target, 1);
    for (const o of cars) if (o !== car && dist2d(aheadX, aheadZ, o.x, o.z) < 5) target = Math.min(target, Math.abs(o.speed));
    car.speed = lerp(car.speed, target, clamp(dt * (target < car.speed ? 2.4 : 0.8), 0, 1));
    car.x += fx * car.speed * dt; car.z += fz * car.speed * dt;
    car.vx = fx * car.speed; car.vz = fz * car.speed;
    syncCarMesh(car, dt);
  }
}
function updatePeds(dt, t) {
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  const carSpeed = state.inCar ? Math.abs(state.inCar.speed) : 0;
  for (const p of peds) {
    if (p.shoutT > 0) { p.shoutT -= dt; if (p.shoutT <= 0 && p.bubble) p.bubble.visible = false; }
    if (p.isMohamed && introActive()) continue; // lo mueve la escena inicial
    p.robbedCd = Math.max(0, (p.robbedCd || 0) - dt);
    if (p.fallen > 0) {
      p.fallen -= dt;
      p.group.rotation.x = lerp(p.group.rotation.x, -Math.PI / 2 + 0.12, dt * 7);
      p.group.position.set(p.x, groundHeight(p.x, p.z) + 0.35, p.z);
      if (p.fallen <= 0) { p.group.rotation.x = 0; p.scared = 2.5; }
      continue;
    }
    p.scared = Math.max(0, p.scared - dt);
    p.stagger = Math.max(0, (p.stagger || 0) - dt);
    const dPlayer = dist2d(p.x, p.z, px, pz);
    if (p.isMohamed) { // vecino de la plaza: saluda al pasar, sin pedir más
      p.greetCd = Math.max(0, (p.greetCd || 0) - dt);
      if (state.playing && !state.inCar && p.scared <= 0 && dPlayer < 4.5 && p.greetCd <= 0) {
        shout(p, '¡Amego!', 1.8); p.greetCd = 25;
      }
    }
    let sp = 0;
    if (state.playing && !state.inCar && !p.isGuard && !p.isKid && !p.isSindrome && !p.stationary && p.scared <= 0 && dPlayer < 3.6) {
      p.greetCd = Math.max(0, (p.greetCd || 0) - dt);
      if (p.greetCd <= 0) { shout(p, pick(['¡Hola!', 'Buenas.', '¡Aúpa!', 'Qué buen día, ¿eh?']), 1.5); p.greetCd = rand(22, 40); }
    }
    if (p.stagger > 0) {
      p.group.rotation.z = Math.sin(t * 22) * 0.16 * p.stagger;
      p.group.position.set(p.x, groundHeight(p.x, p.z), p.z);
      p.group.rotation.y = p.heading;
      animatePerson(p, 0, dt, t);
      continue;
    }
    p.group.rotation.z = 0;
    if (p.stationary) { // tras el mostrador o en su puesto, saludando
      p.greetCd = Math.max(0, (p.greetCd || 0) - dt);
      const targetHeading = dPlayer < 9
        ? Math.atan2(px - p.x, pz - p.z) : (p.homeHeading ?? p.kebab?.rot ?? p.heading);
      p.heading = angLerp(p.heading, targetHeading, dt * 4);
      if (state.playing && !state.inCar && dPlayer < (p.isManolito ? 9.5 : 6.5) && p.greetCd <= 0 && p.scared <= 0) {
        shout(p, p.isJuanito
          ? pick(['¡Ningún melocotón caerá! 🦸', '¡La VULCAPALOTS está lista!', '¡Calibre perfecto o nada!'])
          : p.isCristalero
          ? pick(['¡Mira este cristal! 💎', 'Burbujea, burbujea… 🧪', '¡Gafas de seguridad, siempre!'])
          : p.isManolito
          ? (anyPermit() ? '¡A trabajar, con respeto!' : '¡Alto! ¿Permiso?')
          : p.isBarman
          ? pick(['¡Buenas! ¿Un café? ☕', 'El bocadillo de hoy, de melocotón y jamón.', 'Pasa, pasa, que hay tertulia.'])
          : pick(['¡Pasa, amigo!', '¡Kebab, dürüm, falafel!', '¡Recién cortado del rollo!']), 2);
        p.greetCd = 18;
      }
      p.group.position.set(p.x, groundHeight(p.x, p.z), p.z);
      p.group.rotation.y = p.heading;
      animatePerson(p, 0, dt, t);
      if (dPlayer < 9) p.armR.rotation.x = p.isManolito ? -1.25 + Math.sin(t * 4) * 0.12 : -0.7 + Math.sin(t * 3.2) * 0.18; // Manolito señala; el resto, «pasa, pasa»
      continue;
    }
    if (p.isAndorra && state.playing && dPlayer < 8) {
      p.chatCd = Math.max(0, (p.chatCd || 0) - dt);
      if (p.chatCd <= 0 && p.scared <= 0) {
        shout(p, pick(ANDORRA_LINES), 2.2);
        p.chatCd = rand(14, 26);
      }
    }
    if (p.isAlcaniz && state.playing && dPlayer < 8) {
      p.chatCd = Math.max(0, (p.chatCd || 0) - dt);
      if (p.chatCd <= 0 && p.scared <= 0) {
        shout(p, pick(['¡Tres kebabs tenemos!', 'El de la plaza, el mejor.', '¿Has probado el dürüm?', 'Alcañiz, capital del kebab 🥙']), 2.2);
        p.chatCd = rand(14, 26);
      }
    }
    if (p.isGuard && state.wanted > 0 && dPlayer < 75 && state.playing) {
      // El guardia a pie persigue y puede detenerte si te quedas quieto
      p.heading = angLerp(p.heading, Math.atan2(px - p.x, pz - p.z), dt * 6);
      sp = dPlayer > 2.4 ? 5.4 : 0;
      if (dPlayer < 2.6 && (state.inCar ? Math.abs(state.inCar.speed) : playerState.speed) < 3.2) {
        state.bust += dt * 0.8;
        if (state.bust > 0.4) toast(`🚔 ¡Alto! Detención en ${Math.max(0, 2.6 - state.bust).toFixed(1)} s…`, 0.6);
        if (state.bust > 2.6) { bustPlayer(); return; }
      }
      if (Math.random() < dt * 0.25) shout(p, '¡Alto a la Guardia Civil!', 1.6);
    } else if (p.scared > 0 || (state.inCar && carSpeed > 3.5 && dPlayer < 16)) {
      // Esquiva hacia el lado libre, no solo en línea recta
      const away = Math.atan2(p.x - px, p.z - pz);
      const side = Math.sin(away - p.heading) >= 0 ? 0.55 : -0.55;
      p.heading = angLerp(p.heading, away + side, dt * 6);
      sp = 4.8;
    } else if (p.wait > 0) {
      p.wait -= dt;
      if (p.wait <= 0) { const spot = p.isMohamed ? pick(MOHAMED_SPOTS) : routineSpot(p); p.tx = spot[0] + rand(-6, 6); p.tz = spot[1] + rand(-6, 6); }
    } else {
      if (dist2d(p.x, p.z, p.tx, p.tz) < 2.2) p.wait = rand(1.5, 6);
      else { p.heading = angLerp(p.heading, Math.atan2(p.tx - p.x, p.tz - p.z), dt * 3.2); sp = p.speed; }
    }
    if (sp > 0) { p.x += Math.sin(p.heading) * sp * dt; p.z += Math.cos(p.heading) * sp * dt; collideCircle(p, 0.5); }
    p.group.position.set(p.x, groundHeight(p.x, p.z), p.z);
    p.group.rotation.y = p.heading;
    animatePerson(p, sp, dt, t);
  }
}
function updatePolice(dt, t) {
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  const wantCount = state.wanted === 0 ? 0 : Math.min(1 + Math.floor(state.wanted / 2), 4);
  policeCars.forEach((car, i) => {
    if (car.stolen) { car.active = false; return; } // patrulla robada: ya no persigue
    const should = i < wantCount;
    if (should && !car.active) {
      car.active = true; car.group.visible = true; car.health = 100;
      const a = rand(0, Math.PI * 2);
      car.x = px + Math.sin(a) * 95; car.z = pz + Math.cos(a) * 95;
      car.heading = Math.atan2(px - car.x, pz - car.z); car.speed = 0;
    } else if (!should && car.active) { car.active = false; car.group.visible = false; }
    if (!car.active) return;
    const d = dist2d(car.x, car.z, px, pz);
    const desired = Math.atan2(px - car.x, pz - car.z);
    let dh = (desired - car.heading) % (Math.PI * 2);
    if (dh > Math.PI) dh -= Math.PI * 2; if (dh < -Math.PI) dh += Math.PI * 2;
    car.steer = clamp(dh * 1.5, -0.6, 0.6);
    car.heading += clamp(dh, -dt * 1.5, dt * 1.5) * clamp(Math.abs(car.speed) / 7, 0.3, 1);
    const target = d < 7 ? 0 : 15 + state.wanted * 2.6;
    car.speed = lerp(car.speed, target, clamp(dt * 1.1, 0, 1));
    car.x += Math.sin(car.heading) * car.speed * dt;
    car.z += Math.cos(car.heading) * car.speed * dt;
    collideCircle(car, 1.85);
    syncCarMesh(car, dt);
    if (car.beacon) {
      const phase = Math.sin(t * 11 + i * 2) > 0;
      car.beacon.userData.b1.material.emissiveIntensity = phase ? 3.2 : 0.15;
      car.beacon.userData.b2.material.emissiveIntensity = phase ? 0.15 : 3.2;
    }
  });
  const playerSpeed = state.inCar ? Math.abs(state.inCar.speed) : playerState.speed;
  const close = policeCars.some(c => c.active && dist2d(c.x, c.z, px, pz) < 8.5);
  if (close && playerSpeed < 3.2 && state.wanted > 0) {
    state.bust += dt;
    if (state.bust > 0.4) toast(`🚔 ¡Alto! Detención en ${Math.max(0, 2.6 - state.bust).toFixed(1)} s…`, 0.6);
    if (state.bust > 2.6) bustPlayer();
  } else state.bust = Math.max(0, state.bust - dt * 1.6);
  state.shopCd = Math.max(0, state.shopCd - dt);
  state.heat = Math.max(0, state.heat - dt * 0.03); // el calor se enfría despacio
  if (state.wanted > 0) {
    const policeNear = policeCars.some(c => c.active && dist2d(c.x, c.z, px, pz) < 48) ||
      peds.some(p => p.isGuard && p.fallen <= 0 && dist2d(p.x, p.z, px, pz) < 34);
    if (!policeNear) {
      const far = !policeCars.some(c => c.active && dist2d(c.x, c.z, px, pz) < 110);
      state.wantedTimer -= dt * (far ? 1.8 : 1); // lejos de la policía, baja antes
      if (state.wantedTimer <= 0) {
        state.wanted--; state.wantedTimer = 26;
        toast(state.wanted === 0 ? '✅ La Guardia Civil te ha perdido de vista.' : 'La búsqueda baja a ' + state.wanted + ' ★');
        updateHUD();
      }
    }
  }
  if (sirenGain) {
    let nearest = 1e9;
    for (const c of policeCars) if (c.active) nearest = Math.min(nearest, dist2d(c.x, c.z, px, pz));
    const ownSiren = state.sirenOn && state.inCar && state.inCar.police;
    const vol = ownSiren ? 0.02 : nearest < 130 ? 0.02 * clamp(1 - nearest / 140, 0.08, 1) : 0;
    sirenGain.gain.setTargetAtTime(!state.muted ? vol : 0, AC ? AC.currentTime : 0, 0.08);
    if (sirenOsc) sirenOsc.frequency.value = 720 + Math.sin(t * 5.2) * 190;
  }
}

function updateCrimeProps(dt, t) {
  for (const car of cars) {
    if (car.alarmT > 0) {
      car.alarmT -= dt;
      const blink = Math.sin(t * 14) > 0;
      car.headMat.emissiveIntensity = blink ? 3 : 0.1;
      car.tailMat.emissiveIntensity = blink ? 0.2 : 2.6;
    }
    if (car === state.inCar && car.police && car.beacon) {
      const phase = state.sirenOn && Math.sin(t * 11) > 0;
      car.beacon.userData.b1.material.emissiveIntensity = phase ? 3.2 : state.sirenOn ? 0.15 : 0.6;
      car.beacon.userData.b2.material.emissiveIntensity = state.sirenOn && !phase ? 3.2 : state.sirenOn ? 0.15 : 0.6;
    }
  }
  for (const b of breakables) {
    if (!b.broken) continue;
    if (b.fallT > 0 && b.fallT < 1) {
      b.fallT = Math.min(1, b.fallT + dt * 2.4);
      const k = b.fallT * b.fallT;
      b.obj.rotation.set(Math.cos(b.fallDir) * k * 1.45, b.rot, -Math.sin(b.fallDir) * k * 1.45);
      b.obj.position.y = b.y + (b.kind === 'lamp' ? 0.25 * k : 0.35 * k);
    }
    b.respawn -= dt;
    if (b.respawn <= 0) {
      b.broken = false; b.fallT = 0;
      b.obj.rotation.set(0, b.rot, 0);
      b.obj.position.set(b.x, b.y, b.z);
    }
  }
}

// --- Actualización del mundo vivo -------------------------------------------
let ambientT = { bird: 2, cricket: 3, water: 1, chat: 5 };
let lastBellHour = Math.floor(state.time);
function updateLiving(dt, t) {
  updateEyes(dt, t);
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  const hour = state.time, isDay = hour >= 7.5 && hour < 21.5;
  // Pájaros en círculos, con aleteo
  for (const b of birds) {
    b.a += dt * b.sp;
    const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r;
    b.g.position.set(x, b.h + Math.sin(t * 0.9 + b.ph) * 2.2, z);
    b.g.rotation.y = Math.atan2(-Math.sin(b.a) * Math.sign(b.sp), Math.cos(b.a) * Math.sign(b.sp));
    const flap = Math.sin(t * 9 + b.ph) * 0.75;
    b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
    b.g.visible = dist2d(px, pz, x, z) < 420;
  }
  // Niños persiguiendo la pelota en la plaza (de día)
  if (isDay && state.playing) {
    for (const kid of kidPeds) {
      if (kid.fallen > 0 || kid.scared > 0) continue;
      kid.tx = kidBall.position.x; kid.tz = kidBall.position.z; kid.wait = 0;
      if (dist2d(kid.x, kid.z, kidBall.position.x, kidBall.position.z) < 1.5 && Math.random() < dt * 1.6) {
        kidBall.userData.vx = rand(-7, 7); kidBall.userData.vz = rand(-5, 5);
        if (Math.random() < 0.3) shout(kid, pick(['¡Pásala!', '¡Gol!', '¡Mía, mía!']), 1.5);
      }
    }
  }
  if (kidBall.userData.vx !== undefined) {
    kidBall.position.x += kidBall.userData.vx * dt;
    kidBall.position.z += kidBall.userData.vz * dt;
    kidBall.userData.vx *= (1 - dt * 1.1); kidBall.userData.vz *= (1 - dt * 1.1);
    kidBall.position.x = clamp(kidBall.position.x, -26, 26);
    kidBall.position.z = clamp(kidBall.position.z, 2, 30);
    kidBall.position.y = 0.42 + Math.abs(Math.sin(t * 5)) * Math.min(0.35, Math.hypot(kidBall.userData.vx, kidBall.userData.vz) * 0.05);
    kidBall.rotation.x += dt * 3;
  }
  // Abuelos y gente de terraza sentados de día; de noche, a casa
  for (const p of seatedPeds) {
    if (p.fallen > 0 || p.scared > 0) continue;
    if (hour >= 9 && hour < 21.5) {
      p.wentHome = false;
      p.x = p.seat.x; p.z = p.seat.z; p.heading = p.seat.heading; p.wait = 2;
      p.group.position.set(p.x, groundHeight(p.x, p.z) - 0.38, p.z);
      p.group.rotation.y = p.heading;
      animatePerson(p, 0, dt, t);
      p.legL.rotation.x = -1.35; p.legR.rotation.x = -1.25;
      p.armL.rotation.x = -0.45 + Math.sin(t * 1.4 + p.phase) * 0.16; // tertulia con gestos
      p.armR.rotation.x = -0.35 + Math.cos(t * 1.1 + p.phase) * 0.2;
      p.chatCd -= dt;
      if (state.playing && p.chatCd <= 0 && dist2d(px, pz, p.x, p.z) < 26) {
        shout(p, pick(['En mis tiempos, la Rompida…', '¿Has visto qué melocotones?', 'Siéntate un rato, hombre.', 'El ojo de Buñuel nos vigila 👁']), 2.4);
        p.chatCd = rand(16, 34);
      }
    } else if (!p.wentHome) {
      p.wentHome = true;
      const home = pick(HOME_SPOTS); p.tx = home[0]; p.tz = home[1]; p.wait = 0;
    }
  }
  // Perros siguiendo a su dueño, rabo contento
  for (const dog of dogs) {
    const o = dog.owner;
    const tx = o.x - Math.sin(o.heading) * 1.7 + Math.cos(o.heading) * 0.8;
    const tz = o.z - Math.cos(o.heading) * 1.7 - Math.sin(o.heading) * 0.8;
    const d = dist2d(dog.x, dog.z, tx, tz);
    if (d > 0.7) {
      const sp = clamp(d * 1.6, 1.2, 5.2);
      dog.heading = angLerp(dog.heading, Math.atan2(tx - dog.x, tz - dog.z), dt * 6);
      dog.x += Math.sin(dog.heading) * sp * dt;
      dog.z += Math.cos(dog.heading) * sp * dt;
      dog.ph += dt * sp * 3.2;
    }
    dog.g.position.set(dog.x, groundHeight(dog.x, dog.z) + Math.abs(Math.sin(dog.ph)) * 0.05, dog.z);
    dog.g.rotation.y = dog.heading;
    dog.tail.rotation.y = Math.sin(t * 11 + dog.ph) * 0.55;
    dog.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(dog.ph + (i % 2) * Math.PI) * (d > 0.7 ? 0.55 : 0.05); });
    dog.g.visible = dist2d(px, pz, dog.x, dog.z) < 220;
  }
  if (!state.playing || introActive()) return;
  // Conversaciones de pueblo cerca del jugador
  ambientT.chat -= dt;
  if (ambientT.chat <= 0) {
    ambientT.chat = rand(7, 15);
    const near = peds.filter(p => !p.isGuard && !p.stationary && !p.isWorker && !p.isBoss && !p.isKid &&
      p.fallen <= 0 && p.scared <= 0 && dist2d(px, pz, p.x, p.z) < 30 && dist2d(px, pz, p.x, p.z) > 4);
    if (near.length) shout(pick(near), pick(CHAT_LINES), 2.3);
  }
  // Ambiente sonoro suave según hora y sitio
  if (AC && !state.muted) {
    ambientT.bird -= dt; ambientT.cricket -= dt; ambientT.water -= dt;
    if (isDay && ambientT.bird <= 0) { sfx.bird(); ambientT.bird = rand(2.5, 7); }
    if (!isDay && ambientT.cricket <= 0) { sfx.cricket(); ambientT.cricket = rand(1.6, 4); }
    const nearWater = dist2d(px, pz, 28, 420) < 130 || (px > 225 && px < 355 && pz > -80 && pz < 300);
    if (nearWater && ambientT.water <= 0) { sfx.water(); ambientT.water = rand(1.2, 2.6); }
  }
  // Campanas de la iglesia a las horas en punto (tope de toques, sin atronar)
  const bellHour = Math.floor(state.time);
  if (bellHour !== lastBellHour) {
    lastBellHour = bellHour;
    const strikes = Math.min(bellHour % 12 || 12, 4);
    const dChurch = dist2d(px, pz, 34, -26);
    const vol = clamp(0.16 - dChurch / 2600, 0.035, 0.14);
    for (let i = 0; i < strikes; i++) setTimeout(() => sfx.bell(vol), i * 1150);
    if (dChurch < 130) toast(`🔔 Campanas de la Esperanza: las ${String(bellHour).padStart(2, '0')}:00 en Calanda.`, 3);
  }
  // Pesca
  if (fishing.phase !== 'idle') {
    fishing.t += dt;
    player.armR.rotation.x = -0.95 + Math.sin(t * 1.8) * 0.08;
    if ((state.inCar && !state.inCar.boat) || (fishing.spot && !state.inCar && dist2d(px, pz, fishing.spot.x, fishing.spot.z) > 9)) {
      fishing.phase = 'idle'; fishingRod.visible = false;
      toast('🎣 Recoges la caña. El embalse seguirá ahí.', 2.4);
    } else if (fishing.phase === 'waiting' && fishing.t >= fishing.biteAt) {
      fishing.phase = 'bite'; fishing.t = 0;
      sfx.splash();
      toast('🎣 ¡Pica! ¡Pulsa Acción/E ahora!', 1.6);
      spawnParticles(px + Math.sin(playerState.heading) * 5, 0.7, pz + Math.cos(playerState.heading) * 5, 0x9fd4ee, 10, 2, 0.7);
    } else if (fishing.phase === 'bite' && fishing.t > 1.45) {
      fishing.phase = 'idle'; fishingRod.visible = false;
      toast('🎣 Se ha escapado… otra vez será. Sin prisas.', 2.8);
    }
  }
  drumCd = Math.max(0, drumCd - dt);
  petancaCd = Math.max(0, petancaCd - dt);
  if (petancaAnim) {
    petancaAnim.t += dt / 1.15;
    const k = Math.min(1, petancaAnim.t);
    petancaBall.position.set(
      lerp(petancaAnim.x0, petancaAnim.x1, k),
      groundHeight(petancaAnim.x1, petancaAnim.z1) + 0.24 + Math.sin(k * Math.PI) * 1.5,
      lerp(petancaAnim.z0, petancaAnim.z1, k));
    if (k >= 1) {
      const d = dist2d(petancaAnim.x1, petancaAnim.z1, PETANCA.x, PETANCA.z);
      petancaAnim = null;
      if (d < 2.1) {
        state.petancaWins++; state.money += 15; sfx.money();
        toast(`🎯 ¡Pegada al boliche! Los abuelos aplauden: +15 € (petancas ganadas: ${state.petancaWins})`, 3.8);
        save(); updateHUD();
      } else toast(d < 4 ? '🎯 Cerca, cerca… «¡Casi, chaval!»' : '🎯 Lejos del boliche. «La próxima, con más muñeca.»', 3);
      setTimeout(() => { petancaBall.visible = false; }, 2600);
    }
  }
  // Carrera tranquila por aros verdes, sin fallar nunca
  if (RACE.idx >= 0) {
    RACE.t += dt;
    raceMarker.rotation.y += dt * 1.4;
    const [rx, rz] = RACE.points[RACE.idx];
    if (dist2d(px, pz, rx, rz) < 7) {
      RACE.idx++;
      sfx.pickup();
      spawnParticles(rx, 2.4, rz, 0x51d88a, 16, 3.4, 1);
      if (RACE.idx >= RACE.points.length) {
        const reward = Math.max(30, Math.round(110 - RACE.t * 0.55));
        state.money += reward; state.racesDone++;
        RACE.best = RACE.best ? Math.min(RACE.best, RACE.t) : RACE.t;
        toast(`🏁 Carrera tranquila completada en ${Math.round(RACE.t)} s: +${reward} €. Sin prisas, como debe ser.`, 4.5);
        sfx.mission(); RACE.idx = -1; raceMarker.visible = false;
        save(); updateHUD();
      } else {
        const [nx, nz] = RACE.points[RACE.idx];
        raceMarker.position.set(nx, groundHeight(nx, nz), nz);
        toast(`🏁 Aro ${RACE.idx}/${RACE.points.length} · ${Math.round(RACE.t)} s · sigue el aro verde`, 2.6);
      }
    }
  }
}

// --- Día/noche, cámara, zonas y mapas --------------------------------------
const skyDay = new THREE.Color(0x87bfe8), skyDusk = new THREE.Color(0xf2a56b),
      skyNight = new THREE.Color(0x0d1526), fogDay = new THREE.Color(0xa8c8e8), tmpColor = new THREE.Color();
function updateSky(dt) {
  state.time = (state.time + dt / 150) % 24;
  const ang = (state.time - 6) / 12 * Math.PI;
  const elev = Math.sin(ang);
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  sun.position.set(px + Math.cos(ang) * 320, Math.max(elev, -0.25) * 340 + 30, pz + 150);
  sun.target.position.set(px, 0, pz);
  sun.intensity = clamp(elev, 0, 1) * 2.5;
  sun.color.setHSL(0.1, clamp(0.75 - elev, 0.08, 0.7), 0.72);
  hemi.intensity = 0.22 + clamp(elev, 0, 1) * 0.68;
  const dayF = clamp((elev + 0.12) / 0.45, 0, 1);
  const duskF = clamp(1 - Math.abs(elev) / 0.32, 0, 1) * (state.time > 4 && state.time < 21 ? 1 : 0);
  tmpColor.copy(skyNight).lerp(skyDay, dayF).lerp(skyDusk, duskF * 0.55);
  scene.background.copy(tmpColor);
  // Degradado de la cúpula: cenit azul profundo, horizonte cálido al atardecer
  skyUniforms.topColor.value.setHex(0x0a1226).lerp(new THREE.Color(0x3f83cc), dayF).lerp(new THREE.Color(0x5a6aa8), duskF * 0.5);
  skyUniforms.horizonColor.value.copy(tmpColor).lerp(new THREE.Color(0xff9a4d), duskF * 0.65);
  skyDome.position.set(px, 0, pz);
  renderer.toneMappingExposure = 1.02 + dayF * 0.1 + duskF * 0.05;
  cloudMat.color.setHex(0xffffff).lerp(new THREE.Color(0xffc9a3), duskF * 0.8).lerp(new THREE.Color(0x2a3448), clamp(-elev, 0, 1) * 0.85);
  cloudMat.emissiveIntensity = 0.04 + dayF * 0.1;
  scene.fog.color.copy(tmpColor).lerp(fogDay, dayF * 0.4);
  scene.fog.near = (200 + dayF * 90) * qualityPreset().fogFar; scene.fog.far = (620 + dayF * 330) * qualityPreset().fogFar;
  hemi.color.setHex(0xcfe8ff).lerp(new THREE.Color(0xffb37a), duskF * 0.55).lerp(new THREE.Color(0x33415e), clamp(-elev, 0, 1) * 0.7);
  hemi.groundColor.setHex(0x8a7a5a).lerp(new THREE.Color(0x1c1a24), clamp(-elev, 0, 1) * 0.75);
  sunBall.position.set(px + Math.cos(ang) * 950, elev * 760, pz - 420);
  sunGlow.position.copy(sunBall.position);
  sunGlow.material.opacity = clamp(elev + 0.25, 0, 1) * (0.55 + duskF * 0.45);
  moonBall.position.set(px - Math.cos(ang) * 950, -elev * 700 + 120, pz + 380);
  starMat.opacity = clamp(-elev * 1.6, 0, 0.95);
  const night = clamp(-elev * 2.2 + 0.25, 0, 1);
  MAT.lampHead.emissiveIntensity = night * 2.6;
  lampGlowMat.opacity = night * 0.5; // halo de las farolas
  TEX.waterBump.offset.x = (performance.now() * 0.000012) % 1; // agua en movimiento
  TEX.waterBump.offset.y = (performance.now() * 0.000008) % 1;
  MAT.water.color.setHex(0x2e7fa8).lerp(new THREE.Color(0xd97b4a), duskF * 0.35).lerp(new THREE.Color(0x14283e), clamp(-elev, 0, 1) * 0.7);
  MAT.window.emissiveIntensity = night * 0.85;
  plazaLight.intensity = night * 260;
  // Farolas cercanas con luz real (pool según calidad): tiñen el suelo
  {
    const want = qualityPreset().lampLights;
    lampPoolT -= dt;
    if (lampPoolT <= 0) {
      lampPoolT = 0.5;
      lampPoolCache = night > 0.05 && want > 0
        ? instanced.lampGlow.map(l => ({ l, d: dist2d(px, pz, l.x, l.z) })).sort((a, b) => a.d - b.d).slice(0, want)
        : [];
    }
    const near = lampPoolCache;
    lampLightPool.forEach((pl, i) => {
      const hit = near[i];
      if (hit && hit.d < 95) { pl.position.set(hit.l.x, 5.2, hit.l.z); pl.intensity = night * 95; }
      else pl.intensity = 0;
    });
  }
  // Hierba meciéndose con el cierzo (rotación barata del conjunto instanciado)
  if (grassState.mesh && grassState.mesh.visible && (quality === 'alta' || quality === 'ultra')) {
    const tNow = performance.now() * 0.001;
    grassState.mesh.rotation.z = Math.sin(tNow * 1.7) * 0.006;
    grassState.mesh.rotation.x = Math.cos(tNow * 1.3) * 0.004;
  }
  foamMat.opacity = 0.32 + Math.sin(performance.now() * 0.0016) * 0.16 + duskF * 0.1;
  if (christmasLights) christmasLights.material.opacity = 0.18 + night * 0.82;
  for (const car of cars) {
    car.headMat.emissiveIntensity = night * 2.4;
    car.tailMat.emissiveIntensity = 0.25 + night * 1.4;
    car.headlight.intensity = (car === state.inCar) ? night * 320 : 0;
  }
  for (const c of clouds) { c.position.x += dt * 2.1; if (c.position.x > 720) c.position.x = -720; }
  for (const w of waterMeshes) w.position.y = (w.geometry.type === 'CircleGeometry' ? 0.35 : 0.12) + Math.sin(performance.now() * 0.0012 + w.position.x * 0.05) * 0.045;
  if (engineGain && engineOsc) {
    if (state.inCar && !state.muted) {
      engineGain.gain.setTargetAtTime(0.028 + Math.abs(state.inCar.speed) / 38 * 0.04, AC.currentTime, 0.06);
      engineOsc.frequency.value = 52 + Math.abs(state.inCar.speed) * 3.4 + (inputVector().y < 0 ? 14 : 0);
    } else engineGain.gain.setTargetAtTime(0, AC.currentTime, 0.06);
  }
}
const camTarget = new THREE.Vector3(0, 2, 26);
function cameraBlockedAt(x, z) {
  // ¿Hay una pared/edificio en este punto de la trayectoria de la cámara?
  for (const c of colliders) {
    if (c.hw < 1.2 && c.hd < 1.2) continue; // mobiliario bajo: no tapa la cámara
    const dx = x - c.x, dz = z - c.z;
    if (Math.abs(dx) > c.hw + c.hd + 0.5 || Math.abs(dz) > c.hw + c.hd + 0.5) continue;
    const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
    if (Math.abs(lx) < c.hw + 0.35 && Math.abs(lz) < c.hd + 0.35) return true;
  }
  return false;
}
function cameraSafeDist(focus, dist) {
  // Acorta la distancia hasta antes del primer obstáculo: no atraviesa paredes
  const dirX = Math.sin(camYaw) * Math.cos(camPitch), dirZ = Math.cos(camYaw) * Math.cos(camPitch);
  const steps = 14;
  for (let i = 2; i <= steps; i++) {
    const d = dist * i / steps;
    if (cameraBlockedAt(focus.x + dirX * d, focus.z + dirZ * d))
      return Math.max(2.1, dist * (i - 1) / steps);
  }
  return dist;
}
function updateCamera(dt) {
  camIdleT += dt;
  const focus = state.inCar
    ? new THREE.Vector3(state.inCar.x, groundHeight(state.inCar.x, state.inCar.z) + 1.7, state.inCar.z)
    : new THREE.Vector3(playerState.x, playerState.y + 1.85, playerState.z);
  if (!dragging && settings.autoCam && camIdleT > 2.4) {
    // Recolocación suave tras el personaje/coche si no tocas la cámara
    const heading = state.inCar ? state.inCar.heading : playerState.heading;
    const speed = state.inCar ? Math.abs(state.inCar.speed) : playerState.speed;
    if (speed > (state.inCar ? 3.5 : 1.8))
      camYaw = angLerp(camYaw, heading + Math.PI, clamp(dt * (settings.reduceMotion ? 0.7 : state.inCar ? 1.5 : 1.0), 0, 1));
  }
  const baseDist = [11, 6.5, 19][state.camMode] * (state.inCar ? 1.45 : 1);
  let dist = clamp(baseDist + (camDist - 11) * 0.55, 4.5, 34);
  const inside = !state.inCar && (kebabAt(playerState.x, playerState.z, 0.4) || interiorAt(playerState.x, playerState.z, 0.4));
  if (inside) dist = Math.min(dist, 5.2); // en interiores, cámara cercana y estable
  dist = cameraSafeDist(focus, dist);
  const cx = focus.x + Math.sin(camYaw) * Math.cos(camPitch) * dist;
  const cz = focus.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
  const cy = focus.y + Math.sin(camPitch) * dist + 0.6;
  const k = clamp(dt * (settings.reduceMotion ? 5 : 7.5), 0, 1);
  camera.position.lerp(new THREE.Vector3(cx, Math.max(cy, groundHeight(cx, cz) + 1.05), cz), k);
  camTarget.lerp(focus, clamp(dt * 11, 0, 1));
  camera.lookAt(camTarget);
  const fovBoost = settings.reduceMotion ? 5 : 12;
  const targetFov = state.inCar ? 58 + clamp(Math.abs(state.inCar.speed) / 38, 0, 1) * fovBoost : 58;
  if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov = lerp(camera.fov, targetFov, clamp(dt * 2.6, 0, 1)); camera.updateProjectionMatrix(); }
}
function updateZoneAndPoi() {
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  let best = '', bd = 1e9;
  for (const [x, z, r, name] of ZONES) {
    const d = dist2d(px, pz, x, z);
    if (d < r && d < bd) { bd = d; best = name; }
  }
  if (!best) best = roadNameAt(px, pz) || 'Término de Calanda';
  if (best !== state.zone) { state.zone = best; $('zone-label').textContent = best; }
  let poi = null, pd = 1e9;
  for (const p of POIS) { const d = dist2d(px, pz, p.x, p.z); if (d < p.r && d < pd) { pd = d; poi = p; } }
  if (poi && !state.discovered.has(poi.name)) { state.discovered.add(poi.name); }
  if (poi !== state.poi) {
    state.poi = poi;
    if (poi) { $('poi-name').textContent = '📍 ' + poi.name; $('poi-desc').textContent = poi.desc; $('poi-card').classList.remove('hidden'); }
    else $('poi-card').classList.add('hidden');
  }
}
const mm = $('minimap').getContext('2d');
// Minimapa giratorio estilo GTA: el mundo rota con la cámara y el jugador
// siempre mira hacia arriba; la N orbita por el borde para orientarse.
// (El mapa completo de Tab sigue fijo, con el norte arriba.)
function minimapDelta(dx, dz) {
  // Delante de la cámara en el mundo: F = (-sin(camYaw), -cos(camYaw)).
  // Derecha de la cámara: R = (cos(camYaw), -sin(camYaw)).
  const cos = Math.cos(camYaw), sin = Math.sin(camYaw);
  return [(dx * cos - dz * sin), (dx * sin + dz * cos)]; // [derecha, detrás]
}
function drawMinimap() {
  const S = 190, C = S / 2, scale = 0.62;
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  const toMap = (x, z) => {
    const [right, behind] = minimapDelta(x - px, z - pz);
    return [C + right * scale, C + behind * scale];
  };
  const poly = pts => {
    mm.beginPath();
    pts.forEach(([x, z], i) => { const [mx, my] = toMap(x, z); i ? mm.lineTo(mx, my) : mm.moveTo(mx, my); });
    mm.closePath();
  };
  const rect = (x1, z1, x2, z2) => poly([[x1, z1], [x2, z1], [x2, z2], [x1, z2]]);
  mm.clearRect(0, 0, S, S);
  mm.save();
  mm.beginPath(); mm.arc(C, C, C - 2, 0, Math.PI * 2); mm.clip();
  mm.fillStyle = '#77894f'; mm.fillRect(0, 0, S, S);
  mm.fillStyle = '#5f8f42'; rect(230, -520, 900, 620); mm.fill(); // huerta al este
  mm.strokeStyle = '#3d8ab5'; mm.lineWidth = 7; mm.lineCap = 'round';
  mm.beginPath(); [[300, -300], [292, 0], [292, 78], [215, 265], [70, 420]].forEach(([x, z], i) => { const [mx, my] = toMap(x, z); i ? mm.lineTo(mx, my) : mm.moveTo(mx, my); }); mm.stroke();
  mm.fillStyle = '#3d8ab5';
  const [ex, ey] = toMap(28, 452);
  mm.beginPath(); mm.ellipse(ex, ey, 62, 42, camYaw, 0, Math.PI * 2); mm.fill();
  { // La Calandina: explanada industrial con naves
    mm.fillStyle = '#9aa5ad'; rect(CALANDINA.minX, CALANDINA.minZ, CALANDINA.maxX, CALANDINA.maxZ); mm.fill();
    mm.fillStyle = '#dfe5e8'; rect(166, 311, 294, 351); mm.fill();
    mm.strokeStyle = '#14532d'; mm.lineWidth = 2;
    rect(CALANDINA.minX, CALANDINA.minZ, CALANDINA.maxX, CALANDINA.maxZ); mm.stroke();
    const [lx, ly] = toMap(CALANDINA.cx, CALANDINA.cz);
    if (lx > -40 && lx < S + 40 && ly > -20 && ly < S + 20) {
      mm.font = 'bold 10px Arial'; mm.textAlign = 'center';
      mm.fillStyle = 'rgba(255,252,240,.85)';
      const w = mm.measureText('🍑 LA CALANDINA').width;
      mm.fillRect(lx - w / 2 - 3, ly - 8, w + 6, 15);
      mm.fillStyle = '#14532d'; mm.fillText('🍑 LA CALANDINA', lx, ly + 3);
    }
    const [tx2, ty2] = toMap(CALANDINA.torba.x, CALANDINA.torba.z);
    mm.fillStyle = '#d9820f'; mm.strokeStyle = '#7a1f2b'; mm.lineWidth = 1.8;
    mm.beginPath(); mm.arc(tx2, ty2, 7, 0, Math.PI * 2); mm.fill(); mm.stroke();
    mm.font = 'bold 8px Arial'; mm.textAlign = 'center'; mm.fillStyle = '#fff';
    mm.fillText('TORBA', tx2, ty2 + 3);
    const [lbx, lby] = toMap(CALANDINA.lab.x, CALANDINA.lab.z);
    mm.fillStyle = '#274156'; mm.strokeStyle = '#7dd3fc'; mm.lineWidth = 1.6;
    mm.beginPath(); mm.arc(lbx, lby, 6, 0, Math.PI * 2); mm.fill(); mm.stroke();
    mm.font = 'bold 9px Arial'; mm.textAlign = 'center'; mm.fillStyle = '#bfe3ff';
    mm.fillText('🔬', lbx, lby + 3);
    const [vx2, vy2] = toMap(CALANDINA.vulca.x, CALANDINA.vulca.z);
    mm.fillStyle = '#274156'; mm.strokeStyle = '#ffd166'; mm.lineWidth = 1.6;
    mm.beginPath(); mm.arc(vx2, vy2, 6.5, 0, Math.PI * 2); mm.fill(); mm.stroke();
    mm.font = 'bold 7px Arial'; mm.textAlign = 'center'; mm.fillStyle = '#ffd166';
    mm.fillText('VULCA', vx2, vy2 + 2.5);
    const [mx3, my3] = toMap(CALANDINA.manolito.x, CALANDINA.manolito.z);
    mm.fillStyle = '#ffd166'; mm.strokeStyle = '#14532d'; mm.lineWidth = 1.6;
    mm.beginPath(); mm.arc(mx3, my3, 6, 0, Math.PI * 2); mm.fill(); mm.stroke();
    mm.font = 'bold 9px Arial'; mm.fillStyle = '#14532d';
    mm.fillText('👓', mx3, my3 + 3);
  }
  { // Alcañiz: plaza y sus 3 kebabs en el minimapa
    mm.fillStyle = '#d9c9a8'; rect(ALCANIZ.cx - 72, ALCANIZ.cz - 62, ALCANIZ.cx + 72, ALCANIZ.cz + 66); mm.fill();
    mm.fillStyle = '#cbb894'; rect(ALCANIZ.cx - 39, ALCANIZ.cz - 29, ALCANIZ.cx + 39, ALCANIZ.cz + 19); mm.fill();
    for (const k of kebabs) {
      const [kx, ky] = toMap(k.cx, k.cz);
      mm.fillStyle = '#7a1f2b'; mm.strokeStyle = '#ffd166'; mm.lineWidth = 1.6;
      mm.beginPath(); mm.arc(kx, ky, 6, 0, Math.PI * 2); mm.fill(); mm.stroke();
      mm.font = 'bold 9px Arial'; mm.textAlign = 'center'; mm.fillStyle = '#ffe9a8';
      mm.fillText('🥙', kx, ky + 3);
    }
    const [ax, ay] = toMap(ALCANIZ.cx, ALCANIZ.cz - 34);
    if (ax > -50 && ax < S + 50 && ay > -20 && ay < S + 20) {
      mm.font = 'bold 10px Arial'; mm.textAlign = 'center';
      mm.fillStyle = 'rgba(255,252,240,.88)';
      const w = mm.measureText('ALCAÑIZ 🥙').width;
      mm.fillRect(ax - w / 2 - 3, ay - 8, w + 6, 15);
      mm.fillStyle = '#7a1f2b'; mm.fillText('ALCAÑIZ 🥙', ax, ay + 3);
    }
  }
  { // Andorra: casco minero, plaza, museo y chimenea en el minimapa
    mm.fillStyle = '#d9c9a8'; rect(ANDORRA.cx - 78, ANDORRA.cz - 72, ANDORRA.cx + 78, ANDORRA.cz + 78); mm.fill();
    mm.fillStyle = '#cbb894'; rect(ANDORRA.cx - 44, ANDORRA.cz - 29, ANDORRA.cx + 44, ANDORRA.cz + 29); mm.fill();
    const [mx2, my2] = toMap(ANDORRA.museum.x, -548);
    mm.fillStyle = '#2b2f36'; mm.strokeStyle = '#ffd166'; mm.lineWidth = 1.6;
    mm.beginPath(); mm.arc(mx2, my2, 6, 0, Math.PI * 2); mm.fill(); mm.stroke();
    mm.font = 'bold 9px Arial'; mm.textAlign = 'center'; mm.fillStyle = '#ffd166';
    mm.fillText('⛏️', mx2, my2 + 3);
    mm.fillStyle = 'rgba(120,128,136,0.55)'; rect(-483, -705, -397, -631); mm.fill(); // recinto térmico
    const [chx2, chy2] = toMap(ANDORRA.chimney.x, ANDORRA.chimney.z);
    mm.fillStyle = '#8c2f26'; mm.beginPath(); mm.arc(chx2, chy2, 4.5, 0, Math.PI * 2); mm.fill();
    const [ax2, ay2] = toMap(ANDORRA.cx, ANDORRA.cz - 38);
    if (ax2 > -50 && ax2 < S + 50 && ay2 > -20 && ay2 < S + 20) {
      mm.font = 'bold 10px Arial'; mm.textAlign = 'center';
      mm.fillStyle = 'rgba(255,252,240,.88)';
      const w = mm.measureText('ANDORRA ⛏️').width;
      mm.fillRect(ax2 - w / 2 - 3, ay2 - 8, w + 6, 15);
      mm.fillStyle = '#2b2f36'; mm.fillText('ANDORRA ⛏️', ax2, ay2 + 3);
    }
  }
  for (const [x1, z1, x2, z2, w, type] of ROADS) {
    mm.strokeStyle = type === 'track' ? '#b39b6d' : '#e8e2d2';
    mm.lineWidth = Math.max(2, w * scale * 0.8);
    const [ax, ay] = toMap(x1, z1), [bx, by] = toMap(x2, z2);
    mm.beginPath(); mm.moveTo(ax, ay); mm.lineTo(bx, by); mm.stroke();
  }
  const step = currentStep();
  const needsPermit = inCalandina(px, pz, 30) &&
    ((state.job && !hasPermit('job')) || (state.mission === 9 && missionPermitKind(state.step) && !hasPermit(missionPermitKind(state.step))));
  const markerAt = needsPermit ? [CALANDINA.manolito.x, CALANDINA.manolito.z]
    : step ? [step.x, step.z] : state.job
    ? (state.job.stage === 0 ? [CALANDINA.pallet.x, CALANDINA.pallet.z] : [CALANDINA.load.x, CALANDINA.load.z]) : null;
  if (markerAt) {
    let [mx, my] = toMap(markerAt[0], markerAt[1]);
    const d = Math.hypot(mx - C, my - C);
    if (d > C - 16) { mx = C + (mx - C) / d * (C - 16); my = C + (my - C) / d * (C - 16); }
    mm.fillStyle = '#ffd166'; mm.strokeStyle = '#7a5210'; mm.lineWidth = 2;
    mm.beginPath(); mm.arc(mx, my, 8 + Math.sin(performance.now() * 0.006) * 1.6, 0, Math.PI * 2); mm.fill(); mm.stroke();
    mm.fillStyle = '#7a5210'; mm.font = 'bold 11px Arial'; mm.textAlign = 'center'; mm.fillText('!', mx, my + 4);
  }
  if (state.pin) { // 📌 pin propio: flecha morada en el borde si queda lejos
    let [mx, my] = toMap(state.pin.x, state.pin.z);
    const d = Math.hypot(mx - C, my - C);
    const edge = d > C - 18;
    if (edge) { mx = C + (mx - C) / d * (C - 18); my = C + (my - C) / d * (C - 18); }
    mm.save(); mm.translate(mx, my);
    mm.rotate(Math.atan2(my - C, mx - C) + Math.PI / 2);
    mm.fillStyle = '#c084fc'; mm.strokeStyle = '#fff'; mm.lineWidth = 1.8;
    mm.beginPath(); mm.moveTo(0, -11); mm.lineTo(7, 7); mm.lineTo(0, 3); mm.lineTo(-7, 7); mm.closePath(); mm.fill(); mm.stroke();
    mm.restore();
    if (!edge) { mm.font = 'bold 12px Arial'; mm.textAlign = 'center'; mm.fillText('📌', mx, my - 12); }
  }
  for (const c of policeCars) if (c.active) { const [mx, my] = toMap(c.x, c.z); mm.fillStyle = Math.sin(performance.now() * 0.012) > 0 ? '#ff4444' : '#4466ff'; mm.beginPath(); mm.arc(mx, my, 5, 0, Math.PI * 2); mm.fill(); }
  // Cono de visión y flecha del jugador: siempre hacia arriba
  mm.fillStyle = 'rgba(255,255,255,.16)';
  mm.beginPath(); mm.moveTo(C, C);
  mm.arc(C, C, 46, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); mm.closePath(); mm.fill();
  mm.save(); mm.translate(C, C);
  mm.fillStyle = '#ffffff'; mm.strokeStyle = '#222'; mm.lineWidth = 1.6;
  mm.beginPath(); mm.moveTo(0, -11); mm.lineTo(7, 8); mm.lineTo(0, 4); mm.lineTo(-7, 8); mm.closePath(); mm.fill(); mm.stroke();
  mm.restore();
  mm.restore();
  // La N gira por el borde según la orientación de la cámara
  const [nr, nb] = minimapDelta(0, -1);
  const nx = C + nr * (C - 15), ny = C + nb * (C - 15);
  mm.fillStyle = 'rgba(10,14,28,.72)';
  mm.beginPath(); mm.arc(nx, ny, 11, 0, Math.PI * 2); mm.fill();
  mm.strokeStyle = 'rgba(255,255,255,.75)'; mm.lineWidth = 1.6; mm.stroke();
  mm.fillStyle = '#fff'; mm.font = 'bold 13px Arial'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
  mm.fillText('N', nx, ny + 0.5);
  mm.textBaseline = 'alphabetic';
}
// --- Teletransporte mediante el mapa ----------------------------------------
// Abrir el mapa (Tab / 🗺) y tocar una etiqueta/punto de lugar (o un botón
// de destino rápido) para teletransportarse directamente allí. NO hay
// teletransporte libre a cualquier punto: solo etiquetas, cada una con su
// spawnpoint revisado en un buen sitio y mirando al lugar. El destino se sanea:
// nunca dentro de un edificio, en agua profunda ni en una ladera imposible;
// si el punto elegido no vale, se busca el punto libre más cercano. En coche
// se viaja con el coche a la carretera más cercana. Las estrellas no se
// borran: la Guardia Civil tendrá que venir hasta ti.
const TELEPORT_DESTINATIONS = [
  { name: 'Plaza de España', icon: '🥁', x: 0, z: 26, heading: Math.PI },
  { name: 'Centro Buñuel', icon: '🎬', x: -84, z: -10, heading: Math.PI },
  { name: 'Templo del Pilar', icon: '⛪', x: 146, z: -58, heading: 2.6 },
  { name: 'La Calandina', icon: '🍑', x: 330, z: 365, heading: -Math.PI / 2 },
  { name: 'Alcañiz 🥙', icon: '🥙', x: 800, z: 10, heading: Math.PI },
  { name: 'Andorra ⛏️', icon: '⛏️', x: -330, z: -600, heading: Math.PI },
  { name: 'Museo Minero MWINAS', icon: '⛏️', x: -272, z: -560, heading: 0 },
  { name: 'Tu casa 🏠', icon: '🏠', x: 96, z: 54, heading: Math.PI },
  { name: 'Huerta del Guadalope', icon: '🌳', x: 424, z: 52, heading: -1.25 },
  { name: 'Almazara · aceite', icon: '🫒', x: -150, z: 148, heading: 0 },
  { name: 'Los Arcos', icon: '🌉', x: 196, z: 218, heading: 0.67 },
  { name: 'Puente Nuevo', icon: '🌉', x: 250, z: 84, heading: 1.74 },
  { name: 'Embalse (orilla)', icon: '💧', x: 178, z: 438, heading: -1.47 },
  { name: 'Desierto de Calanda', icon: '🌲', x: -392, z: -262, heading: Math.PI },
  { name: 'Plaza de toros', icon: '🐂', x: 160, z: 40, heading: Math.PI / 2 },
  { name: 'Monte Calvario', icon: '⛰', x: -222, z: -114, heading: Math.PI },
];
// Etiquetas del mapa completo: tocables con zona generosa. x/z = donde se
// dibuja la etiqueta; ax/az = punto de llegada seguro junto al sitio.
const MAP_LABELS = [
  { x: 0, z: 4, text: 'PLAZA DE ESPAÑA', name: 'Plaza de España', ax: 0, az: 26, heading: Math.PI },
  { x: -84, z: -34, text: 'Centro Buñuel', name: 'Centro Buñuel', ax: -84, az: -10, heading: Math.PI },
  { x: 158, z: -92, text: 'Templo del Pilar', name: 'Templo del Pilar', ax: 146, az: -58, heading: 2.6 },
  { x: -152, z: 30, text: 'Plaza de la Hoya', name: 'Plaza de la Hoya', ax: -152, az: 38, heading: Math.PI },
  { x: -116, z: 50, text: 'Arco de San Roque', name: 'Arco de San Roque', ax: -116, az: 50, heading: Math.PI },
  { x: 196, z: 40, text: 'Plaza de toros', name: 'Plaza de toros', ax: 160, az: 40, heading: Math.PI / 2 },
  { x: -222, z: -128, text: 'Monte Calvario', name: 'Monte Calvario', ax: -222, az: -114, heading: Math.PI },
  { x: 212, z: 238, text: 'Los Arcos', name: 'Los Arcos', ax: 196, az: 218, heading: 0.67 },
  { x: 288, z: 62, text: 'Puente Nuevo', name: 'Puente Nuevo', ax: 250, az: 84, heading: 1.74 },
  { x: 28, z: 452, text: 'EMBALSE', name: 'Embalse de Calanda (orilla)', ax: 178, az: 438, heading: -1.47 },
  { x: -392, z: -288, text: 'DESIERTO', name: 'Desierto de Calanda', ax: -392, az: -262, heading: Math.PI },
  { x: 400, z: 90, text: 'HUERTA · melocotón', name: 'Huerta del Guadalope', ax: 424, az: 52, heading: -1.25 },
  { x: -150, z: 168, text: 'ALMAZARA · aceite', name: 'Almazara · aceite del Bajo Aragón', ax: -150, az: 148, heading: 0 },
  { x: -330, z: 250, text: 'OLIVARES', name: 'Olivares', ax: -330, az: 250, heading: Math.PI / 2 },
  { x: CALANDINA.cx, z: CALANDINA.cz, text: '🍑 LA CALANDINA', name: 'La Calandina', ax: 330, az: 365, heading: -Math.PI / 2, color: '#14532d' },
  { x: CALANDINA.torba.x, z: 414, text: 'TORBA', name: 'La TORBA · La Calandina', ax: 226, az: 390, heading: Math.PI, color: '#7a1f2b' },
  { x: CALANDINA.vulca.x, z: 402, text: 'VULCAPALOTS 🦸', name: 'VULCAPALOTS · Don Juanito', ax: 250, az: 392, heading: Math.PI, color: '#274156' },
  { x: CALANDINA.lab.x, z: 338, text: 'LABORATORIO 🔬', name: 'Laboratorio · El Cristalero', ax: 190, az: 366, heading: -Math.PI / 2, color: '#274156' },
  { x: ALCANIZ.cx, z: ALCANIZ.cz - 24, text: 'ALCAÑIZ 🥙', name: 'Alcañiz · plaza de los 3 kebabs', ax: 800, az: 10, heading: Math.PI, color: '#7a1f2b' },
  { x: -380, z: 130, text: 'N-211', name: 'N-211', ax: -380, az: 108, heading: Math.PI / 2 },
  { x: 430, z: 140, text: 'N-420', name: 'N-420 · a Alcañiz', ax: 430, az: 112, heading: 1.46 },
  { x: -140, z: -330, text: 'A-1407 Andorra', name: 'A-1407 · a Andorra', ax: -122, az: -330, heading: Math.PI },
  { x: ANDORRA.cx, z: ANDORRA.cz - 30, text: 'ANDORRA ⛏️', name: 'Andorra · plaza e iglesia de la Natividad', ax: -330, az: -600, heading: Math.PI, color: '#2b2f36' },
  { x: 96, z: 42, text: 'TU CASA 🏠', name: 'Tu casa · calle Virgen del Campo', ax: 96, az: 54, heading: Math.PI, color: '#274156' },
  { x: ANDORRA.museum.x, z: -548, text: 'MUSEO MINERO ⛏️', name: 'Museo Minero MWINAS', ax: -272, az: -560, heading: 0, color: '#2b2f36' },
  { x: -440, z: -668, text: 'CENTRAL TÉRMICA 🏭', name: 'Central Térmica de Andorra', ax: -388, az: -652, heading: -1.05, color: '#8c2f26' },
  { x: ANDORRA.ermita.x, z: ANDORRA.ermita.z, text: 'San Macario', name: 'Ermita de San Macario', ax: -252, az: -666, heading: 2.6 },
  { x: 420, z: 380, text: 'A-226 Mas de las Matas', name: 'A-226 · a Mas de las Matas', ax: 424, az: 352, heading: 0.41 },
];
const teleportSel = { hoverLabel: null }; // solo etiquetas: sin destino libre
let pinMode = false; // 📌 modo pin: tocar el mapa pone pin (no teletransporta)
function setPin(x, z, name) {
  state.pin = { x: Math.round(x), z: Math.round(z), name: name || teleportPlaceName(x, z) };
  pinMode = false;
  updateBigmapDestUI(); drawBigmap(); updatePinHUD(); save();
  toast(`📌 Pin puesto en ${state.pin.name}. Sigue la flecha morada del minimapa.`, 3.4);
  vibrate(16);
}
function clearPin(silent = false) {
  if (!state.pin) return;
  state.pin = null; pinMode = false;
  updateBigmapDestUI(); updatePinHUD(); save();
  if (state.bigmap) drawBigmap();
  if (!silent) toast('📌 Pin quitado.', 2);
}
function updatePinHUD() {
  const el = $('pin-hud'); if (!el) return;
  if (!state.pin || !state.playing) { el.classList.add('hidden'); return; }
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  const d = Math.round(dist2d(px, pz, state.pin.x, state.pin.z));
  el.textContent = `📌 ${state.pin.name} · ${d} m`;
  el.classList.remove('hidden');
}
function updatePin(dt) {
  if (!state.pin || !state.playing) return;
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  if (dist2d(px, pz, state.pin.x, state.pin.z) < 9) {
    toast(`📌 ¡Has llegado a ${state.pin.name}!`, 3.2);
    vibrate([20, 50, 20]);
    clearPin(true);
    return;
  }
  updatePinHUD();
}
const RIVER_LINES = [
  { pts: [[300, -460], [292, -300], [300, -140], [288, 0], [292, 78], [262, 180], [215, 265], [150, 350], [70, 420]], half: 8.5 },
  { pts: [[-560, -40], [-420, 6], [-300, 34], [-180, 58], [-60, 66], [80, 70], [200, 76], [292, 78]], half: 5.5 },
];
function distToSegment(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - x1) * dx + (pz - z1) * dz) / L2, 0, 1);
  return { d: dist2d(px, pz, x1 + dx * t, z1 + dz * t), x: x1 + dx * t, z: z1 + dz * t, t };
}
const onBridge = (x, z) => distToSegment(x, z, 240, 86, 330, 70).d < 5.5;
function teleportInWater(x, z) {
  if (onBridge(x, z)) return false;
  const ex = (x - 28) / 146, ez = (z - 452) / 96; // elipse del embalse
  if (ex * ex + ez * ez < 0.97) return true;
  for (const river of RIVER_LINES)
    for (let i = 0; i < river.pts.length - 1; i++)
      if (distToSegment(x, z, ...river.pts[i], ...river.pts[i + 1]).d < river.half + 2) return true;
  return false;
}
function pointHitsCollider(x, z, radius) {
  for (const c of colliders) {
    const dx = x - c.x, dz = z - c.z;
    if (Math.abs(dx) > c.hw + c.hd + radius || Math.abs(dz) > c.hw + c.hd + radius) continue;
    const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
    if (Math.abs(lx) < c.hw + radius && Math.abs(lz) < c.hd + radius) return true;
  }
  return false;
}
function isSafeTeleportPoint(x, z, radius) {
  if (x < WORLD.minX + 4 || x > WORLD.maxX - 4 || z < WORLD.minZ + 4 || z > WORLD.maxZ - 4) return false;
  if (teleportInWater(x, z) || pointHitsCollider(x, z, radius)) return false;
  if (!onBridge(x, z)) { // nada de aparecer en una ladera imposible
    const h = groundHeight(x, z);
    for (const [ox, oz] of [[3, 0], [-3, 0], [0, 3], [0, -3]])
      if (Math.abs(groundHeight(x + ox, z + oz) - h) > 2.4) return false;
  }
  return true;
}
function nearestRoadPoint(x, z, radius) {
  const candidates = [];
  for (const [x1, z1, x2, z2, w] of ROADS) {
    const seg = distToSegment(x, z, x1, z1, x2, z2);
    if (seg.d > 95) continue;
    const len = dist2d(x1, z1, x2, z2), steps = Math.max(1, Math.floor(len / 9));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, cx = lerp(x1, x2, t), cz = lerp(z1, z2, t);
      candidates.push({ x: cx, z: cz, d: dist2d(x, z, cx, cz), heading: Math.atan2(x2 - x1, z2 - z1) });
    }
    candidates.push({ x: seg.x, z: seg.z, d: seg.d, heading: Math.atan2(x2 - x1, z2 - z1) });
  }
  candidates.sort((a, b) => a.d - b.d);
  for (const c of candidates) if (isSafeTeleportPoint(c.x, c.z, radius)) return c;
  return null;
}
function findSafeTeleport(x, z, inCar = false) {
  const radius = inCar ? 1.9 : 0.65;
  x = clamp(x, WORLD.minX + 4, WORLD.maxX - 4);
  z = clamp(z, WORLD.minZ + 4, WORLD.maxZ - 4);
  if (inCar) { // con el coche, a la carretera/superficie más cercana
    const road = nearestRoadPoint(x, z, radius);
    if (road) return { x: road.x, z: road.z, heading: road.heading, adjusted: road.d > 2, viaRoad: true };
  }
  if (isSafeTeleportPoint(x, z, radius)) return { x, z, adjusted: false };
  for (let r = 3; r <= 130; r += 3) { // anillos crecientes: el libre más cercano
    const n = Math.max(12, Math.floor(r * 1.6));
    for (let i = 0; i < n; i++) {
      const a = Math.PI + i / n * Math.PI * 2, cx = x + Math.sin(a) * r, cz = z + Math.cos(a) * r; // primero hacia el norte
      if (isSafeTeleportPoint(cx, cz, radius)) return { x: cx, z: cz, adjusted: true };
    }
  }
  return null;
}
function teleportPlaceName(x, z) {
  let poi = null, pd = 95;
  for (const p of POIS) { const d = dist2d(x, z, p.x, p.z); if (d < pd) { pd = d; poi = p; } }
  if (poi) return poi.name;
  let best = '', bd = 1e9;
  for (const [zx, zz, r, name] of ZONES) {
    const d = dist2d(x, z, zx, zz);
    if (d < r && d < bd) { bd = d; best = name; }
  }
  return best || roadNameAt(x, z) || 'Término de Calanda';
}
function bigmapToWorld(clientX, clientY) {
  const c = $('bigmap'), r = c.getBoundingClientRect();
  const px = (clientX - r.left) / (r.width || c.width) * c.width;
  const py = (clientY - r.top) / (r.height || c.height) * c.height;
  return {
    x: WORLD.minX + px / c.width * (WORLD.maxX - WORLD.minX),
    z: WORLD.minZ + py / c.height * (WORLD.maxZ - WORLD.minZ),
    px, py,
  };
}
// ¿Qué etiqueta/punto del mapa hay bajo el dedo o el ratón? Zona de toque
// generosa (pensada para móvil): la etiqueta entera con margen, o el punto
// verde de destino rápido con un radio amplio.
function bigmapLabelAt(clientX, clientY) {
  const c = $('bigmap');
  const { px, py } = bigmapToWorld(clientX, clientY);
  const sx = x => (x - WORLD.minX) / (WORLD.maxX - WORLD.minX) * c.width;
  const sz = z => (z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ) * c.height;
  let best = null, bestScore = 1e9;
  for (const l of MAP_LABELS) {
    const lx = sx(l.x), ly = sz(l.z);
    const halfW = Math.max(58, (l._w || l.text.length * 9) / 2 + 22), halfH = 24;
    const dx = Math.abs(px - lx), dy = Math.abs(py - ly);
    if (dx <= halfW && dy <= halfH) {
      const score = dx / halfW + dy / halfH;
      if (score < bestScore) { bestScore = score; best = l; }
    }
    // El punto de llegada también es tocable, con radio generoso
    const dd = Math.hypot(px - sx(l.ax), py - sz(l.az));
    if (dd < 30 && dd / 30 < bestScore) { bestScore = dd / 30; best = l; }
  }
  return best;
}
function updateBigmapDestUI() {
  const label = $('bigmap-dest');
  const pinBtn = $('btn-pin-mode'), clearBtn = $('btn-pin-clear');
  if (pinBtn) { pinBtn.classList.toggle('pin-active', pinMode); pinBtn.textContent = pinMode ? '📌 Toca el mapa…' : '📌 Poner pin'; }
  if (clearBtn) clearBtn.classList.toggle('hidden', !state.pin);
  if (!label) return;
  label.textContent = pinMode
    ? '📌 Toca cualquier punto del mapa para poner el pin (no teletransporta)'
    : teleportSel.hoverLabel
    ? `⚡ Toca la etiqueta para teletransportarte a ${teleportSel.hoverLabel.name}`
    : '📍 Toca una etiqueta para teletransportarte · o 📌 Poner pin para guiarte' +
      (state.pin ? ` · pin en ${state.pin.name}` : '') +
      (state.inCar ? ' · con el coche' : '') +
      (state.wanted > 0 ? ' · las estrellas te siguen' : '');
}
function teleportTo(x, z, name, arrivalHeading = null) {
  const blocked = teleportBlockedReason();
  if (blocked) { toast('🗺 ' + blocked); return false; }
  const car = state.inCar;
  const safe = findSafeTeleport(x, z, !!car);
  if (!safe) { toast('⚡ Destino no válido: no hay suelo firme cerca de ese punto.'); return false; }
  const place = name || teleportPlaceName(safe.x, safe.z);
  const fromX = car ? car.x : playerState.x, fromZ = car ? car.z : playerState.z;
  spawnParticles(fromX, groundHeight(fromX, fromZ) + 1.6, fromZ, 0x9fd4ee, 22, 3.2, 0.9, 1.5);
  initAudio(); sfx.teleport();
  const fade = $('fade');
  if (fade) { fade.style.opacity = 0.55; setTimeout(() => { fade.style.opacity = 0; }, 130); }
  if (car) {
    let heading = safe.heading ?? car.heading;
    // Orientación sensata: sin dar la vuelta al coche de golpe
    if (Math.cos(heading - car.heading) < 0) heading += Math.PI;
    car.x = safe.x; car.z = safe.z; car.heading = heading;
    car.speed = 0; car.vx = 0; car.vz = 0; car.steer = 0;
    syncCarMesh(car, 0.016);
    playerState.x = car.x; playerState.z = car.z;
    playerState.y = groundHeight(car.x, car.z); playerState.heading = heading;
  } else {
    playerState.x = safe.x; playerState.z = safe.z;
    playerState.y = groundHeight(safe.x, safe.z);
    playerState.vy = 0; playerState.speed = 0; playerState.grounded = true;
    if (arrivalHeading !== null && arrivalHeading !== undefined) playerState.heading = arrivalHeading; // mirando al lugar
    player.group.position.set(playerState.x, playerState.y, playerState.z);
    player.group.rotation.set(0, playerState.heading, 0);
  }
  state.bust = 0; // las estrellas y el calor se quedan: la policía vendrá
  spawnParticles(safe.x, groundHeight(safe.x, safe.z) + 1.6, safe.z, 0xffd166, 30, 3.8, 1.1, 1.2);
  spawnParticles(safe.x, groundHeight(safe.x, safe.z) + 0.6, safe.z, 0x9fd4ee, 18, 2.6, 0.9, 2);
  // Cámara recolocada detrás del jugador, sin viajar por todo el término
  const heading = car ? car.heading : playerState.heading;
  camYaw = heading + Math.PI;
  const focusY = groundHeight(safe.x, safe.z) + (car ? 1.7 : 1.85);
  const dist = [11, 6.5, 19][state.camMode] * (car ? 1.45 : 1);
  camera.position.set(
    safe.x + Math.sin(camYaw) * Math.cos(camPitch) * dist,
    Math.max(focusY + Math.sin(camPitch) * dist + 0.6, groundHeight(safe.x, safe.z) + 1.4),
    safe.z + Math.cos(camYaw) * Math.cos(camPitch) * dist);
  camTarget.set(safe.x, focusY, safe.z);
  camera.lookAt(camTarget);
  if (state.bigmap) toggleBigmap();
  updateZoneAndPoi(); updateHUD();
  toast(`⚡ Teletransporte a ${place}` +
    (safe.adjusted ? ' (punto seguro más cercano)' : '') +
    (state.wanted > 0 ? ' · la Guardia Civil sigue buscándote' : ''), 3.6);
  return true;
}
{
  const mapCanvas = $('bigmap');
  if (mapCanvas && mapCanvas.addEventListener) {
    mapCanvas.addEventListener('pointermove', e => {
      if (!state.bigmap || e.pointerType === 'touch') return;
      teleportSel.hoverLabel = bigmapLabelAt(e.clientX, e.clientY);
      mapCanvas.style.cursor = teleportSel.hoverLabel ? 'pointer' : 'default';
      updateBigmapDestUI(); drawBigmap();
    });
    mapCanvas.addEventListener('pointerleave', () => {
      teleportSel.hoverLabel = null; updateBigmapDestUI();
      if (state.bigmap) drawBigmap();
    });
    mapCanvas.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (pinMode) { // 📌 pin propio: guía, no teletransporta
        const w = bigmapToWorld(e.clientX, e.clientY);
        setPin(clamp(w.x, WORLD.minX, WORLD.maxX), clamp(w.z, WORLD.minZ, WORLD.maxZ));
        return;
      }
      // Teletransporte: solo etiquetas/puntos de lugar.
      const labelHit = bigmapLabelAt(e.clientX, e.clientY);
      if (labelHit) teleportTo(labelHit.ax, labelHit.az, labelHit.name, labelHit.heading);
      else toast('🗺 Toca una etiqueta para teletransportarte, o activa 📌 Poner pin para guiarte.', 2.6);
    });
  }
  const btnPin = $('btn-pin-mode');
  if (btnPin) btnPin.onclick = e => { e.stopPropagation(); pinMode = !pinMode; updateBigmapDestUI(); drawBigmap(); };
  const btnPinClear = $('btn-pin-clear');
  if (btnPinClear) btnPinClear.onclick = e => { e.stopPropagation(); clearPin(); };
  const btnClose = $('btn-bigmap-close');
  if (btnClose) btnClose.onclick = e => { e.stopPropagation(); toggleBigmap(); };
  const destBox = $('bigmap-destinations');
  if (destBox && document.createElement) {
    for (const d of TELEPORT_DESTINATIONS) {
      const b = document.createElement('button');
      b.textContent = `${d.icon} ${d.name}`;
      b.dataset.dest = d.name;
      b.title = `Teletransportarse a ${d.name}`;
      b.onclick = e => { e.stopPropagation(); teleportTo(d.x, d.z, d.name, d.heading); };
      destBox.appendChild(b);
    }
  }
}
function drawBigmap() {
  const c = $('bigmap'), g = c.getContext('2d');
  const sx = x => (x - WORLD.minX) / (WORLD.maxX - WORLD.minX) * c.width;
  const sz = z => (z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ) * c.height;
  g.fillStyle = '#8a9a5b'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#5f8f42'; g.fillRect(sx(230), sz(-60), c.width - sx(230), sz(330) - sz(-60));
  g.fillStyle = '#6d8a52'; g.fillRect(0, 0, sx(-210), sz(-130));
  g.strokeStyle = '#3d8ab5'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); [[300, -460], [292, 0], [292, 78], [215, 265], [70, 420]].forEach(([x, z], i) => i ? g.lineTo(sx(x), sz(z)) : g.moveTo(sx(x), sz(z))); g.stroke();
  g.lineWidth = 6; g.beginPath(); [[-560, -40], [-180, 58], [292, 78]].forEach(([x, z], i) => i ? g.lineTo(sx(x), sz(z)) : g.moveTo(sx(x), sz(z))); g.stroke();
  g.fillStyle = '#3d8ab5'; g.beginPath(); g.ellipse(sx(28), sz(452), 95, 62, 0, 0, Math.PI * 2); g.fill();
  for (const [x1, z1, x2, z2, w, type] of ROADS) {
    g.strokeStyle = type === 'track' ? '#c2a878' : '#f0ead8';
    g.lineWidth = Math.max(2, w * 0.55);
    g.beginPath(); g.moveTo(sx(x1), sz(z1)); g.lineTo(sx(x2), sz(z2)); g.stroke();
  }
  g.fillStyle = '#d9c9a8'; g.fillRect(sx(-215), sz(-140), sx(205) - sx(-215), sz(95) - sz(-140));
  g.fillStyle = '#9aa5ad'; g.fillRect(sx(CALANDINA.minX), sz(CALANDINA.minZ), sx(CALANDINA.maxX) - sx(CALANDINA.minX), sz(CALANDINA.maxZ) - sz(CALANDINA.minZ));
  g.fillStyle = '#dfe5e8'; g.fillRect(sx(166), sz(311), sx(294) - sx(166), sz(351) - sz(311));
  g.fillRect(sx(170), sz(381), sx(242) - sx(170), sz(415) - sz(381));
  g.fillRect(sx(269), sz(384), sx(335) - sx(269), sz(416) - sz(384));
  g.strokeStyle = '#14532d'; g.lineWidth = 2.5;
  g.strokeRect(sx(CALANDINA.minX), sz(CALANDINA.minZ), sx(CALANDINA.maxX) - sx(CALANDINA.minX), sz(CALANDINA.maxZ) - sz(CALANDINA.minZ));
  // Alcañiz en el mapa completo: casco, plaza y sus 3 kebabs
  g.fillStyle = '#d9c9a8'; g.fillRect(sx(ALCANIZ.cx - 72), sz(ALCANIZ.cz - 84), sx(ALCANIZ.cx + 84) - sx(ALCANIZ.cx - 72), sz(ALCANIZ.cz + 74) - sz(ALCANIZ.cz - 84));
  g.fillStyle = '#cbb894'; g.fillRect(sx(ALCANIZ.cx - 39), sz(ALCANIZ.cz - 29), sx(ALCANIZ.cx + 39) - sx(ALCANIZ.cx - 39), sz(ALCANIZ.cz + 19) - sz(ALCANIZ.cz - 29));
  g.strokeStyle = '#7a1f2b'; g.lineWidth = 2.5;
  g.strokeRect(sx(ALCANIZ.cx - 72), sz(ALCANIZ.cz - 84), sx(ALCANIZ.cx + 84) - sx(ALCANIZ.cx - 72), sz(ALCANIZ.cz + 74) - sz(ALCANIZ.cz - 84));
  for (const k of kebabs) {
    g.fillStyle = '#7a1f2b'; g.strokeStyle = '#ffd166'; g.lineWidth = 2;
    g.beginPath(); g.arc(sx(k.cx), sz(k.cz), 8, 0, Math.PI * 2); g.fill(); g.stroke();
    g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.fillStyle = '#ffe9a8';
    g.fillText('🥙', sx(k.cx), sz(k.cz) + 4);
  }
  // Andorra en el mapa completo: casco, plaza, museo y chimenea
  g.fillStyle = '#d9c9a8'; g.fillRect(sx(ANDORRA.cx - 82), sz(ANDORRA.cz - 82), sx(ANDORRA.cx + 82) - sx(ANDORRA.cx - 82), sz(ANDORRA.cz + 88) - sz(ANDORRA.cz - 82));
  g.fillStyle = '#cbb894'; g.fillRect(sx(ANDORRA.cx - 44), sz(ANDORRA.cz - 29), sx(ANDORRA.cx + 44) - sx(ANDORRA.cx - 44), sz(ANDORRA.cz + 29) - sz(ANDORRA.cz - 29));
  g.strokeStyle = '#2b2f36'; g.lineWidth = 2.5;
  g.strokeRect(sx(ANDORRA.cx - 82), sz(ANDORRA.cz - 82), sx(ANDORRA.cx + 82) - sx(ANDORRA.cx - 82), sz(ANDORRA.cz + 88) - sz(ANDORRA.cz - 82));
  g.fillStyle = '#2b2f36'; g.strokeStyle = '#ffd166'; g.lineWidth = 2;
  g.beginPath(); g.arc(sx(ANDORRA.museum.x), sz(-548), 8, 0, Math.PI * 2); g.fill(); g.stroke();
  g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.fillStyle = '#ffd166';
  g.fillText('⛏️', sx(ANDORRA.museum.x), sz(-548) + 4);
  g.fillStyle = 'rgba(120,128,136,0.6)'; g.fillRect(sx(-483), sz(-705), sx(-397) - sx(-483), sz(-631) - sz(-705)); // central térmica
  g.fillStyle = '#8c2f26'; g.beginPath(); g.arc(sx(ANDORRA.chimney.x), sz(ANDORRA.chimney.z), 6, 0, Math.PI * 2); g.fill();
  g.font = 'bold 15px Arial'; g.textAlign = 'center';
  const label = (x, z, txt, color = '#2c2416') => { g.fillStyle = 'rgba(255,252,240,.78)'; const w = g.measureText(txt).width; g.fillRect(sx(x) - w / 2 - 4, sz(z) - 12, w + 8, 19); g.fillStyle = color; g.fillText(txt, sx(x), sz(z) + 3); };
  // Etiquetas tocables: se resaltan al pasar el ratón/dedo por encima y al
  // tocarlas teletransportan directamente a ese lugar.
  for (const l of MAP_LABELS) {
    const w = g.measureText(l.text).width; l._w = w;
    const lx = sx(l.x), ly = sz(l.z), hot = teleportSel.hoverLabel === l;
    g.fillStyle = hot ? '#ffd166' : 'rgba(255,252,240,.85)';
    g.strokeStyle = hot ? '#7a5210' : 'rgba(90,70,40,.55)';
    g.lineWidth = hot ? 3 : 1.4;
    const bw = w + (hot ? 22 : 14), bh = hot ? 30 : 24;
    g.beginPath();
    if (g.roundRect) g.roundRect(lx - bw / 2, ly - bh / 2, bw, bh, 9);
    else g.rect(lx - bw / 2, ly - bh / 2, bw, bh);
    g.fill(); g.stroke();
    g.fillStyle = l.color || '#2c2416';
    g.fillText((hot ? '⚡ ' : '') + l.text, lx, ly + 5);
    // Punto de llegada junto al sitio
    g.fillStyle = hot ? '#ffd166' : '#14532d'; g.strokeStyle = '#fff'; g.lineWidth = 1.8;
    g.beginPath(); g.arc(sx(l.ax), sz(l.az), hot ? 7 : 5, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  const step = currentStep();
  if (step) { g.fillStyle = '#ffd166'; g.strokeStyle = '#7a5210'; g.lineWidth = 2.5; g.beginPath(); g.arc(sx(step.x), sz(step.z), 13, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#7a5210'; g.font = 'bold 16px Arial'; g.fillText('!', sx(step.x), sz(step.z) + 5); }
  if (state.pin) {
    g.font = 'bold 26px Arial'; g.textAlign = 'center';
    g.fillText('📌', sx(state.pin.x), sz(state.pin.z) + 6);
    g.strokeStyle = '#a855f7'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(sx(state.pin.x), sz(state.pin.z), 15, 0, Math.PI * 2); g.stroke();
  }
  const px = state.inCar ? state.inCar.x : playerState.x, pz = state.inCar ? state.inCar.z : playerState.z;
  g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 2.5;
  g.beginPath(); g.arc(sx(px), sz(pz), 8, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#2c2416'; g.font = 'bold 22px Arial'; g.fillText('N ↑', c.width - 42, 34);
}

// --- Arranque y bucle principal --------------------------------------------
function startGame(continueSave) {
  initAudio();
  if (continueSave) {
    const s = loadSave();
    if (s) {
      state.money = s.money ?? 60; state.mission = s.mission ?? 0; state.step = s.step ?? 0; state.time = s.time ?? 10.2;
      // Guardados antiguos sin la marca: si ya había progreso, la escena quedó atrás
      state.mohamedDone = s.mohamed ?? (state.mission > 0 || state.step > 0);
      state.eyes = new Set(Array.isArray(s.eyes) ? s.eyes : []);
      state.photos = new Set(Array.isArray(s.photos) ? s.photos : []);
      state.playTime = s.playTime || 0;
      state.fishCaught = s.fishCaught || 0; state.drumPlays = s.drumPlays || 0;
      state.petancaWins = s.petancaWins || 0; state.racesDone = s.racesDone || 0;
      state.museumVisits = s.museumVisits || 0; state.cinemaSeen = !!s.cinemaSeen; state.crystalsMade = s.crystalsMade || 0; // guardados antiguos: a cero
      state.health = clamp(s.health ?? 100, 5, 100);
      state.wanted = clamp(s.wanted || 0, 0, 5); state.loot = s.loot || 0;
      state.pin = (s.pin && isFinite(s.pin.x) && isFinite(s.pin.z)) ? s.pin : null;
      state.discovered = new Set(Array.isArray(s.discovered) ? s.discovered : []);
      if (s.pos && isFinite(s.pos.x) && isFinite(s.pos.z) && state.mohamedDone) {
        // Continuar donde lo dejaste (guardados antiguos sin pos: plaza, como antes)
        playerState.x = clamp(s.pos.x, WORLD.minX, WORLD.maxX);
        playerState.z = clamp(s.pos.z, WORLD.minZ, WORLD.maxZ);
        playerState.heading = s.pos.heading ?? Math.PI;
        playerState.y = groundHeight(playerState.x, playerState.z);
        player.group.position.set(playerState.x, playerState.y, playerState.z);
        player.group.rotation.y = playerState.heading;
        camYaw = playerState.heading + Math.PI;
        if (s.vehicle) {
          const car = s.vehicle.boat ? boat : cars[s.vehicle.index];
          if (car) {
            car.x = s.vehicle.x; car.z = s.vehicle.z; car.heading = s.vehicle.heading || 0;
            car.health = s.vehicle.health ?? 100; car.owned = true;
            car.stolen = !!s.vehicle.stolen; car.driver = false; car.route = -1; car.speed = 0;
            if (car.police) car.active = false;
            state.inCar = car; player.group.visible = false;
            playerState.x = car.x; playerState.z = car.z;
            syncCarMesh(car, 0.016);
            camYaw = car.heading + Math.PI;
          }
        }
      }
    }
  } else state.mohamedDone = false;
  state.playing = true;
  state.missionBoxOpen = false; // cada sesión empieza sin cuadro de misión
  $('mission-box').classList.add('hidden'); $('dialog').classList.add('hidden');
  $('start-screen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  if ('ontouchstart' in window) $('touch').classList.remove('hidden');
  if (!state.mohamedDone) { startIntro(continueSave); return; } // primero, Mohamed
  const m = MISSIONS[state.mission];
  syncEyes(); syncLabCrystals();
  if (m) { if (!continueSave || state.step === 0) showDialog(m.intro); beginStep(); objectiveToast('📜 ' + m.title + ' · mundo libre, sin prisas · pulsa 📜 o J'); }
  else { marker.visible = false; toast('Buñuel City libre 🥁 Busca ojos 👁, pesca, tambor, fotos…', 4); }
  updateHUD(); updatePinHUD();
}
$('btn-play').onclick = () => startGame(false);
{
  const s = loadSave();
  if (s && (s.mohamed || s.mission > 0 || s.step > 0 || (s.eyes && s.eyes.length) || s.pos)) {
    const btn = $('btn-continue');
    btn.classList.remove('hidden');
    btn.textContent = `Continuar · misión ${Math.min(s.mission + 1, MISSIONS.length)} de ${MISSIONS.length}`;
    btn.onclick = () => startGame(true);
  }
}
function syncFpsMeter() {
  const el = $('fps-meter');
  if (el) el.classList.toggle('hidden', !settings.fpsMeter);
}
applyQuality(); applySettings(); syncFpsMeter();
let lastT = performance.now(), hudT = 0, saveT = 0;
let fpsAcc = 0, fpsFrames = 0, fpsT = 0; // bajada automática si el FPS cae
let batterySkip = false;
function animate(now) {
  addEventListener('visibilitychange', () => { if (document.hidden && state.playing) save(); });
addEventListener('beforeunload', () => { if (state.playing) save(); });
requestAnimationFrame(animate);
  if (settings.battery && state.playing) { // ahorro: ~30 fps
    batterySkip = !batterySkip;
    if (batterySkip) return;
  }
  const rawDt = (now - lastT) / 1000;
  const dt = clamp(rawDt, 0.001, 0.05);
  lastT = now;
  if (state.playing && !state.paused) {
    fpsAcc += rawDt; fpsFrames++; fpsT += rawDt;
    if (fpsT > 0.5) fpsValue = Math.round(fpsFrames / Math.max(0.001, fpsAcc));
    if (settings.fpsMeter && fpsT > 0.5) {
      const el = $('fps-meter');
      if (el) el.textContent = `📈 ${fpsValue} fps · ${qualityPreset().label}`;
    }
    if (fpsT > 4) {
      const avg = fpsAcc / Math.max(1, fpsFrames);
      if (avg > 1 / 34 && quality !== 'baja') { // va justo: baja un escalón solo
        quality = QUALITY_LEVELS[Math.max(0, QUALITY_LEVELS.indexOf(quality) - 1)];
        applyQuality();
        toast('🎨 Calidad ajustada a ' + quality + ' para ir fluido (puedes cambiarla en Pausa)', 3.2);
      }
      fpsAcc = 0; fpsFrames = 0; fpsT = 0;
    }
  }
  const t = now / 1000;
  pollGamepad(dt);
  if (state.playing && !state.paused && !state.bigmap) {
    if (introActive()) updateIntro(dt, t);
    else if (manolitoChoiceOpen) { /* Don Manolito espera tu respuesta */ }
    else if (state.inCar) updateDriving(dt); else updatePlayer(dt, t);
    state.playTime += dt;
    if (objectiveToastT > 0) { objectiveToastT -= dt; if (objectiveToastT <= 0) $('objective-toast').classList.add('hidden'); }
    updateTraffic(dt);
    updatePeds(dt, t);
    updateLiving(dt, t);
    updateAmbientFx(dt);
    updatePolice(dt, t);
    updateCalandina(dt, t);
    updateKebabs(dt, t); updateAndorra(dt, t); updateInteriors(dt, t);
    updateMissions(dt);
    updatePin(dt);
    updateZoneAndPoi();
    if (state.health < 100 && state.wanted === 0 && !introActive()) state.health = Math.min(100, state.health + dt * 0.55);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.add('hidden'); }
    hudT -= dt;
    if (hudT <= 0) { updateHUD(); hudT = 0.18; }
    saveT -= dt;
    if (saveT <= 0) { save(); saveT = 6; } // guardado automático frecuente
    if (savedIndicatorT > 0) { savedIndicatorT -= dt; if (savedIndicatorT <= 0) $('saved-indicator').classList.remove('show'); }
    drawMinimap();
  } else if (!state.playing) {
    const a = t * 0.07;
    camera.position.set(Math.sin(a) * 85, 34 + Math.sin(t * 0.16) * 6, 10 + Math.cos(a) * 85);
    camera.lookAt(0, 7, -8);
    updateTraffic(dt); updatePeds(dt, t); updateLiving(dt, t); updateCalandina(dt, t); updateKebabs(dt, t); updateAndorra(dt, t); updateInteriors(dt, t);
  }
  if (marker.visible) {
    ringM.scale.setScalar(1 + Math.sin(t * 4) * 0.13);
    coneM.position.y = 7 + Math.sin(t * 2.6) * 0.7;
    coneM.rotation.y += dt * 2.4;
    beam.material.opacity = 0.17 + Math.sin(t * 3.2) * 0.06;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t += dt;
    p.vy += p.gravity * dt;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    p.m.material.opacity = (p.baseOpacity ?? 0.9) * (1 - p.t / p.life);
    if (p.puff) p.m.scale.multiplyScalar(1 + dt * 1.15);
    if (p.leaf) { p.m.position.x += Math.sin(t * 2.6 + p.life * 7) * dt * 0.8; p.m.rotation.y += dt * 2.2; p.m.rotation.z += dt * 1.4; }
    if (p.t >= p.life) { scene.remove(p.m); p.m.material.dispose(); particles.splice(i, 1); }
  }
  updateSky(state.playing && !state.paused ? dt : dt * 0.25);
  if (state.playing && !state.paused) updateCrimeProps(dt, t); // tras el cielo: alarma/sirena mandan sobre los faros
  if (state.playing) {
    updateCamera(dt);
    updateFxOverlay(state.inCar ? clamp(Math.abs(state.inCar.speed) / 38, 0, 1) : 0);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
export const __test = { MISSIONS, POIS, ZONES, ROADS, groundHeight, roadNameAt, colliders, cars, peds, peachTrees,
  state, playerState, punch, commitCrime, enterCar, exitCar, crimeInteract, breakables, breakProp, toggleSiren, startGame,
  intro, mohamed, startIntro, chooseIntro, updateIntro,
  CALANDINA, forklifts, beltPeaches, torbaPeaches, updateCalandina, startCalandinaJob, calibratePress,
  get manolito() { return manolito; }, get calandinaBoss() { return calandinaBoss; },
  askManolito, chooseManolito, denyCalandinaActivity, useTorba,
  PERMIT_ACTIVITIES, hasPermit, anyPermit, clearPermits, missionPermitKind, selectPermit, manolitoConfirm, manolitoMove, closeManolitoMenu, renderManolitoMenu,
  get manolitoMode() { return manolitoMode; }, get manolitoSel() { return manolitoSel; },
  get cristalero() { return cristalero; }, get donSindrome() { return donSindrome; },
  get donPatricio() { return donPatricio; }, get donGitano() { return donGitano; }, get donJuanito() { return donJuanito; },
  talkForkliftDriver, talkJuanito, useVulca, PATRICIO_LINES, GITANO_LINES, JUANITO_LINES,
  get vulcaAnimT() { return vulcaAnimT; }, get vulcaCd() { return vulcaCd; }, setVulcaCd: v => { vulcaCd = v; }, get labInterior() { return labInterior; },
  talkCristalero, helpCrystal, talkSindrome, updateLab, syncLabCrystals, CRISTALERO_LINES, SINDROME_QUESTIONS, SINDROME_SPOTS,
  get labMixStage() { return labMixStage; }, get labCd() { return labCd; }, setLabCd: v => { labCd = v; },
  get manolitoChoiceOpen() { return manolitoChoiceOpen; }, get torbaAnimT() { return torbaAnimT; },
  contextAction, interact, collectMissionPickup, currentStep, startMission, completeStep, updateMissions,
  minimapDelta, drawMinimap, drawBigmap, setCamYaw: v => { camYaw = v; }, get camYaw() { return camYaw; },
  TELEPORT_DESTINATIONS, MAP_LABELS, bigmapLabelAt, teleportSel, teleportTo, ALCANIZ, kebabs, inKebab, kebabAt, buyKebab, updateKebabs,
  ANDORRA, ANDORRA_LINES, updateAndorra, visitMuseum, interiors, interiorAt, PLAYER_HOUSE, inGarage,
  watchCinema, buyCoffee, sleepAtHome, updateInteriors, drawCinema, get boat() { return boat; }, BOAT_HOME, get mineCart() { return mineCart; }, get mineWheel() { return mineWheel; },
  findSafeTeleport, isSafeTeleportPoint, teleportInWater, teleportPlaceName,
  bigmapToWorld, toggleBigmap, teleportBlockedReason, inWater, deepWater, policeCars,
  EYES, eyeObjs, syncEyes, collectEye, updateEyes, PHOTO_SPOTS, FISH_SPOTS, fishing, fishingPress,
  playDrum, takePhoto, playPetanca, startRace, RACE, DRUM_SPOT, PETANCA,
  toggleMissionBox, objectiveToast, renderProgress, showPauseSection, togglePause,
  cycleRadio, RADIO_STATIONS, updateLiving, routineSpot, dogs, kidPeds, seatedPeds, birds, bus,
  applyQuality, cycleQuality, get quality() { return quality; }, spawnPuff, TEX, MAT, lampGlowMat,
  QUALITY_LEVELS, QUALITY_PRESETS, qualityPreset, envState, BUMP, paintMats, grassState, foamMeshes,
  lampLightPool, updateFxOverlay, syncFpsMeter, get fpsValue() { return fpsValue; },
  setQuality: q => { if (QUALITY_LEVELS.includes(q)) { quality = q; applyQuality(); } },
  get calandinaTruck() { return calandinaTruck; },
  settings, saveSettings, applySettings, vibrate, facingScore, updateActionHighlight,
  cameraSafeDist, cameraBlockedAt, updateCamera, pollGamepad, padVec, padBtn,
  setPin, clearPin, updatePin, updatePinHUD, get pinMode() { return pinMode; },
  setPinMode: v => { pinMode = v; updateBigmapDestUI(); },
  renderDiary, spatialAt, save, loadSave, get currentAction() { return currentAction; } };
