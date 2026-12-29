import * as THREE from 'three';
import {
  createOutfieldPBRTextures,
  createPitchPBRTextures,
  createConcretePBRTextures,
  createAdBoardTexture,
  createScoreboardCanvas,
  createSkyMaterial,
  createSightScreenTexture,
  createSunGlowTexture,
  createBoundaryMarkerTexture,
  createFloodlightGlowTexture,
  createSoftParticleTexture,
  createCrowdTierTexture,
  createRibbonLEDTexture,
  createCameraFlashTexture,
  createPitchScuffTexture,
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
 * Build the complete golden-hour hyper-realistic cricket stadium.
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
  // 1. Lighting & golden-hour atmospheric haze (aerial perspective)
  // ---------------------------------------------------------------------------
  scene.fog = new THREE.FogExp2(COLORS.fogColor, 0.0026);

  const hemiLight = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 0.72);
  hemiLight.position.set(0, 50, 0);
  group.add(hemiLight);

  // Primary warm golden afternoon key light casting razor-sharp soft shadows
  const sunLight = new THREE.DirectionalLight(COLORS.sunColor, 2.55);
  sunLight.position.set(34, 34, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(4096, 4096);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 130;
  const frustum = 40;
  sunLight.shadow.camera.left = -frustum;
  sunLight.shadow.camera.right = frustum;
  sunLight.shadow.camera.top = frustum;
  sunLight.shadow.camera.bottom = -frustum;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.024;
  group.add(sunLight);

  // Cool sky fill / opposite warm rim so players & architecture feel deeply sculpted
  const rimLight = new THREE.DirectionalLight(0xffcb80, 0.72);
  rimLight.position.set(-44, 18, -50);
  group.add(rimLight);

  // ---------------------------------------------------------------------------
  // 2. Sky dome with atmospheric scattering & volumetric FBM cloud shader
  // ---------------------------------------------------------------------------
  const visualSunDir = new THREE.Vector3(0.17, 0.30, -0.94).normalize();
  const skyGeo = new THREE.SphereGeometry(240, 48, 32);
  const skyMat = createSkyMaterial(config, visualSunDir);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'skyDome';
  group.add(skyDome);

  // Subtle atmospheric sun halo sprite blended cleanly over the solar disc
  const sunGlowTex = createSunGlowTexture();
  const sunDiscGroup = new THREE.Group();
  const sunPos = visualSunDir.clone().multiplyScalar(190);
  sunDiscGroup.position.copy(sunPos);

  const sunHaloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.48,
    })
  );
  sunHaloSprite.scale.set(66, 66, 1);

  const sunCoreSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.55,
    })
  );
  sunCoreSprite.scale.set(16, 16, 1);

  sunDiscGroup.add(sunHaloSprite, sunCoreSprite);
  group.add(sunDiscGroup);

  // Keep empty clouds array for update loop compatibility (clouds now rendered volumetrically in shader)
  const clouds = [];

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

  // Mowed emerald outfield disc with PBR bump & directional nap roughness
  const outfieldPBR = createOutfieldPBRTextures(config);
  const outfieldMesh = new THREE.Mesh(
    new THREE.CircleGeometry(outfieldRadius, 128),
    new THREE.MeshStandardMaterial({
      map: outfieldPBR.map,
      bumpMap: outfieldPBR.bumpMap,
      bumpScale: 0.035,
      roughnessMap: outfieldPBR.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  outfieldMesh.rotation.x = -Math.PI / 2;
  outfieldMesh.position.y = 0;
  outfieldMesh.receiveShadow = true;
  outfieldMesh.name = 'outfield';
  group.add(outfieldMesh);

  // Raised compacted clay cricket pitch strip with PBR soil grain & hairline cracks
  const pitchPBR = createPitchPBRTextures(config);
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.width, PITCH.length),
    new THREE.MeshStandardMaterial({
      map: pitchPBR.map,
      bumpMap: pitchPBR.bumpMap,
      bumpScale: 0.026,
      roughnessMap: pitchPBR.roughnessMap,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.006;
  pitchMesh.receiveShadow = true;
  pitchMesh.name = 'pitch';
  group.add(pitchMesh);

  // Subtle natural turf verge blending around pitch edges
  const pitchBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.width + 0.08, PITCH.length + 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x2a5c26,
      roughness: 0.96,
      transparent: true,
      opacity: 0.55,
    })
  );
  pitchBorder.rotation.x = -Math.PI / 2;
  pitchBorder.position.y = 0.003;
  pitchBorder.receiveShadow = true;
  group.add(pitchBorder);

  // ---------------------------------------------------------------------------
  // 4. Realistic broadcast padded boundary cushions (rounded Toblerone pillows)
  // ---------------------------------------------------------------------------
  const ropeCount = 144;
  const ropeRadius = FIELD.boundaryRadius;
  const segLen = (2 * Math.PI * ropeRadius) / ropeCount * 0.96;
  // Triangular/trapezoidal padded cushion extruded along local X
  const ropeGeo = new THREE.CylinderGeometry(0.16, 0.22, segLen, 6, 1);
  ropeGeo.rotateZ(Math.PI / 2);
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.04,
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
  // 4b. Competitive 2X Bonus Zone Arc on the Boundary (skill-aim dopamine target)
  // ---------------------------------------------------------------------------
  const bonusZoneGroup = new THREE.Group();
  bonusZoneGroup.name = 'bonusZone';
  const bonusHalfArc = config.BONUS_ZONE?.halfWidthRad ?? 0.28;
  const bonusArcSpan = bonusHalfArc * 2;

  // Glowing golden turf sector strip inside the boundary rope (centered along -Z)
  const bonusTurfGeo = new THREE.RingGeometry(
    ropeRadius - 5.2,
    ropeRadius - 0.15,
    28,
    1,
    Math.PI * 0.5 - bonusHalfArc,
    bonusArcSpan
  );
  bonusTurfGeo.rotateX(-Math.PI / 2);
  const bonusTurfMat = new THREE.MeshBasicMaterial({
    color: 0xffd43b,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const bonusTurfMesh = new THREE.Mesh(bonusTurfGeo, bonusTurfMat);
  bonusTurfMesh.position.y = 0.032;
  bonusTurfMesh.renderOrder = 3;
  bonusZoneGroup.add(bonusTurfMesh);

  // Raised holographic vertical energy wall right along the boundary cushion
  const bonusWallGeo = new THREE.CylinderGeometry(
    ropeRadius + 0.05,
    ropeRadius + 0.05,
    2.4,
    28,
    1,
    true,
    Math.PI - bonusHalfArc,
    bonusArcSpan
  );
  const bonusWallMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uColorA: { value: new THREE.Color(0xffb703) },
      uColorB: { value: new THREE.Color(0xfff3a8) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlash;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float vertFade = pow(max(0.0001, 1.0 - vUv.y), 1.65);
        float scan = 0.72 + 0.28 * sin(vUv.x * 24.0 - uTime * 5.0);
        float chev = 0.85 + 0.15 * sin(vUv.y * 14.0 - uTime * 8.0);
        vec3 col = mix(uColorA, uColorB, (1.0 - vUv.y) * 0.65 + uFlash * 0.5);
        float alpha = edgeFade * vertFade * scan * chev * (0.58 + uFlash * 0.42);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.25 + uFlash * 1.1), alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const bonusWallMesh = new THREE.Mesh(bonusWallGeo, bonusWallMat);
  bonusWallMesh.position.y = 1.25;
  bonusWallMesh.renderOrder = 5;
  bonusZoneGroup.add(bonusWallMesh);

  // Two luminous beacon pillars marking the left & right edges of the 2X zone
  const bonusBeaconGeo = new THREE.CylinderGeometry(0.16, 0.24, 3.1, 10);
  const bonusBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const ang = side * bonusHalfArc;
    const bonusBeacon = new THREE.Mesh(bonusBeaconGeo, bonusBeaconMat);
    bonusBeacon.position.set(Math.sin(ang) * ropeRadius, 1.55, -Math.cos(ang) * ropeRadius);
    bonusZoneGroup.add(bonusBeacon);
  }

  bonusZoneGroup.visible = false;
  group.add(bonusZoneGroup);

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
  // ---------------------------------------------------------------------------
  // 8b. Monumental 360° Enclosed Multi-Tier International Stadium Bowl
  // ---------------------------------------------------------------------------
  const crowdLowerTex = createCrowdTierTexture(18);
  const crowdUpperTex = createCrowdTierTexture(22);
  const ribbonTex = createRibbonLEDTexture(14);

  const lowerCrowdMat = new THREE.MeshStandardMaterial({
    map: crowdLowerTex,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const upperCrowdMat = new THREE.MeshStandardMaterial({
    map: crowdUpperTex,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: ribbonTex,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.1,
    side: THREE.BackSide,
  });
  const glassBoxMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1c2e,
    roughness: 0.12,
    metalness: 0.65,
    clearcoat: 0.9,
    side: THREE.BackSide,
  });
  const bowlShellMat = new THREE.MeshStandardMaterial({
    color: 0x16202e,
    roughness: 0.85,
    metalness: 0.15,
    side: THREE.FrontSide,
  });

  // Lower seating bowl (sloped 360° ring rising from r=57.5m, y=1.1m to r=64.5m, y=8.4m)
  const lowerBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(64.5, 57.5, 7.6, 72, 1, true),
    lowerCrowdMat
  );
  lowerBowl.position.y = 4.9;
  group.add(lowerBowl);

  // Exterior lower concrete fascia skirt
  const lowerOuterWall = new THREE.Mesh(
    new THREE.CylinderGeometry(65.0, 65.0, 9.2, 72, 1, true),
    bowlShellMat
  );
  lowerOuterWall.position.y = 4.6;
  group.add(lowerOuterWall);

  // Glowing continuous mid-tier LED broadcast ribbon
  const ledRibbonGeo = new THREE.CylinderGeometry(63.4, 63.4, 1.35, 72, 1, true);
  {
    const uvAttr = ledRibbonGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;
  }
  const ledRibbon = new THREE.Mesh(ledRibbonGeo, ribbonMat);
  ledRibbon.position.y = 9.2;
  group.add(ledRibbon);

  // Dark tinted corporate glass hospitality suites band
  const glassRing = new THREE.Mesh(
    new THREE.CylinderGeometry(64.0, 63.8, 2.2, 72, 1, true),
    glassBoxMat
  );
  glassRing.position.y = 10.95;
  group.add(glassRing);

  // Upper seating bowl (massive towering 360° deck rising from r=64.2m, y=12.1m to r=72.0m, y=21.0m)
  const upperBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(72.0, 64.2, 9.0, 72, 1, true),
    upperCrowdMat
  );
  upperBowl.position.y = 16.5;
  group.add(upperBowl);

  // Exterior upper stadium shell wall
  const upperOuterWall = new THREE.Mesh(
    new THREE.CylinderGeometry(73.2, 72.5, 22.8, 72, 1, true),
    bowlShellMat
  );
  upperOuterWall.position.y = 11.4;
  group.add(upperOuterWall);

  // Sweeping cantilevered curved steel roof ring (enclosing sky aperture cleanly)
  const roofUnderMat = new THREE.MeshStandardMaterial({
    color: 0x1a2536,
    roughness: 0.62,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });
  const roofInnerR = 57.2;
  const roofOuterR = 73.6;
  const roofRing = new THREE.Mesh(
    new THREE.RingGeometry(roofInnerR, roofOuterR, 72),
    roofUnderMat
  );
  roofRing.rotation.x = Math.PI / 2;
  roofRing.position.y = 22.8;
  group.add(roofRing);

  // Crisp glowing inner roof lip fascia
  const roofLip = new THREE.Mesh(
    new THREE.CylinderGeometry(roofInnerR, roofInnerR, 0.72, 72, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xd4d9e2,
      roughness: 0.4,
      metalness: 0.6,
      side: THREE.DoubleSide,
    })
  );
  roofLip.position.y = 22.55;
  group.add(roofLip);

  // 32 radial architectural steel roof trusses supporting the cantilevered canopy
  const trussCount = 32;
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b8,
    roughness: 0.45,
    metalness: 0.65,
  });
  for (let i = 0; i < trussCount; i++) {
    const a = (i / trussCount) * Math.PI * 2;
    const beamLen = roofOuterR - roofInnerR + 0.6;
    const beamMid = (roofInnerR + roofOuterR) * 0.5;
    const truss = new THREE.Mesh(new THREE.BoxGeometry(beamLen, 0.48, 0.34), trussMat);
    truss.position.set(Math.cos(a) * beamMid, 22.45, Math.sin(a) * beamMid);
    truss.rotation.y = -a;
    group.add(truss);

    // Subtle vertical roof mast rib rising down exterior deck
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), trussMat);
    col.position.set(Math.cos(a) * (roofOuterR - 1.2), 21.4, Math.sin(a) * (roofOuterR - 1.2));
    col.rotation.y = -a;
    group.add(col);
  }

  // ---------------------------------------------------------------------------
  // 8c. Alive 360° Atmosphere: Crowd Camera Flashes & Boundary Cheer Wave Shimmer
  // ---------------------------------------------------------------------------
  const flashCount = 420;
  const flashPos = new Float32Array(flashCount * 3);
  const flashPhase = new Float32Array(flashCount);
  const flashSpeed = new Float32Array(flashCount);
  const flashSize = new Float32Array(flashCount);
  const flashAngle = new Float32Array(flashCount);

  for (let i = 0; i < flashCount; i++) {
    const a = rng() * Math.PI * 2;
    const isUpper = i >= 200;
    let r, y;
    if (isUpper) {
      // Upper bowl: y = 12.0..21.0, r = 64.2..72.0 (offset 0.35m inward)
      const t = 0.10 + rng() * 0.80;
      r = 64.2 + t * (72.0 - 64.2) - 0.35;
      y = 12.0 + t * 9.0;
    } else {
      // Lower bowl: y = 1.1..8.7, r = 57.5..64.5 (offset 0.35m inward)
      const t = 0.14 + rng() * 0.76;
      r = 57.5 + t * (64.5 - 57.5) - 0.35;
      y = 1.1 + t * 7.6;
    }
    flashPos[i * 3 + 0] = Math.cos(a) * r;
    flashPos[i * 3 + 1] = y;
    flashPos[i * 3 + 2] = Math.sin(a) * r;
    flashPhase[i] = rng() * Math.PI * 2;
    flashSpeed[i] = 0.9 + rng() * 2.4;
    flashSize[i] = 1.15 + rng() * 1.45;
    flashAngle[i] = a;
  }

  const flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
  flashGeo.setAttribute('aPhase', new THREE.BufferAttribute(flashPhase, 1));
  flashGeo.setAttribute('aSpeed', new THREE.BufferAttribute(flashSpeed, 1));
  flashGeo.setAttribute('aSize', new THREE.BufferAttribute(flashSize, 1));
  flashGeo.setAttribute('aAngle', new THREE.BufferAttribute(flashAngle, 1));

  const flashTex = createCameraFlashTexture();
  const flashPixelRatio = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const flashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0.0 },
      uMap: { value: flashTex },
      uActivity: { value: 0.34 },
      uBurst: { value: 0.0 },
      uPixelRatio: { value: flashPixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      attribute float aAngle;
      uniform float uTime;
      uniform float uActivity;
      uniform float uBurst;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vWarm;

      void main() {
        float idlePulse = pow(max(0.0, sin(uTime * aSpeed + aPhase)), 30.0);
        float burstPulse = pow(max(0.0, sin(uTime * (aSpeed * 2.0 + 3.4) + aPhase * 1.3 + aAngle * 2.0)), 10.0);
        vAlpha = min(1.0, idlePulse * uActivity + burstPulse * uBurst * 1.15);
        vWarm = fract(aPhase * 1.73);

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float burstScale = 1.0 + min(0.55, uBurst * 0.32);
        gl_PointSize = clamp(aSize * burstScale * uPixelRatio * (270.0 / max(1.0, -mvPosition.z)), 0.0, 28.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying float vAlpha;
      varying float vWarm;

      void main() {
        if (vAlpha < 0.01) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.01) discard;
        vec3 coolFlash = vec3(0.92, 0.96, 1.0);
        vec3 warmFlash = vec3(1.0, 0.95, 0.80);
        vec3 col = mix(coolFlash, warmFlash, vWarm * 0.65);
        gl_FragColor = vec4(col * tex.rgb, tex.a * vAlpha);
      }
    `,
  });

  const crowdFlashes = new THREE.Points(flashGeo, flashMat);
  crowdFlashes.name = 'crowdCameraFlashes';
  crowdFlashes.frustumCulled = false;
  group.add(crowdFlashes);

  // Subtle 360° crowd cheer wave shimmer pulsing around both seating decks during cheers
  const cheerWaveMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0.0 },
      uStrength: { value: 0.0 },
      uColor: { value: new THREE.Color(0xffdf8a) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        if (uStrength < 0.005) discard;
        float theta = atan(vLocalPos.z, vLocalPos.x);
        float wave1 = pow(0.5 + 0.5 * sin(theta * 2.0 - uTime * 3.4), 3.0);
        float wave2 = pow(0.5 + 0.5 * sin(theta * 5.0 + uTime * 2.1 + vUv.y * 3.0), 4.0) * 0.35;
        float vFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.76, vUv.y);
        float alpha = (wave1 + wave2) * vFade * uStrength;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const lowerWaveMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(64.15, 57.15, 7.6, 72, 1, true),
    cheerWaveMat
  );
  lowerWaveMesh.position.y = 4.9;
  lowerWaveMesh.name = 'lowerCrowdCheerWave';
  lowerWaveMesh.visible = false;
  group.add(lowerWaveMesh);

  const upperWaveMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(71.65, 63.85, 9.0, 72, 1, true),
    cheerWaveMat
  );
  upperWaveMesh.position.y = 16.5;
  upperWaveMesh.name = 'upperCrowdCheerWave';
  upperWaveMesh.visible = false;
  group.add(upperWaveMesh);

  // Keep empty crowd/pennant arrays for clean compatibility with update()
  const crowdData = [];
  const pennants = [];
  const crowdCount = 0;
  const crowdBodies = { instanceMatrix: { needsUpdate: false }, setMatrixAt: () => {} };
  const crowdHeads = { instanceMatrix: { needsUpdate: false }, setMatrixAt: () => {} };

  // ---------------------------------------------------------------------------
  // 9. Four iconic towering stadium floodlight pylons above the roofline
  // ---------------------------------------------------------------------------
  const lampPanelMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff4e42 });
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2de,
    roughness: 0.42,
    metalness: 0.65,
  });

  const towerAngles = [
    Math.PI * 0.23,
    Math.PI * 0.77,
    -Math.PI * 0.23,
    -Math.PI * 0.77,
  ];
  const towerR = 70.5;

  towerAngles.forEach((a) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(Math.cos(a) * towerR, 0, Math.sin(a) * towerR);
    tGroup.lookAt(0, 0, 0);

    // Concrete footing plinth
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.2, 2.4, 8), concreteMat);
    base.position.y = 1.2;
    tGroup.add(base);

    // Tall tapered lattice-steel mast rising well above the 22.8m roof
    const mastH = 34;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 1.05, mastH, 8), towerMat);
    mast.position.set(0, mastH / 2 + 1.0, 2.0);
    mast.rotation.x = 0.14;
    tGroup.add(mast);

    // Horizontal steel bracing collars
    for (const hFrac of [0.35, 0.65, 0.85]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.92, 0.55, 8), frameMat);
      band.position.set(0, mastH * hFrac + 1.0, 2.0 + (hFrac - 0.5) * mastH * 0.14);
      band.rotation.x = 0.14;
      tGroup.add(band);
    }

    // Floodlight bank head angled down toward the pitch
    const headPivot = new THREE.Group();
    headPivot.position.set(0, mastH + 0.8, 4.4);
    headPivot.rotation.x = 0.44;

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(8.8, 4.2, 0.95), frameMat);
    headPivot.add(headBox);

    // 5 x 2 high-output stadium LED lamp grid
    for (let gx = 0; gx < 5; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.48), lampPanelMat);
        panel.position.set(-3.2 + gx * 1.6, -0.92 + gy * 1.84, 0.5);
        headPivot.add(panel);
      }
    }

    // Soft additive atmospheric halo around each floodlight bank
    const floodHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createFloodlightGlowTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.42,
      })
    );
    floodHalo.position.set(0, 0, 1.2);
    floodHalo.scale.set(18, 13, 1);
    headPivot.add(floodHalo);

    // Tiny red aviation warning beacon atop pylon
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), beaconMat);
    beacon.position.set(0, 2.5, 0);
    headPivot.add(beacon);

    tGroup.add(headPivot);
    group.add(tGroup);
  });

  // ---------------------------------------------------------------------------
  // 9b. Volumetric Floodlight Beams (additive GLSL light shafts angled to pitch)
  // ---------------------------------------------------------------------------
  const floodBeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uColor: { value: new THREE.Color(0xfff0cc) },
      uOpacity: { value: 0.05 }, // subtle golden-hour haze default
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        if (uOpacity < 0.002) discard;
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        // Soft Fresnel edge falloff to eliminate hard cone silhouettes
        float fresnel = pow(abs(dot(n, v)), 2.2);
        // Bright near lamp bank (vUv.y ~ 1), smooth rim taper, fading cleanly to 0 near ground (vUv.y ~ 0)
        float lampTaper = smoothstep(1.0, 0.90, vUv.y);
        float axialFade = pow(clamp(vUv.y, 0.0, 1.0), 1.35) * lampTaper;
        float alpha = fresnel * axialFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const floodBeamUp = new THREE.Vector3(0, 1, 0);
  const floodBeamTarget = new THREE.Vector3(0, 0.5, 0);
  const floodBeams = towerAngles.map((a) => {
    const start = new THREE.Vector3(
      Math.cos(a) * (towerR - 4.8),
      34.2,
      Math.sin(a) * (towerR - 4.8)
    );
    const dir = start.clone().sub(floodBeamTarget);
    const len = dir.length();
    dir.normalize();
    const beamGeo = new THREE.CylinderGeometry(3.6, 19.5, len, 28, 1, true);
    const beamMesh = new THREE.Mesh(beamGeo, floodBeamMat);
    beamMesh.position.copy(start).add(floodBeamTarget).multiplyScalar(0.5);
    beamMesh.quaternion.setFromUnitVectors(floodBeamUp, dir);
    beamMesh.name = 'floodlightBeam';
    beamMesh.visible = true;
    group.add(beamMesh);
    return beamMesh;
  });

  // ---------------------------------------------------------------------------
  // 10a. Dynamic pooled pitch wear / bounce scuff decals (max 48 marks)
  // ---------------------------------------------------------------------------
  const MAX_PITCH_WEAR = 48;
  const pitchScuffTex = createPitchScuffTexture();
  const wearMatDefault = new THREE.MeshBasicMaterial({
    map: pitchScuffTex,
    color: 0x755532,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const wearMatSpin = new THREE.MeshBasicMaterial({
    map: pitchScuffTex,
    color: 0x9e7d52,
    transparent: true,
    opacity: 0.50,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const wearMatFast = new THREE.MeshBasicMaterial({
    map: pitchScuffTex,
    color: 0x5c4024,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const wearGeo = new THREE.PlaneGeometry(1, 1);
  wearGeo.rotateX(-Math.PI / 2);

  const pitchWearGroup = new THREE.Group();
  pitchWearGroup.name = 'pitchWearDecals';
  const wearPool = [];
  for (let i = 0; i < MAX_PITCH_WEAR; i++) {
    const m = new THREE.Mesh(wearGeo, wearMatDefault);
    m.visible = false;
    m.renderOrder = 1;
    pitchWearGroup.add(m);
    wearPool.push(m);
  }
  group.add(pitchWearGroup);
  let wearCursor = 0;

  function addPitchWear(x, z, type = 'FAST') {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const clampedX = Math.max(-PITCH.width * 0.48, Math.min(PITCH.width * 0.48, x));
    const clampedZ = Math.max(-PITCH.length * 0.48, Math.min(PITCH.length * 0.48, z));
    const t = String(type || '').toUpperCase();
    const m = wearPool[wearCursor];
    wearCursor = (wearCursor + 1) % MAX_PITCH_WEAR;

    if (t.includes('SPIN') || t.includes('GOOGLY') || t.includes('DOOSRA')) {
      m.material = wearMatSpin;
      m.scale.set(0.36 + rng() * 0.14, 1, 0.42 + rng() * 0.14);
    } else if (t.includes('BOUNCER') || t.includes('FAST') || t.includes('PACE') || t.includes('SEAM') || t.includes('YORKER')) {
      m.material = wearMatFast;
      m.scale.set(0.20 + rng() * 0.08, 1, 0.56 + rng() * 0.22);
    } else {
      m.material = wearMatDefault;
      m.scale.set(0.26 + rng() * 0.09, 1, 0.44 + rng() * 0.14);
    }
    m.position.set(clampedX, 0.009, clampedZ);
    m.rotation.set(0, (rng() - 0.5) * 0.32, 0);
    m.visible = true;
  }

  // ---------------------------------------------------------------------------
  // 10b. 3,200 lush 3D Instanced grass blades with GPU wind sway (zero CPU writes)
  // ---------------------------------------------------------------------------
  const grassCount = 3200;
  const bladeGeo = new THREE.ConeGeometry(0.018, 0.14, 3);
  bladeGeo.translate(0, 0.07, 0);
  const grassTimeUniform = { value: 0.0 };
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.0,
  });
  bladeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float gPhase = instanceMatrix[3].x * 1.35 + instanceMatrix[3].z * 0.92;
        #else
          float gPhase = 0.0;
        #endif
        float gHeight = max(0.0, position.y) / 0.14;
        float gSway = gHeight * gHeight;
        transformed.x += (sin(uTime * 1.9 + gPhase) * 0.024 + sin(uTime * 3.1 + gPhase * 1.7) * 0.008) * gSway;
        transformed.z += cos(uTime * 1.45 + gPhase * 1.1) * 0.012 * gSway;`
      );
  };
  const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  grassMesh.receiveShadow = true;
  const grassColors = [
    new THREE.Color(0x2d6428),
    new THREE.Color(0x3a7a32),
    new THREE.Color(0x4c8a3a),
    new THREE.Color(0x245221),
    new THREE.Color(0x5b8c3b),
  ];
  for (let i = 0; i < grassCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    let gx, gz;
    if (i < 2550) {
      // Dense border right along both edges of the pitch strip
      gx = side * (PITCH.width * 0.5 + 0.01 + rng() * 1.35);
      gz = (rng() - 0.5) * (PITCH.length + 2.2);
    } else {
      // Lush tufts around behind bowler & batter crease aprons
      gx = (rng() - 0.5) * (PITCH.width + 3.4);
      gz = side * (PITCH.length * 0.5 + 0.04 + rng() * 1.85);
    }
    const gScale = 0.65 + rng() * 0.90;
    const gRotY = rng() * Math.PI * 2;
    const gTilt = (rng() - 0.5) * 0.34;
    dummy.position.set(gx, 0, gz);
    dummy.rotation.set(gTilt, gRotY, 0);
    dummy.scale.set(1, gScale, 1);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    grassMesh.setColorAt(i, grassColors[Math.floor(rng() * grassColors.length)]);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  // ---------------------------------------------------------------------------
  // 10c. Night sky starfield & stadium floodlight pools (for Night mode)
  // ---------------------------------------------------------------------------
  const starCount = 480;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(0.14 + rng() * 0.86); // upper sky dome only
    const sr = 215;
    starPos[i * 3 + 0] = sr * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = sr * Math.cos(phi);
    starPos[i * 3 + 2] = sr * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xeef4ff,
    size: 1.4,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.name = 'nightStars';
  group.add(starPoints);

  // Four elevated stadium floodlight pools (activated prominently in Night mode)
  const floodLights = towerAngles.map((a) => {
    const pl = new THREE.PointLight(0xfff1d6, 0, 145, 1.35);
    pl.position.set(Math.cos(a) * (towerR - 8), 26, Math.sin(a) * (towerR - 8));
    group.add(pl);
    return pl;
  });

  // Collect references to floodlight halo sprites for dynamic opacity scaling
  const floodHaloSprites = [];
  group.traverse((obj) => {
    if (obj.isSprite && obj !== sunHaloSprite && obj !== sunCoreSprite) {
      floodHaloSprites.push(obj);
    }
  });

  // ---------------------------------------------------------------------------
  // 10d. Floating golden-hour atmospheric motes / stadium pollen
  // ---------------------------------------------------------------------------
  const moteCount = 160;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 42;
    motePos[i * 3 + 0] = Math.cos(a) * r;
    motePos[i * 3 + 1] = 0.8 + rng() * 11.5;
    motePos[i * 3 + 2] = Math.sin(a) * r;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe8b8,
    map: createSoftParticleTexture(),
    size: 0.24,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.name = 'atmosphericMotes';
  group.add(motePoints);

  // ---------------------------------------------------------------------------
  // 11. Animation state, Time-of-Day presets & public API
  // ---------------------------------------------------------------------------
  const TIME_PRESETS = {
    golden: {
      skyTop: 0x1b4e8f,
      skyMid: 0x5694cf,
      skyHorizon: 0xf2c288,
      sunGlow: 0xffe8b0,
      sunColor: 0xffdaa0,
      sunIntensity: 2.55,
      sunPos: [34, 34, 22],
      hemiSky: 0x8ab8e6,
      hemiGround: 0x38572a,
      hemiIntensity: 0.72,
      rimColor: 0xffcb80,
      rimIntensity: 0.72,
      fogColor: 0xd9b892,
      fogDensity: 0.0026,
      sunSpriteOpacity: 0.48,
      floodHaloOpacity: 0.42,
      floodLightIntensity: 0,
      starOpacity: 0.0,
      moteColor: 0xffe8b8,
      moteOpacity: 0.42,
      flashActivity: 0.34,
      beamOpacity: 0.05,
      exposure: 0.94,
    },
    day: {
      skyTop: 0x1a5fb8,
      skyMid: 0x5aa6e8,
      skyHorizon: 0xcbe4f7,
      sunGlow: 0xfff8e2,
      sunColor: 0xfff4db,
      sunIntensity: 2.85,
      sunPos: [20, 52, 26],
      hemiSky: 0xaad4ff,
      hemiGround: 0x456e35,
      hemiIntensity: 0.88,
      rimColor: 0xcfe4ff,
      rimIntensity: 0.45,
      fogColor: 0xcce0f0,
      fogDensity: 0.0018,
      sunSpriteOpacity: 0.38,
      floodHaloOpacity: 0.08,
      floodLightIntensity: 0,
      starOpacity: 0.0,
      moteColor: 0xffffff,
      moteOpacity: 0.20,
      flashActivity: 0.20,
      beamOpacity: 0.0,
      exposure: 0.92,
    },
    night: {
      skyTop: 0x050a18,
      skyMid: 0x0c1730,
      skyHorizon: 0x1a2b4d,
      sunGlow: 0x9ab8e8,
      sunColor: 0xbcd0f2,
      sunIntensity: 0.58,
      sunPos: [-28, 38, -22],
      hemiSky: 0x3b588c,
      hemiGround: 0x182b18,
      hemiIntensity: 0.42,
      rimColor: 0xffd59e,
      rimIntensity: 0.38,
      fogColor: 0x0d182d,
      fogDensity: 0.0038,
      sunSpriteOpacity: 0.0,
      floodHaloOpacity: 1.0,
      floodLightIntensity: 210,
      starOpacity: 0.88,
      moteColor: 0xfff3d4,
      moteOpacity: 0.34,
      flashActivity: 0.95,
      beamOpacity: 0.22,
      exposure: 1.05,
    },
  };

  let currentTimeOfDay = 'golden';

  function setTimeOfDay(mode = 'golden') {
    const p = TIME_PRESETS[mode] || TIME_PRESETS.golden;
    currentTimeOfDay = TIME_PRESETS[mode] ? mode : 'golden';

    if (skyMat.uniforms) {
      skyMat.uniforms.uTopColor.value.setHex(p.skyTop);
      skyMat.uniforms.uMidColor.value.setHex(p.skyMid);
      skyMat.uniforms.uHorizonColor.value.setHex(p.skyHorizon);
      skyMat.uniforms.uSunColor.value.setHex(p.sunGlow);
    }
    sunLight.color.setHex(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;
    rimLight.color.setHex(p.rimColor);
    rimLight.intensity = p.rimIntensity;

    if (scene.fog) {
      scene.fog.color.setHex(p.fogColor);
      scene.fog.density = p.fogDensity;
    }

    sunHaloSprite.material.opacity = p.sunSpriteOpacity;
    sunCoreSprite.material.opacity = p.sunSpriteOpacity * 1.1;
    floodHaloSprites.forEach((s) => {
      s.material.opacity = p.floodHaloOpacity;
    });
    floodLights.forEach((fl) => {
      fl.intensity = p.floodLightIntensity;
    });
    floodBeamMat.uniforms.uOpacity.value = p.beamOpacity;
    const showBeams = p.beamOpacity > 0.002;
    floodBeams.forEach((b) => {
      b.visible = showBeams;
    });
    starMat.opacity = p.starOpacity;
    moteMat.color.setHex(p.moteColor);
    moteMat.opacity = p.moteOpacity;
    flashMat.uniforms.uActivity.value = p.flashActivity;

    return p;
  }

  let cheerEnergy = 0;
  let ropePulseEnergy = 0;
  let flashBurstEnergy = 0;
  let bonusFlashEnergy = 0;
  let blazeVisualActive = false;
  let lastScoreboardSignature = '';

  function setBonusZone(centerAngle = 0, active = true) {
    bonusZoneGroup.visible = Boolean(active);
    // Negative rotation around Y aligns +angle with +X (off-side right when facing -Z)
    bonusZoneGroup.rotation.y = -centerAngle;
  }

  function flashBonusZone() {
    bonusFlashEnergy = 1.6;
    ropePulseEnergy = Math.max(ropePulseEnergy, 1.8);
    flashBurstEnergy = Math.max(flashBurstEnergy, 2.0);
  }

  function setBlazeVisual(active) {
    blazeVisualActive = Boolean(active);
  }

  function triggerCrowdCheer(intensity = 1.0) {
    cheerEnergy = Math.min(2.4, Math.max(cheerEnergy, intensity));
    if (intensity >= 0.8) {
      ropePulseEnergy = Math.min(2.2, Math.max(ropePulseEnergy, intensity));
    }
    if (intensity >= 0.7) {
      flashBurstEnergy = Math.min(2.4, Math.max(flashBurstEnergy, intensity * 1.15));
    } else if (intensity > 0) {
      flashBurstEnergy = Math.min(1.1, Math.max(flashBurstEnergy, intensity * 0.4));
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
    const sig = `${state.score}|${state.wickets}|${state.ballsBowled}|${state.totalBalls}|${state.target}|${state.mode}|${state.blazeBallsLeft || 0}|${overSig}`;
    if (sig === lastScoreboardSignature) return;
    lastScoreboardSignature = sig;
    scoreboard.draw(state);
  }

  function update(dt, elapsed = 0) {
    // Animate volumetric FBM clouds in sky shader
    if (skyMat.uniforms?.uTime) {
      skyMat.uniforms.uTime.value = elapsed;
    }

    // GPU wind sway on 3,200 instanced grass blades (zero CPU instance writes)
    grassTimeUniform.value = elapsed;

    // Gentle drift of sunlit dust motes across pitch
    motePoints.rotation.y = elapsed * 0.015;
    motePoints.position.y = Math.sin(elapsed * 0.4) * 0.25;

    // Animate 3D Bonus Zone holographic arc
    if (bonusZoneGroup.visible) {
      bonusWallMat.uniforms.uTime.value = elapsed;
      if (bonusFlashEnergy > 0.001) {
        bonusFlashEnergy = Math.max(0, bonusFlashEnergy - dt * 1.35);
      }
      bonusWallMat.uniforms.uFlash.value = bonusFlashEnergy;
      const bPulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
      bonusTurfMat.opacity = 0.24 + bPulse * 0.16 + Math.min(0.4, bonusFlashEnergy * 0.35);
      bonusBeaconMat.opacity = 0.62 + bPulse * 0.32;
    }

    // Decay crowd cheer, camera flash burst & boundary rope pulse energy smoothly
    if (cheerEnergy > 0.001) {
      cheerEnergy = Math.max(0, cheerEnergy - dt * 0.65);
    }
    if (flashBurstEnergy > 0.001) {
      flashBurstEnergy = Math.max(0, flashBurstEnergy - dt * 0.72);
    }
    if (ropePulseEnergy > 0.001) {
      ropePulseEnergy = Math.max(0, ropePulseEnergy - dt * 0.85);
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 14.0);
      const glow = ropePulseEnergy * (0.45 + 0.55 * pulse);
      ropeMat.emissiveIntensity = Math.min(1.15, glow * 0.85);
      markerFaceMat.emissiveIntensity = 0.08 + Math.min(0.65, glow * 0.42);
      wedgeTurfMat.emissiveIntensity = Math.min(0.7, glow * 0.48);
      ropeMesh.scale.y = 1.0 + Math.min(0.28, glow * 0.18);
    } else if (blazeVisualActive) {
      const bPulse = 0.5 + 0.5 * Math.sin(elapsed * 7.5);
      ropeMat.emissiveIntensity = 0.32 + bPulse * 0.28;
      markerFaceMat.emissiveIntensity = 0.26 + bPulse * 0.2;
      wedgeTurfMat.emissiveIntensity = 0.22 + bPulse * 0.18;
      ropeMesh.scale.y = 1.0 + bPulse * 0.06;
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

    // Flutter roof pennant flags (faster during cheers or Blaze Mode!)
    const windBoost = 1 + cheerEnergy * 1.4 + (blazeVisualActive ? 0.8 : 0);
    for (let i = 0; i < pennants.length; i++) {
      const f = pennants[i];
      f.mesh.rotation.y = f.baseRotY + Math.sin(elapsed * 3.8 * windBoost + f.phase) * 0.28;
    }

    // Smoothly scroll mid-tier LED broadcast ribbon around the bowl (UVs are flipped X, so +offset scrolls right-to-left)
    const ribbonBoost = cheerEnergy * 0.055 + (blazeVisualActive ? 0.05 : 0);
    ribbonTex.offset.x = (ribbonTex.offset.x + dt * (0.032 + ribbonBoost)) % 1;
    // Subtle LED mid-tier ribbon shimmer when crowd roars or Blaze Mode active
    ribbonMat.emissiveIntensity =
      0.52 +
      Math.min(0.65, cheerEnergy * 0.35) +
      (blazeVisualActive ? 0.38 : 0) +
      Math.sin(elapsed * (blazeVisualActive ? 8.0 : 4.0)) * 0.05;

    // Update twinkling crowd camera flashes shader
    flashMat.uniforms.uTime.value = elapsed;
    flashMat.uniforms.uBurst.value = Math.max(flashBurstEnergy, blazeVisualActive ? 0.55 : 0);

    // Subtle 360° crowd cheer wave shimmer pulsing around both seating decks during cheers
    const showWave = cheerEnergy > 0.01;
    lowerWaveMesh.visible = showWave;
    upperWaveMesh.visible = showWave;
    if (showWave) {
      cheerWaveMat.uniforms.uTime.value = elapsed;
      cheerWaveMat.uniforms.uStrength.value = Math.min(0.38, cheerEnergy * 0.24);
    } else if (cheerWaveMat.uniforms.uStrength.value !== 0) {
      cheerWaveMat.uniforms.uStrength.value = 0;
    }

    // Animate crowd: only when instanced crowd exists
    if (crowdCount > 0) {
      const jumpFactor = Math.max(cheerEnergy, blazeVisualActive ? 0.35 : 0);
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
  }

  function reset() {
    cheerEnergy = 0;
    ropePulseEnergy = 0;
    flashBurstEnergy = 0;
    bonusFlashEnergy = 0;
    blazeVisualActive = false;
    bonusZoneGroup.visible = false;
    ropeMat.emissiveIntensity = 0;
    markerFaceMat.emissiveIntensity = 0.08;
    wedgeTurfMat.emissiveIntensity = 0;
    ropeMesh.scale.y = 1.0;
    ribbonTex.offset.x = 0;
    flashMat.uniforms.uBurst.value = 0;
    cheerWaveMat.uniforms.uStrength.value = 0;
    lowerWaveMesh.visible = false;
    upperWaveMesh.visible = false;
    for (let i = 0; i < wearPool.length; i++) {
      wearPool[i].visible = false;
    }
    wearCursor = 0;
    lastScoreboardSignature = '';
    scoreboard.draw(null);
  }

  return {
    group,
    update,
    triggerCrowdCheer,
    updateScoreboard,
    addPitchWear,
    setTimeOfDay,
    getTimeOfDay: () => currentTimeOfDay,
    setBonusZone,
    flashBonusZone,
    setBlazeVisual,
    reset,
  };
}
