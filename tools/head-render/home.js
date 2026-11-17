// 홈 구도 시안: 위·뒤에서 내려다본 머리(머리카락 있음) + 부위별 확대 창.
// 머리는 three.js, 확대 창과 글자는 SVG로 겹친다. 색은 전부 PALETTE에서 바꾼다.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const PALETTE = {
  bg: '#F58B3C', blob: '#FFC45E', skin: '#FFEBD6', shirt: '#34377F',
  hair: '#2E2A5A', hairShine: '#B9A8FF', ink: '#2A2850', accent: '#FF5A6E',
  scalp: { good: '#FFE9DA', oily: '#FFDDA0', flake: '#F6E3D6', red: '#FFBFB0' },
};

const ZONES = {
  crown: { label: '정수리',   dir: [0, 1, -0.12],     at: [0.5, 0.135] },
  left:  { label: '왼쪽 옆',  dir: [1, 0.5, -0.1],    at: [0.15, 0.47] },
  right: { label: '오른쪽 옆', dir: [-1, 0.5, -0.1],   at: [0.85, 0.47] },
  back:  { label: '뒤통수',   dir: [0, 0.25, -1],     at: [0.5, 0.875] },
};
const KIND = { good: '양호', oily: '지성', flake: '각질', red: '붉은기' };

// 화면 두 개: 지금(부위마다 다름) / 목표(모두 양호)
const SCREENS = [
  { title: '지금', note: '부위마다 상태가 다르다 · 머릿결 윤기는 흐리다', gloss: 0.22,
    zones: { crown: ['oily', '보통'], left: ['good', ''], right: ['flake', '약간'], back: ['good', ''] } },
  { title: '목표', note: '모든 창이 맑아지면 윤기 띠가 또렷해진다', gloss: 1,
    zones: { crown: ['good', ''], left: ['good', ''], right: ['good', ''], back: ['good', ''] } },
];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function deform(p) {
  let { x, y, z } = p;
  const low = smooth(0, -1, y);
  x *= 0.86 * (1 - 0.15 * low);
  z *= 0.93;
  if (z < 0) z *= 1.06 - 0.30 * low; else z += 0.10 * low * (1 - low) * 2;
  if (y < 0) y *= 1.03;
  return new THREE.Vector3(x, y, z);
}
function sphere(detail) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return mergeVertices(g, 1e-5);
}

// 머리카락 축: 가마(정수리 살짝 뒤)
const CAP = new THREE.Vector3(0, 1, -0.28).normalize();
const CAP_U = new THREE.Vector3(1, 0, 0);
const CAP_V = CAP.clone().cross(CAP_U).normalize();
const STRANDS = 16, SWIRL = 2.6;

function hairGeometry() {
  const g = sphere(72);
  const pos = g.attributes.position;
  const hv = new Float32Array(pos.count * 2); // 가마에서 잰 각도, 둘레 각도
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ang = Math.acos(THREE.MathUtils.clamp(v.dot(CAP), -1, 1));
    const phi = Math.atan2(v.dot(CAP_V), v.dot(CAP_U));
    const ridge = Math.sin(STRANDS * phi + SWIRL * ang) * 0.034 * smooth(0.06, 0.45, ang);
    const lift = 0.085 + 0.13 * smooth(0.35, 1.9, ang) + ridge;   // 아래로 갈수록 부풀어 단발 모양
    const d = deform(v).multiplyScalar(1 + lift);
    pos.setXYZ(i, d.x, d.y, d.z);
    hv[i * 2] = ang; hv[i * 2 + 1] = phi;
  }
  g.setAttribute('aHair', new THREE.BufferAttribute(hv, 2));
  g.computeVertexNormals();
  return g;
}

function hairMaterial(gloss) {
  const m = new THREE.MeshStandardMaterial({ color: PALETTE.hair, roughness: 0.62, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGloss = { value: gloss };
    sh.uniforms.uShine = { value: new THREE.Color(PALETTE.hairShine) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aHair;\nvarying vec2 vHair;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHair = aHair;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHair; uniform float uGloss; uniform vec3 uShine;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ang = vHair.x, phi = vHair.y;
        // 머리 길이: 앞은 짧게(이마), 옆·뒤는 길게. 끝은 덩어리지게
        float front = smoothstep(0.15, 0.95, sin(phi));
        float len = mix(1.92, 1.02, front) + 0.05 * sin(${STRANDS}.0 * phi + ${SWIRL.toFixed(1)} * ang) + 0.03 * sin(5.0 * phi);
        if (ang > len) discard;
        // 윤기 띠: 가닥 결을 따라 지그재그
        float wave = 0.07 * sin(${STRANDS}.0 * phi + ${SWIRL.toFixed(1)} * ang);
        float band = exp(-pow((ang - 0.74 - wave) / 0.085, 2.0));
        float band2 = exp(-pow((ang - 1.32 - wave * 0.8) / 0.05, 2.0)) * 0.45;
        diffuseColor.rgb = mix(diffuseColor.rgb, uShine, clamp((band + band2) * uGloss, 0.0, 0.85));`);
  };
  return m;
}

function blobShape(r) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const rr = r * (1 + 0.05 * Math.sin(3 * a + 0.4) + 0.035 * Math.sin(5 * a + 1.7));
    i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  return new THREE.ShapeGeometry(s);
}

function renderHead(canvas, W, H, gloss) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(3, window.devicePixelRatio * 2));
  renderer.setSize(W, H, false);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.bg);
  const camera = new THREE.PerspectiveCamera(24, W / H, 0.1, 100);
  const az = Math.PI, el = THREE.MathUtils.degToRad(50);
  const target = new THREE.Vector3(0, 0.05, -0.05);
  camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(12.6).add(target);
  camera.lookAt(target);
  scene.add(camera);
  const blob = new THREE.Mesh(blobShape(2.5), new THREE.MeshBasicMaterial({ color: PALETTE.blob }));
  blob.position.set(0, 0, -20); camera.add(blob);

  scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(PALETTE.bg).lerp(new THREE.Color('#fff'), 0.45), 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(3.2, 7, -5.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 10; key.shadow.intensity = 0.35; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 25 });
  scene.add(key);

  const skin = new THREE.MeshStandardMaterial({ color: PALETTE.skin, roughness: 1 });
  const headGeo = sphere(40);
  const hp = headGeo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < hp.count; i++) { const d = deform(v.fromBufferAttribute(hp, i)); hp.setXYZ(i, d.x, d.y, d.z); }
  headGeo.computeVertexNormals();
  const head = new THREE.Mesh(headGeo, skin); head.receiveShadow = true; scene.add(head);
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 32), skin);
    ear.scale.set(0.085, 0.17, 0.12); ear.position.set(s * 0.9, -0.2, 0.02); scene.add(ear);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.9, 40), skin);
  neck.position.set(0, -1.22, -0.1); neck.receiveShadow = true; scene.add(neck);
  const shirt = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ color: PALETTE.shirt, roughness: 1 }));
  shirt.scale.set(1.6, 0.9, 0.95); shirt.position.set(0, -2.3, -0.1); shirt.receiveShadow = true; scene.add(shirt);

  const hair = new THREE.Mesh(hairGeometry(), hairMaterial(gloss));
  hair.castShadow = true; hair.receiveShadow = true; scene.add(hair);

  renderer.render(scene, camera);
  camera.updateMatrixWorld();
  // 머리 위 한 점 → 화면 좌표
  return (dir) => {
    const d = new THREE.Vector3(...dir).normalize();
    const p = deform(d).multiplyScalar(1.16).project(camera);
    return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H];
  };
}

// ── 확대 창: 현미경으로 본 두피를 단순화 ──
const FOLLICLES = [[-0.5, -0.38], [0.12, -0.55], [0.58, -0.1], [-0.12, 0.02], [-0.58, 0.32], [0.3, 0.46]];
function lens(kind, cx, cy, r, id) {
  const P = PALETTE, out = [];
  out.push(`<defs><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>`);
  out.push(`<circle cx="${cx}" cy="${cy + 3}" r="${r + 4}" fill="#000" opacity=".14"/>`);
  out.push(`<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#fff"/>`);
  out.push(`<g clip-path="url(#${id})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${P.scalp[kind]}"/>`);
  FOLLICLES.forEach(([fx, fy], i) => {
    const x = cx + fx * r, y = cy + fy * r;
    const n = kind === 'good' ? 2 + (i % 2) : 2;
    if (kind === 'oily') {
      out.push(`<ellipse cx="${x + 3}" cy="${y - 1}" rx="${r * 0.3}" ry="${r * 0.22}" fill="#FFF6D6" opacity=".95"/>`);
      out.push(`<path d="M${x - r * 0.12} ${y - r * 0.1} q${r * 0.1} ${-r * 0.1} ${r * 0.22} ${-r * 0.03}" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
    }
    out.push(`<circle cx="${x}" cy="${y}" r="${r * 0.075}" fill="${kind === 'red' ? '#F08A7C' : '#EFC7AE'}"/>`);
    for (let k = 0; k < n; k++) {
      const spread = kind === 'oily' ? 0.05 : 0.2;                 // 지성은 가닥이 붙는다
      const a = -0.62 + (k - (n - 1) / 2) * spread + (i % 3) * 0.06;
      const L = r * (0.78 + (i % 3) * 0.1), ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
      const mx = x + Math.cos(a - 0.12) * L * 0.5, my = y + Math.sin(a - 0.12) * L * 0.5;
      out.push(`<path d="M${x} ${y} Q${mx} ${my} ${ex} ${ey}" stroke="${P.hair}" stroke-width="${r * (kind === 'good' ? 0.085 : 0.07)}" fill="none" stroke-linecap="round"/>`);
      if (kind === 'good') out.push(`<path d="M${x + Math.cos(a) * L * 0.2} ${y + Math.sin(a) * L * 0.2 - 1} L${x + Math.cos(a) * L * 0.42} ${y + Math.sin(a) * L * 0.42 - 1}" stroke="${P.hairShine}" stroke-width="${r * 0.035}" stroke-linecap="round" opacity=".9"/>`);
    }
    if (kind === 'flake') {
      [[-0.14, 0.1, 20], [0.12, 0.14, -30], [0.02, -0.16, 55]].slice(0, 2 + (i % 2)).forEach(([dx, dy, rot]) => {
        const w = r * 0.2, h = r * 0.13;
        out.push(`<rect x="${x + dx * r - w / 2}" y="${y + dy * r - h / 2}" width="${w}" height="${h}" rx="${h * 0.35}" fill="#fff" stroke="#E4CDBD" stroke-width=".8" transform="rotate(${rot} ${x + dx * r} ${y + dy * r})"/>`);
      });
    }
  });
  out.push(`</g>`);
  return out.join('');
}

function overlay(W, H, screen, project) {
  const P = PALETTE, parts = [];
  const R = 37;
  Object.entries(ZONES).forEach(([key, z], i) => {
    const [kind, degree] = screen.zones[key];
    const cx = z.at[0] * W, cy = z.at[1] * H;
    const [hx, hy] = project(z.dir);
    const dx = hx - cx, dy = hy - cy, len = Math.hypot(dx, dy);
    const sx = cx + dx / len * (R + 4), sy = cy + dy / len * (R + 4);
    parts.push(`<line x1="${sx}" y1="${sy}" x2="${hx}" y2="${hy}" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5"/>`);
    parts.push(`<circle cx="${hx}" cy="${hy}" r="6.5" fill="${kind === 'good' ? '#fff' : P.accent}" stroke="#fff" stroke-width="2.5"/>`);
    parts.push(lens(kind, cx, cy, R, `c${screen.title}${i}`));
    const text = kind === 'good' ? KIND.good : `${KIND[kind]} · ${degree}`;
    const side = key === 'crown' ? [cx + R + 12, cy - 4, 'start'] : key === 'back' ? [cx + R + 12, cy + 2, 'start'] : [cx, cy + R + 20, 'middle'];
    parts.push(`<text x="${side[0]}" y="${side[1]}" text-anchor="${side[2]}" font-size="13" font-weight="700" fill="${P.ink}">${z.label}</text>`);
    parts.push(`<text x="${side[0]}" y="${side[1] + 16}" text-anchor="${side[2]}" font-size="12" font-weight="${kind === 'good' ? 500 : 700}" fill="${kind === 'good' ? P.ink : '#fff'}" opacity="${kind === 'good' ? 0.7 : 1}">${text}</text>`);
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`;
}

const q = new URLSearchParams(location.search);
const W = Number(q.get('w')) || 330, H = Number(q.get('h')) || 420;
const wrap = document.getElementById('wrap');
for (const screen of SCREENS) {
  const fig = document.createElement('figure');
  const card = document.createElement('div'); card.className = 'card';
  card.style.width = W + 'px'; card.style.height = H + 'px';
  const canvas = document.createElement('canvas');
  card.append(canvas);
  const project = renderHead(canvas, W, H, screen.gloss);
  card.insertAdjacentHTML('beforeend', overlay(W, H, screen, project));
  const cap = document.createElement('figcaption');
  cap.innerHTML = `<b>${screen.title}</b><br>${screen.note}`;
  fig.append(card, cap); wrap.append(fig);
}
