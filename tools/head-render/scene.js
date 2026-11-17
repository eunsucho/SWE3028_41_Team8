// 말랑 머리: 촬영 부위 가이드용 사전 렌더 장면.
// 주소 옵션  ?tone=a|b|c  &zone=crown|left|right|back|front  &still=1  &w=360&h=450
// tone 없이 열면 세 가지 톤을 나란히 보여 준다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ── 톤: 색과 재질만 여기서 바꾼다 ─────────────────────────────
export const TONES = {
  a: { name: 'A 선셋 클레이', note: '오렌지 배경 · 무광 점토',
       bg: '#F58B3C', blob: '#FFC45E', skin: '#FFEBD6', shirt: '#34377F', zone: '#FF5A6E',
       phone: '#2A2850', lens: '#FFFFFF', toon: false, key: 2.4, fill: 1.25 },
  b: { name: 'B 소프트 파스텔', note: '크림 배경 · 지금 앱의 파랑 유지',
       bg: '#F6F1E8', blob: '#DDE6FF', skin: '#F8CDAE', shirt: '#FFD166', zone: '#2B4EE0',
       phone: '#1B1B1F', lens: '#FFFFFF', toon: false, key: 2.2, fill: 1.35 },
  c: { name: 'C 플랫 툰', note: '2단 음영 · 일러스트에 가장 가까움',
       bg: '#FFF1DC', blob: '#FFD27A', skin: '#9DB2FF', shirt: '#34377F', zone: '#FF7A45',
       phone: '#2A2850', lens: '#FFF6E8', toon: true, key: 2.6, fill: 1.5 },
};

// ── 부위: 방향(머리 기준, +z가 얼굴 · +x가 본인 왼쪽), 폰 몸통이 향하는 쪽, 카메라 각도 ──
export const ZONES = {
  crown: { label: '정수리',   dir: [0, 1, -0.12],    body: [0.9, -0.12, -0.4], az: 30,  el: 38, tilt: [0.16, 0, 0.3] },
  left:  { label: '왼쪽 옆',  dir: [1, 0.42, -0.05], body: [0.2, -1, 0.5], az: 58,  el: 14 },
  right: { label: '오른쪽 옆', dir: [-1, 0.42, -0.05], body: [-0.2, -1, 0.5], az: -58, el: 14 },
  back:  { label: '뒤통수',   dir: [0, 0.3, -1],     body: [0.25, -1, 0],  az: 148, el: 14 },
  front: { label: '앞머리선', dir: [0, 0.82, 0.58],  body: [0.5, -0.2, 1], az: 28,  el: 22 },
};

// ── 두피 상태(메인 캐릭터용): 두피 영역의 색·윤기와 새싹 모양으로 표현 ──
export const STATES = {
  oily: { label: '지성 뚜렷', note: '윗면에 윤기 · 기름방울 · 새싹이 눕는다',
          cap: '#FFB94F', capMix: 0.75, capRough: 0.16, sprout: '#4FB37C', lean: 1.05, leaf: 0.95, mouth: 'flat' },
  dry:  { label: '건조·각질', note: '푸석한 표면 · 가루 점 · 새싹이 마른다',
          cap: '#D9C3B4', capMix: 0.85, capRough: 1, sprout: '#B7C277', lean: 0.38, leaf: 0.72, mouth: 'flat' },
  good: { label: '양호', note: '매끈한 표면 · 새싹이 생생하다',
          cap: '#FFDDBF', capMix: 0.55, capRough: 1, sprout: '#4CC98A', lean: 0.1, leaf: 1.12, mouth: 'smile' },
};

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 단위 구 위의 점을 머리 모양으로 민다
function deform(p) {
  let { x, y, z } = p;
  const low = smooth(0, -1, y);          // 아래로 갈수록 1
  x *= 0.86 * (1 - 0.15 * low);
  z *= 0.93;
  if (z < 0) z *= 1.06 - 0.30 * low;     // 뒤통수는 볼록, 목덜미는 들어가게
  else z += 0.10 * low * (1 - low) * 2;  // 턱을 살짝 앞으로
  if (y < 0) y *= 1.03;
  return new THREE.Vector3(x, y, z);
}

function headGeometry() {
  let g = new THREE.IcosahedronGeometry(1, 48);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-5);
  const pos = g.attributes.position;
  g.setAttribute('aDir', new THREE.BufferAttribute(pos.array.slice(), 3));
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const d = deform(v.fromBufferAttribute(pos, i));
    pos.setXYZ(i, d.x, d.y, d.z);
  }
  g.computeVertexNormals();
  return g;
}

function toonRamp() {
  const data = new Uint8Array([150, 150, 150, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}

function mat(tone, hex) {
  return tone.toon
    ? new THREE.MeshToonMaterial({ color: hex, gradientMap: toonRamp() })
    : new THREE.MeshStandardMaterial({ color: hex, roughness: 1, metalness: 0 });
}

// 머리 재질에 부위 얼룩을 그려 넣는다 (지오메트리와 무관하게 가장자리가 매끈함)
function headMaterial(tone, zoneDir, uniforms) {
  const m = mat(tone, tone.skin);
  const n = zoneDir.clone();
  const u = new THREE.Vector3(0, 1, 0).cross(n);
  if (u.lengthSq() < 0.01) u.set(1, 0, 0);
  u.normalize();
  const v = n.clone().cross(u);
  Object.assign(uniforms, {
    uZoneDir: { value: n }, uU: { value: u }, uV: { value: v },
    uZoneColor: { value: new THREE.Color(tone.zone) }, uPulse: { value: 0 }, uZoneOn: { value: 1 },
    uCapOn: { value: 0 }, uCapColor: { value: new THREE.Color('#ffffff') }, uCapMix: { value: 0 }, uCapRough: { value: 1 },
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aDir;\nvarying vec3 vDir;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDir = aDir;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vDir; uniform vec3 uZoneDir, uU, uV, uZoneColor, uCapColor;
        uniform float uPulse, uZoneOn, uCapOn, uCapMix, uCapRough;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, uCapRough, capMask);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 zd = normalize(vDir);
        // 두피 영역: 머리카락이 나는 윗부분
        float cang = acos(clamp(dot(zd, normalize(vec3(0.0, 1.0, -0.28))), -1.0, 1.0));
        float cphi = atan(zd.x, zd.z);
        float cr = 1.02 + 0.05 * sin(4.0 * cphi + 0.3) + 0.035 * sin(7.0 * cphi + 1.0);
        float capMask = (1.0 - smoothstep(cr - 0.006, cr + 0.006, cang)) * uCapOn;
        diffuseColor.rgb = mix(diffuseColor.rgb, uCapColor, capMask * uCapMix);
        float ang = acos(clamp(dot(zd, uZoneDir), -1.0, 1.0));
        float phi = atan(dot(zd, uV), dot(zd, uU));
        float wob = 1.0 + 0.10 * sin(3.0 * phi + 0.6) + 0.05 * sin(5.0 * phi + 2.1);
        float r = 0.36 * wob;
        float core = 1.0 - smoothstep(r - 0.006, r + 0.006, ang);
        float r2 = r * (1.32 + 0.16 * uPulse);
        float halo = (1.0 - smoothstep(r2 - 0.006, r2 + 0.006, ang)) * (0.34 - 0.14 * uPulse);
        diffuseColor.rgb = mix(diffuseColor.rgb, uZoneColor, max(core, halo) * uZoneOn);`);
  };
  return m;
}

// 머리 표면 위의 한 점과 그 자리의 바깥 방향
function onHead(dir, lift = 0) {
  const d = new THREE.Vector3(...dir).normalize();
  const p = deform(d);
  const t1 = new THREE.Vector3(0, 1, 0).cross(d);
  if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0);
  t1.normalize();
  const t2 = d.clone().cross(t1);
  const a = deform(d.clone().addScaledVector(t1, 1e-3).normalize()).sub(p);
  const b = deform(d.clone().addScaledVector(t2, 1e-3).normalize()).sub(p);
  const n = a.cross(b).normalize();
  if (n.dot(d) < 0) n.negate();
  return { p: p.addScaledVector(n, lift), n };
}
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
function stick(mesh, dir, lift, roll = 0, axis = Z) {
  const { p, n } = onHead(dir, lift);
  mesh.position.copy(p);
  mesh.quaternion.setFromUnitVectors(axis, n);
  if (roll) mesh.rotateOnAxis(axis, roll);
  return mesh;
}

// 얼굴·새싹·상태별 소품
function addCharacter(person, tone, st, key) {
  const ink = new THREE.MeshBasicMaterial({ color: '#2A2850' });
  const ball = new THREE.SphereGeometry(1, 32, 24);
  for (const s of [1, -1]) {
    let eye;
    if (st.mouth === 'smile') {
      eye = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.026, 12, 28, Math.PI), ink);
    } else {
      eye = new THREE.Mesh(ball, ink); eye.scale.set(0.075, 0.105, 0.02);
    }
    person.add(stick(eye, [s * 0.36, -0.06, 1], 0.012));
    const cheek = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#FF9C8A', transparent: true, opacity: 0.75 }));
    cheek.scale.set(0.13, 0.085, 0.008);
    person.add(stick(cheek, [s * 0.6, -0.3, 0.8], 0.008));
  }
  const mouth = st.mouth === 'smile'
    ? new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.026, 12, 28, Math.PI), ink)
    : new THREE.Mesh(ball, ink);
  if (st.mouth !== 'smile') mouth.scale.set(0.075, 0.026, 0.02);
  person.add(stick(mouth, [0, -0.4, 1], 0.012, st.mouth === 'smile' ? Math.PI : 0));

  // 새싹: 머리카락 대신. 수와 굵기는 나중에 탈모 정도와 묶는다
  const green = new THREE.MeshStandardMaterial({ color: st.sprout, roughness: st.capRough < 0.5 ? 0.3 : 1 });
  const sprouts = [];
  [[0.02, 1, -0.05, 0.42, 1], [0.34, 1, 0.1, 0.3, -1], [-0.32, 1, -0.12, 0.34, 1]].forEach(([x, y, z, h, side]) => {
    const base = new THREE.Group();
    stick(base, [x, y, z], -0.01, 0, Y);
    const bend = new THREE.Group(); bend.rotation.z = side * st.lean;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, h, 16), green);
    stem.position.y = h / 2; stem.castShadow = true;
    bend.add(stem);
    for (const l of [1, -1]) {
      const leaf = new THREE.Mesh(ball, green);
      leaf.scale.set(0.17 * st.leaf, 0.075 * st.leaf, 0.11 * st.leaf);
      leaf.position.set(l * 0.13 * st.leaf, h + 0.04, 0);
      leaf.rotation.z = l * 0.55; leaf.castShadow = true;
      bend.add(leaf);
    }
    base.add(bend); person.add(base); sprouts.push({ bend, rest: side * st.lean });
  });

  const extras = [];
  if (st === STATES.oily) {
    const shine = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.9 });
    [[-0.32, 0.8, 0.6, 0.24, 0.5], [-0.56, 0.6, 0.62, 0.09, 0.5], [0.5, 0.85, 0.35, 0.12, -0.6]].forEach(([x, y, z, len, roll]) => {
      const m = new THREE.Mesh(ball, shine); m.scale.set(len, 0.06, 0.006);
      person.add(stick(m, [x, y, z], 0.01, roll));
    });
    const oil = new THREE.MeshStandardMaterial({ color: '#FFB84A', roughness: 0.15 });
    [[0.46, 0.5, 0.76, 1.7], [-0.1, 0.58, 0.82, 1.2], [0.72, 0.3, 0.6, 1.0]].forEach(([x, y, z, s], i) => {
      const drop = new THREE.Mesh(ball, oil); drop.scale.set(0.05 * s, 0.072 * s, 0.035 * s);
      person.add(stick(drop, [x, y, z], 0.02));
      extras.push({ mesh: drop, y0: drop.position.y, kind: 'drop', phase: i * 1.7 });
    });
  }
  if (st === STATES.dry) {
    const r = rng(7);
    const flakeMat = new THREE.MeshStandardMaterial({ color: '#FFFEFA', roughness: 1, flatShading: true });
    const flakeGeo = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 26; i++) {
      const ang = 0.15 + r() * 0.75, phi = r() * Math.PI * 2, s = 0.05 + r() * 0.045;
      const dir = [Math.sin(ang) * Math.cos(phi), Math.cos(ang), Math.sin(ang) * Math.sin(phi) + 0.3];
      const f = new THREE.Mesh(flakeGeo, flakeMat); f.scale.set(s, s * 0.72, 0.012);
      person.add(stick(f, dir, 0.012, r() * 6));
    }
    [[0.95, 0.35, 0.35], [1.08, 0.02, 0.25], [-0.98, 0.2, 0.3], [0.86, -0.3, 0.45]].forEach(([x, y, z], i) => {
      const f = new THREE.Mesh(flakeGeo, flakeMat); f.scale.set(0.06, 0.045, 0.014);
      f.position.set(x, y, z); f.rotation.set(i, i * 2, i * 3);
      person.add(f); extras.push({ mesh: f, y0: y, kind: 'fall', phase: i * 0.9 });
    });
  }
  if (st === STATES.good) {
    const star = new THREE.MeshBasicMaterial({ color: '#FFF6C2' });
    [[1.08, 0.82, 0.3, 1], [-1.0, 1.02, 0.2, 0.7], [0.82, 1.22, 0.1, 0.5]].forEach(([x, y, z, s], i) => {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), star);
      m.scale.set(0.075 * s, 0.13 * s, 0.02); m.position.set(x, y, z);
      person.add(m); extras.push({ mesh: m, s, kind: 'twinkle', phase: i * 2.1 });
    });
  }
  return (t) => {
    for (const s of sprouts) s.bend.rotation.z = s.rest + Math.sin(t * 1.6 + s.rest) * 0.05;
    for (const e of extras) {
      if (e.kind === 'drop') e.mesh.position.y = e.y0 - ((t * 0.05 + e.phase * 0.03) % 0.12);
      if (e.kind === 'fall') { e.mesh.position.y = e.y0 - ((t * 0.12 + e.phase) % 1) * 0.5; e.mesh.rotation.z = t + e.phase; }
      if (e.kind === 'twinkle') { const k = 0.75 + 0.25 * Math.sin(t * 3 + e.phase); e.mesh.scale.set(0.075 * e.s * k, 0.13 * e.s * k, 0.02); }
    }
  };
}

function blobShape(r) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const rr = r * (1 + 0.05 * Math.sin(3 * a + 0.4) + 0.035 * Math.sin(5 * a + 1.7));
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  return new THREE.ShapeGeometry(s);
}

export function makeView(canvas, toneKey, zoneKey, { width = 360, height = 450, still = false, state = null } = {}) {
  const tone = TONES[toneKey], st = state ? STATES[state] : null;
  const zone = st ? { ...ZONES[zoneKey], az: 20, el: 9 } : ZONES[zoneKey];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(3, window.devicePixelRatio * 2));
  renderer.setSize(width, height, false);
  canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(tone.bg);

  // 카메라
  const camera = new THREE.PerspectiveCamera(24, width / height, 0.1, 100);
  const az = THREE.MathUtils.degToRad(zone.az), el = THREE.MathUtils.degToRad(zone.el);
  const target = new THREE.Vector3(0, -0.12, 0);
  camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(10.5).add(target);
  camera.lookAt(target);
  scene.add(camera);

  // 뒤에 깔리는 덩어리 모양
  const blob = new THREE.Mesh(blobShape(2.05), new THREE.MeshBasicMaterial({ color: tone.blob }));
  blob.position.set(0, 0.12, -16);
  camera.add(blob);

  // 조명: 카메라 기준 왼쪽 위에서
  scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(tone.bg).lerp(new THREE.Color('#ffffff'), 0.45), tone.fill));
  const key = new THREE.DirectionalLight(0xffffff, tone.key);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld.clone().extractRotation(camera.matrix), 0);
  camera.updateMatrixWorld();
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  key.position.copy(camera.position).normalize().multiplyScalar(5).addScaledVector(right, -3).add(new THREE.Vector3(0, 3.2, 0));
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 10; key.shadow.intensity = 0.38; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 25 });
  scene.add(key);

  // 머리
  const uniforms = {};
  const zoneDir = new THREE.Vector3(...zone.dir).normalize();
  const person = new THREE.Group();
  scene.add(person);
  const head = new THREE.Mesh(headGeometry(), headMaterial(tone, zoneDir, uniforms));
  head.receiveShadow = true; head.castShadow = true;
  person.add(head);

  const skin = mat(tone, tone.skin);
  for (const side of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 40), skin);
    ear.scale.set(0.075, 0.17, 0.12);
    ear.position.set(side * 0.80, -0.12, -0.04);
    ear.rotation.z = side * -0.12;
    ear.castShadow = true; ear.receiveShadow = true;
    person.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 32), skin);
  nose.scale.set(1, 1.1, 1); nose.position.set(0, -0.2, 0.975);
  let animate = null;
  if (st) {
    uniforms.uZoneOn.value = 0; uniforms.uCapOn.value = 1;
    uniforms.uCapColor.value.set(st.cap); uniforms.uCapMix.value = st.capMix; uniforms.uCapRough.value = st.capRough;
    animate = addCharacter(person, tone, st, key);
  } else person.add(nose);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 0.9, 48), skin);
  neck.position.set(0, -1.22, -0.1); neck.receiveShadow = true;
  person.add(neck);

  const shirt = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), mat(tone, tone.shirt));
  shirt.scale.set(1.75, 0.95, 0.95); shirt.position.set(0, -2.34, -0.1);
  shirt.receiveShadow = true;
  person.add(shirt);

  // 폰: 뒷면 위쪽에 현미경 렌즈가 달려 있다
  const phone = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.62, 1.26, 0.08, 8, 0.04), mat(tone, tone.phone));
  body.castShadow = true;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.17, 40), mat(tone, tone.lens));
  lens.rotation.x = Math.PI / 2; lens.position.set(0, 0.40, -0.125); lens.castShadow = true;
  phone.add(body, lens);
  scene.add(phone);
  if (st) phone.visible = false;
  const LENS_TIP = new THREE.Vector3(0, 0.40, -0.21);

  const surface = deform(zoneDir);
  const zAxis = zoneDir.clone().add(new THREE.Vector3(...(zone.tilt || [0, 0, 0]))).normalize(); // 폰이 읽히도록 살짝 기울임
  const down = new THREE.Vector3(...zone.body).normalize();           // 폰 몸통이 뻗는 방향
  const yAxis = down.clone().negate().addScaledVector(zAxis, down.dot(zAxis)).normalize();
  const xAxis = yAxis.clone().cross(zAxis);
  const rot = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  phone.quaternion.setFromRotationMatrix(rot);
  const tipOffset = LENS_TIP.clone().applyQuaternion(phone.quaternion);

  function frame(t) {
    // 3.2초 주기: 내려와 붙고 → 잠깐 머물고 → 떨어진다
    const c = (t % 3.2) / 3.2;
    const touch = still ? 0 : smooth(0.12, 0.42, c) * (1 - smooth(0.78, 0.98, c));
    const hover = still ? 0.34 : 0.46 * (1 - touch);
    phone.position.copy(surface).addScaledVector(zAxis, hover).sub(tipOffset);
    uniforms.uPulse.value = still ? 0.2 : 0.5 + 0.5 * Math.sin(t * 2.6);
    if (!still) person.position.y = phone.position.y * 0 + Math.sin(t * 1.3) * 0.012;
    if (animate) animate(still ? 0.6 : t);
    renderer.render(scene, camera);
  }
  if (still) frame(0); else renderer.setAnimationLoop((ms) => frame(ms / 1000));
  return { renderer, frame };
}

// ── 페이지 ──────────────────────────────────────────────────
const q = new URLSearchParams(location.search);
const zoneKey = q.get('zone') in ZONES ? q.get('zone') : 'crown';
const still = q.get('still') === '1';
const size = { width: Number(q.get('w')) || 360, height: Number(q.get('h')) || 450 };
// ?state=all 이면 한 톤(기본 a)으로 세 상태를, 아니면 세 톤으로 한 부위를 나란히
const stateQ = q.get('state');
const states = stateQ === 'all' ? Object.keys(STATES) : stateQ in STATES ? [stateQ] : [null];
const tones = q.get('tone') in TONES ? [q.get('tone')] : stateQ ? ['a'] : Object.keys(TONES);
if (tones.length * states.length === 1) document.body.classList.add('single');
const wrap = document.getElementById('wrap');
for (const k of tones) for (const s of states) {
  const fig = document.createElement('figure');
  const canvas = document.createElement('canvas');
  const cap = document.createElement('figcaption');
  cap.innerHTML = s
    ? `<b>${STATES[s].label}</b><br>${STATES[s].note}`
    : `<b>${TONES[k].name}</b> · ${ZONES[zoneKey].label}<br>${TONES[k].note}`;
  fig.append(canvas, cap); wrap.append(fig);
  makeView(canvas, k, zoneKey, { ...size, still, state: s });
}
