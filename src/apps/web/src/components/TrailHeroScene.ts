import * as THREE from 'three';

/** 从 trail-preview 的 hero-kandinsky.html 直接搬过来的 Three.js 场景。 */

const S = 0.0134;
const CX = 268;
const CY = 260;
const px = (x: number) => (x - CX) * S;
const py = (y: number) => (CY - y) * S;

const CRESCENT = { x: 230, y: 200, R: 128, bite: 85, off: 46 };
const PHI = Math.PI * (135 / 180);
const CRESCENT_ROT = Math.PI / 18;

type CircleSpec = readonly [number, number, number, number, number?, number?, number?];

const CIRCLES: CircleSpec[] = [
  // x, y, r, color, 内圈暗孔半径（0 = 实心）
  [44, 41, 12, 0xd8c14a, 0],
  [58, 96, 24, 0xe070b4, 0],
  [388, 82, 20, 0xd9c74a, 0],
  [476, 66, 9, 0xe22338, 0],
  [444, 110, 12, 0xd07a3c, 0],
  [385, 162, 37, 0x34695d, 11, 1, 5],   // 绿环
  [484, 266, 9, 0x0d37c5, 0],
  [478, 486, 8, 0x6f8fc0, 0],
  [432, 437, 8, 0xc9b94a, 0],
  [70, 416, 8, 0xa8403c, 0],
  [66, 291, 27, 0xb98ab0, 9, 4, -9],    // 粉环
  [128, 300, 17, 0xd07a3c, 0],
  [160, 320, 17, 0xba4820, 0],
  [100, 350, 22, 0xd8c14a, 0],
  [140, 360, 22, 0xc0342c, 0],
  [80, 392, 6, 0xd06760, 0],
  [98, 440, 12, 0x5c6fa8, 0],
  [63, 462, 7, 0x8a7f70, 3],
  [190, 300, 7, 0x052188, 0],
  [222, 322, 20, 0x8f9fc0, 0],
  [204, 345, 18, 0x7a6aa0, 0],
  [270, 268, 30, 0xc08a3a, 0],
  [310, 262, 31, 0xc0703a, 0],
  [282, 222, 26, 0x79bf74, 0],
  [252, 228, 14, 0x05299f, 0],
  [305, 335, 32, 0x5c78b0, 0],
  [250, 318, 20, 0x304cb4, 0],
  [332, 288, 12, 0xcc508f, 0],
  [338, 292, 10, 0xf2559c, 0],
  [270, 408, 9, 0xc0703a, 0],
  [445, 372, 49, 0xc0aed0, 0],
  [425, 362, 14, 0x6f9ac0, 0],
  [448, 333, 6, 0xb7030e, 0],
  [390, 352, 11, 0xc08040, 0],
  [500, 370, 6, 0xc9b94a, 0],
  [418, 468, 9, 0xc31e36, 0],
  [325, 152, 16, 0x0626b2, 0]
];

function crescentData(R: number, r: number, d: number, phi: number) {
  const C = new THREE.Vector2(Math.cos(phi) * d, Math.sin(phi) * d);
  const x0 = (d * d + R * R - r * r) / (2 * d);
  const y0 = Math.sqrt(Math.max(R * R - x0 * x0, 0));
  const rot = (x: number, y: number) =>
    new THREE.Vector2(x * Math.cos(phi) - y * Math.sin(phi), x * Math.sin(phi) + y * Math.cos(phi));
  const p1 = rot(x0, y0);
  const p2 = rot(x0, -y0);
  return {
    C,
    a1: Math.atan2(p1.y, p1.x),
    a2: Math.atan2(p2.y, p2.x),
    b1: Math.atan2(p1.y - C.y, p1.x - C.x),
    b2: Math.atan2(p2.y - C.y, p2.x - C.x),
  };
}

function arcPoints(cx: number, cy: number, rad: number, from: number, to: number, ccw: boolean, seg = 160) {
  let delta = to - from;
  if (ccw) {
    while (delta < 0) delta += Math.PI * 2;
  } else {
    while (delta > 0) delta -= Math.PI * 2;
  }
  const out: THREE.Vector2[] = [];
  for (let k = 0; k <= seg; k++) {
    const t = from + (delta * k) / seg;
    out.push(new THREE.Vector2(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad));
  }
  return out;
}

function crescentOutline(R: number, r: number, d: number, phi: number, seg = 160) {
  const { C, a1, a2, b1, b2 } = crescentData(R, r, d, phi);
  let ccw = true;
  let outer = arcPoints(0, 0, R, a1, a2, ccw, seg);
  if (outer[seg >> 1].distanceTo(C) < r) {
    ccw = false;
    outer = arcPoints(0, 0, R, a1, a2, ccw, seg);
  }
  let inner = arcPoints(C.x, C.y, r, b2, b1, false, seg);
  if (inner[seg >> 1].length() > R) inner = arcPoints(C.x, C.y, r, b2, b1, true, seg);
  return { points: outer.concat(inner.slice(1)), C, a1, a2, ccw };
}

interface Billboard {
  mesh: THREE.Mesh;
  radius: number;
  posAt: (angle: number) => THREE.Vector3;
  angle: number;
  dir: number;
  baseOmega: number;
  phase: number;
  breathRate: number;
  omega: number;
}

export function mountTrailScene(host: HTMLDivElement): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'scene';

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearAlpha(0);
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0, 9.5);

  const softTex = (() => {
    const size = 256;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    if (!g) return new THREE.CanvasTexture(cv);
    const grd = g.createRadialGradient(size / 2, size / 2, size * 0.455, size / 2, size / 2, size * 0.5);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.55, '#ffffff');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    g.fill();
    const texture = new THREE.CanvasTexture(cv);
    texture.needsUpdate = true;
    return texture;
  })();

  const world = new THREE.Group();
  scene.add(world);

  /* 蓝黑条带：位置给底色，引力（1/d²）把它拉向黑蓝。 */
  const MAX_CIRCLES = 48;
  const FAR = new THREE.Vector3(9999, 9999, 0);
  const bandUniforms = {
    uCircles: { value: Array.from({ length: MAX_CIRCLES }, () => FAR.clone()) },
    uMoon: { value: new THREE.Vector3(9999, 9999, 0) },
    uMid: { value: new THREE.Vector3(0.0667, 0.0824, 0.1137) },
    uOuter: { value: new THREE.Vector3(0.0980, 0.1176, 0.1569) },
    uBlack: { value: new THREE.Vector3(0.0196, 0.0275, 0.0392) },
    uCenter: { value: new THREE.Vector2(0.4, 0.05) },
    uMaxR: { value: 4.2 },
    uEps: { value: 0.02 },
    uGK: { value: 0.16 },
    uGravity: { value: 0.6 }
  };
  const bandMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 48),
    new THREE.ShaderMaterial({
      uniforms: bandUniforms,
      transparent: false,
      depthWrite: false,
      depthTest: false,
      vertexShader: [
        "varying vec2 vP;",
        "void main() {",
        "  vP = position.xy;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "#define MAXC 48",
        "uniform vec3 uCircles[MAXC];",
        "uniform vec3 uMoon;",
        "uniform vec3 uMid;",
        "uniform vec3 uOuter;",
        "uniform vec3 uBlack;",
        "uniform vec2 uCenter;",
        "uniform float uMaxR;",
        "uniform float uEps;",
        "uniform float uGK;",
        "uniform float uGravity;",
        "varying vec2 vP;",
        "void main() {",
        "  // 1. 位置项：中心 更深蓝 → 四周 深蓝",
        "  float r = clamp(length(vP - uCenter) / uMaxR, 0.0, 1.0);",
        "  vec3 posCol = mix(uMid, uOuter, smoothstep(0.0, 1.0, r));",
        "  // 2. 引力项：底噪半径外，每个圆贡献 1/(d²+eps)",
        "  float w = 0.0;",
        "  float dm = max(length(vP - uMoon.xy) - uMoon.z, 0.0);",
        "  w += 1.0 / (dm * dm + uEps);",
        "  for (int i = 0; i < MAXC; i++) {",
        "    vec3 c = uCircles[i];",
        "    float di = max(length(vP - c.xy) - c.z, 0.0);",
        "    w += 1.0 / (di * di + uEps);",
        "  }",
        "  // 3. 1-exp(-w·k) 把无界的和压回 0…1，越近越接近 1",
        "  float g = 1.0 - exp(-w * uGK);",
        "  // 4. 三个基本色之间插值：位置给底色，引力把它拉向黑蓝",
        "  vec3 col = mix(posCol, uBlack, clamp(g, 0.0, 1.0) * uGravity);",
        "  gl_FragColor = vec4(col, 1.0);",
        "}"
      ].join("\n")
    })
  );
  bandMesh.position.z = -0.02;
  bandMesh.renderOrder = -2;
  world.add(bandMesh);

  // 原作的颜色饱和而且沉：源色已从画上实测，这里只做一点点收敛
  function muted(hex: number) {
    const c = new THREE.Color(hex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, hsl.s * 0.92, hsl.l * 0.96);
    return c.getHex();
  }

  function crescentShape() {
    const R = CRESCENT.R * S;
    const r = CRESCENT.bite * S;
    const d = CRESCENT.off * S;
    return new THREE.Shape(crescentOutline(R, r, d, PHI).points);
  }

  const crescent = new THREE.Mesh(
    new THREE.ShapeGeometry(crescentShape(), 96),
    new THREE.MeshBasicMaterial({ color: 0x0c29a0, transparent: true }),
  );
  crescent.rotation.z = CRESCENT_ROT;
  crescent.position.set(px(CRESCENT.x), py(CRESCENT.y), 0);
  world.add(crescent);
  bandUniforms.uMoon.value.set(crescent.position.x, crescent.position.y, CRESCENT.R * S);

  const r = CRESCENT.bite * S;
  const d = CRESCENT.off * S;
  const biteAngle = PHI + CRESCENT_ROT;
  const biteCenter = new THREE.Vector2(Math.cos(biteAngle) * d, Math.sin(biteAngle) * d);
  const lensX = crescent.position.x + biteCenter.x;
  const lensY = crescent.position.y + biteCenter.y;

  [
    [1.0, 0.46, -0.02],
    [0.94, 0.3, -0.015],
    [0.84, 0.26, -0.01],
  ].forEach(([k, opacity, z]) => {
    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(r * k, 96),
      new THREE.MeshBasicMaterial({ color: 0x141821, transparent: true, opacity }),
    );
    disk.position.set(lensX, lensY, z);
    world.add(disk);
  });

  const rimFaint = new THREE.Mesh(
    new THREE.TorusGeometry(CRESCENT.R * S + 0.02, 0.02, 6, 160),
    new THREE.MeshBasicMaterial({ color: 0xe8e2cf, transparent: true, opacity: 0.1 }),
  );
  rimFaint.rotation.z = CRESCENT_ROT;
  rimFaint.position.copy(crescent.position);
  world.add(rimFaint);

  const RIM_OUTER = CRESCENT.R * S + 0.02;
  const RIM_INNER = RIM_OUTER - 0.047;
  const RIM_SHIFT = 0.033;

  const rimShape = (() => {
    const s = new THREE.Shape();
    s.absarc(0, 0, RIM_OUTER, 0, Math.PI * 2, false);
    const h = new THREE.Path();
    h.absarc(RIM_SHIFT, -RIM_SHIFT, RIM_INNER, 0, Math.PI * 2, true);
    s.holes.push(h);
    return s;
  })();

  const rim = new THREE.Mesh(
    new THREE.ShapeGeometry(rimShape, 128),
    new THREE.MeshBasicMaterial({ color: 0xe8e2cf, transparent: true }),
  );
  rim.position.copy(crescent.position).add(new THREE.Vector3(-0.045, 0.045, 0.02));
  rim.renderOrder = 10;
  world.add(rim);

  const rimHalo = new THREE.Mesh(
    new THREE.TorusGeometry(RIM_OUTER + 0.02, 0.06, 8, 200),
    new THREE.MeshBasicMaterial({ color: 0xe8e2cf, transparent: true, opacity: 0.1, depthWrite: false }),
  );
  rimHalo.position.copy(rim.position);
  rimHalo.renderOrder = 9;
  world.add(rimHalo);

  const billboards: Billboard[] = [];

  const OMEGA_FAST = 0.5;
  const OMEGA_SLOW = 0.2;
  const OMEGA_SD = 0.09;
  const SPLIT_T = 0.55;
  const OMEGA_SWAY = 0.34;
  const OMEGA_SWAY_RATE = 0.33;
  const OMEGA_MIN = 0.1;
  const OMEGA_MAX = 0.85;

  const CN = new Date(Date.now() + 8 * 3600 * 1000);
  const SEED = CN.getUTCFullYear() * 10000 + (CN.getUTCMonth() + 1) * 100 + CN.getUTCDate();

  function mulberry32(a: number) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(SEED);

  function gauss() {
    let u = 0;
    let v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function meanOmega(radius: number, rMin: number, rMax: number) {
    const t = rMax > rMin ? Math.min(1, Math.max(0, (radius - rMin) / (rMax - rMin))) : 0;
    return t < SPLIT_T ? OMEGA_FAST : OMEGA_SLOW;
  }

  function sampleOmega(mu: number) {
    for (let k = 0; k < 64; k++) {
      const v = mu + OMEGA_SD * gauss();
      if (v >= OMEGA_MIN && v <= OMEGA_MAX) return v;
    }
    return mu;
  }

  const MOON = new THREE.Vector2(px(CRESCENT.x), py(CRESCENT.y));
  const ALL_R = CIRCLES.map(([gx, gy]) => Math.hypot(px(gx) - MOON.x, py(gy) - MOON.y));
  const R_MIN = Math.min(...ALL_R);
  const R_MAX = Math.max(...ALL_R);

  CIRCLES.forEach(([gx, gy, gr, color, holeR, holeDx = 0, holeDy = 0], index) => {
    const p0 = new THREE.Vector2(px(gx) - MOON.x, py(gy) - MOON.y);
    const radius = p0.length();
    if (radius < 0.05) return;

    const phase0 = Math.atan2(p0.y, p0.x);
    const posAt = (angle: number) =>
      new THREE.Vector3(MOON.x + Math.cos(angle) * radius, MOON.y + Math.sin(angle) * radius, 0.03);

    const points: THREE.Vector3[] = [];
    for (let k = 0; k <= 160; k++) {
      const angle = (k / 160) * Math.PI * 2;
      points.push(new THREE.Vector3(MOON.x + Math.cos(angle) * radius, MOON.y + Math.sin(angle) * radius, -0.01));
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0xe8e2cf, transparent: true, opacity: 0.045, depthWrite: false }),
    );
    line.renderOrder = -1;
    world.add(line);

    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(gr * S, 64),
      new THREE.MeshBasicMaterial({
        color: muted(color),
        alphaMap: softTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    mesh.renderOrder = 2;
    // 画上有些圆是带细边的：小圆点和蓝系圆。细边外侧再加一层极淡的晕
    if (gr <= 14 || color === 0x5c78b0 || color === 0x6f8fc0) {
      const R = gr * S;
      const rim = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(R - 0.012, R * 0.82), R, 64),
        new THREE.MeshBasicMaterial({ color: 0xe8e2d6, transparent: true, opacity: 0.42, depthWrite: false })
      );
      rim.position.z = 0.004;
      mesh.add(rim);
    }

    if (holeR) {
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(holeR * S, 40),
        new THREE.MeshBasicMaterial({ color: 0x0b0e14, transparent: true }),
      );
      hole.position.set(holeDx * S, -holeDy * S, 0.002);
      mesh.add(hole);
    }
    world.add(mesh);

    const dir = index % 2 ? 1 : -1;
    const omega = sampleOmega(meanOmega(radius, R_MIN, R_MAX)) * dir;
    const phase = rand() * Math.PI * 2;
    const breathRate = OMEGA_SWAY_RATE * (0.62 + rand() * 0.86);
    billboards.push({ mesh, radius: gr * S, posAt, angle: phase0, dir, baseOmega: omega, phase, breathRate, omega });
  });

  // 挂在监听器上而不是读一次：系统设置改了要跟着停。
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = motionQuery.matches;
  const onMotionChange = (event: MediaQueryListEvent) => { reduce = event.matches; };
  motionQuery.addEventListener('change', onMotionChange);

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const narrow = w / h < 1.05;
    world.position.x = (narrow ? 0 : 1.55) + 0.1;
    world.position.y = narrow ? 0.5 : -0.05;
    world.scale.setScalar(narrow ? 0.46 : 0.58);
  }

  let disposed = false;
  let visible = true;
  let raf = 0;
  let t = 0;
  let elapsed = 0;
  const START_HOLD = 0;
  const RAMP = 4.0;
  let last = performance.now();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-10, -10);
  const moonPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitPoint = new THREE.Vector3();
  const moonWorld = new THREE.Vector3();
  let hovering = false;

  const onPointerMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(moonPlane, hitPoint)) {
      hovering = false;
      return;
    }
    world.updateMatrixWorld();
    moonWorld.set(MOON.x, MOON.y, 0.03).applyMatrix4(world.matrixWorld);
    const radius = CRESCENT.R * S * world.scale.x * 1.04;
    hovering = hitPoint.distanceTo(moonWorld) < radius;
    canvas.style.cursor = hovering ? 'grab' : 'default';
  };

  const onPointerLeave = () => {
    hovering = false;
  };

  const HOVER_OMEGA = 0.075;
  const HOVER_SECONDS = 0.6;
  let blend = 0;

  function render() {
    billboards.forEach((b, i) => {
      b.mesh.position.copy(b.posAt(b.angle));
      b.mesh.quaternion.copy(camera.quaternion);
      if (i < MAX_CIRCLES) {
        bandUniforms.uCircles.value[i].set(b.mesh.position.x, b.mesh.position.y, b.radius);
      }
    });
    camera.position.x = Math.sin(t * 0.12) * 0.5;
    camera.position.y = Math.cos(t * 0.09) * 0.3;
    camera.lookAt(0.4, 0, 0);
    renderer.render(scene, camera);
  }

  function frame(now: number) {
    if (disposed) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    // 减少动态效果：静止一帧，不再每帧推进角度。之前只冻结了 t，圆仍然在转。
    if (reduce) {
      render();
      return;
    }

    t += dt;
    elapsed += dt;
    const ramp = Math.min(Math.max((elapsed - START_HOLD) / RAMP, 0), 1);
    const ease = ramp * ramp * (3 - 2 * ramp);
    const goal = hovering ? 1 : 0;
    const step = dt / HOVER_SECONDS;
    blend += Math.sign(goal - blend) * Math.min(Math.abs(goal - blend), step);

    billboards.forEach((b) => {
      const breath = 1 + OMEGA_SWAY * Math.sin(t * b.breathRate + b.phase);
      const baseNow = b.baseOmega * breath;
      b.omega = baseNow + (HOVER_OMEGA * b.dir - baseNow) * blend;
      b.angle += b.omega * dt * ease;
    });

    render();
    raf = requestAnimationFrame(frame);
  }

  // 滚出首屏就停：全屏 shader 每帧循环 48 个圆，离屏继续跑只会吃掉电池和滚动帧率。
  const observer = new IntersectionObserver(([entry]) => {
    const next = entry.isIntersecting;
    if (next === visible) return;
    visible = next;
    if (visible && !reduce) {
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(raf);
    }
  }, { threshold: 0 });
  observer.observe(canvas);

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerleave', onPointerLeave);
  resize();
  render();
  if (!reduce) raf = requestAnimationFrame(frame);

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    motionQuery.removeEventListener('change', onMotionChange);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeave);
    scene.traverse((object: THREE.Object3D) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    });
    softTex.dispose();
    renderer.dispose();
    canvas.remove();
  };
}
