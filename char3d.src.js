// 相棒の 3D 表示（Three.js）。モデルは外部ファイルを使わず、プリミティブからその場で組み立てる。
// ビルド: npm run build → char3d.js（three を必要な部品だけ同梱）
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, SphereGeometry, CapsuleGeometry, CylinderGeometry,
  TorusGeometry, CircleGeometry, ConeGeometry, MeshToonMaterial, MeshBasicMaterial, DataTexture,
  AmbientLight, DirectionalLight, BackSide, NearestFilter, RedFormat, Raycaster, Vector2
} from "three";

(function start(){
  const stage = document.getElementById("stage");
  if (!stage) return;
  let renderer;
  try { renderer = new WebGLRenderer({antialias:true, alpha:true}); }
  catch (e) { return; } // WebGL が使えない端末は SVG の絵のまま
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:pan-y";
  stage.appendChild(canvas);
  stage.classList.add("g3");

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1.6, 0.1, 50);
  camera.position.set(0, 1.6, 7.0);
  camera.lookAt(0, 1.55, 0);
  scene.add(new AmbientLight(0xffffff, 1.1));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(2, 4, 5);
  scene.add(sun);

  // トゥーン調の陰影（3 段階）
  const grad = new DataTexture(new Uint8Array([110, 180, 255]), 3, 1, RedFormat);
  grad.minFilter = grad.magFilter = NearestFilter; grad.needsUpdate = true;
  const toon = c => new MeshToonMaterial({color: c, gradientMap: grad});
  const flat = (c, o) => new MeshBasicMaterial(Object.assign({color: c}, o || {}));
  const OUT = 0x2a1a4a;
  const SPH = new SphereGeometry(1, 20, 14);

  // 輪郭線は裏面だけを少し拡大して描く
  function part(geo, color, o){
    o = o || {};
    const m = new Mesh(geo, toon(color));
    if (o.pos) m.position.set(o.pos[0], o.pos[1], o.pos[2]);
    if (o.scale) m.scale.set(o.scale[0], o.scale[1], o.scale[2]);
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.outline){ const ol = new Mesh(geo, flat(OUT, {side: BackSide})); ol.scale.setScalar(1 + o.outline); m.add(ol); }
    return m;
  }

  // 頭の表面上の位置（角度 a、高さ y）
  function facePos(a, y, lift){
    const R = 0.95 * Math.sqrt(Math.max(0, 1 - Math.pow(y / (0.95 * 0.93), 2)));
    return [Math.sin(a) * R, y, Math.cos(a) * R * 0.97 + (lift || 0)];
  }

  function buildChar(type, colors){
    const boy = type === "boy";
    const C = boy
      ? {hair: 0x2f4a7a, iris: 0x5ec8e5, top: 0x2b2f4a, bottom: 0x3a3f66, acc: 0xffb86b}
      : {hair: 0x6d47a8, iris: 0xff7eb6, top: 0xf4efff, bottom: 0xff9ccd, acc: 0xff7eb6};
    const skin = 0xffe6d6;
    if (colors){ C.top = colors.top; C.bottom = colors.bottom; C.acc = colors.acc; } // 衣装の色
    const R = {root: new Group()};
    const root = R.root;

    // 胴・脚
    R.body = part(new CapsuleGeometry(0.42, 0.5, 6, 16), C.top, {pos: [0, 1.05, 0], outline: 0.05});
    root.add(R.body);
    if (boy){
      [-1, 1].forEach(s => root.add(part(new CylinderGeometry(0.16, 0.15, 0.62, 12), C.bottom, {pos: [s * 0.2, 0.34, 0], outline: 0.06})));
    } else {
      root.add(part(new CylinderGeometry(0.42, 0.72, 0.44, 20), C.bottom, {pos: [0, 0.74, 0], outline: 0.04}));
      [-1, 1].forEach(s => root.add(part(new CylinderGeometry(0.12, 0.11, 0.5, 12), skin, {pos: [s * 0.2, 0.28, 0], outline: 0.07})));
    }
    [-1, 1].forEach(s => root.add(part(SPH, 0x3b2f72, {pos: [s * 0.2, 0.04, 0.1], scale: [0.2, 0.12, 0.3]})));
    // 首元（リボン / ネクタイ）
    if (boy){
      root.add(part(new ConeGeometry(0.1, 0.5, 8), C.acc, {pos: [0, 1.15, 0.4], rot: [Math.PI, 0, 0]}));
    } else {
      [-1, 1].forEach(s => root.add(part(new ConeGeometry(0.17, 0.3, 10), C.acc, {pos: [s * 0.17, 1.38, 0.4], rot: [0, 0, -s * Math.PI / 2]})));
      root.add(part(SPH, C.acc, {pos: [0, 1.38, 0.43], scale: [0.09, 0.09, 0.09]}));
    }

    // 腕
    [-1, 1].forEach(s => {
      const g = new Group();
      g.position.set(s * 0.5, 1.4, 0);
      g.add(part(new CapsuleGeometry(0.11, 0.5, 4, 10), C.top, {pos: [0, -0.36, 0], outline: 0.08}));
      g.add(part(SPH, skin, {pos: [0, -0.76, 0], scale: [0.13, 0.13, 0.13], outline: 0.1}));
      root.add(g);
      if (s < 0) R.armL = g; else R.armR = g;
    });

    // 頭
    const head = new Group();
    head.position.set(0, 2.0, 0);
    R.head = head;
    head.add(part(SPH, skin, {scale: [0.95, 0.88, 0.92], outline: 0.03}));
    // 髪：帽子状の頭頂部＋後ろ髪＋前髪
    head.add(part(new SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), C.hair, {scale: [1.0, 0.95, 1.0], rot: [-0.35, 0, 0], outline: 0.03}));
    head.add(part(SPH, C.hair, {pos: [0, -0.15, -0.22], scale: [0.97, 0.9, 0.85]}));
    for (let i = 0; i < 7; i++){
      const x = (i - 3) * 0.27;
      const z = Math.sqrt(Math.max(0.78 - x * x, 0.1)) + 0.03;
      head.add(part(SPH, C.hair, {pos: [x, 0.43 - Math.abs(x) * 0.2, z], scale: [0.17, 0.3, 0.13], rot: [0, 0, -x * 0.55]}));
    }
    if (boy){
      [[-0.45, 0.2], [0, 0.1], [0.45, 0.2]].forEach(p => head.add(part(new ConeGeometry(0.22, 0.5, 8), C.hair, {pos: [p[0], 0.93, p[1]], rot: [0, 0, -p[0] * 0.9]})));
    } else {
      head.add(part(new ConeGeometry(0.1, 0.45, 8), C.hair, {pos: [0.05, 1.05, 0.1], rot: [0, 0, -0.5]}));
      [-1, 1].forEach(s => {
        const g = new Group(); g.position.set(s * 0.92, 0.35, -0.12);
        g.add(part(new CapsuleGeometry(0.2, 0.8, 6, 12), C.hair, {pos: [0, -0.6, 0], outline: 0.05}));
        g.add(part(SPH, C.acc, {scale: [0.15, 0.15, 0.15]}));
        head.add(g);
        if (s < 0) R.tailL = g; else R.tailR = g;
      });
      [-1, 1].forEach(s => head.add(part(new CapsuleGeometry(0.12, 0.5, 4, 8), C.hair, {pos: [s * 0.82, -0.2, 0.25], rot: [0, 0, s * 0.12]})));
    }

    // 目（開き目・笑い目）
    function eyeOpen(a){
      const g = new Group();
      const p = facePos(a, -0.02, 0.01);
      g.position.set(p[0], p[1], p[2]); g.rotation.y = a;
      g.add(part(SPH, OUT, {scale: [0.17, 0.23, 0.06]}));
      g.add(part(SPH, C.iris, {pos: [0, -0.015, 0.025], scale: [0.13, 0.19, 0.06]}));
      const hl = new Mesh(SPH, flat(0xffffff)); hl.position.set(0.05, 0.08, 0.075); hl.scale.setScalar(0.05); g.add(hl);
      const h2 = new Mesh(SPH, flat(0xffffff)); h2.position.set(-0.04, -0.08, 0.075); h2.scale.setScalar(0.025); g.add(h2);
      return g;
    }
    R.eyeL = eyeOpen(-0.38); R.eyeR = eyeOpen(0.38);
    R.eyesOpen = new Group(); R.eyesOpen.add(R.eyeL, R.eyeR); head.add(R.eyesOpen);
    R.eyesHappy = new Group();
    [-1, 1].forEach(s => {
      const p = facePos(s * 0.38, -0.04, 0.01);
      const m = new Mesh(new TorusGeometry(0.13, 0.03, 8, 20, Math.PI), flat(OUT));
      m.position.set(p[0], p[1], p[2]); m.rotation.y = s * 0.38;
      R.eyesHappy.add(m);
    });
    head.add(R.eyesHappy);

    // 眉
    R.brows = [-1, 1].map(s => {
      const p = facePos(s * 0.4, 0.3, 0.02);
      const m = new Mesh(new CapsuleGeometry(0.022, 0.17, 4, 8), flat(C.hair));
      m.position.set(p[0], p[1], p[2]); m.rotation.y = s * 0.4;
      head.add(m); return m;
    });

    // 口（笑顔・大きな笑顔・困り）
    const mp = facePos(0, -0.4, 0.015);
    R.mSmile = new Mesh(new TorusGeometry(0.09, 0.02, 8, 16, Math.PI), flat(0xc2415d));
    R.mSmile.position.set(mp[0], mp[1] + 0.05, mp[2]); R.mSmile.rotation.z = Math.PI;
    R.mOpen = new Mesh(new CircleGeometry(0.13, 20, 0, Math.PI), flat(0xc2415d));
    R.mOpen.position.set(mp[0], mp[1] + 0.07, mp[2]); R.mOpen.rotation.z = Math.PI;
    R.mFrown = new Mesh(new TorusGeometry(0.07, 0.02, 8, 16, Math.PI), flat(0xc2415d));
    R.mFrown.position.set(mp[0], mp[1] - 0.03, mp[2]);
    head.add(R.mSmile, R.mOpen, R.mFrown);

    // 頬
    [-1, 1].forEach(s => {
      const p = facePos(s * 0.62, -0.22, 0.012);
      const m = new Mesh(new CircleGeometry(0.13, 16), flat(0xff9fb8, {transparent: true, opacity: 0.55}));
      m.position.set(p[0], p[1], p[2]); m.rotation.y = s * 0.62; m.scale.y = 0.6; head.add(m);
    });
    // 汗・涙
    R.sweat = part(SPH, 0x9fd8ff, {pos: [0.78, 0.5, 0.5], scale: [0.07, 0.11, 0.06]});
    R.tear = part(SPH, 0x9fd8ff, {pos: [-0.46, -0.22, 0.8], scale: [0.05, 0.09, 0.04]});
    head.add(R.sweat, R.tear);

    root.add(head);
    return R;
  }

  let R = null, curKey = null;
  const state = {face: "smile", cheer: 0, tap: 0, wave: 2.5};
  const cur = {armL: 0.12, armR: -0.12, tilt: 0, droop: 0, bodyY: 1, lookX: 0, lookY: 0};
  const look = {x: 0, y: 0};

  function disposeChar(){
    if (!R) return;
    scene.remove(R.root);
    R.root.traverse(o => { if (o.geometry && o.geometry !== SPH) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    R = null;
  }
  function setType(t, costume, colors){
    const key = t + ":" + costume;
    if (key === curKey && R) return;
    disposeChar(); curKey = key; R = buildChar(t, colors); scene.add(R.root); setFace(state.face);
  }
  const BROW = {smile: [-0.06, 0.06], happy: [-0.12, 0.12], worry: [0.42, -0.42], sad: [0.32, -0.32]};
  function setFace(f){
    if (!R) return;
    if (f !== state.face) state.wave = 2.5;
    state.face = f;
    R.eyesOpen.visible = f !== "happy"; R.eyesHappy.visible = f === "happy";
    R.mSmile.visible = f === "smile"; R.mOpen.visible = f === "happy";
    R.mFrown.visible = f === "worry" || f === "sad";
    R.sweat.visible = f === "worry"; R.tear.visible = f === "sad";
    const b = BROW[f] || BROW.smile;
    R.brows[0].rotation.z = Math.PI / 2 + b[0]; R.brows[1].rotation.z = Math.PI / 2 + b[1];
  }
  function sync(){
    const s = window.charState || {};
    setType(s.type || "girl", s.costume || 0, s.colors); setFace(s.face || "smile");
  }
  document.addEventListener("charstate", sync);
  document.addEventListener("charcheer", () => { state.cheer = 1.4; });
  sync();

  // サイズ追従
  function resize(){
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1.1 ? 36 : 30; // 縦長の端末では少し引く
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage); resize();

  // 視線：指やカーソルの方へ顔を向ける
  window.addEventListener("pointermove", e => {
    const r = stage.getBoundingClientRect();
    look.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)));
    look.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2)));
  });

  // タップで反応
  const ray = new Raycaster(), pt = new Vector2();
  canvas.addEventListener("pointerdown", e => {
    if (!R) return;
    const r = canvas.getBoundingClientRect();
    pt.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pt, camera);
    if (ray.intersectObject(R.root, true).length){
      state.tap = 0.5;
      document.dispatchEvent(new CustomEvent("chartap"));
    }
  });

  let t = 0, last = performance.now(), nextBlink = 2.5, blink = 0;
  function animate(dt){
    const k = 1 - Math.exp(-dt * 10);
    const L = (a, b) => a + (b - a) * k;
    const f = state.face;
    let jump = 0, aL = 0.12, aR = -0.12, tilt = 0, droop = 0, bodyY = 1;
    state.cheer = Math.max(0, state.cheer - dt);
    state.tap = Math.max(0, state.tap - dt);
    state.wave = Math.max(0, state.wave - dt);
    if (f === "happy" || state.cheer > 0){
      jump = Math.abs(Math.sin(t * 5.5)) * 0.28;
      aL = -2.5 + Math.sin(t * 11) * 0.25; aR = 2.5 - Math.sin(t * 11) * 0.25;
    } else if (f === "smile"){
      if (state.wave > 0) aR = 2.3 + Math.sin(t * 8) * 0.4; // 最初の数秒だけ手を振る
      tilt = Math.sin(t * 1.2) * 0.04;
    } else if (f === "worry"){
      tilt = 0.14; aL = 0.35; aR = -0.35;
    } else if (f === "sad"){
      droop = 0.2; bodyY = 0.975; aL = 0.1; aR = -0.1;
    }
    if (state.tap > 0) jump = Math.max(jump, Math.sin((1 - state.tap / 0.5) * Math.PI) * 0.3);

    cur.armL = L(cur.armL, aL); cur.armR = L(cur.armR, aR);
    cur.tilt = L(cur.tilt, tilt); cur.droop = L(cur.droop, droop); cur.bodyY = L(cur.bodyY, bodyY);
    cur.lookX = L(cur.lookX, look.x); cur.lookY = L(cur.lookY, look.y);

    R.root.position.y = jump + Math.sin(t * 2) * 0.015;
    R.body.scale.y = cur.bodyY * (1 + Math.sin(t * 2) * 0.012);
    R.head.rotation.set(cur.droop - cur.lookY * 0.2 + Math.sin(t * 1.3) * 0.02, cur.lookX * 0.4, cur.tilt + Math.sin(t * 0.9) * 0.03);
    R.armL.rotation.z = cur.armL; R.armR.rotation.z = cur.armR;
    if (R.tailL){
      const sw = Math.sin(t * 2.2) * 0.08 + jump * 0.6;
      R.tailL.rotation.z = -0.18 - sw; R.tailR.rotation.z = 0.18 + sw;
    }
    // まばたき
    nextBlink -= dt;
    if (nextBlink <= 0){ blink = 0.14; nextBlink = 2.5 + Math.random() * 2.5; }
    blink = Math.max(0, blink - dt);
    const ey = blink > 0 ? 0.1 : 1;
    R.eyeL.scale.y = ey; R.eyeR.scale.y = ey;
  }
  function frame(now){
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05)); last = now; // 負の値を防ぐ
    // 非表示のタブや別画面の間は描画しない（電池節約）
    if (document.hidden || !stage.offsetParent || !R) return;
    t += dt; animate(dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
})();
