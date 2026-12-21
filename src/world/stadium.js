import * as THREE from 'three';
import {
  createOutfieldTexture,
  createPitchTexture,
  createAdBoardTexture,
  createScoreboardCanvas,
  createSkyMaterial,
  createSightScreenTexture,
  createSunGlowTexture,
  createBoundaryMarkerTexture,
} from './textures.js';

/**
 * Deterministic PRNG for stable stadium layout & crowd variety.
 */
function createRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Build the complete sun-drenched stylized arcade cricket stadium.
 *
 * Returns `{ group, update(dt, elapsed), triggerCrowdCheer(intensity), updateScoreboard(state), reset() }`.
 */
export function createStadium(scene, config) {
  const group = new THREE.Group();
  group.name = 'stadium';
  scene.add(group);

  const rng = createRng(7741);
  const { FIELD, PITCH, COLORS } = config;
  const outfieldRadius = FIELD.boundaryRadius + 3;

  // ---------------------------------------------------------------------------
  // 1. Lighting & golden-hour atmospheric fog
  // ---------------------------------------------------------------------------
  scene.fog = new THREE.Fog(COLORS.fogColor, 82, 235);

  const hemiLight = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 1.05);
  hemiLight.position.set(0, 50, 0);
  group.add(hemiLight);

  // Primary warm golden afternoon key light casting crisp soft shadows on pitch & square
  const sunLight = new THREE.DirectionalLight(COLORS.sunColor, 2.05);
  sunLight.position.set(34, 38, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 120;
  const frustum = 38;
  sunLight.shadow.camera.left = -frustum;
  sunLight.shadow.camera.right = frustum;
  sunLight.shadow.camera.top = frustum;
  sunLight.shadow.camera.bottom = -frustum;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.03;
  group.add(sunLight);

  // Gentle opposite warm golden rim light so characters & stands feel sculpted
  const rimLight = new THREE.DirectionalLight(0xffcf88, 0.58);
  rimLight.position.set(-42, 20, -48);
  group.add(rimLight);

  // ---------------------------------------------------------------------------
  // 2. Sky dome, glowing stylized sun disc & drifting low-poly clouds
  // ---------------------------------------------------------------------------
  // Position sun softly in upper center-right open sky, clear of top-left scorebug & scoreboard
  const visualSunDir = new THREE.Vector3(0.17, 0.30, -0.94).normalize();
  const skyGeo = new THREE.SphereGeometry(220, 32, 20);
  const skyMat = createSkyMaterial(config, visualSunDir);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'skyDome';
  group.add(skyDome);

  // Soft radial-gradient billboard sun glow nestled gently in the open golden sky
  const sunGlowTex = createSunGlowTexture();
  const sunDiscGroup = new THREE.Group();
  const sunPos = visualSunDir.clone().multiplyScalar(175);
  sunDiscGroup.position.copy(sunPos);

  const sunHaloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.56,
    })
  );
  sunHaloSprite.scale.set(58, 58, 1);

  const sunCoreSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.62,
    })
  );
  sunCoreSprite.scale.set(18, 18, 1);

  sunDiscGroup.add(sunHaloSprite, sunCoreSprite);
  group.add(sunDiscGroup);

  // Drifting puffy low-poly cloud clusters
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ec,
    roughness: 0.95,
    metalness: 0.0,
    emissive: 0xffdfad,
    emissiveIntensity: 0.14,
  });
  const cloudPuffGeo = new THREE.IcosahedronGeometry(1, 1);

  for (let i = 0; i < 14; i++) {
    const cluster = new THREE.Group();
    const angle = (i / 14) * Math.PI * 2 + rng() * 0.28;
    const dist = 94 + rng() * 54;
    const height = 39 + rng() * 22;
    const scale = 0.85 + rng() * 0.95;

    const puffs = 4 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      const px = (p - (puffs - 1) / 2) * (3.1 + rng() * 1.1);
      const py = (p === 1 || p === 2 ? 1.0 : 0.1) + rng() * 0.8;
      const pz = (rng() - 0.5) * 2.2;
      const sx = (2.6 + rng() * 1.5) * (p === 0 || p === puffs - 1 ? 0.78 : 1.08);
      const sy = (1.6 + rng() * 0.9);
      const sz = (2.1 + rng() * 1.1);
      puff.position.set(px, py, pz);
      puff.scale.set(sx, sy, sz);
      cluster.add(puff);
    }

    cluster.scale.setScalar(scale);
    cluster.position.set(Math.cos(angle) * dist, height, Math.sin(angle) * dist);
    cluster.rotation.y = -angle + Math.PI / 2;
    group.add(cluster);

    clouds.push({
      mesh: cluster,
      angle,
      dist,
      height,
      speed: 0.008 + rng() * 0.011,
      bobPhase: rng() * Math.PI * 2,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Ground plane, mowed outfield disc & clay pitch strip
  // ---------------------------------------------------------------------------
  // Wide ground skirt around stadium bowl
  const outerGround = new THREE.Mesh(
    new THREE.CircleGeometry(FIELD.groundRadius + 100, 64),
    new THREE.MeshStandardMaterial({
      color: 0x357d3c,
      roughness: 0.96,
      metalness: 0,
    })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Inner concourse earth/asphalt collar outside outfield disc
  const collarRing = new THREE.Mesh(
    new THREE.RingGeometry(outfieldRadius - 0.3, FIELD.groundRadius + 10, 72),
    new THREE.MeshStandardMaterial({
      color: 0x38574a,
      roughness: 0.92,
      metalness: 0.05,
    })
  );
  collarRing.rotation.x = -Math.PI / 2;
  collarRing.position.y = -0.015;
  collarRing.receiveShadow = true;
  group.add(collarRing);

  // Mowed emerald/lime outfield disc
  const outfieldTex = createOutfieldTexture(config);
  const outfieldMesh = new THREE.Mesh(
    new THREE.CircleGeometry(outfieldRadius, 96),
    new THREE.MeshStandardMaterial({
      map: outfieldTex,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  outfieldMesh.rotation.x = -Math.PI / 2;
  outfieldMesh.position.y = 0;
  outfieldMesh.receiveShadow = true;
  outfieldMesh.name = 'outfield';
  group.add(outfieldMesh);

  // Raised warm clay cricket pitch strip
  const pitchTex = createPitchTexture(config);
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.width, PITCH.length),
    new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.006;
  pitchMesh.receiveShadow = true;
  pitchMesh.name = 'pitch';
  group.add(pitchMesh);

  // Faint border shadow strip around pitch edges for crisp depth
  const pitchBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.width + 0.16, PITCH.length + 0.16),
    new THREE.MeshStandardMaterial({
      color: 0x267936,
      roughness: 0.95,
    })
  );
  pitchBorder.rotation.x = -Math.PI / 2;
  pitchBorder.position.y = 0.003;
  pitchBorder.receiveShadow = true;
  group.add(pitchBorder);

  // ---------------------------------------------------------------------------
  // 4. Stylized boundary rope ring (InstancedMesh alternating coral & white)
  // ---------------------------------------------------------------------------
  const ropeCount = 144;
  const ropeRadius = FIELD.boundaryRadius;
  const segLen = (2 * Math.PI * ropeRadius) / ropeCount * 0.94;
  const ropeGeo = new THREE.BoxGeometry(segLen, 0.19, 0.28);
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.05,
    emissive: new THREE.Color(0xffb430),
    emissiveIntensity: 0.0,
  });
  const ropeMesh = new THREE.InstancedMesh(ropeGeo, ropeMat, ropeCount);
  ropeMesh.castShadow = true;
  ropeMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const coralColor = new THREE.Color(COLORS.ropeCoral);
  const whiteColor = new THREE.Color(COLORS.ropeWhite);

  for (let i = 0; i < ropeCount; i++) {
    const a = (i / ropeCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * ropeRadius, 0.095, Math.sin(a) * ropeRadius);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ropeMesh.setMatrixAt(i, dummy.matrix);
    ropeMesh.setColorAt(i, i % 2 === 0 ? coralColor : whiteColor);
  }
  ropeMesh.instanceMatrix.needsUpdate = true;
  if (ropeMesh.instanceColor) ropeMesh.instanceColor.needsUpdate = true;
  group.add(ropeMesh);

  // Subtle crisp boundary distance markers (e.g. "52M") & turf wedges so players feel the SIX target
  const distLabel = `${Math.round(ropeRadius)}M`;
  const markerTex = createBoundaryMarkerTexture(distLabel);
  const markerFaceMat = new THREE.MeshStandardMaterial({
    map: markerTex,
    roughness: 0.42,
    metalness: 0.1,
    emissive: new THREE.Color(0xffc93c),
    emissiveIntensity: 0.08,
  });
  const markerBodyMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumNavy,
    roughness: 0.65,
    metalness: 0.18,
  });
  const wedgeTurfMat = new THREE.MeshStandardMaterial({
    color: COLORS.ropeWhite,
    roughness: 0.72,
    metalness: 0.0,
    emissive: new THREE.Color(0xffc93c),
    emissiveIntensity: 0.0,
  });

  // Place markers around the main hitting arc (skip dead-center behind bowler & batter sight-screens)
  const markerAngles = [
    -Math.PI * 0.62, // straight long-on
    -Math.PI * 0.38, // straight long-off
    -Math.PI * 0.80, // deep mid-wicket
    -Math.PI * 0.20, // deep extra cover
    Math.PI * 0.04,  // deep cover / point
    Math.PI * 0.96,  // square leg
    Math.PI * 0.26,  // third man flank
    Math.PI * 0.74,  // fine leg flank
  ];

  markerAngles.forEach((a) => {
    const mGroup = new THREE.Group();
    const mR = ropeRadius + 0.62;
    mGroup.position.set(Math.cos(a) * mR, 0, Math.sin(a) * mR);
    mGroup.lookAt(0, 0, 0);

    // Compact A-frame backing block angled nicely up toward the pitch
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.86, 0.26), markerBodyMat);
    housing.position.set(0, 0.43, 0);
    housing.rotation.x = -0.26;
    housing.castShadow = true;
    mGroup.add(housing);

    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 0.82), markerFaceMat);
    face.position.set(0, 0.44, 0.145);
    face.rotation.x = -0.26;
    mGroup.add(face);

    group.add(mGroup);

    // Crisp low turf corner wedge right inside the rope aligned with each distance marker
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.025, 0.42), wedgeTurfMat);
    const wR = ropeRadius - 0.72;
    wMesh.position.set(Math.cos(a) * wR, 0.015, Math.sin(a) * wR);
    wMesh.rotation.y = -a + Math.PI / 2;
    wMesh.receiveShadow = true;
    group.add(wMesh);
  });

  // ---------------------------------------------------------------------------
  // 5. Perimeter advertising boards (open gaps behind both sight-screens)
  // ---------------------------------------------------------------------------
  const adRadius = outfieldRadius - 0.1;
  const adHeight = 1.15;
  const adArcGap = 0.28; // clear opening around z = ±56 for sight-screens
  const adTex = createAdBoardTexture(3);

  const adMat = new THREE.MeshStandardMaterial({
    map: adTex,
    roughness: 0.45,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const adBackMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumNavy,
    roughness: 0.78,
  });

  // Two symmetric curved arcs spanning West & East halves (leaving North/South sight-screens open)
  for (const half of [0, Math.PI]) {
    const thetaStart = half + adArcGap;
    const thetaLength = Math.PI - adArcGap * 2;
    const segGeo = new THREE.CylinderGeometry(adRadius, adRadius + 0.18, adHeight, 42, 1, true, thetaStart, thetaLength);
    // Flip horizontal UVs so text reads left-to-right when viewed from inside the stadium
    const uvAttr = segGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;
    const adArc = new THREE.Mesh(segGeo, adMat);
    adArc.position.y = adHeight / 2;
    adArc.receiveShadow = true;
    adArc.castShadow = true;
    group.add(adArc);

    // Top navy lip rail
    const railGeo = new THREE.CylinderGeometry(adRadius - 0.02, adRadius - 0.02, 0.08, 42, 1, true, thetaStart, thetaLength);
    const rail = new THREE.Mesh(railGeo, adBackMat);
    rail.position.y = adHeight + 0.04;
    group.add(rail);
  }

  // ---------------------------------------------------------------------------
  // 6. Crisp white sight-screens behind bowler (z = -56) and batter (z = +56)
  // ---------------------------------------------------------------------------
  const sightTex = createSightScreenTexture();
  const sightMat = new THREE.MeshStandardMaterial({
    map: sightTex,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.0,
    emissive: 0xfffdf6,
    emissiveIntensity: 0.16,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumNavy,
    roughness: 0.55,
    metalness: 0.25,
  });

  function buildSightScreen(zPos, faceDir) {
    const sGroup = new THREE.Group();
    const width = 14.5;
    const height = 5.4;

    // Main bright white screen panel raised slightly on clean steel frame
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.32), sightMat);
    panel.position.y = 0.7 + height / 2;
    panel.castShadow = true;
    panel.receiveShadow = true;
    sGroup.add(panel);

    // Crisp outer frame bars
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.28, 0.44), frameMat);
    topBar.position.y = 0.7 + height + 0.1;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.26, 0.44), frameMat);
    botBar.position.y = 0.65;
    sGroup.add(topBar, botBar);

    for (const sx of [-width / 2 - 0.16, width / 2 + 0.16]) {
      const sidePost = new THREE.Mesh(new THREE.BoxGeometry(0.28, height + 0.9, 0.48), frameMat);
      sidePost.position.set(sx, (height + 0.9) / 2, 0);
      sGroup.add(sidePost);
    }

    // Small wheel skids / A-frame struts behind screen
    for (const sx of [-width * 0.36, 0, width * 0.36]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.2, 0.22), frameMat);
      strut.position.set(sx, 2.0, -faceDir * 0.95);
      strut.rotation.x = faceDir * 0.36;
      sGroup.add(strut);
    }

    // Subtle coral & gold bottom skirt board
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.2, 0.52, 0.36),
      new THREE.MeshStandardMaterial({ color: COLORS.stadiumNavy, roughness: 0.7 })
    );
    skirt.position.y = 0.26;
    sGroup.add(skirt);

    sGroup.position.set(0, 0, zPos);
    return sGroup;
  }

  group.add(buildSightScreen(-56, 1));
  group.add(buildSightScreen(56, -1));

  // ---------------------------------------------------------------------------
  // 7. Large retro-modern stadium scoreboard (behind mid-off / right of bowler end)
  // ---------------------------------------------------------------------------
  const scoreboard = createScoreboardCanvas();
  const sbGroup = new THREE.Group();
  sbGroup.name = 'scoreboard';

  const sbW = 16.5;
  const sbH = 8.4;

  // Support steel legs
  for (const lx of [-5.8, 5.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.2, 0.95), frameMat);
    leg.position.set(lx, 4.1, -0.35);
    leg.castShadow = true;
    sbGroup.add(leg);
  }
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.6, 0.6), frameMat);
  crossBeam.position.set(0, 2.5, -0.35);
  sbGroup.add(crossBeam);

  // Housing bezel box
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(sbW + 1.2, sbH + 1.2, 1.1),
    new THREE.MeshStandardMaterial({ color: COLORS.stadiumNavy, roughness: 0.5, metalness: 0.25 })
  );
  bezel.position.set(0, 6.2 + sbH / 2, 0);
  bezel.castShadow = true;
  sbGroup.add(bezel);

  // Golden crown cap trim
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(sbW + 1.6, 0.55, 1.35),
    new THREE.MeshStandardMaterial({ color: COLORS.stadiumAmber, roughness: 0.4, metalness: 0.3 })
  );
  crown.position.set(0, 6.2 + sbH + 0.72, 0);
  sbGroup.add(crown);

  // Dynamic LED screen face
  const sbScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(sbW, sbH),
    new THREE.MeshBasicMaterial({ map: scoreboard.texture })
  );
  sbScreen.position.set(0, 6.2 + sbH / 2, 0.58);
  sbGroup.add(sbScreen);

  // Position clearly to the right of the bowler sight-screen, angled toward batter/camera
  sbGroup.position.set(22.5, 0, -54.5);
  sbGroup.rotation.y = -0.38;
  group.add(sbGroup);

  // ---------------------------------------------------------------------------
  // 8. Tiered stylized stadium bowl, canopies, pennants & InstancedMesh crowd
  // ---------------------------------------------------------------------------
  const concreteMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumCream,
    roughness: 0.86,
    metalness: 0.02,
  });
  const seatDeckMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumNavy,
    roughness: 0.75,
    metalness: 0.08,
  });
  const roofNavyMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumRoof,
    roughness: 0.58,
    metalness: 0.2,
  });
  const roofTealMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumTeal,
    roughness: 0.56,
    metalness: 0.16,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: COLORS.stadiumAmber,
    roughness: 0.42,
    metalness: 0.28,
  });
  const strutMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    roughness: 0.5,
    metalness: 0.45,
  });

  // Stand definitions: angle in XZ plane (0 = +X, PI/2 = +Z, PI = -X, -PI/2 = -Z)
  const standDefs = [
    // East (Off-side) main pavilion stand
    { centerAngle: 0.0, arc: 0.82, tiers: 3, hasRoof: true, roofMat: roofNavyMat, tierDepth: 2.35, tierRise: 2.0, innerR: 57.5 },
    // West (Leg-side) main grandstand
    { centerAngle: Math.PI, arc: 0.82, tiers: 3, hasRoof: true, roofMat: roofTealMat, tierDepth: 2.35, tierRise: 2.0, innerR: 57.5 },
    // North-West wing (left of bowler sight-screen)
    { centerAngle: -Math.PI * 0.65, arc: 0.42, tiers: 2, hasRoof: false, roofMat: roofNavyMat, tierDepth: 2.2, tierRise: 1.85, innerR: 58.2 },
    // South-East wing (flanking batter camera cleanly off-axis)
    { centerAngle: Math.PI * 0.35, arc: 0.38, tiers: 2, hasRoof: false, roofMat: roofTealMat, tierDepth: 2.1, tierRise: 1.7, innerR: 59.0 },
    // South-West wing (flanking batter camera cleanly off-axis)
    { centerAngle: Math.PI * 0.65, arc: 0.38, tiers: 2, hasRoof: false, roofMat: roofNavyMat, tierDepth: 2.1, tierRise: 1.7, innerR: 59.0 },
  ];

  const crowdData = [];
  const pennants = [];
  const jerseyPalette = [
    COLORS.stadiumAmber,
    COLORS.ropeCoral,
    0x56ccf2,
    0xfdf8ee,
    COLORS.stadiumTeal,
    COLORS.batterPrimary,
    0xff9f1c,
    0x7bed9f,
  ].map((c) => new THREE.Color(c));
  const skinPalette = COLORS.skinTones.map((c) => new THREE.Color(c));
  const pennantColors = [COLORS.ropeCoral, COLORS.stadiumAmber, 0x56ccf2, 0xfdf8ee, COLORS.stadiumTeal];

  function buildStand(def) {
    const segCount = Math.max(4, Math.round(def.arc * 10));
    const stepAngle = def.arc / segCount;
    const startAngle = def.centerAngle - def.arc / 2;

    for (let t = 0; t < def.tiers; t++) {
      const tierInner = def.innerR + t * def.tierDepth;
      const tierMid = tierInner + def.tierDepth * 0.5;
      const tierH = (t + 1) * def.tierRise;
      const tierTopY = tierH;

      for (let s = 0; s < segCount; s++) {
        const aMid = startAngle + (s + 0.5) * stepAngle;
        const blockLen = stepAngle * tierMid * 1.035;

        // Concrete stepped block
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(def.tierDepth, tierH, blockLen),
          concreteMat
        );
        block.position.set(Math.cos(aMid) * tierMid, tierH / 2, Math.sin(aMid) * tierMid);
        block.rotation.y = -aMid;
        block.castShadow = true;
        block.receiveShadow = true;
        group.add(block);

        // Navy seating deck cap
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(def.tierDepth + 0.08, 0.22, blockLen + 0.05),
          seatDeckMat
        );
        cap.position.set(Math.cos(aMid) * tierMid, tierTopY + 0.08, Math.sin(aMid) * tierMid);
        cap.rotation.y = -aMid;
        cap.receiveShadow = true;
        group.add(cap);

        // Front gold/cream fascia stripe on frontmost tier
        if (t === 0) {
          const trim = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.34, blockLen + 0.06),
            def.hasRoof ? goldTrimMat : concreteMat
          );
          trim.position.set(Math.cos(aMid) * (tierInner - 0.08), tierTopY - 0.2, Math.sin(aMid) * (tierInner - 0.08));
          trim.rotation.y = -aMid;
          group.add(trim);
        }

        // Populate stylized crowd seats on this block (2 rows deep per tier)
        const seatsAcross = Math.max(3, Math.floor(blockLen / 0.88));
        for (let r = 0; r < 2; r++) {
          const seatR = tierInner + 0.55 + r * 1.15;
          for (let c = 0; c < seatsAcross; c++) {
            // Leave realistic sparse gaps for natural charm
            if (rng() < 0.14) continue;
            const aOffset = ((c + 0.5) / seatsAcross - 0.5) * stepAngle * 0.9;
            const sa = aMid + aOffset;
            const baseX = Math.cos(sa) * seatR;
            const baseZ = Math.sin(sa) * seatR;
            const baseY = tierTopY + 0.22 + r * 0.32;

            crowdData.push({
              x: baseX,
              y: baseY,
              z: baseZ,
              rotY: -sa + Math.PI / 2,
              phase: rng() * Math.PI * 2,
              waveAngle: sa,
              freq: 1.8 + rng() * 1.6,
              cheerAmp: 0.45 + rng() * 0.55,
              jersey: jerseyPalette[Math.floor(rng() * jerseyPalette.length)],
              skin: skinPalette[Math.floor(rng() * skinPalette.length)],
              scale: 0.88 + rng() * 0.26,
            });
          }
        }
      }
    }

    // Sweeping cantilevered canopy roof + pennant flags for main stands
    if (def.hasRoof) {
      const roofInner = def.innerR - 0.6;
      const roofOuter = def.innerR + def.tiers * def.tierDepth + 1.4;
      const roofMid = (roofInner + roofOuter) / 2;
      const roofWidth = roofOuter - roofInner;
      const roofBaseY = def.tiers * def.tierRise + 3.45;

      for (let s = 0; s < segCount; s++) {
        const aMid = startAngle + (s + 0.5) * stepAngle;
        const rLen = stepAngle * roofMid * 1.045;

        const roofPanel = new THREE.Mesh(
          new THREE.BoxGeometry(roofWidth, 0.36, rLen),
          def.roofMat
        );
        roofPanel.position.set(Math.cos(aMid) * roofMid, roofBaseY, Math.sin(aMid) * roofMid);
        roofPanel.rotation.order = 'YXZ';
        roofPanel.rotation.y = -aMid;
        roofPanel.rotation.z = -0.09; // sweep front edge gracefully upward toward field
        roofPanel.castShadow = true;
        group.add(roofPanel);

        // Crisp front gold edge fascia
        const edgeY = roofBaseY + Math.sin(0.09) * (roofWidth / 2);
        const fascia = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.5, rLen + 0.05),
          goldTrimMat
        );
        fascia.position.set(Math.cos(aMid) * (roofInner + 0.12), edgeY, Math.sin(aMid) * (roofInner + 0.12));
        fascia.rotation.y = -aMid;
        group.add(fascia);

        // Steel back support struts at every other segment
        if (s % 2 === 0 || s === segCount - 1) {
          const postR = roofOuter - 1.3;
          const postH = 3.9;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, postH, 8), strutMat);
          post.position.set(
            Math.cos(aMid) * postR,
            def.tiers * def.tierRise + postH / 2 - 0.1,
            Math.sin(aMid) * postR
          );
          group.add(post);
        }

        // Fluttering pennant flags along the roofline
        if (s % 2 === 1) {
          const poleR = roofInner + 0.6;
          const poleY = edgeY + 0.3;
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.3, 6), strutMat);
          pole.position.set(Math.cos(aMid) * poleR, poleY + 1.15, Math.sin(aMid) * poleR);
          group.add(pole);

          const flagColor = pennantColors[(s + Math.round(def.centerAngle * 3) + 10) % pennantColors.length];
          const flagShape = new THREE.Shape();
          flagShape.moveTo(0, 0.42);
          flagShape.lineTo(1.55, 0);
          flagShape.lineTo(0, -0.42);
          flagShape.closePath();
          const flagGeo = new THREE.ShapeGeometry(flagShape);
          const flagMesh = new THREE.Mesh(
            flagGeo,
            new THREE.MeshStandardMaterial({
              color: flagColor,
              roughness: 0.65,
              side: THREE.DoubleSide,
            })
          );
          flagMesh.position.set(Math.cos(aMid) * poleR, poleY + 1.9, Math.sin(aMid) * poleR);
          flagMesh.rotation.y = -aMid + 0.4;
          group.add(flagMesh);

          pennants.push({
            mesh: flagMesh,
            baseRotY: flagMesh.rotation.y,
            phase: rng() * Math.PI * 2,
          });
        }
      }
    }
  }

  standDefs.forEach(buildStand);

  // Build InstancedMesh crowd (bodies + heads)
  const crowdCount = crowdData.length;
  const bodyGeo = new THREE.CylinderGeometry(0.21, 0.25, 0.62, 7);
  bodyGeo.translate(0, 0.31, 0);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
  });
  const crowdBodies = new THREE.InstancedMesh(bodyGeo, bodyMat, crowdCount);

  const headGeo = new THREE.SphereGeometry(0.175, 7, 6);
  headGeo.translate(0, 0.77, 0);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.75,
    metalness: 0.0,
  });
  const crowdHeads = new THREE.InstancedMesh(headGeo, headMat, crowdCount);

  for (let i = 0; i < crowdCount; i++) {
    const c = crowdData[i];
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(0, c.rotY, 0);
    dummy.scale.setScalar(c.scale);
    dummy.updateMatrix();
    crowdBodies.setMatrixAt(i, dummy.matrix);
    crowdHeads.setMatrixAt(i, dummy.matrix);
    crowdBodies.setColorAt(i, c.jersey);
    crowdHeads.setColorAt(i, c.skin);
  }
  crowdBodies.instanceMatrix.needsUpdate = true;
  crowdHeads.instanceMatrix.needsUpdate = true;
  if (crowdBodies.instanceColor) crowdBodies.instanceColor.needsUpdate = true;
  if (crowdHeads.instanceColor) crowdHeads.instanceColor.needsUpdate = true;
  group.add(crowdBodies, crowdHeads);

  // ---------------------------------------------------------------------------
  // 9. Four iconic angled floodlight towers at the diagonal corners
  // ---------------------------------------------------------------------------
  const lampPanelMat = new THREE.MeshBasicMaterial({ color: 0xfff6d6 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5a4f });
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0ec,
    roughness: 0.45,
    metalness: 0.5,
  });

  const towerAngles = [
    Math.PI * 0.23,
    Math.PI * 0.77,
    -Math.PI * 0.23,
    -Math.PI * 0.77,
  ];
  const towerR = 67;

  towerAngles.forEach((a) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(Math.cos(a) * towerR, 0, Math.sin(a) * towerR);
    // Point local +Z toward stadium center
    tGroup.lookAt(0, 0, 0);

    // Concrete footing plinth
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.2, 2.4, 8), concreteMat);
    base.position.y = 1.2;
    base.castShadow = true;
    tGroup.add(base);

    // Tapered angled mast leaning slightly inward toward the oval
    const mastH = 26;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, mastH, 8), towerMat);
    mast.position.set(0, mastH / 2 + 1.0, 2.0);
    mast.rotation.x = 0.14;
    mast.castShadow = true;
    tGroup.add(mast);

    // Navy collar accent bands
    for (const hFrac of [0.35, 0.68]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.5, 8), frameMat);
      band.position.set(0, mastH * hFrac + 1.0, 2.0 + (hFrac - 0.5) * mastH * 0.14);
      band.rotation.x = 0.14;
      tGroup.add(band);
    }

    // Floodlight bank head angled down toward the pitch
    const headPivot = new THREE.Group();
    headPivot.position.set(0, mastH + 0.8, 3.85);
    headPivot.rotation.x = 0.42;

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 0.85), frameMat);
    headPivot.add(headBox);

    // 4 x 2 glowing warm-white LED bank grid
    for (let gx = 0; gx < 4; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.32), lampPanelMat);
        panel.position.set(-2.4 + gx * 1.6, -0.78 + gy * 1.56, 0.46);
        headPivot.add(panel);
      }
    }

    // Tiny red aviation warning beacon atop light head
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), beaconMat);
    beacon.position.set(0, 2.15, 0);
    headPivot.add(beacon);

    tGroup.add(headPivot);
    group.add(tGroup);
  });

  // ---------------------------------------------------------------------------
  // 10. Stylized trees peeking through gaps between stands & outer perimeter
  // ---------------------------------------------------------------------------
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.9 });
  const leafColors = [0x2e8b3e, 0x3ea84f, 0x5ab84e, 0x2a7636];
  const leafMats = leafColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })
  );
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);

  function addTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);

    const trunkH = 3.2 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.42 * scale, trunkH, 7), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    tree.add(trunk);

    const matMain = leafMats[Math.floor(rng() * leafMats.length)];
    const matAccent = leafMats[Math.floor(rng() * leafMats.length)];

    const c1 = new THREE.Mesh(crownGeo, matMain);
    c1.position.set(0, trunkH + 1.45 * scale, 0);
    c1.scale.set(2.4 * scale, 2.15 * scale, 2.4 * scale);
    c1.castShadow = true;

    const c2 = new THREE.Mesh(crownGeo, matAccent);
    c2.position.set(1.15 * scale, trunkH + 0.7 * scale, 0.7 * scale);
    c2.scale.set(1.6 * scale, 1.45 * scale, 1.6 * scale);

    const c3 = new THREE.Mesh(crownGeo, matAccent);
    c3.position.set(-1.1 * scale, trunkH + 0.95 * scale, -0.5 * scale);
    c3.scale.set(1.5 * scale, 1.35 * scale, 1.5 * scale);

    tree.add(c1, c2, c3);
    group.add(tree);
  }

  // Place clusters cleanly around open gaps (skip straight behind camera z > 50, |x| < 18)
  const treeSpots = [
    // Behind bowler sight-screen flanks (left/right vista!)
    [-12.5, -60.5, 1.35], [-17.5, -62.5, 1.15], [10.5, -60.0, 1.25], [33.5, -52.0, 1.4],
    [37.0, -49.5, 1.1], [-39.0, -47.5, 1.3], [-42.5, -43.5, 1.15], [-47.5, -36.5, 1.35],
    [45.5, -38.5, 1.35], [49.0, -33.0, 1.1],
    // Outer ring framing east/west gaps
    [-56.0, 29.5, 1.4], [-59.0, 35.0, 1.15], [56.0, 29.5, 1.45], [58.5, 34.5, 1.1],
    [-43.0, 48.0, 1.25], [43.0, 48.0, 1.2],
  ];
  treeSpots.forEach(([tx, tz, ts]) => addTree(tx, tz, ts));

  // Extra distant warm trees around the horizon rim
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.12;
    // Keep camera corridor clear
    if (Math.sin(a) > 0.85 && Math.abs(Math.cos(a)) < 0.35) continue;
    const r = 74 + rng() * 14;
    addTree(Math.cos(a) * r, Math.sin(a) * r, 1.35 + rng() * 0.75);
  }

  // ---------------------------------------------------------------------------
  // 11. Animation state & public API
  // ---------------------------------------------------------------------------
  let cheerEnergy = 0;
  let ropePulseEnergy = 0;
  let lastScoreboardSignature = '';

  function triggerCrowdCheer(intensity = 1.0) {
    cheerEnergy = Math.min(2.4, Math.max(cheerEnergy, intensity));
    if (intensity >= 0.8) {
      ropePulseEnergy = Math.min(2.2, Math.max(ropePulseEnergy, intensity));
    }
  }

  function updateScoreboard(state) {
    if (!state) {
      scoreboard.draw(null);
      return;
    }
    const overSig = Array.isArray(state.currentOverHistory)
      ? state.currentOverHistory.map((e) => (typeof e === 'object' && e ? (e.label ?? e.runs ?? '0') : e)).join(',')
      : '';
    const sig = `${state.score}|${state.wickets}|${state.ballsBowled}|${state.totalBalls}|${state.target}|${state.mode}|${overSig}`;
    if (sig === lastScoreboardSignature) return;
    lastScoreboardSignature = sig;
    scoreboard.draw(state);
  }

  function update(dt, elapsed = 0) {
    // Decay crowd cheer & boundary rope pulse energy smoothly
    if (cheerEnergy > 0.001) {
      cheerEnergy = Math.max(0, cheerEnergy - dt * 0.65);
    }
    if (ropePulseEnergy > 0.001) {
      ropePulseEnergy = Math.max(0, ropePulseEnergy - dt * 0.85);
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 14.0);
      const glow = ropePulseEnergy * (0.45 + 0.55 * pulse);
      ropeMat.emissiveIntensity = Math.min(1.15, glow * 0.85);
      markerFaceMat.emissiveIntensity = 0.08 + Math.min(0.65, glow * 0.42);
      wedgeTurfMat.emissiveIntensity = Math.min(0.7, glow * 0.48);
      ropeMesh.scale.y = 1.0 + Math.min(0.28, glow * 0.18);
    } else if (ropeMat.emissiveIntensity !== 0) {
      ropeMat.emissiveIntensity = 0;
      markerFaceMat.emissiveIntensity = 0.08;
      wedgeTurfMat.emissiveIntensity = 0;
      ropeMesh.scale.y = 1.0;
    }

    // Drift puffy clouds slowly around the sky
    for (let i = 0; i < clouds.length; i++) {
      const cl = clouds[i];
      cl.angle += cl.speed * dt;
      cl.mesh.position.set(
        Math.cos(cl.angle) * cl.dist,
        cl.height + Math.sin(elapsed * 0.35 + cl.bobPhase) * 0.45,
        Math.sin(cl.angle) * cl.dist
      );
      cl.mesh.rotation.y = -cl.angle + Math.PI / 2;
    }

    // Flutter roof pennant flags (faster during cheers!)
    const windBoost = 1 + cheerEnergy * 1.4;
    for (let i = 0; i < pennants.length; i++) {
      const f = pennants[i];
      f.mesh.rotation.y = f.baseRotY + Math.sin(elapsed * 3.8 * windBoost + f.phase) * 0.28;
    }

    // Animate crowd: gentle idle bob + Mexican wave + wild jumping cheer!
    const jumpFactor = cheerEnergy;
    for (let i = 0; i < crowdCount; i++) {
      const c = crowdData[i];
      const idleBob = Math.sin(elapsed * c.freq + c.phase) * 0.045;
      const cheerBounce = jumpFactor > 0.01
        ? Math.abs(Math.sin(elapsed * (7.5 + c.freq) + c.phase + c.waveAngle * 2.0)) * 0.44 * jumpFactor * c.cheerAmp
        : 0;
      const sway = jumpFactor > 0.01
        ? Math.sin(elapsed * 9.0 + c.phase) * 0.14 * jumpFactor
        : Math.sin(elapsed * 1.2 + c.phase) * 0.025;

      dummy.position.set(c.x, c.y + idleBob + cheerBounce, c.z);
      dummy.rotation.set(0, c.rotY, sway);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      crowdBodies.setMatrixAt(i, dummy.matrix);
      crowdHeads.setMatrixAt(i, dummy.matrix);
    }
    crowdBodies.instanceMatrix.needsUpdate = true;
    crowdHeads.instanceMatrix.needsUpdate = true;
  }

  function reset() {
    cheerEnergy = 0;
    ropePulseEnergy = 0;
    ropeMat.emissiveIntensity = 0;
    markerFaceMat.emissiveIntensity = 0.08;
    wedgeTurfMat.emissiveIntensity = 0;
    ropeMesh.scale.y = 1.0;
    lastScoreboardSignature = '';
    scoreboard.draw(null);
  }

  return {
    group,
    update,
    triggerCrowdCheer,
    updateScoreboard,
    reset,
  };
}
