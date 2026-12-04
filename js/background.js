/* =========================================================
   background.js - A small Three.js animation on the login page.
   Three.js draws 3D objects in the browser using WebGL.
   Here we make floating glowing spheres for a friendly look.
   ========================================================= */
(function () {
  const canvas = document.getElementById("bg-canvas");
  if (!canvas || typeof THREE === "undefined") return;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.z = 12;

  // Light so the spheres look 3D
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const light = new THREE.DirectionalLight(0xffffff, 0.8);
  light.position.set(5, 5, 5);
  scene.add(light);

  // Create floating spheres at random positions
  const spheres = [];
  const geometry = new THREE.SphereGeometry(0.6, 24, 24);
  for (let i = 0; i < 25; i++) {
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(0.55 + Math.random() * 0.1, 0.7, 0.6),
      transparent: true,
      opacity: 0.35
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((Math.random() - 0.5) * 24, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 6);
    mesh.userData.speed = 0.002 + Math.random() * 0.006;
    mesh.userData.offset = Math.random() * Math.PI * 2;
    scene.add(mesh);
    spheres.push(mesh);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  // Animation loop: move each sphere up and down gently
  let t = 0;
  function animate() {
    requestAnimationFrame(animate);
    t += 1;
    spheres.forEach(s => {
      s.position.y += Math.sin(t * s.userData.speed + s.userData.offset) * 0.005;
      s.rotation.x += 0.002;
      s.rotation.y += 0.003;
    });
    renderer.render(scene, camera);
  }
  animate();
})();