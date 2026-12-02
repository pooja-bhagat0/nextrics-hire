// 3D hero: resume sheets orbiting a glowing core. Falls back to a CSS stack if WebGL/CDN is unavailable.
let started = false;
export async function startHero() {
  if (started) return; started = true;
  const canvas = document.getElementById("hero"), fb = document.getElementById("hero-fallback");
  const fail = () => { canvas.hidden = true; fb.hidden = false; };
  let THREE;
  try { THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"); } catch { return fail(); }
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return fail(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  cam.position.set(0, 0.4, 9);
  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 6, 6); scene.add(key);
  const glow = new THREE.PointLight(0x7a6cff, 40, 14); scene.add(glow);

  const tex = (tone) => { // a tiny hand-drawn resume page
    const c = document.createElement("canvas"); c.width = 256; c.height = 340; const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 340);
    g.fillStyle = tone; g.fillRect(0, 0, 256, 62); g.fillRect(22, 84, 90, 10);
    g.fillStyle = "#c9cdea";
    for (let i = 0; i < 12; i++) g.fillRect(22, 108 + i * 18, i % 4 === 3 ? 120 : 212, 7);
    g.fillStyle = tone; g.globalAlpha = .35; g.fillRect(150, 84, 84, 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const tones = ["#5146e5", "#ffb020", "#10a37f", "#7a6cff", "#e5484d", "#5146e5", "#ffb020"];
  const group = new THREE.Group(); scene.add(group);
  const sheets = tones.map((tone, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2, 0.04), new THREE.MeshStandardMaterial({ map: tex(tone), roughness: .5 }));
    group.add(m); return { m, a: (i / tones.length) * Math.PI * 2, r: 3.1 + (i % 3) * 0.55, y: (i % 3 - 1) * 0.9, s: .35 + i * .02 };
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), new THREE.MeshBasicMaterial({ color: 0x5146e5, wireframe: true }));
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.7, 32, 32), new THREE.MeshStandardMaterial({ color: 0x7a6cff, emissive: 0x4a3df0, emissiveIntensity: .9, roughness: .2 }));
  group.add(core, orb);
  const pts = new Float32Array(240 * 3).map(() => (Math.random() - .5) * 14);
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pts, 3));
  scene.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x5146e5, size: .035, transparent: true, opacity: .55 })));

  let mx = 0, my = 0;
  addEventListener("pointermove", (e) => { mx = (e.clientX / innerWidth - .5) * 2; my = (e.clientY / innerHeight - .5) * 2; }, { passive: true });
  const fit = () => { const w = canvas.clientWidth || 400, h = canvas.clientHeight || 400; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(canvas); fit();

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let t = 0, run = true;
  document.addEventListener("visibilitychange", () => { run = !document.hidden; if (run) loop(); });
  function loop() {
    if (!run || canvas.offsetParent === null && !still) { if (run) requestAnimationFrame(loop); return; }
    t += still ? 0 : 0.01;
    sheets.forEach((s) => {
      const a = s.a + t * s.s;
      s.m.position.set(Math.cos(a) * s.r, s.y + Math.sin(t * 1.4 + s.a) * .18, Math.sin(a) * s.r * .55);
      s.m.rotation.set(0, -a + Math.PI / 2 + .35, Math.sin(t + s.a) * .08);
    });
    core.rotation.set(t * .6, t * .8, 0); orb.scale.setScalar(1 + Math.sin(t * 2) * .04);
    group.rotation.y += ((mx * .5) - group.rotation.y) * .05; group.rotation.x += ((my * .25) - group.rotation.x) * .05;
    glow.position.set(Math.cos(t) * 2, 1, 3);
    renderer.render(scene, cam);
    if (!still) requestAnimationFrame(loop);
  }
  loop();
}
