import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';

const productColors = {
  registry: 0x7b4dff,
  cluster: 0x28d878,
  observable: 0x2c91ff,
};

const labels = {
  registry: 'Registry',
  cluster: 'Cluster',
  observable: 'Observable',
};

const layerOrder = ['registry', 'cluster', 'observable'];

function roundedRectShape(width, depth, radius) {
  const x = -width / 2;
  const y = -depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + depth - radius);
  shape.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
  shape.lineTo(x + radius, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function makeTextSprite(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '900 54px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0,0,0,.2)';
  ctx.shadowBlur = 12;
  ctx.fillText(text, 256, 78);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.8, 0.86, 1);
  return sprite;
}

function makeLayer(product, activeProduct, index) {
  const isActive = product === activeProduct;
  const color = productColors[product];
  const group = new THREE.Group();
  const shape = roundedRectShape(4.9, 2.8, 0.26);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: isActive ? 0.28 : 0.16, bevelEnabled: true, bevelSegments: 8, bevelSize: 0.08, bevelThickness: 0.07 });
  geometry.rotateX(Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: isActive ? 0.22 : 0.045,
    metalness: 0.16,
    roughness: 0.38,
    transparent: true,
    opacity: isActive ? 0.96 : 0.34,
  });
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);

  const edge = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: isActive ? 0.95 : 0.38 })
  );
  group.add(edge);

  const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: isActive ? 0.85 : 0.32 });
  const nodeGeometry = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const positions = product === 'registry'
    ? [[-1.45, 0.16, 0.3], [-0.72, 0.16, -0.25], [0, 0.16, 0.24], [0.72, 0.16, -0.24], [1.45, 0.16, 0.3]]
    : product === 'cluster'
      ? [[-1.5, 0.16, -0.35], [-0.75, 0.16, 0.34], [0, 0.16, -0.1], [0.75, 0.16, 0.34], [1.5, 0.16, -0.35]]
      : [[-1.4, 0.16, 0.16], [-0.42, 0.16, -0.42], [0.42, 0.16, 0.42], [1.4, 0.16, -0.12]];
  for (const [x, y, z] of positions) {
    const node = new THREE.Mesh(nodeGeometry, nodeMaterial);
    node.position.set(x, y + 0.04, z);
    group.add(node);
  }

  const label = makeTextSprite(labels[product], isActive ? '#ffffff' : 'rgba(225,238,255,.72)');
  label.position.set(0, 0.36, 0.08);
  group.add(label);

  const stackOffsets = {
    registry: { registry: 1.35, cluster: 0.2, observable: -0.92 },
    cluster: { registry: 1.18, cluster: 0.08, observable: -1.05 },
    observable: { observable: 1.24, cluster: 0.06, registry: -1.05 },
  };
  group.position.y = stackOffsets[activeProduct]?.[product] ?? (1 - index) * 0.82;
  group.scale.setScalar(isActive ? 1 : 0.82);
  group.rotation.x = -0.42;
  return group;
}

function initStage(stage) {
  if (!window.WebGLRenderingContext) return;
  const activeProduct = stage.dataset.activeLayer || 'registry';
  const canvas = stage.querySelector('[data-stack-canvas]');
  if (!canvas) return;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, canvas });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 4.8, 7.4);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 1.7));
  const key = new THREE.PointLight(productColors[activeProduct], 4.8, 20);
  key.position.set(1.6, 4.2, 3.2);
  scene.add(key);
  const fill = new THREE.PointLight(0xffffff, 1.8, 18);
  fill.position.set(-3.2, 2.8, 3.6);
  scene.add(fill);

  const group = new THREE.Group();
  const order = activeProduct === 'observable' ? ['observable', 'cluster', 'registry'] : layerOrder;
  order.forEach((product, index) => group.add(makeLayer(product, activeProduct, index)));
  group.rotation.z = -0.18;
  scene.add(group);

  const starsGeometry = new THREE.BufferGeometry();
  const stars = [];
  for (let i = 0; i < 90; i += 1) stars.push((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
  starsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  const starsMaterial = new THREE.PointsMaterial({ color: productColors[activeProduct], size: 0.025, transparent: true, opacity: 0.5 });
  scene.add(new THREE.Points(starsGeometry, starsMaterial));

  function resize() {
    const rect = stage.getBoundingClientRect();
    renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);
    camera.aspect = Math.max(1, rect.width) / Math.max(1, rect.height);
    camera.updateProjectionMatrix();
  }

  function render(time) {
    group.rotation.y = Math.sin(time * 0.00045) * 0.18;
    group.position.y = Math.sin(time * 0.00075) * 0.08;
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  resize();
  stage.classList.add('stack-ready');
  window.addEventListener('resize', resize);
  requestAnimationFrame(render);
}

document.querySelectorAll('[data-stack-stage]').forEach((stage) => {
  try { initStage(stage); } catch (error) { console.warn('RE8CH stack visual fallback active', error); }
});
