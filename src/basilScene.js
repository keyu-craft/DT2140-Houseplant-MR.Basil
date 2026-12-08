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
 * Builds a plump, volumetric 3D hand-pinched clay basil leaf (closed pillow mesh, NOT paper-thin!)
 * Features rounded thick rim, gentle sweet-basil cupped top, and a soft sculpted center crease.
 */
function createClayBasilLeafGeometry() {
  const geo = new THREE.BufferGeometry();
  const segU = 14; // around circumference (closed ring: top + bottom)
  const segV = 12; // base -> tip
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base, 1 = rounded tip
    // Plump teardrop silhouette with rounded chubby tip
    const widthEnv = Math.sin(Math.pow(v, 0.68) * Math.PI);
    const halfWidth = widthEnv * 0.54;
    // Plump clay thickness envelope (thickest in middle, soft rounded edges)
    const thickness = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.145;
    const zPos = v * 1.02;
    // Gentle organic downward arch along the leaf
    const spineY = Math.sin(v * Math.PI) * 0.11 - v * v * 0.05;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2; // 0..2PI wraps cross-section cleanly
      const cosT = Math.cos(theta); // -1..1 across leaf width
      const sinT = Math.sin(theta); // +1 top surface, -1 bottom surface

      const x = cosT * halfWidth;

      // Soft cupped sweet-basil cross-section + tiny hand-pressed center vein crease on top
      const edgeCurve = -cosT * cosT * 0.085 * widthEnv;
      const centerCrease =
        sinT > 0 ? -Math.exp(-cosT * cosT * 10) * 0.032 * widthEnv * sinT : 0;

      // Smooth pillow bulge (slightly flatter bottom, fuller puffier top)
      const puff = sinT >= 0 ? Math.pow(sinT, 0.8) * thickness : -Math.pow(-sinT, 0.85) * thickness * 0.82;
      const y = spineY + edgeCurve + puff + centerCrease;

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
    this.petioleGeo = new THREE.CapsuleGeometry(0.026, 0.11, 6, 10);

    // Soft pastel-vibrant polymer clay greens
    this.healthyLeafColor = new THREE.Color('#47AD58');
    this.youngLeafColor = new THREE.Color('#74C968');
    this.thirstyLeafColor = new THREE.Color('#6F875B');
    this.yellowLeafColor = new THREE.Color('#E3CF5B');

    this.stemMat = this.makeClayMaterial('#5EB052', { roughness: 0.84, bumpScale: 0.016, sheen: 0.24 });
    this.flowerBudMat = this.makeClayMaterial('#FFF7E4', { roughness: 0.85, bumpScale: 0.012, sheen: 0.3 });
    this.flowerCenterMat = this.makeClayMaterial('#F5CE62', { roughness: 0.82, bumpScale: 0.012 });

    this.leafPivots = [];
    this.stageContainer = new THREE.Group();
    this.plantRoot.add(this.stageContainer);
  }

  /**
   * Procedurally sculpts chubby clay Mr. Basil for stage 0..4
   */
  applyGrowthStage(stage, animateBounce = true) {
    if (this.currentStage === stage) return;
    this.currentStage = stage;
    if (animateBounce) this.growthBounce = 1.0;

    while (this.stageContainer.children.length > 0) {
      this.stageContainer.remove(this.stageContainer.children[0]);
    }
    this.leafPivots = [];

    // Builds an organic gently curved hand-rolled clay stem + cute rounded tip/joint bulb
    const addClayStem = (parent, height, radius, pos, rotZ = 0, rotX = 0, curveBend = 0.04) => {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.set(rotX, 0, rotZ);

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(curveBend, height * 0.52, curveBend * 0.5),
        new THREE.Vector3(0, height, 0)
      ]);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 12, radius, 12, false),
        this.stemMat
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);

      // Soft rounded clay end-cap dome
      const cap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.98, 12, 12), this.stemMat);
      cap.position.y = height;
      g.add(cap);

      // Plump clay joint collar at base
      const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.18, 12, 12), this.stemMat);
      g.add(joint);

      parent.add(g);
      return g;
    };

    const addClayLeafPair = (parent, y, scale, yawOffset, tiltX, isLower = false, isYoung = false) => {
      for (let side = 0; side < 2; side++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, y, 0);
        pivot.rotation.y = yawOffset + side * Math.PI;

        const baseColor = isYoung ? this.youngLeafColor.clone() : this.healthyLeafColor.clone();
        const mat = this.makeClayMaterial('#47AD58', { roughness: 0.82, bumpScale: 0.015, sheen: 0.28 });
        mat.color.copy(baseColor);

        const leafHolder = new THREE.Group();
        leafHolder.rotation.x = tiltX;

        // Cute tiny clay petiole connecting leaf to stem
        const petiole = new THREE.Mesh(this.petioleGeo, this.stemMat);
        petiole.rotation.x = Math.PI / 2;
        petiole.position.set(0, 0, 0.06);
        petiole.scale.setScalar(Math.max(0.65, scale));
        leafHolder.add(petiole);

        const leafMesh = new THREE.Mesh(this.leafGeometry, mat);
        leafMesh.position.set(0, 0, 0.08 * Math.max(0.7, scale));
        leafMesh.scale.set(scale * 1.04, scale * 1.12, scale * 1.02);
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

    if (stage === 0) {
      // Day 1: Cute Plump Clay Seedling
      const main = addClayStem(this.stageContainer, 0.44, 0.048, new THREE.Vector3(0, 0, 0), 0, 0, 0.03);
      addClayLeafPair(main, 0.40, 0.44, 0.35, -0.22, true, true);
    } else if (stage === 1) {
      // Day 2: Sprouting Clay Basil (2 opposite decussate pairs)
      const main = addClayStem(this.stageContainer, 0.88, 0.058, new THREE.Vector3(0, 0, 0), 0, 0, 0.04);
      addClayLeafPair(main, 0.42, 0.62, 0.2, -0.15, true, false);
      addClayLeafPair(main, 0.80, 0.52, Math.PI / 2 + 0.2, -0.32, false, true);
    } else if (stage === 2) {
      // Day 3: Young Leafy Clay Basil (main + 2 plump branches)
      const main = addClayStem(this.stageContainer, 1.26, 0.066, new THREE.Vector3(0, 0, 0), 0, 0, 0.04);
      addClayLeafPair(main, 0.38, 0.68, 0.1, -0.1, true, false);
      addClayLeafPair(main, 0.78, 0.64, Math.PI / 2 + 0.1, -0.2, false, false);
      addClayLeafPair(main, 1.16, 0.50, 0.15, -0.35, false, true);

      const brL = addClayStem(main, 0.52, 0.042, new THREE.Vector3(0, 0.44, 0), 0.54, 0.14, 0.03);
      addClayLeafPair(brL, 0.44, 0.50, 0.5, -0.22, true, false);

      const brR = addClayStem(main, 0.52, 0.042, new THREE.Vector3(0, 0.50, 0), -0.54, -0.12, -0.03);
      addClayLeafPair(brR, 0.44, 0.50, 0.9, -0.22, true, false);
    } else if (stage === 3) {
      // Day 4: Bushy Clay Basil Canopy
      const main = addClayStem(this.stageContainer, 1.54, 0.074, new THREE.Vector3(0, 0, 0), 0, 0, 0.04);
      addClayLeafPair(main, 0.36, 0.76, 0.1, -0.08, true, false);
      addClayLeafPair(main, 0.78, 0.72, Math.PI / 2 + 0.1, -0.18, true, false);
      addClayLeafPair(main, 1.18, 0.64, 0.2, -0.26, false, false);
      addClayLeafPair(main, 1.48, 0.48, Math.PI / 2 + 0.25, -0.38, false, true);

      const branches = [
        { y: 0.38, h: 0.72, rz: 0.56, rx: 0.18, yaw: 0.4 },
        { y: 0.42, h: 0.74, rz: -0.56, rx: -0.16, yaw: 1.1 },
        { y: 0.66, h: 0.62, rz: 0.18, rx: 0.52, yaw: 2.0 },
        { y: 0.72, h: 0.62, rz: -0.18, rx: -0.52, yaw: 0.7 }
      ];
      branches.forEach((b, idx) => {
        const br = addClayStem(main, b.h, 0.046, new THREE.Vector3(0, b.y, 0), b.rz, b.rx, 0.03);
        addClayLeafPair(br, b.h * 0.52, 0.56, b.yaw, -0.18, idx < 2, false);
        addClayLeafPair(br, b.h * 0.9, 0.48, b.yaw + Math.PI / 2, -0.30, false, true);
      });
    } else {
      // Day 5: Mature Harvest-Ready Clay Basil + Chubby Clay Flower Crown
      const main = addClayStem(this.stageContainer, 1.78, 0.082, new THREE.Vector3(0, 0, 0), 0, 0, 0.04);
      addClayLeafPair(main, 0.36, 0.80, 0.15, -0.06, true, false);
      addClayLeafPair(main, 0.78, 0.78, Math.PI / 2 + 0.15, -0.14, true, false);
      addClayLeafPair(main, 1.20, 0.70, 0.25, -0.22, false, false);
      addClayLeafPair(main, 1.54, 0.56, Math.PI / 2 + 0.25, -0.32, false, true);

      const branches = [
        { y: 0.38, h: 0.84, rz: 0.58, rx: 0.2, yaw: 0.3 },
        { y: 0.42, h: 0.86, rz: -0.58, rx: -0.18, yaw: 1.1 },
        { y: 0.68, h: 0.74, rz: 0.2, rx: 0.56, yaw: 1.9 },
        { y: 0.72, h: 0.74, rz: -0.2, rx: -0.56, yaw: 0.8 }
      ];
      branches.forEach((b, idx) => {
        const br = addClayStem(main, b.h, 0.05, new THREE.Vector3(0, b.y, 0), b.rz, b.rx, 0.03);
        addClayLeafPair(br, b.h * 0.48, 0.60, b.yaw, -0.16, idx < 2, false);
        addClayLeafPair(br, b.h * 0.88, 0.50, b.yaw + Math.PI / 2, -0.28, false, true);
      });

      // Chubby sculpted clay basil blossom cluster at the crown
      const flowerGroup = new THREE.Group();
      flowerGroup.position.set(0, 1.82, 0);
      for (let tier = 0; tier < 2; tier++) {
        for (let i = 0; i < 5; i++) {
          const angle = (i / 5) * Math.PI * 2 + tier * 0.5;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.088 - tier * 0.014, 14, 14), this.flowerBudMat);
          petal.scale.set(0.85, 1.18, 0.85);
          petal.position.set(
            Math.cos(angle) * (0.11 - tier * 0.025),
            tier * 0.13,
            Math.sin(angle) * (0.11 - tier * 0.025)
          );
          petal.castShadow = true;
          flowerGroup.add(petal);
        }
      }
      const pollenBall = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), this.flowerCenterMat);
      pollenBall.position.y = 0.22;
      flowerGroup.add(pollenBall);
      main.add(flowerGroup);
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
    } else if (resource === 'sunlight') {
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
    } else if (resource === 'fertilizer') {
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
