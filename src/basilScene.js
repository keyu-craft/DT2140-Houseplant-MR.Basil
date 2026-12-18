import * as THREE from 'three';

/**
 * Handcrafted Clay-Style (粘土风 / Claymorphism) 3D Mr. Basil Scene (Three.js)
 * Features:
 * - Procedural tactile polymer-clay bump/grain texture & matte velvet shading
 * - Plump volumetric 3D hand-pinched clay basil leaves & curved rolled clay stems
 * - Hand-molded chubby terracotta clay pot with raised 3D clay face & domed pebble soil
 * - 5 Botanical Growth Stages (Day 1 Seedling -> Day 5 Mature Clay-Blossom Basil)
 * - Unmistakable Visual Deficiency States (healthy / thirsty / low_light / low_nutrient)
 * - Clay Diorama Windowsill with Puffy Clay Clouds, Sculpted Sun/Moon & Morning/Afternoon/Evening lighting
 * - Tactile Clay Resource Particle Effects + Stop-Motion Squash & Stretch
 * - Optional Transparent Pseudo-AR Camera Backdrop Mode
 */

const TIME_PALETTES = {
  morning: {
    skyTop: new THREE.Color('#7EC4F2'),
    skyBottom: new THREE.Color('#FFE4BE'),
    sunPos: new THREE.Vector3(-3.8, 3.6, -5.2),
    sunColor: new THREE.Color('#FFE08A'),
    lightPos: new THREE.Vector3(-4.6, 5.0, 3.8),
    lightColor: new THREE.Color('#FFF2DA'),
    lightIntensity: 1.75,
    hemiSky: new THREE.Color('#CFEAFF'),
    hemiGround: new THREE.Color('#E3C3A3'),
    hemiIntensity: 1.15,
    rimColor: new THREE.Color('#FFD9A8'),
    rimIntensity: 0.65,
    cloudColor: new THREE.Color('#FFF6EC'),
    showMoon: false,
    showStars: false
  },
  afternoon: {
    skyTop: new THREE.Color('#479BE8'),
    skyBottom: new THREE.Color('#CFEBFF'),
    sunPos: new THREE.Vector3(1.8, 5.4, -5.4),
    sunColor: new THREE.Color('#FFE985'),
    lightPos: new THREE.Vector3(2.6, 7.2, 4.4),
    lightColor: new THREE.Color('#FFFDF5'),
    lightIntensity: 2.05,
    hemiSky: new THREE.Color('#E0F4FF'),
    hemiGround: new THREE.Color('#D8BEA2'),
    hemiIntensity: 1.25,
    rimColor: new THREE.Color('#FFF3C4'),
    rimIntensity: 0.55,
    cloudColor: new THREE.Color('#FFFFFF'),
    showMoon: false,
    showStars: false
  },
  evening: {
    skyTop: new THREE.Color('#2E3163'),
    skyBottom: new THREE.Color('#F29572'),
    sunPos: new THREE.Vector3(4.2, 2.2, -5.2),
    sunColor: new THREE.Color('#FF9B5C'),
    lightPos: new THREE.Vector3(5.0, 2.8, 3.4),
    lightColor: new THREE.Color('#FFB882'),
    lightIntensity: 1.45,
    hemiSky: new THREE.Color('#A795D6'),
    hemiGround: new THREE.Color('#805B49'),
    hemiIntensity: 0.95,
    rimColor: new THREE.Color('#FF9F7A'),
    rimIntensity: 0.8,
    cloudColor: new THREE.Color('#F7C1A6'),
    showMoon: true,
    showStars: true
  },
  overnight: {
    skyTop: new THREE.Color('#131936'),
    skyBottom: new THREE.Color('#283666'),
    sunPos: new THREE.Vector3(5.4, -2.5, -5.2),
    sunColor: new THREE.Color('#FF9B5C'),
    lightPos: new THREE.Vector3(2.2, 5.5, 3.8),
    lightColor: new THREE.Color('#B2C8FF'),
    lightIntensity: 0.95,
    hemiSky: new THREE.Color('#4D5F99'),
    hemiGround: new THREE.Color('#282538'),
    hemiIntensity: 0.78,
    rimColor: new THREE.Color('#9BB7FF'),
    rimIntensity: 0.7,
    cloudColor: new THREE.Color('#48588A'),
    showMoon: true,
    showStars: true
  }
};

/**
 * Generates a subtle procedural matte clay & soft fingerprint-grain bump texture
 */
function createClayBumpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy clay undulations (like hand-kneaded polymer clay)
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 10 + Math.random() * 28;
    const v = 112 + Math.floor(Math.random() * 32);
    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.22)`);
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle fine clay matte micro-grain
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const grain = (Math.random() - 0.5) * 18;
    const val = Math.max(0, Math.min(255, data[i] + grain));
    data[i] = data[i + 1] = data[i + 2] = val;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Builds an authentic, realistic Genovese Sweet Basil (Ocimum basilicum) leaf in handcrafted clay style:
 * - Signature convex spoon-domed / cupped silhouette (classic Italian sweet basil)
 * - Soft quilted pillow puffs between sculpted lateral veins & central midrib groove
 * - Gently pointed teardrop apex & subtly wavy organic margin
 * - Closed volumetric clay thickness (not paper-thin!)
 */
function createClayBasilLeafGeometry() {
  const geo = new THREE.BufferGeometry();
  const segU = 18; // smooth circumference around volumetric leaf cross-section
  const segV = 16; // base -> pointed sweet-basil tip
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = petiole base, 1 = pointed tip
    // Broad ovate-elliptic Genovese sweet basil outline (widest around v=0.45, tapered pointed tip)
    const widthEnv = Math.sin(Math.pow(v, 0.78) * Math.PI) * (1 - 0.14 * v);
    const halfWidth = widthEnv * 0.56;
    // Soft volumetric polymer-clay thickness
    const thickness = Math.sin(Math.pow(v, 0.75) * Math.PI) * 0.088;
    const zPos = v * 1.08;

    // Signature sweet-basil convex dome arch along length (rises up in middle, gently dips at tip)
    const spineDomeY = Math.sin(v * Math.PI) * 0.17 - Math.pow(v, 2.2) * 0.08;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta); // -1..1 across width
      const sinT = Math.sin(theta); // +1 top surface, -1 underside

      const x = cosT * halfWidth;
      const absC = Math.abs(cosT);

      // Iconic Genovese sweet-basil downward-curling spoon/cup edges (convex dome across width)
      const spoonCurlY = -Math.pow(absC, 1.85) * 0.18 * widthEnv;

      // Subtle sculpted central midrib groove + soft lateral vein quilting puffs on top surface
      const midribGroove =
        sinT > 0 ? -Math.exp(-cosT * cosT * 22) * 0.036 * widthEnv * sinT : 0;
      const veinWave =
        sinT > 0
          ? Math.sin((v * 5.2 - absC * 1.4) * Math.PI) * 0.016 * widthEnv * (1 - absC * 0.5) * sinT
          : 0;

      // Subtle organic wavy edge along margin
      const edgeRipple = Math.sin(v * Math.PI * 4) * 0.012 * absC * widthEnv;

      // Smooth clay pillow volume
      const puff =
        sinT >= 0 ? Math.pow(sinT, 0.85) * thickness : -Math.pow(-sinT, 0.85) * thickness * 0.78;

      const y = spineDomeY + spoonCurlY + midribGroove + veinWave + edgeRipple + puff;

      positions.push(x, y, zPos);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a cute round-kidney baby cotyledon leaf for Day 2 Sprout stage
 */
function createCotyledonGeometry() {
  const geo = new THREE.SphereGeometry(0.32, 16, 14);
  geo.scale(1.15, 0.28, 0.92);
  geo.translate(0, 0, 0.24);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a chunky hand-molded terracotta pot with chubby belly & rolled pillowy rim
 */
function createClayPotGeometry() {
  const points = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.64, 0.06),
    new THREE.Vector2(0.76, 0.34),
    new THREE.Vector2(0.84, 0.72),
    new THREE.Vector2(0.86, 0.92),
    // Softly rolled chubby clay rim
    new THREE.Vector2(0.95, 0.98),
    new THREE.Vector2(0.98, 1.09),
    new THREE.Vector2(0.95, 1.20),
    new THREE.Vector2(0.86, 1.24),
    new THREE.Vector2(0.79, 1.18),
    new THREE.Vector2(0.76, 1.02)
  ];
  const geo = new THREE.LatheGeometry(points, 40);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: create a puffy clay cloud cluster out of overlapping matte spheres
 */
function createClayCloud(mat) {
  const g = new THREE.Group();
  const puffs = [
    { x: 0, y: 0.06, z: 0, r: 0.44 },
    { x: -0.38, y: -0.05, z: 0.03, r: 0.32 },
    { x: 0.38, y: -0.04, z: -0.02, r: 0.34 },
    { x: -0.18, y: 0.16, z: -0.04, r: 0.30 },
    { x: 0.19, y: 0.14, z: 0.04, r: 0.28 }
  ];
  puffs.forEach((p) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 18, 16), mat);
    m.position.set(p.x, p.y, p.z);
    m.scale.set(1.1, 0.88, 0.72);
    g.add(m);
  });
  return g;
}

export class BasilScene {
  constructor(container) {
    this.container = container;
    this.width = container.clientWidth || 390;
    this.height = container.clientHeight || 640;

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, this.width / this.height, 0.1, 60);
    this.camera.position.set(0, 2.35, 5.55);
    this.camera.lookAt(0, 1.38, 0);

    // Renderer (soft filimic matte clay shading, alpha:true supports Pseudo-AR!)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);

    // Shared tactile clay bump texture
    this.clayBump = createClayBumpTexture();

    // Target state for smooth interpolation
    this.targetState = {
      growthStage: 0,
      timeOfDay: 'morning',
      visualNeed: 'healthy',
      isOvernight: false
    };
    this.currentStage = -1;
    this.arMode = false;
    this.isSpeaking = false;
    this.clock = new THREE.Clock();

    // Animation state
    this.growthBounce = 0;
    this.shakeTime = 0;
    this.leanAngle = 0;
    this.droopFactor = 0;
    this.yellowFactor = 0;
    this.dimFactor = 0;
    this.soilDryFactor = 0;
    this.userOrbitYaw = 0;

    this.buildSkyAndBackdrop();
    this.buildLights();
    this.buildTableAndPot();
    this.buildBasilRig();
    this.buildEffects();
    this.setupPointerOrbit();

    this.applyGrowthStage(0, false);

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    this._raf = null;
    this.animate();
  }

  /**
   * Creates a velvety matte polymer-clay material with soft sheen & fingerprint grain
   */
  makeClayMaterial(colorHex, { roughness = 0.84, bumpScale = 0.016, sheen = 0.28 } = {}) {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      roughness,
      metalness: 0.0,
      bumpMap: this.clayBump,
      bumpScale,
      sheen,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color('#FFF8EE'),
      clearcoat: 0.03,
      clearcoatRoughness: 0.9
    });
  }

  buildSkyAndBackdrop() {
    this.backdropGroup = new THREE.Group();
    this.scene.add(this.backdropGroup);

    // Soft storybook pastel sky dome
    this.skyUniforms = {
      uTopColor: { value: TIME_PALETTES.morning.skyTop.clone() },
      uBottomColor: { value: TIME_PALETTES.morning.skyBottom.clone() }
    };
    const skyGeo = new THREE.SphereGeometry(28, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp((normalize(vWorldPos).y + 0.14) * 1.12, 0.0, 1.0);
          vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.0, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.backdropGroup.add(this.skyDome);

    // Chunky Matte Clay Sun (with tiny clay rays!)
    const sunGroup = new THREE.Group();
    this.sunCoreMat = new THREE.MeshStandardMaterial({
      color: '#FFE08A',
      emissive: '#FFCC5C',
      emissiveIntensity: 0.45,
      roughness: 0.85,
      bumpMap: this.clayBump,
      bumpScale: 0.015
    });
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(0.62, 22, 22), this.sunCoreMat);
    sunCore.scale.set(1, 1, 0.65);
    sunGroup.add(sunCore);

    // Sculpted chunky clay sun-ray beads orbiting the sun
    const rayGeo = new THREE.CapsuleGeometry(0.09, 0.18, 6, 10);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(rayGeo, this.sunCoreMat);
      ray.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0);
      ray.rotation.z = a - Math.PI / 2;
      sunGroup.add(ray);
    }
    sunGroup.position.copy(TIME_PALETTES.morning.sunPos);
    this.sunMesh = sunGroup;
    this.backdropGroup.add(sunGroup);

    // Puffy Clay Clouds drifting slowly outside the window
    this.cloudMat = this.makeClayMaterial('#FFF6EC', { roughness: 0.92, bumpScale: 0.018, sheen: 0.2 });
    this.cloudLeft = createClayCloud(this.cloudMat);
    this.cloudLeft.position.set(-2.3, 4.1, -5.8);
    this.cloudLeft.scale.setScalar(1.05);
    this.cloudRight = createClayCloud(this.cloudMat);
    this.cloudRight.position.set(2.4, 3.2, -6.2);
    this.cloudRight.scale.setScalar(0.88);
    this.backdropGroup.add(this.cloudLeft, this.cloudRight);

    // Soft Clay Moon (Evening / Overnight)
    const moonGroup = new THREE.Group();
    this.moonMat = new THREE.MeshStandardMaterial({
      color: '#FBF3D5',
      emissive: '#D8DFB8',
      emissiveIntensity: 0.35,
      roughness: 0.88,
      transparent: true,
      opacity: 0
    });
    const moonBody = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 20), this.moonMat);
    moonBody.scale.set(1, 1, 0.65);
    moonGroup.add(moonBody);
    moonGroup.position.set(2.9, 4.3, -5.6);
    this.moonMesh = moonGroup;
    this.backdropGroup.add(moonGroup);

    // Soft clay star beads (twinkle in Evening / Overnight)
    const starCount = 55;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 16;
      starPositions[i * 3 + 1] = 1.6 + Math.random() * 7.5;
      starPositions[i * 3 + 2] = -7.2 - Math.random() * 3.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: '#FFF9D6',
      size: 0.14,
      transparent: true,
      opacity: 0
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.backdropGroup.add(this.stars);

    // Chunky Soft-Clay Cream Windowsill Diorama Backdrop
    const wallClayMat = this.makeClayMaterial('#F2EAE0', { roughness: 0.92, bumpScale: 0.02, sheen: 0.12 });
    const frameClayMat = this.makeClayMaterial('#FCF7EF', { roughness: 0.85, bumpScale: 0.015, sheen: 0.22 });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(5, 10, 0.55), wallClayMat);
    leftWall.position.set(-5.3, 3.6, -2.55);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(5, 10, 0.55), wallClayMat);
    rightWall.position.set(5.3, 3.6, -2.55);
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(16, 3.6, 0.55), wallClayMat);
    topWall.position.set(0, 6.85, -2.55);
    const bottomWall = new THREE.Mesh(new THREE.BoxGeometry(16, 2.3, 0.55), wallClayMat);
    bottomWall.position.set(0, -1.1, -2.55);

    // Rounded clay window mullions (capsules instead of sharp boxy bars!)
    const mullionV = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 5.4, 8, 14), frameClayMat);
    mullionV.position.set(0, 2.65, -2.35);
    const mullionH = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 5.4, 8, 14), frameClayMat);
    mullionH.rotation.z = Math.PI / 2;
    mullionH.position.set(0, 2.75, -2.35);

    // Plump rounded window-sill ledge
    const sillBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 6.0, 10, 16), frameClayMat);
    sillBar.rotation.z = Math.PI / 2;
    sillBar.position.set(0, 0.08, -2.25);

    this.backdropGroup.add(leftWall, rightWall, topWall, bottomWall, mullionV, mullionH, sillBar);

    // Chubby Matte Warm-Wood Clay Tabletop Plinth
    const tableClayMat = this.makeClayMaterial('#DFC3A1', { roughness: 0.86, bumpScale: 0.02, sheen: 0.16 });
    const tableGeo = new THREE.CylinderGeometry(3.25, 3.38, 0.34, 48);
    this.tableMesh = new THREE.Mesh(tableGeo, tableClayMat);
    this.tableMesh.position.set(0, -0.17, 0);
    this.tableMesh.receiveShadow = true;
    this.backdropGroup.add(this.tableMesh);
  }

  buildLights() {
    // Soft wrap-around clay studio lighting
    this.hemiLight = new THREE.HemisphereLight('#CFEAFF', '#E3C3A3', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF2DA', 1.75);
    this.sunLight.position.copy(TIME_PALETTES.morning.lightPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 20;
    this.sunLight.shadow.camera.left = -3.6;
    this.sunLight.shadow.camera.right = 3.6;
    this.sunLight.shadow.camera.top = 4.6;
    this.sunLight.shadow.camera.bottom = -2;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.radius = 4; // extra-soft clay studio shadows!
    this.scene.add(this.sunLight);

    // Warm tactile rim bounce light to highlight plump clay silhouettes
    this.rimLight = new THREE.DirectionalLight('#FFD9A8', 0.65);
    this.rimLight.position.set(-2.5, 3.2, -3.5);
    this.scene.add(this.rimLight);

    // Gentle front cozy fill light
    this.fillLight = new THREE.PointLight('#FFE2BD', 0.55, 11);
    this.fillLight.position.set(-1.8, 2.2, 3.4);
    this.scene.add(this.fillLight);
  }

  buildTableAndPot() {
    this.heroGroup = new THREE.Group();
    this.scene.add(this.heroGroup);

    // Chunky Matte Terracotta Clay Saucer (rounded torus edge + filled base)
    const saucerMat = this.makeClayMaterial('#C96A4B', { roughness: 0.86, bumpScale: 0.02 });
    const saucerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.84, 0.14, 36), saucerMat);
    saucerBase.position.y = 0.07;
    saucerBase.receiveShadow = true;
    saucerBase.castShadow = true;
    const saucerRim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.075, 14, 36), saucerMat);
    saucerRim.rotation.x = Math.PI / 2;
    saucerRim.position.y = 0.11;
    saucerRim.castShadow = true;
    this.heroGroup.add(saucerBase, saucerRim);

    // Hand-Molded Chubby Terracotta Clay Pot
    const potMat = this.makeClayMaterial('#DF7C58', { roughness: 0.84, bumpScale: 0.022, sheen: 0.3 });
    const potMesh = new THREE.Mesh(createClayPotGeometry(), potMat);
    potMesh.position.y = 0.09;
    potMesh.castShadow = true;
    potMesh.receiveShadow = true;
    this.heroGroup.add(potMesh);

    // Sculpted 3D Clay Face on Mr. Basil's pot (matte dark cocoa beads + chubby rosy pill cheeks)
    const faceGroup = new THREE.Group();
    faceGroup.position.set(0, 0.68, 0.82);

    const eyeClayMat = this.makeClayMaterial('#2B211E', { roughness: 0.45, bumpScale: 0.006, sheen: 0.15 });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), eyeClayMat);
    leftEye.scale.set(0.92, 1.08, 0.72);
    leftEye.position.set(-0.20, 0.06, 0);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), eyeClayMat);
    rightEye.scale.set(0.92, 1.08, 0.72);
    rightEye.position.set(0.20, 0.06, 0);

    // Tiny white clay catchlights
    const glintMat = new THREE.MeshBasicMaterial({ color: '#FFFDF8' });
    const glintL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), glintMat);
    glintL.position.set(-0.175, 0.085, 0.044);
    const glintR = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), glintMat);
    glintR.position.set(0.225, 0.085, 0.044);

    // Plump rosy clay pill-cheeks
    const blushMat = this.makeClayMaterial('#F7A48E', { roughness: 0.88, bumpScale: 0.01 });
    const blushL = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.055, 8, 12), blushMat);
    blushL.rotation.z = Math.PI / 2;
    blushL.scale.set(1, 1, 0.45);
    blushL.position.set(-0.32, -0.04, -0.02);

    const blushR = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.055, 8, 12), blushMat);
    blushR.rotation.z = Math.PI / 2;
    blushR.scale.set(1, 1, 0.45);
    blushR.position.set(0.32, -0.04, -0.02);

    // Hand-rolled clay smile noodle
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.10, -0.05, 0.02),
      new THREE.Vector3(0, -0.14, 0.04),
      new THREE.Vector3(0.10, -0.05, 0.02)
    );
    this.mouthMesh = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 14, 0.024, 10, false),
      eyeClayMat
    );

    faceGroup.add(leftEye, rightEye, glintL, glintR, blushL, blushR, this.mouthMesh);
    this.faceGroup = faceGroup;
    this.heroGroup.add(faceGroup);

    // Domed Hand-Pressed Clay Soil Mound + Tiny Pinched Soil Pebbles
    this.moistSoilColor = new THREE.Color('#4B3325');
    this.drySoilColor = new THREE.Color('#C4AA87');
    this.soilMat = this.makeClayMaterial('#4B3325', { roughness: 0.95, bumpScale: 0.032, sheen: 0.08 });

    const soilDome = new THREE.Mesh(new THREE.SphereGeometry(0.80, 28, 16), this.soilMat);
    soilDome.scale.set(1, 0.24, 1);
    soilDome.position.y = 1.15;
    soilDome.receiveShadow = true;
    this.heroGroup.add(soilDome);

    // Cute hand-rolled clay soil clods/pebbles nestled on top
    const pebbleGeo = new THREE.SphereGeometry(0.075, 10, 10);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.25;
      const rad = 0.22 + (i % 4) * 0.14;
      const pebble = new THREE.Mesh(pebbleGeo, this.soilMat);
      pebble.scale.set(1.1 + (i % 2) * 0.3, 0.65, 0.95);
      pebble.position.set(
        Math.cos(a) * rad,
        1.27 - rad * 0.12,
        Math.sin(a) * rad
      );
      pebble.castShadow = true;
      pebble.receiveShadow = true;
      this.heroGroup.add(pebble);
    }

    // Soft Matte Speaking Voice Ring around pot base
    this.voiceRingMat = new THREE.MeshBasicMaterial({
      color: '#5AC97C',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    this.voiceRing = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.18, 48), this.voiceRingMat);
    this.voiceRing.rotation.x = -Math.PI / 2;
    this.voiceRing.position.y = 0.03;
    this.heroGroup.add(this.voiceRing);
  }

  buildBasilRig() {
    this.plantRoot = new THREE.Group();
    this.plantRoot.position.set(0, 1.24, 0);
    this.heroGroup.add(this.plantRoot);

    this.leafGeometry = createClayBasilLeafGeometry();
    this.cotyledonGeometry = createCotyledonGeometry();
    this.petioleGeo = new THREE.CapsuleGeometry(0.022, 0.12, 6, 10);

    // Authentic Genovese Sweet Basil clay palette (deep emerald mature -> bright fresh mid -> lime apex shoots)
    this.matureLeafColor = new THREE.Color('#2C8C3D');
    this.healthyLeafColor = new THREE.Color('#3EA44B');
    this.youngLeafColor = new THREE.Color('#74C95E');
    this.thirstyLeafColor = new THREE.Color('#6F875B');
    this.yellowLeafColor = new THREE.Color('#E3CF5B');

    this.stemMat = this.makeClayMaterial('#6CB858', { roughness: 0.84, bumpScale: 0.015, sheen: 0.22 });

    this.leafPivots = [];
    this.stageContainer = new THREE.Group();
    this.plantRoot.add(this.stageContainer);
  }

  /**
   * Procedurally sculpts realistic Genovese Sweet Basil in handcrafted matte clay (Stage 0..4, NO flowers!)
   */
  applyGrowthStage(stage, animateBounce = true) {
    if (this.currentStage === stage) return;
    this.currentStage = stage;
    if (animateBounce) this.growthBounce = 1.0;

    while (this.stageContainer.children.length > 0) {
      this.stageContainer.remove(this.stageContainer.children[0]);
    }
    this.leafPivots = [];

    const addClayStem = (parent, height, radius, pos, rotZ = 0, rotX = 0, curveBend = 0.035) => {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.set(rotX, 0, rotZ);

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(curveBend, height * 0.5, curveBend * 0.45),
        new THREE.Vector3(0, height, 0)
      ]);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 12, radius, 12, false),
        this.stemMat
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 10, 10), this.stemMat);
      cap.position.y = height;
      g.add(cap);

      parent.add(g);
      return g;
    };

    // Adds an opposite decussate pair of sculpted Genovese sweet-basil leaves (with clay petiole)
    const addBasilLeafPair = (
      parent,
      y,
      scale,
      yawOffset,
      tiltX,
      { isLower = false, tone = 'mid', useCotyledon = false } = {}
    ) => {
      for (let side = 0; side < 2; side++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, y, 0);
        pivot.rotation.y = yawOffset + side * Math.PI;

        const baseColor =
          tone === 'young'
            ? this.youngLeafColor.clone()
            : tone === 'mature'
              ? this.matureLeafColor.clone()
              : this.healthyLeafColor.clone();

        const mat = this.makeClayMaterial('#3EA44B', { roughness: 0.78, bumpScale: 0.014, sheen: 0.30 });
        mat.color.copy(baseColor);

        const leafHolder = new THREE.Group();
        leafHolder.rotation.x = tiltX;

        const petiole = new THREE.Mesh(this.petioleGeo, this.stemMat);
        petiole.rotation.x = Math.PI / 2;
        petiole.position.set(0, 0, 0.055);
        petiole.scale.setScalar(Math.max(0.6, scale * 0.85));
        leafHolder.add(petiole);

        const geo = useCotyledon ? this.cotyledonGeometry : this.leafGeometry;
        const leafMesh = new THREE.Mesh(geo, mat);
        leafMesh.position.set(0, 0, 0.075 * Math.max(0.65, scale));
        leafMesh.scale.set(scale, scale * 1.05, scale);
        leafMesh.castShadow = true;
        leafMesh.receiveShadow = true;
        leafHolder.add(leafMesh);

        pivot.add(leafHolder);
        parent.add(pivot);

        this.leafPivots.push({
          holder: leafHolder,
          baseRotX: tiltX,
          mat,
          baseColor,
          isLower
        });
      }
    };

    // Adds a signature compact crown rosette of tiny emerging tender basil leaves at any stem apex
    const addCrownBud = (parent, y, scale = 0.28, yaw = 0) => {
      addBasilLeafPair(parent, y, scale, yaw, -0.58, { tone: 'young' });
      addBasilLeafPair(parent, y + 0.03, scale * 0.68, yaw + Math.PI / 2, -0.78, { tone: 'young' });
    };

    if (stage === 0) {
      // Day 1 — Seed: authentic dark oval clay basil seed nestled in potting soil with a tiny fresh sprout tip
      const seedMat = this.makeClayMaterial('#5B3F2E', { roughness: 0.80, bumpScale: 0.018, sheen: 0.22 });
      const seedBody = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), seedMat);
      seedBody.scale.set(0.76, 1.28, 0.72);
      seedBody.position.set(0, 0.09, 0);
      seedBody.rotation.z = 0.16;
      seedBody.castShadow = true;
      seedBody.receiveShadow = true;
      this.stageContainer.add(seedBody);

      const tipMat = this.makeClayMaterial('#82D462', { roughness: 0.82, bumpScale: 0.012 });
      const tinyTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.055, 6, 10), tipMat);
      tinyTip.position.set(0.025, 0.24, 0);
      tinyTip.rotation.z = -0.22;
      tinyTip.castShadow = true;
      this.stageContainer.add(tinyTip);
    } else if (stage === 1) {
      // Day 2 — Sprout: tender pale-green stem + 2 classic round-kidney cotyledons + tiny emerging bud
      const main = addClayStem(this.stageContainer, 0.52, 0.038, new THREE.Vector3(0, 0, 0), 0, 0, 0.025);
      addBasilLeafPair(main, 0.48, 0.82, 0.3, -0.10, { isLower: true, tone: 'young', useCotyledon: true });
      addCrownBud(main, 0.51, 0.18, 1.1);
    } else if (stage === 2) {
      // Day 3 — Leafy: first authentic cupped Genovese true basil leaves (decussate cross pairs!)
      const main = addClayStem(this.stageContainer, 0.94, 0.048, new THREE.Vector3(0, 0, 0), 0, 0, 0.03);
      // Small lingering bottom cotyledons
      addBasilLeafPair(main, 0.28, 0.65, 0.1, 0.08, { isLower: true, tone: 'mid', useCotyledon: true });
      // First & second true Genovese cupped leaf pairs (90° offset!)
      addBasilLeafPair(main, 0.54, 0.64, Math.PI / 2 + 0.1, -0.14, { isLower: true, tone: 'mid' });
      addBasilLeafPair(main, 0.82, 0.52, 0.15, -0.28, { tone: 'mid' });
      addCrownBud(main, 0.92, 0.28, Math.PI / 2 + 0.15);
    } else if (stage === 3) {
      // Day 4 — Bushy: main stem + 4 branching axil shoots packed with cupped Genovese leaves
      const main = addClayStem(this.stageContainer, 1.30, 0.056, new THREE.Vector3(0, 0, 0), 0, 0, 0.03);
      addBasilLeafPair(main, 0.36, 0.72, 0.15, -0.06, { isLower: true, tone: 'mature' });
      addBasilLeafPair(main, 0.74, 0.68, Math.PI / 2 + 0.15, -0.16, { isLower: true, tone: 'mid' });
      addBasilLeafPair(main, 1.08, 0.56, 0.2, -0.26, { tone: 'mid' });
      addCrownBud(main, 1.26, 0.32, Math.PI / 2 + 0.2);

      const branches = [
        { y: 0.36, h: 0.58, rz: 0.50, rx: 0.14, yaw: 0.4 },
        { y: 0.40, h: 0.58, rz: -0.50, rx: -0.12, yaw: 1.2 },
        { y: 0.64, h: 0.46, rz: 0.14, rx: 0.48, yaw: 2.1 },
        { y: 0.68, h: 0.46, rz: -0.14, rx: -0.48, yaw: 0.8 }
      ];
      branches.forEach((b, idx) => {
        const br = addClayStem(main, b.h, 0.036, new THREE.Vector3(0, b.y, 0), b.rz, b.rx, 0.02);
        addBasilLeafPair(br, b.h * 0.50, 0.52, b.yaw, -0.18, { isLower: idx < 2, tone: 'mid' });
        addCrownBud(br, b.h * 0.94, 0.28, b.yaw + Math.PI / 2);
      });
    } else {
      // Day 5 — Mature Culinary Sweet Basil (NO FLOWERS! Lush multi-stem rounded kitchen basil mound!)
      const stems = [
        { x: 0, z: 0, h: 1.56, r: 0.060, rz: 0, rx: 0, yawBase: 0.15, scaleMul: 1.0 },
        { x: -0.24, z: 0.14, h: 1.18, r: 0.044, rz: 0.28, rx: 0.16, yawBase: 0.9, scaleMul: 0.84 },
        { x: 0.24, z: -0.12, h: 1.22, r: 0.044, rz: -0.26, rx: -0.14, yawBase: 1.7, scaleMul: 0.86 },
        { x: -0.12, z: -0.22, h: 1.05, r: 0.040, rz: 0.16, rx: -0.28, yawBase: 2.4, scaleMul: 0.78 },
        { x: 0.14, z: 0.22, h: 1.06, r: 0.040, rz: -0.14, rx: 0.28, yawBase: 0.4, scaleMul: 0.78 }
      ];

      stems.forEach((s, idx) => {
        const st = addClayStem(
          this.stageContainer,
          s.h,
          s.r,
          new THREE.Vector3(s.x, 0, s.z),
          s.rz,
          s.rx,
          idx % 2 === 0 ? 0.03 : -0.03
        );
        // Layered decussate cupped sweet-basil leaves from rich emerald base -> vibrant mid -> bright tender crown
        addBasilLeafPair(st, s.h * 0.26, 0.74 * s.scaleMul, s.yawBase, -0.02, {
          isLower: true,
          tone: 'mature'
        });
        addBasilLeafPair(st, s.h * 0.54, 0.68 * s.scaleMul, s.yawBase + Math.PI / 2, -0.14, {
          isLower: true,
          tone: 'mature'
        });
        addBasilLeafPair(st, s.h * 0.80, 0.56 * s.scaleMul, s.yawBase + 0.18, -0.26, {
          tone: 'mid'
        });
        addCrownBud(st, s.h * 0.96, 0.34 * s.scaleMul, s.yawBase + Math.PI / 2);
      });
    }
  }

  buildEffects() {
    this.particles = [];
    this.effectGroup = new THREE.Group();
    this.scene.add(this.effectGroup);

    // Warm Golden Sunbeam Cone
    const beamGeo = new THREE.ConeGeometry(1.95, 5.2, 24, 1, true);
    this.sunbeamMat = new THREE.MeshBasicMaterial({
      color: '#FFE58F',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.sunbeamMesh = new THREE.Mesh(beamGeo, this.sunbeamMat);
    this.sunbeamMesh.position.set(0.15, 2.8, 0);
    this.sunbeamMesh.rotation.z = -0.14;
    this.scene.add(this.sunbeamMesh);
    this.sunbeamLife = 0;

    // Soft floating storybook motes
    const moteCount = 24;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 4.5;
      motePos[i * 3 + 1] = 0.6 + Math.random() * 3.4;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 3.0;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.moteMat = new THREE.PointsMaterial({
      color: '#FFF6CC',
      size: 0.09,
      transparent: true,
      opacity: 0.45
    });
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.scene.add(this.motes);
  }

  triggerFeedbackEffect(resource, isCorrect) {
    if (!isCorrect) {
      this.shakeTime = 0.78;
      return;
    }

    if (resource === 'water') {
      // Cute plump pastel-blue clay water droplets!
      const dropGeo = new THREE.SphereGeometry(0.072, 12, 12);
      const baseMat = this.makeClayMaterial('#56B2FF', { roughness: 0.45, bumpScale: 0.008 });
      baseMat.transparent = true;
      for (let i = 0; i < 30; i++) {
        const mesh = new THREE.Mesh(dropGeo, baseMat.clone());
        mesh.scale.set(0.85, 1.38, 0.85);
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.66;
        mesh.position.set(
          Math.cos(angle) * r,
          2.6 + Math.random() * 1.3,
          Math.sin(angle) * r
        );
        mesh.castShadow = true;
        this.effectGroup.add(mesh);
        this.particles.push({
          mesh,
          vel: new THREE.Vector3(0, -(2.3 + Math.random() * 1.3), 0),
          life: 0.95 + Math.random() * 0.45,
          maxLife: 1.4,
          floorY: 1.24
        });
      }
    } else if (resource === 'light' || resource === 'sunlight') {
      this.sunbeamLife = 1.9;
      // Cute chubby golden clay sparkles rising upward
      const sparkGeo = new THREE.SphereGeometry(0.068, 12, 12);
      const baseMat = this.makeClayMaterial('#FFE066', { roughness: 0.72, bumpScale: 0.01 });
      baseMat.emissive = new THREE.Color('#FFCA3A');
      baseMat.emissiveIntensity = 0.35;
      baseMat.transparent = true;
      for (let i = 0; i < 24; i++) {
        const mesh = new THREE.Mesh(sparkGeo, baseMat.clone());
        const angle = Math.random() * Math.PI * 2;
        const r = 0.25 + Math.random() * 0.95;
        mesh.position.set(Math.cos(angle) * r, 1.35 + Math.random() * 1.4, Math.sin(angle) * r);
        this.effectGroup.add(mesh);
        this.particles.push({
          mesh,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.32, 0.7 + Math.random() * 0.65, (Math.random() - 0.5) * 0.32),
          life: 1.1 + Math.random() * 0.45,
          maxLife: 1.55,
          floorY: -5
        });
      }
    } else if (resource === 'nutrients' || resource === 'fertilizer') {
      // Cute hand-rolled clay nutrient beads falling onto the soil
      const granGeo = new THREE.SphereGeometry(0.065, 10, 10);
      const colors = ['#B37345', '#EBBA59', '#82D164'];
      for (let i = 0; i < 28; i++) {
        const mat = this.makeClayMaterial(colors[i % colors.length], { roughness: 0.85, bumpScale: 0.016 });
        mat.transparent = true;
        const mesh = new THREE.Mesh(granGeo, mat);
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.62;
        mesh.position.set(Math.cos(angle) * r, 2.25 + Math.random() * 0.85, Math.sin(angle) * r);
        mesh.castShadow = true;
        this.effectGroup.add(mesh);
        this.particles.push({
          mesh,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.18, -(1.6 + Math.random() * 0.9), (Math.random() - 0.5) * 0.18),
          life: 1.0 + Math.random() * 0.45,
          maxLife: 1.45,
          floorY: 1.24
        });
      }
    }
  }

  setupPointerOrbit() {
    let dragging = false;
    let lastX = 0;
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      this.userOrbitYaw += dx * 0.008;
      this.userOrbitYaw = Math.max(-1.1, Math.min(1.1, this.userOrbitYaw));
    });
    window.addEventListener('pointerup', () => {
      dragging = false;
    });
  }

  setState(plantState) {
    if (!plantState) return;
    if (typeof plantState.growthStage === 'number') {
      this.targetState.growthStage = plantState.growthStage;
      this.applyGrowthStage(plantState.growthStage, true);
    }
    if (plantState.timeOfDay) {
      this.targetState.timeOfDay = plantState.timeOfDay;
    }
    if (plantState.visualNeed) {
      this.targetState.visualNeed = plantState.visualNeed;
    }
    this.targetState.isOvernight = Boolean(plantState.isOvernight);
  }

  setSpeaking(flag) {
    this.isSpeaking = flag;
  }

  setArMode(enabled) {
    this.arMode = enabled;
    this.backdropGroup.visible = !enabled;
  }

  resize() {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  animate() {
    this._raf = requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const lerpSpeed = Math.min(1, dt * 3.5);

    // 1. Time-of-day sky, sculpted sun, clouds, moon & lighting
    const paletteKey = this.targetState.isOvernight
      ? 'overnight'
      : this.targetState.timeOfDay || 'morning';
    const pal = TIME_PALETTES[paletteKey] || TIME_PALETTES.morning;

    const needsLightDim = this.targetState.visualNeed === 'low_light' && !this.targetState.isOvernight;
    this.dimFactor += ((needsLightDim ? 1 : 0) - this.dimFactor) * lerpSpeed;

    const targetSkyTop = pal.skyTop.clone().lerp(new THREE.Color('#5A687A'), this.dimFactor * 0.58);
    const targetSkyBottom = pal.skyBottom.clone().lerp(new THREE.Color('#8D99A6'), this.dimFactor * 0.58);
    this.skyUniforms.uTopColor.value.lerp(targetSkyTop, lerpSpeed);
    this.skyUniforms.uBottomColor.value.lerp(targetSkyBottom, lerpSpeed);

    this.sunMesh.position.lerp(pal.sunPos, lerpSpeed);
    this.sunMesh.rotation.z = t * 0.16; // gentle spinning clay sun!
    this.sunCoreMat.color.lerp(pal.sunColor, lerpSpeed);
    this.sunMesh.scale.setScalar(1 - this.dimFactor * 0.42);

    this.cloudMat.color.lerp(pal.cloudColor, lerpSpeed);
    this.cloudLeft.position.x = -2.3 + Math.sin(t * 0.25) * 0.35;
    this.cloudRight.position.x = 2.4 + Math.cos(t * 0.22) * 0.35;

    const moonTargetOpacity = pal.showMoon ? 0.96 : 0;
    this.moonMat.opacity += (moonTargetOpacity - this.moonMat.opacity) * lerpSpeed;

    const starTargetOpacity = pal.showStars ? 0.85 : 0;
    this.starMat.opacity += (starTargetOpacity - this.starMat.opacity) * lerpSpeed;

    this.sunLight.position.lerp(pal.lightPos, lerpSpeed);
    this.sunLight.color.lerp(pal.lightColor, lerpSpeed);
    const desiredSunIntensity = pal.lightIntensity * (1 - this.dimFactor * 0.62);
    this.sunLight.intensity += (desiredSunIntensity - this.sunLight.intensity) * lerpSpeed;

    this.hemiLight.color.lerp(pal.hemiSky, lerpSpeed);
    this.hemiLight.groundColor.lerp(pal.hemiGround, lerpSpeed);
    const desiredHemi = pal.hemiIntensity * (1 - this.dimFactor * 0.35);
    this.hemiLight.intensity += (desiredHemi - this.hemiLight.intensity) * lerpSpeed;

    this.rimLight.color.lerp(pal.rimColor, lerpSpeed);
    this.rimLight.intensity += (pal.rimIntensity - this.rimLight.intensity) * lerpSpeed;

    // 2. Plant physiological state interpolation
    const isThirsty = this.targetState.visualNeed === 'thirsty';
    const isLowLight = this.targetState.visualNeed === 'low_light';
    const isLowNutrient = this.targetState.visualNeed === 'low_nutrient';

    this.droopFactor += ((isThirsty ? 1 : 0) - this.droopFactor) * lerpSpeed;
    this.leanAngle += ((isLowLight ? -0.34 : 0) - this.leanAngle) * lerpSpeed;
    this.yellowFactor += ((isLowNutrient ? 1 : 0) - this.yellowFactor) * lerpSpeed;
    this.soilDryFactor += ((isThirsty ? 1 : 0) - this.soilDryFactor) * lerpSpeed;

    this.soilMat.color.copy(this.moistSoilColor).lerp(this.drySoilColor, this.soilDryFactor);

    this.leafPivots.forEach((entry, idx) => {
      const sway = Math.sin(t * 2.0 + idx * 0.7) * (isThirsty ? 0.014 : 0.042);
      entry.holder.rotation.x = entry.baseRotX + this.droopFactor * 0.74 + sway;

      const c = entry.baseColor.clone();
      if (this.droopFactor > 0.01) {
        c.lerp(this.thirstyLeafColor, this.droopFactor * 0.72);
      }
      if (this.yellowFactor > 0.01) {
        const strength = entry.isLower ? 0.95 : 0.72;
        c.lerp(this.yellowLeafColor, this.yellowFactor * strength);
      }
      entry.mat.color.copy(c);
    });

    // 3. Playful clay squash-and-stretch on growth & speaking!
    if (this.growthBounce > 0.001) {
      this.growthBounce = Math.max(0, this.growthBounce - dt * 1.45);
      const wave = Math.sin(this.growthBounce * Math.PI * 2.6) * this.growthBounce * 0.24;
      this.stageContainer.scale.set(1 - wave * 0.45, 1 + wave, 1 - wave * 0.45);
    } else if (this.isSpeaking) {
      const sq = Math.sin(t * 11) * 0.055;
      this.stageContainer.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    } else {
      this.stageContainer.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 8));
    }

    let shakeZ = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      shakeZ = Math.sin(this.shakeTime * 32) * this.shakeTime * 0.25;
    }

    const organicSway = Math.sin(t * 1.3) * 0.028;
    this.plantRoot.rotation.z = this.leanAngle + organicSway + shakeZ;
    this.heroGroup.rotation.y += (this.userOrbitYaw - this.heroGroup.rotation.y) * Math.min(1, dt * 6);

    // Expressive clay mouth curve
    const isHappy = this.targetState.visualNeed === 'healthy';
    const targetMouthScaleY = isHappy ? 1.0 : -0.5;
    this.mouthMesh.scale.y += (targetMouthScaleY - this.mouthMesh.scale.y) * lerpSpeed;

    // Speaking ring pulse
    if (this.isSpeaking) {
      const pulse = (t * 2.2) % 1;
      this.voiceRing.scale.setScalar(1 + pulse * 0.45);
      this.voiceRingMat.opacity = (1 - pulse) * 0.65;
    } else {
      this.voiceRingMat.opacity += (0 - this.voiceRingMat.opacity) * Math.min(1, dt * 8);
    }

    // Sunbeam fade
    if (this.sunbeamLife > 0) {
      this.sunbeamLife = Math.max(0, this.sunbeamLife - dt);
      const alpha = Math.sin(Math.min(1, this.sunbeamLife / 1.9) * Math.PI) * 0.30;
      this.sunbeamMat.opacity = alpha;
    } else {
      this.sunbeamMat.opacity = 0;
    }

    // Floating ambient motes
    this.motes.rotation.y = t * 0.06;
    this.moteMat.opacity = paletteKey === 'evening' || paletteKey === 'overnight' ? 0.72 : 0.35;

    // Update active clay particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.effectGroup.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < p.floorY) {
        p.mesh.position.y = p.floorY;
        p.vel.y = 0;
      }
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._raf) cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    this.clayBump.dispose();
    this.renderer.dispose();
  }
}
