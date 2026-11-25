// NyayaSeal — first-load 3D signature (J8).
// A real Three.js stack of the vault's own sealed documents in the hero:
// one thin card per sealed record (from the live /api/docs register, up
// to 8), fanned in depth with a gold wax seal on each, hash-chained with
// gold links. Auto-initialises on load, no click needed. Drag to rotate;
// click a card to jump to the vault. Reduced-motion and no-WebGL fall
// back gracefully. Blank cards (no titles) stand in only when the vault
// is empty — never invented documents.
import * as THREE from 'three';

const canvas = document.getElementById('hero3d-canvas');
const fallback = document.getElementById('hero3d-fallback');
const caption = document.getElementById('hero3d-caption');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowMotion = () =>
  document.documentElement.getAttribute('data-motion') === 'low' || reduced;

function showFallback(msg) {
  if (canvas) canvas.hidden = true;
  if (fallback) {
    fallback.hidden = false;
    if (msg) fallback.textContent = msg;
  }
}

async function loadDocs() {
  try {
    const res = await fetch('/api/docs');
    const data = await res.json();
    return (data.documents || []).slice(0, 8);
  } catch (err) {
    return [];
  }
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
} catch (err) {
  showFallback();
  throw err;
}
if (!renderer) { showFallback(); }
else {
  const wrap = document.getElementById('hero3d');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111111);

  const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 100);
  camera.position.set(0, 3.2, 6.4);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 6, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffb000, 0.5);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  const stack = new THREE.Group();
  scene.add(stack);

  const cardGeo = new THREE.BoxGeometry(3.4, 0.14, 2.3);
  const cardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.3 });
  const sealGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 32);
  const sealMat = new THREE.MeshStandardMaterial({ color: 0xffb000, roughness: 0.35, metalness: 0.55 });
  const linkMat = new THREE.LineBasicMaterial({ color: 0xffb000 });

  const cards = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function buildStack(docs) {
    const n = docs.length || 5; // blank cards only when the vault is empty
    const linkPts = [];
    for (let i = 0; i < n; i++) {
      const card = new THREE.Group();
      const slab = new THREE.Mesh(cardGeo, cardMat);
      card.add(slab);
      // Ink edge: a slightly larger flat box behind the slab reads as a border.
      const edge = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.1, 2.42), edgeMat);
      edge.position.y = -0.03;
      card.add(edge);
      const seal = new THREE.Mesh(sealGeo, sealMat);
      seal.position.set(1.25, 0.11, -0.75);
      card.add(seal);
      // Gold "SEALED" bar across the card.
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.02, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x0e7c6b, roughness: 0.5 })
      );
      bar.position.set(-0.7, 0.09, 0.55);
      card.add(bar);
      card.position.y = (n - 1 - i) * 0.42 - (n - 1) * 0.21;
      card.position.z = -i * 0.55;
      card.rotation.y = (i % 2 === 0 ? -1 : 1) * 0.06 * (i + 1) * 0.4;
      card.userData.doc = docs[i] || null;
      stack.add(card);
      cards.push(slab);
      slab.userData.cardGroup = card;
      linkPts.push(new THREE.Vector3(0, card.position.y, card.position.z));
    }
    // Hash chain: one gold link through the stack, card to card.
    if (linkPts.length > 1) {
      const chain = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(linkPts),
        linkMat
      );
      chain.position.x = -1.55;
      stack.add(chain);
    }
    if (caption) {
      caption.textContent = docs.length
        ? `The 3D stack shows the same ${docs.length} real sealed document${docs.length === 1 ? '' : 's'} — drag to rotate, click a card to open it in the vault.`
        : 'No sealed documents yet — seal the first one in §01 and it joins this stack.';
    }
  }

  loadDocs().then(buildStack);

  // Drag to rotate; click (no drag) on a card jumps to the vault.
  let dragging = false, moved = 0, lastX = 0, lastY = 0;
  let spinY = -0.5, tiltX = 0.12, autoSpin = !lowMotion();
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
    autoSpin = false;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    moved += Math.abs(dx) + Math.abs(dy);
    spinY += dx * 0.008;
    tiltX = Math.max(-0.4, Math.min(0.5, tiltX + dy * 0.004));
    lastX = e.clientX; lastY = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => {
    dragging = false;
    if (moved < 6) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.intersectObjects(cards, false).length) {
        document.getElementById('vault').scrollIntoView({ behavior: 'smooth' });
      }
    }
  });
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { spinY -= 0.2; autoSpin = false; }
    if (e.key === 'ArrowRight') { spinY += 0.2; autoSpin = false; }
  });
  canvas.tabIndex = 0;

  function resize() {
    const w = wrap.clientWidth || 640;
    const h = 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (autoSpin && !dragging && !lowMotion()) spinY += dt * 0.15;
    stack.rotation.y = spinY;
    stack.rotation.x = tiltX;
    renderer.render(scene, camera);
  }
  tick();
}
