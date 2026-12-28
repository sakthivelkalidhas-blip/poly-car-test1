(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = window.innerWidth > 900;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7eb4ca);
  scene.fog = new THREE.Fog(0x8eb5bf, 260, 1100);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 2200);
  const clock = new THREE.Clock();

  const hemi = new THREE.HemisphereLight(0xd9efff, 0x4b4438, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe1ba, 1.35);
  sun.position.set(-700, 900, -500);
  scene.add(sun);

  const WORLD_SIZE = 8000;
  const CHUNK_SIZE = 256;
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x25272a, roughness: 0.88 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xaaa79d, roughness: 0.92 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2e9aa });

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x6f9b70, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Coastal geography: Bay of Bengal is east of the playable city.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(2200, WORLD_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x1d77a8, roughness: 0.25, metalness: 0.12 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(4400, -0.8, 0);
  scene.add(sea);

  const beach = new THREE.Mesh(
    new THREE.PlaneGeometry(180, WORLD_SIZE),
    new THREE.MeshStandardMaterial({ color: 0xd8c58b, roughness: 1 })
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(3230, 0.02, 0);
  scene.add(beach);

  function createRoad(x, z, width, length, angle) {
    const group = new THREE.Group();
    const road = new THREE.Mesh(new THREE.PlaneGeometry(width, length), roadMat);
    road.rotation.x = -Math.PI / 2;
    group.add(road);

    const sidewalkWidth = Math.min(3, width * 0.12);
    [-1, 1].forEach((side) => {
      const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(sidewalkWidth, length), sidewalkMat);
      sidewalk.rotation.x = -Math.PI / 2;
      sidewalk.position.x = side * (width * 0.5 + sidewalkWidth * 0.5);
      sidewalk.position.y = 0.025;
      group.add(sidewalk);
    });

    if (width >= 12) {
      for (let offset = -length * 0.46; offset < length * 0.46; offset += 18) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 8), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(0, 0.035, offset);
        group.add(dash);
      }
    }

    group.position.set(x, 0.01, z);
    group.rotation.y = angle;
    scene.add(group);
  }

  // Hybrid road layout: connected highways, jittered city grids and diagonal links.
  [-3200, -2600, -2000, -1300, -600, 100, 800, 1500, 2200, 2900].forEach((x, i) => {
    const jitter = i % 2 ? 35 : -28;
    createRoad(x + jitter, 0, i % 3 === 0 ? 18 : 12, 7200, 0);
  });
  [-3000, -2200, -1400, -650, 150, 950, 1750, 2550, 3300].forEach((z, i) => {
    const jitter = i % 2 ? -24 : 30;
    createRoad(0, z + jitter, i % 3 === 0 ? 18 : 10, 6500, Math.PI / 2);
  });
  createRoad(-1800, 500, 28, 7600, 0.72);
  createRoad(700, -1200, 24, 7000, -0.58);

  // Marina/ECR coastal route.
  const coastalPoints = [];
  for (let z = -3900; z <= 3900; z += 120) {
    coastalPoints.push(new THREE.Vector3(3140 + Math.sin(z * 0.002) * 90, 0.08, z));
  }
  const coastalCurve = new THREE.CatmullRomCurve3(coastalPoints);
  const coastRoad = new THREE.Mesh(
    new THREE.TubeGeometry(coastalCurve, 80, 9, 5, false),
    roadMat
  );
  scene.add(coastRoad);

  function isNearRoad(x, z) {
    for (const roadX of [-3200, -2600, -2000, -1300, -600, 100, 800, 1500, 2200, 2900]) {
      if (Math.abs(x - roadX) < 14) return true;
    }
    for (const roadZ of [-3000, -2200, -1400, -650, 150, 950, 1750, 2550, 3300]) {
      if (Math.abs(z - roadZ) < 12) return true;
    }
    return false;
  }

  const districts = [
    { name: "CENTRAL CHENNAI", cx: -1800, cz: 500, color: 0xa9a7a0, height: 38 },
    { name: "MARINA BEACH", cx: 3150, cz: -1100, color: 0xf1c98b, height: 10 },
    { name: "T. NAGAR", cx: 300, cz: 1600, color: 0xd6b56a, height: 24 },
    { name: "ANNA NAGAR", cx: -1400, cz: -1800, color: 0xb9c6b1, height: 18 },
    { name: "MYLAPORE", cx: 1700, cz: 1200, color: 0xe4a36b, height: 12 },
    { name: "OMR IT DISTRICT", cx: 2200, cz: -2600, color: 0x8da6b8, height: 42 },
    { name: "KOYAMBEDU", cx: -2500, cz: 2700, color: 0xc3ad82, height: 20 },
    { name: "ECR COAST", cx: 3600, cz: 2600, color: 0xe7d4ad, height: 14 }
  ];

  function getDistrict(x, z) {
    let chosen = districts[0];
    let nearest = Infinity;
    for (const district of districts) {
      const distance = (district.cx - x) ** 2 + (district.cz - z) ** 2;
      if (distance < nearest) {
        nearest = distance;
        chosen = district;
      }
    }
    return chosen;
  }

  const chunks = new Map();

  function seededRandom(x, z, index) {
    let value = Math.sin(x * 12.9898 + z * 78.233 + index * 37.719) * 43758.5453;
    return value - Math.floor(value);
  }

  function buildChunk(chunkX, chunkZ) {
    const key = chunkX + "," + chunkZ;
    if (chunks.has(key)) return;

    const group = new THREE.Group();
    group.position.set(chunkX * CHUNK_SIZE, 0, chunkZ * CHUNK_SIZE);

    for (let index = 0; index < 18; index++) {
      const rx = seededRandom(chunkX, chunkZ, index) * (CHUNK_SIZE - 36) - (CHUNK_SIZE - 36) / 2;
      const rz = seededRandom(chunkZ, chunkX, index + 7) * (CHUNK_SIZE - 36) - (CHUNK_SIZE - 36) / 2;
      const worldX = chunkX * CHUNK_SIZE + rx;
      const worldZ = chunkZ * CHUNK_SIZE + rz;

      if (worldX > 3260 || isNearRoad(worldX, worldZ)) continue;
      const district = getDistrict(worldX, worldZ);
      const width = 8 + seededRandom(worldX, worldZ, 2) * 16;
      const depth = 8 + seededRandom(worldZ, worldX, 4) * 18;
      const heightLimit = district.height * (0.55 + seededRandom(worldX, worldZ, 9) * 0.9);
      const buildingHeight = district.name === "MARINA BEACH" || district.name === "ECR COAST" && seededRandom(worldX, worldZ, 3) > 0.35
        ? 5 + heightLimit * 0.25
        : 6 + heightLimit;

      const building = new THREE.Mesh(
        new THREE.BoxGeometry(width, buildingHeight, depth),
        new THREE.MeshStandardMaterial({
          color: district.color,
          roughness: 0.68,
          metalness: district.name === "OMR IT DISTRICT" ? 0.18 : 0.02
        })
      );
      building.position.set(rx, buildingHeight * 0.5, rz);
      building.rotation.y = seededRandom(worldX, worldZ, 11) > 0.72 ? Math.PI / 4 : (seededRandom(worldX, worldZ, 12) - 0.5) * 0.12;
      building.castShadow = false;
      building.receiveShadow = true;
      group.add(building);

      if (district.name === "OMR IT DISTRICT" && buildingHeight > 25) {
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(width * 0.7, 1.2, depth * 0.7),
          new THREE.MeshStandardMaterial({ color: 0x27384a, roughness: 0.45 })
        );
        roof.position.set(rx, buildingHeight + 0.6, rz);
        group.add(roof);
      }
    }

    if (seededRandom(chunkX, chunkZ, 14) > 0.82) {
      const park = new THREE.Mesh(
        new THREE.CylinderGeometry(18, 18, 0.25, 12),
        new THREE.MeshStandardMaterial({ color: 0x4f804f, roughness: 1 })
      );
      park.position.set(0, 0.12, 0);
      group.add(park);
    }

    scene.add(group);
    chunks.set(key, group);
  }

  function unloadChunks(playerX, playerZ) {
    const playerChunkX = Math.floor(playerX / CHUNK_SIZE);
    const playerChunkZ = Math.floor(playerZ / CHUNK_SIZE);
    const radius = window.innerWidth < 700 ? 2 : 3;

    for (let z = playerChunkZ - radius; z <= playerChunkZ + radius; z++) {
      for (let x = playerChunkX - radius; x <= playerChunkX + radius; x++) {
        buildChunk(x, z);
      }
    }

    for (const [key, group] of chunks) {
      const parts = key.split(",");
      const x = Number(parts[0]);
      const z = Number(parts[1]);
      if (Math.abs(x - playerChunkX) > radius + 1 || Math.abs(z - playerChunkZ) > radius + 1) {
        scene.remove(group);
        chunks.delete(key);
      }
    }
  }

  function buildCar(color) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.15 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1822, roughness: 0.2 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 4.2), bodyMat);
    body.position.y = 0.65;
    car.add(body);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 2.05), glassMat);
    cabin.position.set(0, 1.22, -0.2);
    car.add(cabin);

    const wheelGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10);
    [[-1, 0.38, 1.35], [1, 0.38, 1.35], [-1, 0.38, -1.35], [1, 0.38, -1.35]].forEach((position) => {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(position[0], position[1], position[2]);
      car.add(wheel);
    });

    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff1c4 });
    [-0.58, 0.58].forEach((x) => {
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), lightMat);
      light.position.set(x, 0.68, 2.12);
      car.add(light);
    });
    return car;
  }

  const player = buildCar(0x7c3aed);
  player.position.set(-650, 0, 150);
  player.rotation.y = Math.PI;
  scene.add(player);

  const trafficColors = [0x22d3ee, 0xffb020, 0xff3d81, 0xe8ecf5, 0x4caf50, 0xef6c55];
  const traffic = [];
  for (let i = 0; i < 18; i++) {
    const vehicle = buildCar(trafficColors[i % trafficColors.length]);
    const horizontal = i % 2 === 0;
    const roadList = horizontal
      ? [-3000, -2200, -1400, -650, 150, 950, 1750, 2550, 3300]
      : [-3200, -2600, -2000, -1300, -600, 100, 800, 1500, 2200, 2900];
    const roadIndex = i % roadList.length;
    if (horizontal) {
      vehicle.position.set(-2800 + seededRandom(i, 1, 3) * 5600, 0, roadList[roadIndex]);
      vehicle.rotation.y = i % 4 === 0 ? 0 : Math.PI;
      vehicle.userData.axis = "z";
    } else {
      vehicle.position.set(roadList[roadIndex], 0, -2800 + seededRandom(i, 2, 5) * 5600);
      vehicle.rotation.y = i % 4 === 0 ? -Math.PI / 2 : Math.PI / 2;
      vehicle.userData.axis = "x";
    }
    vehicle.userData.speed = 7 + seededRandom(i, 4, 8) * 9;
    vehicle.userData.horizontal = horizontal;
    scene.add(vehicle);
    traffic.push(vehicle);
  }

  const keys = {};
  window.addEventListener("keydown", (event) => {
    keys[event.code] = true;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) event.preventDefault();
  });
  window.addEventListener("keyup", (event) => { keys[event.code] = false; });

  function bindTouch(id, code) {
    const element = document.getElementById(id);
    if (!element) return;
    const set = (value) => (event) => {
      event.preventDefault();
      keys[code] = value;
    };
    element.addEventListener("touchstart", set(true), { passive: false });
    element.addEventListener("touchend", set(false), { passive: false });
    element.addEventListener("mousedown", set(true));
    element.addEventListener("mouseup", set(false));
    element.addEventListener("mouseleave", set(false));
  }
  bindTouch("btn-left", "ArrowLeft");
  bindTouch("btn-right", "ArrowRight");
  bindTouch("btn-gas", "ArrowUp");
  bindTouch("btn-brake", "ArrowDown");
  if ("ontouchstart" in window) document.getElementById("touch-controls").classList.add("show");

  let running = false;
  let speed = 0;
  let heading = Math.PI;
  let distance = 0;
  let lives = 3;
  let invulnerable = 0;

  function resetGame() {
    player.position.set(-650, 0, 150);
    player.rotation.y = Math.PI;
    heading = Math.PI;
    speed = 0;
    distance = 0;
    lives = 3;
    invulnerable = 2;
    updateLives();
  }

  function updateLives() {
    const row = document.getElementById("lives-row");
    row.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("div");
      dot.className = "life-dot" + (i < lives ? "" : " lost");
      row.appendChild(dot);
    }
  }

  function startGame() {
    resetGame();
    document.getElementById("start-overlay").classList.remove("show");
    document.getElementById("over-overlay").classList.remove("show");
    document.getElementById("hud").classList.add("show");
    running = true;
    const engine = document.getElementById("engine-sound");
    engine.play().catch(() => {});
  }

  document.getElementById("start-btn").addEventListener("click", startGame);
  document.getElementById("retry-btn").addEventListener("click", startGame);

  function endGame() {
    running = false;
    document.getElementById("final-score").textContent = "Distance: " + Math.floor(distance) + "m";
    document.getElementById("over-overlay").classList.add("show");
    document.getElementById("engine-sound").pause();
  }

  const districtLabel = document.getElementById("district-label");
  const minimap = document.getElementById("minimap");
  const mapContext = minimap.getContext("2d");

  function drawMinimap() {
    mapContext.clearRect(0, 0, 150, 150);
    mapContext.fillStyle = "rgba(34,65,54,0.9)";
    mapContext.fillRect(0, 0, 150, 150);
    mapContext.fillStyle = "rgba(29,119,168,0.9)";
    mapContext.fillRect(125, 0, 25, 150);

    mapContext.strokeStyle = "rgba(220,220,210,0.35)";
    mapContext.lineWidth = 2;
    [-3200, -2000, -600, 800, 2200].forEach((x) => {
      const mx = 75 + (x / WORLD_SIZE) * 150;
      mapContext.beginPath(); mapContext.moveTo(mx, 0); mapContext.lineTo(mx, 150); mapContext.stroke();
    });
    [-2200, -650, 950, 2550].forEach((z) => {
      const mz = 75 + (z / WORLD_SIZE) * 150;
      mapContext.beginPath(); mapContext.moveTo(0, mz); mapContext.lineTo(150, mz); mapContext.stroke();
    });

    const px = 75 + (player.position.x / WORLD_SIZE) * 150;
    const pz = 75 + (player.position.z / WORLD_SIZE) * 150;
    mapContext.save();
    mapContext.translate(px, pz);
    mapContext.rotate(-heading);
    mapContext.fillStyle = "#ffb020";
    mapContext.beginPath(); mapContext.moveTo(0, -6); mapContext.lineTo(4, 5); mapContext.lineTo(-4, 5); mapContext.closePath(); mapContext.fill();
    mapContext.restore();
  }

  function updateDistrict() {
    const district = getDistrict(player.position.x, player.position.z);
    if (districtLabel.textContent !== district.name) districtLabel.textContent = district.name;
  }

  function updateTraffic(dt) {
    for (const vehicle of traffic) {
      if (vehicle.userData.horizontal) {
        vehicle.position.z += (vehicle.rotation.y > Math.PI / 2 ? -1 : 1) * vehicle.userData.speed * dt;
        if (vehicle.position.z > 3900) vehicle.position.z = -3900;
        if (vehicle.position.z < -3900) vehicle.position.z = 3900;
      } else {
        vehicle.position.x += (vehicle.rotation.y > 0 ? 1 : -1) * vehicle.userData.speed * dt;
        if (vehicle.position.x > 3900) vehicle.position.x = -3900;
        if (vehicle.position.x < -3900) vehicle.position.x = 3900;
      }

      if (invulnerable <= 0 && vehicle.position.distanceTo(player.position) < 3.2) {
        lives--;
        invulnerable = 1.8;
        speed *= 0.45;
        updateLives();
        if (lives <= 0) endGame();
      }
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    invulnerable = Math.max(0, invulnerable - dt);

    if (running) {
      const accelerating = keys.ArrowUp || keys.KeyW;
      const braking = keys.ArrowDown || keys.KeyS;
      const steeringLeft = keys.ArrowLeft || keys.KeyA;
      const steeringRight = keys.ArrowRight || keys.KeyD;

      if (accelerating) speed += 18 * dt;
      else speed -= 4.5 * dt;
      if (braking) speed -= 24 * dt;
      speed = Math.max(0, Math.min(38, speed));

      if (Math.abs(speed) > 0.2) {
        const steer = (steeringRight ? 1 : 0) - (steeringLeft ? 1 : 0);
        heading += steer * dt * 0.72 * Math.min(1, speed / 8);
      }

      const forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
      player.position.addScaledVector(forward, speed * dt);
      player.position.x = THREE.MathUtils.clamp(player.position.x, -3900, 3140);
      player.position.z = THREE.MathUtils.clamp(player.position.z, -3900, 3900);
      player.rotation.y = heading;
      player.visible = invulnerable <= 0 || Math.floor(invulnerable * 10) % 2 === 0;

      distance += speed * dt;
      document.getElementById("speed-val").textContent = Math.round(speed * 3.6);
      document.getElementById("speed-bar").style.width = (speed / 38 * 100) + "%";
      document.getElementById("score-val").innerHTML = Math.floor(distance) + '<span style="font-size:14px">m</span>';

      updateTraffic(dt);
      unloadChunks(player.position.x, player.position.z);
      updateDistrict();

      const cameraOffset = new THREE.Vector3(-Math.sin(heading) * 9, 7.5, -Math.cos(heading) * 12);
      const targetCamera = player.position.clone().add(cameraOffset);
      camera.position.lerp(targetCamera, 1 - Math.pow(0.002, dt));
      camera.lookAt(player.position.clone().add(new THREE.Vector3(Math.sin(heading) * 5, 1.2, Math.cos(heading) * 5)));

      const engine = document.getElementById("engine-sound");
      engine.playbackRate = 0.6 + speed / 38;
      engine.volume = 0.25 + speed / 38 * 0.7;
    }

    drawMinimap();
    renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  resetGame();
  unloadChunks(player.position.x, player.position.z);
  camera.position.set(player.position.x - 9, 7.5, player.position.z - 12);
  camera.lookAt(player.position);
  drawMinimap();
  animate();
})();
