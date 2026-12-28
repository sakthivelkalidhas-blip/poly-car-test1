(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const mobileDevice = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const graphicsQuality = mobileDevice ? "low" : "high";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobileDevice ? 1 : 1.5));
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
  const roadSegments = [];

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
    roadSegments.push({ x, z, width, length, angle });
  }

  function createCurvedRoad(points, width) {
    const curve = new THREE.CatmullRomCurve3(points);
    const segments = 48;
    const vertices = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const point = curve.getPoint(i / segments);
      const tangent = curve.getTangent(i / segments).normalize();
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).multiplyScalar(width * 0.5);
      vertices.push(point.x - normal.x, 0.015, point.z - normal.z);
      vertices.push(point.x + normal.x, 0.015, point.z + normal.z);
      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    roadGeometry.setIndex(indices);
    roadGeometry.computeVertexNormals();
    const road = new THREE.Mesh(roadGeometry, roadMat);
    scene.add(road);

    const sidewalkWidth = Math.min(3, width * 0.12);
    [-1, 1].forEach((side) => {
      const curvePath = [];
      for (let i = 0; i <= 24; i++) {
        const point = curve.getPoint(i / 24);
        const tangent = curve.getTangent(i / 24).normalize();
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).multiplyScalar(width * 0.5 + sidewalkWidth * 0.5);
        curvePath.push(point.clone().add(normal.multiplyScalar(side)).setY(0.04));
      }
      const sideCurve = new THREE.CatmullRomCurve3(curvePath);
      const sidewalk = new THREE.Mesh(
        new THREE.TubeGeometry(sideCurve, 24, sidewalkWidth * 0.5, 4, false),
        sidewalkMat
      );
      scene.add(sidewalk);
    });

    roadSegments.push({ curve, width, curved: true });
  }

  // Hybrid network: jittered orthogonal grids, 45/135-degree links, radial arms and curves.
  [-3200, -2600, -2000, -1300, -600, 100, 800, 1500, 2200, 2900].forEach((x, i) => {
    const jitter = i % 2 ? 38 : -26;
    createRoad(x + jitter, 0, i % 4 === 0 ? 28 : i % 3 === 0 ? 18 : 12, 7200, 0);
  });
  [-3000, -2200, -1400, -650, 150, 950, 1750, 2550, 3300].forEach((z, i) => {
    const jitter = i % 2 ? -30 : 24;
    createRoad(0, z + jitter, i % 3 === 0 ? 24 : i % 2 === 0 ? 14 : 8, 6500, Math.PI / 2);
  });

  createRoad(-1800, 500, 30, 7600, Math.PI / 4);
  createRoad(700, -1200, 24, 7000, -Math.PI / 4);
  createRoad(-900, -250, 18, 5200, (3 * Math.PI) / 4);

  for (let arm = 0; arm < 12; arm++) {
    const angle = arm / 12 * Math.PI * 2;
    const cx = -250;
    const cz = 350;
    const endX = cx + Math.cos(angle) * (900 + arm % 3 * 180);
    const endZ = cz + Math.sin(angle) * (900 + arm % 3 * 180);
    createCurvedRoad([
      new THREE.Vector3(cx, 0.08, cz),
      new THREE.Vector3(cx + (endX - cx) * 0.45 + Math.sin(arm) * 90, 0.08, cz + (endZ - cz) * 0.45),
      new THREE.Vector3(endX, 0.08, endZ)
    ], arm % 3 === 0 ? 18 : 10);
  }

  createCurvedRoad([
    new THREE.Vector3(-3600, 0.08, -3900),
    new THREE.Vector3(-2600, 0.08, -3000),
    new THREE.Vector3(-1200, 0.08, -2500),
    new THREE.Vector3(500, 0.08, -3100),
    new THREE.Vector3(2100, 0.08, -2200)
  ], 22);

  createCurvedRoad([
    new THREE.Vector3(3140, 0.08, -3900),
    new THREE.Vector3(3205, 0.08, -2600),
    new THREE.Vector3(3140, 0.08, -1000),
    new THREE.Vector3(3240, 0.08, 900),
    new THREE.Vector3(3140, 0.08, 3900)
  ], 18);

  function isNearRoad(x, z) {
    for (const segment of roadSegments) {
      if (segment.curved) {
        let nearest = Infinity;
        for (let i = 0; i <= 40; i++) {
          const point = segment.curve.getPoint(i / 40);
          nearest = Math.min(nearest, Math.hypot(point.x - x, point.z - z));
        }
        if (nearest < segment.width * 0.5 + 3) return true;
        continue;
      }

      const dx = x - segment.x;
      const dz = z - segment.z;
      const cos = Math.cos(-segment.angle);
      const sin = Math.sin(-segment.angle);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;
      if (Math.abs(localX) < segment.width * 0.5 + 3 && Math.abs(localZ) < segment.length * 0.5) return true;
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

  function createLandmark(name, x, z, type, height) {
    const group = new THREE.Group();
    const district = getDistrict(x, z);
    const stone = new THREE.MeshStandardMaterial({ color: district.color, roughness: 0.82 });
    const accent = new THREE.MeshStandardMaterial({
      color: type === "temple" ? 0xc75d45 : type === "metro" ? 0x277ca2 : 0x6f7e86,
      roughness: 0.7
    });

    if (type === "temple") {
      const base = new THREE.Mesh(new THREE.BoxGeometry(18, height * 0.25, 18), stone);
      base.position.y = height * 0.125;
      group.add(base);
      for (let tier = 0; tier < 4; tier++) {
        const width = 14 - tier * 2.4;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.16, width), accent);
        tower.position.y = height * 0.25 + tier * height * 0.16;
        group.add(tower);
      }
    } else if (type === "lighthouse") {
      const lighthouse = new THREE.Mesh(
        new THREE.CylinderGeometry(4, 6, height, 12),
        stone
      );
      lighthouse.position.y = height * 0.5;
      group.add(lighthouse);
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(4.8, 4.8, 3, 12),
        new THREE.MeshBasicMaterial({ color: 0xfff0a8 })
      );
      lamp.position.y = height + 1.5;
      group.add(lamp);
    } else if (type === "tower") {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(16, height, 16), accent);
      tower.position.y = height * 0.5;
      group.add(tower);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(12, 1.5, 12), stone);
      roof.position.y = height + 0.75;
      group.add(roof);
    } else {
      const entrance = new THREE.Mesh(new THREE.BoxGeometry(20, height, 12), stone);
      entrance.position.y = height * 0.5;
      group.add(entrance);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 16), accent);
      canopy.position.y = height + 0.6;
      group.add(canopy);
    }

    group.position.set(x, 0.05, z);
    scene.add(group);
  }

  createLandmark("Chennai Central", -1800, 500, "station", 14);
  createLandmark("Marina Lighthouse", 3260, -1100, "lighthouse", 38);
  createLandmark("Kapaleeshwarar", 1700, 1200, "temple", 28);
  createLandmark("OMR Tech Campus", 2200, -2600, "tower", 48);
  createLandmark("Koyambedu Terminal", -2500, 2700, "station", 12);
  createLandmark("ECR Resort", 3000, 2600, "station", 10);

  function createSign(text, x, z, rotation) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    context.fillStyle = "#17324d";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#e9efe8";
    context.lineWidth = 8;
    context.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    context.fillStyle = "#ffffff";
    context.font = "bold 38px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, canvas.width * 0.5, canvas.height * 0.5);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
    sign.position.set(x, 7, z);
    sign.scale.set(28, 7, 1);
    sign.rotation.y = rotation;
    scene.add(sign);
  }

  createSign("சென்னை Chennai", -650, 180, 0);
  createSign("Marina Beach", 3230, -1100, 0);
  createSign("OMR IT Corridor", 2200, -2500, Math.PI / 2);

  function createCoconutPalms() {
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x75563a, roughness: 1 });
    const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x477d45, roughness: 0.9 });
    for (let i = 0; i < 90; i++) {
      const z = -3900 + i * 88;
      const x = 3180 + Math.sin(i * 1.7) * 35;
      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 9, 7), trunkMaterial);
      trunk.position.y = 4.5;
      trunk.rotation.z = (seededRandom(i, z, 3) - 0.5) * 0.08;
      palm.add(trunk);
      for (let leaf = 0; leaf < 7; leaf++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5.5, 5), leafMaterial);
        frond.position.y = 9;
        frond.rotation.z = Math.PI * 0.42;
        frond.rotation.y = leaf / 7 * Math.PI * 2;
        palm.add(frond);
      }
      palm.position.set(x, 0.4, z);
      palm.scale.setScalar(0.75 + seededRandom(i, z, 8) * 0.35);
      scene.add(palm);
    }
  }

  createCoconutPalms();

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

    const parcelColumns = 4;
    const parcelRows = 4;
    const parcelWidth = CHUNK_SIZE / parcelColumns;
    const parcelDepth = CHUNK_SIZE / parcelRows;

    for (let row = 0; row < parcelRows; row++) {
      for (let column = 0; column < parcelColumns; column++) {
        const parcelIndex = row * parcelColumns + column;
        const parcelCenterX = -CHUNK_SIZE * 0.5 + (column + 0.5) * parcelWidth;
        const parcelCenterZ = -CHUNK_SIZE * 0.5 + (row + 0.5) * parcelDepth;
        const worldX = chunkX * CHUNK_SIZE + parcelCenterX;
        const worldZ = chunkZ * CHUNK_SIZE + parcelCenterZ;

        if (worldX > 3260 || isNearRoad(worldX, worldZ)) continue;
        const district = getDistrict(worldX, worldZ);

        const parkChance = district.name === "MARINA BEACH" || district.name === "ECR COAST"
          ? 0.18
          : district.name === "ANNA NAGAR"
            ? 0.12
            : 0.055;
        if (seededRandom(chunkX + column, chunkZ + row, 14 + parcelIndex) < parkChance) {
          const park = new THREE.Mesh(
            new THREE.CircleGeometry(Math.min(parcelWidth, parcelDepth) * 0.32, 10),
            new THREE.MeshStandardMaterial({ color: 0x4f804f, roughness: 1 })
          );
          park.rotation.x = -Math.PI / 2;
          park.position.set(parcelCenterX, 0.12, parcelCenterZ);
          group.add(park);
          continue;
        }

        const subdivisionX = district.name === "T. NAGAR" || district.name === "MYLAPORE"
          ? 3
          : district.name === "OMR IT DISTRICT" || district.name === "KOYAMBEDU"
            ? 2
            : 2 + (parcelIndex % 2);
        const subdivisionZ = district.name === "T. NAGAR" || district.name === "MYLAPORE" ? 3 : 2;
        const plotWidth = parcelWidth / subdivisionX;
        const plotDepth = parcelDepth / subdivisionZ;

        for (let sx = 0; sx < subdivisionX; sx++) {
          for (let sz = 0; sz < subdivisionZ; sz++) {
            const plotIndex = sx * subdivisionZ + sz;
            const plotSeed = seededRandom(chunkX + sx, chunkZ + sz, 30 + parcelIndex * 9 + plotIndex);
            if (plotSeed < 0.08) continue;

            const plotCenterX = parcelCenterX - parcelWidth * 0.5 + (sx + 0.5) * plotWidth;
            const plotCenterZ = parcelCenterZ - parcelDepth * 0.5 + (sz + 0.5) * plotDepth;
            const worldPlotX = chunkX * CHUNK_SIZE + plotCenterX;
            const worldPlotZ = chunkZ * CHUNK_SIZE + plotCenterZ;
            if (worldPlotX > 3260 || isNearRoad(worldPlotX, worldPlotZ)) continue;

            const widthVariation = 0.68 + seededRandom(worldPlotX, worldPlotZ, 2) * 0.24;
            const depthVariation = 0.68 + seededRandom(worldPlotZ, worldPlotX, 4) * 0.24;
            const width = Math.max(4, plotWidth * widthVariation);
            const depth = Math.max(4, plotDepth * depthVariation);
            const heightLimit = district.height * (0.55 + seededRandom(worldPlotX, worldPlotZ, 9) * 0.9);
            let buildingHeight = district.name === "MARINA BEACH" || district.name === "ECR COAST"
              ? 5 + heightLimit * 0.25
              : 6 + heightLimit;

            if (district.name === "MYLAPORE" && plotIndex % 3 === 0) buildingHeight *= 0.55;
            if (district.name === "KOYAMBEDU") buildingHeight *= 0.75;

            const building = new THREE.Mesh(
              new THREE.BoxGeometry(width, buildingHeight, depth),
              new THREE.MeshStandardMaterial({
                color: district.color,
                roughness: district.name === "MYLAPORE" ? 0.82 : 0.68,
                metalness: district.name === "OMR IT DISTRICT" ? 0.18 : 0.02
              })
            );
            building.position.set(plotCenterX, buildingHeight * 0.5, plotCenterZ);
            const districtAngle = district.name === "MYLAPORE"
              ? (seededRandom(worldPlotX, worldPlotZ, 11) - 0.5) * 0.55
              : district.name === "T. NAGAR"
                ? (seededRandom(worldPlotX, worldPlotZ, 11) - 0.5) * 0.32
                : (seededRandom(worldPlotX, worldPlotZ, 12) - 0.5) * 0.14;
            building.rotation.y = districtAngle;
            building.castShadow = false;
            building.receiveShadow = true;
            group.add(building);

            if (district.name === "OMR IT DISTRICT" && buildingHeight > 25) {
              const roof = new THREE.Mesh(
                new THREE.BoxGeometry(width * 0.7, 1.2, depth * 0.7),
                new THREE.MeshStandardMaterial({ color: 0x27384a, roughness: 0.45 })
              );
              roof.position.set(plotCenterX, buildingHeight + 0.6, plotCenterZ);
              group.add(roof);
            }
          }
        }
      }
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

  let playerModel = null;
  const loadedTrafficModels = [];
  const gltfLoader = new THREE.GLTFLoader();

  function prepareLoadedModel(object, scale) {
    object.scale.setScalar(scale);
    object.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = false;
      child.receiveShadow = true;
    });
  }

  gltfLoader.load("executive-sedan.glb", (gltf) => {
    playerModel = gltf.scene;
    prepareLoadedModel(playerModel, 1);
    scene.add(playerModel);
    player.visible = false;
  });

  ["luxury-suv.glb", "mid-engine-supercar.glb", "muscle-coupe.glb"].forEach((file) => {
    gltfLoader.load(file, (gltf) => {
      prepareLoadedModel(gltf.scene, 1);
      loadedTrafficModels.push(gltf.scene);
      if (typeof replaceTrafficModels === "function") replaceTrafficModels();
    });
  });

  gltfLoader.load("city_pack.glb", (gltf) => {
    prepareLoadedModel(gltf.scene, 1);
    gltf.scene.position.set(-650, 0.02, -700);
    gltf.scene.rotation.y = 0;
    scene.add(gltf.scene);
  });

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

  function replaceTrafficModels() {
    if (loadedTrafficModels.length === 0) return;
    for (let i = 0; i < traffic.length; i++) {
      const vehicle = traffic[i];
      if (vehicle.userData.glbReplaced) continue;
      while (vehicle.children.length) vehicle.remove(vehicle.children[0]);
      const model = loadedTrafficModels[i % loadedTrafficModels.length].clone(true);
      model.scale.setScalar(0.9);
      vehicle.add(model);
      vehicle.userData.glbReplaced = true;
    }
  }

  replaceTrafficModels();

  const keys = {};
  let timeOfDay = 0.42;
  let weatherMode = 0;
  let weatherLabel = "CLEAR";

  const rainPositions = new Float32Array(700 * 3);
  for (let i = 0; i < rainPositions.length; i += 3) {
    rainPositions[i] = (Math.random() - 0.5) * 180;
    rainPositions[i + 1] = Math.random() * 90;
    rainPositions[i + 2] = (Math.random() - 0.5) * 180;
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rain = new THREE.Points(
    rainGeometry,
    new THREE.PointsMaterial({ color: 0xaad5ff, size: 0.28, transparent: true, opacity: 0.7 })
  );
  rain.visible = false;
  scene.add(rain);

  window.addEventListener("keydown", (event) => {
    keys[event.code] = true;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) event.preventDefault();
    if (event.code === "KeyN") timeOfDay = (timeOfDay + 0.08) % 1;
    if (event.code === "KeyM") {
      weatherMode = (weatherMode + 1) % 3;
      weatherLabel = ["CLEAR", "RAIN", "MONSOON"][weatherMode];
    }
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

    timeOfDay = (timeOfDay + dt * 0.0008) % 1;
    const dayAngle = timeOfDay * Math.PI * 2;
    const daylight = THREE.MathUtils.clamp(Math.sin(dayAngle) * 0.85 + 0.35, 0.08, 1);
    sun.intensity = 0.15 + daylight * 1.25;
    hemi.intensity = 0.18 + daylight * 0.95;
    scene.fog.color.setHSL(0.52, weatherMode ? 0.22 : 0.18, 0.32 + daylight * 0.25);
    scene.background.copy(scene.fog.color);

    rain.visible = weatherMode > 0;
    if (rain.visible) {
      rain.position.copy(player.position);
      const positions = rain.geometry.attributes.position.array;
      for (let i = 1; i < positions.length; i += 3) {
        positions[i] -= dt * (weatherMode === 2 ? 54 : 38);
        if (positions[i] < 0) positions[i] = 90;
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }

    const timeLabel = timeOfDay < 0.18 || timeOfDay > 0.82
      ? "NIGHT"
      : timeOfDay < 0.38
        ? "MORNING"
        : timeOfDay < 0.68
          ? "DAY"
          : "SUNSET";
    const timeWeather = document.getElementById("time-weather");
    if (timeWeather) {
      timeWeather.innerHTML = timeLabel + " · " + weatherLabel + "<br><span>N TIME · M WEATHER</span>";
    }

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
      if (playerModel) {
        playerModel.position.copy(player.position);
        playerModel.rotation.y = heading;
        playerModel.visible = invulnerable <= 0 || Math.floor(invulnerable * 10) % 2 === 0;
      }
      player.position.x = THREE.MathUtils.clamp(player.position.x, -3900, 3140);
      player.position.z = THREE.MathUtils.clamp(player.position.z, -3900, 3900);
      player.rotation.y = heading;
      player.visible = playerModel
        ? false
        : invulnerable <= 0 || Math.floor(invulnerable * 10) % 2 === 0;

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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 700 ? 1 : 1.5));
  });

  resetGame();
  unloadChunks(player.position.x, player.position.z);
  camera.position.set(player.position.x - 9, 7.5, player.position.z - 12);
  camera.lookAt(player.position);
  drawMinimap();
  animate();
})();
