import * as THREE from 'three';
import { createWoodPBRTextures } from '../world/textures.js';

const DEFAULT_PITCH = {
  batterStandX: -0.35,
  batterStandZ: 9.0,
  batterStumpZ: 10.06,
  bowlerRunupStartZ: -16.5,
  bowlerReleaseZ: -9.2,
  idealHitZ: 9.0,
};

const SKIN_TONES = [0xe6b58f, 0xc98c63, 0xa36640, 0x7a4822, 0xd9a784];

function stdMat(color, roughness = 0.68, metalness = 0.04) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function dampAngle(current, target, lambda, dt) {
  let diff = ((target - current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function createContactShadow(radius = 0.42) {
  const geom = new THREE.CircleGeometry(radius, 18);
  geom.rotateX(-Math.PI * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0b160f,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.y = 0.014;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Photorealistic English willow cricket bat with straight wood grain PBR map,
 * curved back spine, shoulder taper, rubber grip handle, and sporty sticker stripe.
 */
function createCricketBat() {
  const bat = new THREE.Group();
  bat.name = 'cricketBat';

  const willowPBR = createWoodPBRTextures('#e2ca9e', '#b08e5c', 4421);
  const willowMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: willowPBR.map,
    bumpMap: willowPBR.bumpMap,
    bumpScale: 0.012,
    roughness: 0.44,
    metalness: 0.02,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0xd8bd8d,
    map: willowPBR.map,
    bumpMap: willowPBR.bumpMap,
    bumpScale: 0.01,
    roughness: 0.5,
    metalness: 0.02,
  });
  const gripMat = stdMat(0x162135, 0.88, 0.04);
  const gripAccentMat = stdMat(0xe6b42c, 0.56, 0.12);
  const stickerBlueMat = stdMat(0x173e91, 0.38, 0.16);
  const stickerCoralMat = stdMat(0xb8292f, 0.42, 0.12);

  // Rubber grip handle
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.30, 10), gripMat);
  handle.position.y = -0.04;
  handle.castShadow = true;
  bat.add(handle);

  // Gold knob & collar stripes
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.028, 10), gripAccentMat);
  knob.position.y = 0.11;
  bat.add(knob);

  const gripBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0245, 0.0245, 0.045, 10), gripAccentMat);
  gripBand.position.y = -0.10;
  bat.add(gripBand);

  // Blade shoulders tapering into thick willow blade
  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.12, 0.04), willowMat);
  shoulder.position.y = -0.24;
  shoulder.castShadow = true;
  bat.add(shoulder);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.56, 0.044), willowMat);
  blade.position.y = -0.56;
  blade.castShadow = true;
  blade.receiveShadow = true;
  bat.add(blade);

  // Rounded toe guard at bottom of blade
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.046), stdMat(0x1b2430, 0.8));
  toe.position.y = -0.845;
  toe.castShadow = true;
  bat.add(toe);

  // Raised curved spine on back of bat (-Z)
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.50, 0.032), spineMat);
  spine.position.set(0, -0.53, -0.028);
  spine.castShadow = true;
  bat.add(spine);

  const spineTaper = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.022), spineMat);
  spineTaper.position.set(0, -0.28, -0.022);
  bat.add(spineTaper);

  // Sporty sticker graphic on face (+Z) & back (-Z)
  const stickerMain = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.18, 0.048), stickerBlueMat);
  stickerMain.position.set(0, -0.44, 0);
  bat.add(stickerMain);

  const stickerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.052, 0.05), gripAccentMat);
  stickerStripe.position.set(0, -0.55, 0);
  bat.add(stickerStripe);

  const stickerEdge = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.03, 0.05), stickerCoralMat);
  stickerEdge.position.set(0, -0.34, 0);
  bat.add(stickerEdge);

  return bat;
}

/**
 * Helmet accessory with glossy clearcoat dome, visor brim, and metallic titanium face grill.
 */
function createHelmet(colorHex, accentHex = 0xe6b42c) {
  const helmet = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.22,
    metalness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.7,
  });
  const grillMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    roughness: 0.24,
    metalness: 0.88,
  });

  // Rounded shell slightly larger than head
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    shellMat
  );
  dome.position.y = 0.025;
  dome.castShadow = true;
  helmet.add(dome);

  // Back ear/neck guard skirt
  const backGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.185, 0.11, 12, 1, false, Math.PI * 0.65, Math.PI * 0.7),
    shellMat
  );
  backGuard.position.set(0, -0.02, -0.01);
  helmet.add(backGuard);

  // Center racing crest stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.36), accentMat);
  stripe.position.set(0, 0.215, 0.0);
  helmet.add(stripe);

  // Forward sun visor peak (+Z)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.028, 0.14), shellMat);
  visor.position.set(0, 0.065, 0.205);
  visor.rotation.x = 0.24;
  visor.castShadow = true;
  helmet.add(visor);

  // Chunky protective face grill
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.018, 0.11), grillMat);
  topBar.position.set(0, -0.015, 0.21);
  helmet.add(topBar);

  const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.12), grillMat);
  midBar.position.set(0, -0.068, 0.215);
  helmet.add(midBar);

  const chinBar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.022, 0.09), grillMat);
  chinBar.position.set(0, -0.118, 0.195);
  helmet.add(chinBar);

  const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.125, 0.016), grillMat);
  strutL.position.set(-0.075, -0.062, 0.258);
  helmet.add(strutL);

  const strutC = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.125, 0.016), grillMat);
  strutC.position.set(0, -0.062, 0.268);
  helmet.add(strutC);

  const strutR = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.125, 0.016), grillMat);
  strutR.position.set(0.075, -0.062, 0.258);
  helmet.add(strutR);

  return helmet;
}

/**
 * Sporty baseball cap with contrast peak (+Z).
 */
function createCap(crownHex, billHex = 0xf8fafc) {
  const cap = new THREE.Group();
  const crownMat = stdMat(crownHex, 0.65, 0.04);
  const billMat = stdMat(billHex, 0.62, 0.04);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.192, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.56),
    crownMat
  );
  dome.position.y = 0.04;
  dome.castShadow = true;
  cap.add(dome);

  const button = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), billMat);
  button.position.y = 0.23;
  cap.add(button);

  const bill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.17), billMat);
  bill.position.set(0, 0.065, 0.19);
  bill.rotation.x = 0.14;
  bill.castShadow = true;
  cap.add(bill);

  return cap;
}

/**
 * Classic wide-brimmed cricket floppy sun hat.
 */
function createFloppyHat(hatHex = 0xf8fafc, bandHex = 0x1e293b) {
  const hat = new THREE.Group();
  const hatMat = stdMat(hatHex, 0.8, 0.02);
  const bandMat = stdMat(bandHex, 0.72, 0.04);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.19, 0.17, 12), hatMat);
  crown.position.y = 0.125;
  crown.castShadow = true;
  hat.add(crown);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.193, 0.194, 0.036, 12), bandMat);
  band.position.y = 0.07;
  hat.add(band);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 0.045, 16), hatMat);
  brim.position.y = 0.032;
  brim.castShadow = true;
  hat.add(brim);

  return hat;
}

/**
 * Chunky white ribbed cricket batting pad strapped onto the front (+Z) of a shin.
 */
function createBattingPad(accentHex = 0x1d4ed8) {
  const pad = new THREE.Group();
  const padMat = stdMat(0xf4f6f8, 0.56, 0.03);
  const seamMat = stdMat(0xdbe2ea, 0.65, 0.02);
  const accentMat = stdMat(accentHex, 0.52, 0.06);

  // Main shin body
  const shin = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.42, 0.10), padMat);
  shin.position.set(0, -0.02, 0.078);
  shin.castShadow = true;
  pad.add(shin);

  // Rounded knee roll flap extending up slightly
  const knee = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.14, 0.108), padMat);
  knee.position.set(0, 0.24, 0.082);
  knee.rotation.x = -0.08;
  knee.castShadow = true;
  pad.add(knee);

  // Vertical ribbed bolster grooves
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.41, 6), padMat);
    rib.position.set(i * 0.056, -0.02, 0.118);
    pad.add(rib);
  }

  // Horizontal knee rolls
  const roll1 = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.032, 0.036), seamMat);
  roll1.position.set(0, 0.20, 0.13);
  pad.add(roll1);

  const roll2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.036), accentMat);
  roll2.position.set(0, 0.275, 0.125);
  pad.add(roll2);

  return pad;
}

/**
 * Reusable articulated low-poly humanoid rig with hierarchical pivots:
 * root -> hips -> (torso -> head, leftArm, rightArm), leftLeg, rightLeg
 * Local forward = +Z, Left = +X, Right = -X, Up = +Y.
 */
function createHumanoidRig(opts) {
  const {
    jersey = 0x1d4ed8,
    accent = 0xffc83d,
    trousers = 0xf4f6f8,
    shoes = 0xffffff,
    shoeAccent = accent,
    skin = 0xf2c29b,
    hatType = 'cap', // 'helmet' | 'cap' | 'floppy' | 'none'
    hatColor = jersey,
    hatAccent = accent,
    battingPads = false,
    gloves = null, // { color, accent, bulky }
    scale = 1.0,
    build = 1.0, // torso width multiplier
    shadowRadius = 0.42,
  } = opts;

  const jerseyMat = new THREE.MeshPhysicalMaterial({
    color: jersey,
    roughness: 0.76,
    metalness: 0.02,
    sheen: 0.48,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(jersey).offsetHSL(0, 0, 0.14),
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accent,
    roughness: 0.62,
    metalness: 0.08,
    sheen: 0.35,
  });
  const trouserMat = new THREE.MeshPhysicalMaterial({
    color: trousers,
    roughness: 0.82,
    metalness: 0.0,
    sheen: 0.25,
    sheenRoughness: 0.8,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skin,
    roughness: 0.54,
    metalness: 0.0,
    sheen: 0.18,
    sheenColor: new THREE.Color(0xffc9a8),
  });
  const shoeMat = stdMat(shoes, 0.46, 0.08);
  const shoeAccentMat = stdMat(shoeAccent, 0.42, 0.12);
  const eyeMat = stdMat(0x131b26, 0.32, 0.12);
  const gloveMat = gloves ? stdMat(gloves.color, 0.50, 0.04) : null;
  const gloveAccentMat = gloves ? stdMat(gloves.accent || accent, 0.44, 0.08) : null;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Soft ground contact shadow disc
  const contactShadow = createContactShadow(shadowRadius);
  root.add(contactShadow);

  // Hips pivot sits at leg top height (~0.84m)
  const hips = new THREE.Group();
  hips.position.y = 0.84;
  root.add(hips);

  // Sculpted rounded athletic pelvis (elliptical cylinder)
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185 * build, 0.165 * build, 0.20, 14),
    trouserMat
  );
  pelvis.scale.set(1.06, 1, 0.68);
  pelvis.position.y = 0.01;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  hips.add(pelvis);

  // Rounded belt band
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19 * build, 0.19 * build, 0.042, 14),
    accentMat
  );
  belt.scale.set(1.06, 1, 0.70);
  belt.position.y = 0.095;
  hips.add(belt);

  // Torso pivot
  const torso = new THREE.Group();
  torso.position.y = 0.11;
  hips.add(torso);

  // Sculpted V-taper athletic chest/waist (elliptical tapered cylinder)
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225 * build, 0.175 * build, 0.48, 16),
    jerseyMat
  );
  chest.scale.set(1.08, 1, 0.66);
  chest.position.y = 0.25;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Smooth rounded shoulder yoke draping cleanly across upper chest
  const yoke = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23 * build, 0.228 * build, 0.125, 16),
    accentMat
  );
  yoke.scale.set(1.09, 1, 0.68);
  yoke.position.y = 0.43;
  yoke.castShadow = true;
  torso.add(yoke);

  // Wrap-around athletic chest stripe
  const frontStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205 * build, 0.196 * build, 0.075, 16),
    accentMat
  );
  frontStripe.scale.set(1.09, 1, 0.68);
  frontStripe.position.y = 0.26;
  torso.add(frontStripe);

  // Soft polo collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.118, 0.075, 14), accentMat);
  collar.position.y = 0.50;
  torso.add(collar);

  // Head pivot
  const head = new THREE.Group();
  head.position.y = 0.55;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.115, 12), skinMat);
  neck.position.y = 0.02;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.182, 18, 14), skinMat);
  skull.position.y = 0.18;
  skull.scale.set(0.95, 1.05, 0.99);
  skull.castShadow = true;
  head.add(skull);

  // Subtle sculpted nose & ears for close-up silhouette realism
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), skinMat);
  nose.scale.set(0.75, 1.15, 1.35);
  nose.position.set(0, 0.165, 0.178);
  head.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), skinMat);
    ear.scale.set(0.5, 1.15, 0.78);
    ear.position.set(side * 0.172, 0.175, 0.01);
    head.add(ear);
  }

  // Simple expressive eyes (+Z face)
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 7, 6), eyeMat);
  eyeL.position.set(0.058, 0.185, 0.162);
  head.add(eyeL);

  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.02, 7, 6), eyeMat);
  eyeR.position.set(-0.058, 0.185, 0.162);
  head.add(eyeR);

  // Headwear accessory
  if (hatType === 'helmet') {
    const helmet = createHelmet(hatColor, hatAccent);
    helmet.position.y = 0.18;
    head.add(helmet);
  } else if (hatType === 'cap') {
    const cap = createCap(hatColor, hatAccent);
    cap.position.y = 0.18;
    head.add(cap);
  } else if (hatType === 'floppy') {
    const floppy = createFloppyHat(hatColor, hatAccent);
    floppy.position.y = 0.19;
    head.add(floppy);
  }

  // Arms helper (+X is left, -X is right)
  function buildArm(sideSign) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * (0.265 * build), 0.43, 0);
    torso.add(shoulder);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 9, 8), jerseyMat);
    cap.castShadow = true;
    shoulder.add(cap);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.21, 9), jerseyMat);
    sleeve.position.y = -0.10;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const sleeveTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.036, 9), accentMat);
    sleeveTrim.position.y = -0.19;
    shoulder.add(sleeveTrim);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.y = -0.21;
    shoulder.add(forearmPivot);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.25, 8), skinMat);
    forearm.position.y = -0.125;
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    const handPivot = new THREE.Group();
    handPivot.position.y = -0.265;
    forearmPivot.add(handPivot);

    if (gloves) {
      const gScale = gloves.bulky ? 1.48 : 1.12;
      const hand = new THREE.Mesh(
        new THREE.BoxGeometry(0.095 * gScale, 0.12 * gScale, 0.07 * gScale),
        gloveMat
      );
      hand.castShadow = true;
      handPivot.add(hand);

      const cuff = new THREE.Mesh(
        new THREE.BoxGeometry(0.098 * gScale, 0.055 * gScale, 0.085 * gScale),
        gloveAccentMat
      );
      cuff.position.y = 0.07 * gScale * 0.7;
      handPivot.add(cuff);
    } else {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 7), skinMat);
      hand.castShadow = true;
      handPivot.add(hand);
    }

    return { shoulder, forearm: forearmPivot, hand: handPivot };
  }

  const leftArmObj = buildArm(1);
  const rightArmObj = buildArm(-1);

  // Legs helper (+X is left leg, -X is right leg)
  function buildLeg(sideSign) {
    const leg = new THREE.Group();
    leg.position.set(sideSign * 0.115 * build, -0.04, 0);
    hips.add(leg);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.39, 9), trouserMat);
    thigh.position.y = -0.195;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.39;
    leg.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.064, 0.36, 9), trouserMat);
    shin.position.y = -0.18;
    shin.castShadow = true;
    shin.receiveShadow = true;
    kneePivot.add(shin);

    if (battingPads) {
      const pad = createBattingPad(accent);
      pad.position.y = -0.14;
      kneePivot.add(pad);
    }

    // Chunky sporty shoe
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.088, 0.245), shoeMat);
    shoe.position.set(0, -0.375, 0.05);
    shoe.castShadow = true;
    kneePivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.028, 0.252), shoeAccentMat);
    sole.position.set(0, -0.408, 0.05);
    kneePivot.add(sole);

    return { hip: leg, knee: kneePivot };
  }

  const leftLegObj = buildLeg(1);
  const rightLegObj = buildLeg(-1);

  return {
    root,
    hips,
    torso,
    head,
    leftArm: leftArmObj.shoulder,
    rightArm: rightArmObj.shoulder,
    leftForearm: leftArmObj.forearm,
    rightForearm: rightArmObj.forearm,
    leftHand: leftArmObj.hand,
    rightHand: rightArmObj.hand,
    leftLeg: leftLegObj.hip,
    rightLeg: rightLegObj.hip,
    leftKnee: leftLegObj.knee,
    rightKnee: rightLegObj.knee,
    contactShadow,
  };
}

/**
 * Animates a standard running stride cycle on a rig.
 */
function applyRunPose(rig, stridePhase, intensity = 1.0) {
  const s = Math.sin(stridePhase);
  const c = Math.cos(stridePhase);

  rig.hips.position.y = 0.84 + Math.abs(c) * 0.11 * intensity;
  rig.torso.rotation.x = 0.24 * intensity;
  rig.torso.rotation.y = -s * 0.22 * intensity;
  rig.torso.rotation.z = c * 0.04 * intensity;
  rig.head.rotation.x = -0.18 * intensity;

  rig.leftLeg.rotation.x = s * 0.82 * intensity;
  rig.rightLeg.rotation.x = -s * 0.82 * intensity;
  // Bend trailing knee backward (+X curls -Y calf toward -Z)
  rig.leftKnee.rotation.x = (0.28 + Math.max(0, s) * 0.85) * intensity;
  rig.rightKnee.rotation.x = (0.28 + Math.max(0, -s) * 0.85) * intensity;

  rig.leftArm.rotation.x = -s * 0.78 * intensity;
  rig.rightArm.rotation.x = s * 0.78 * intensity;
  rig.leftArm.rotation.z = 0.16;
  rig.rightArm.rotation.z = -0.16;
  rig.leftForearm.rotation.x = -0.95 * intensity;
  rig.rightForearm.rotation.x = -0.95 * intensity;
}

/**
 * Resets all joint rotations on a rig to calm athletic stance.
 */
function resetRigPose(rig) {
  rig.hips.position.set(0, 0.84, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.leftForearm.rotation.set(0, 0, 0);
  rig.rightForearm.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);
}

/**
 * Balanced arcade fielding formation around the 30-yard circle & outfield.
 * +X = off side, -X = leg side, -Z = bowler, +Z = batter.
 */
const FIELDER_SPOTS = [
  { name: 'slip', x: 5.5, z: 11.4, hat: 'cap' },
  { name: 'point', x: 19.2, z: 4.8, hat: 'floppy' },
  { name: 'cover', x: 17.6, z: -10.8, hat: 'cap' },
  { name: 'midOff', x: 9.2, z: -20.0, hat: 'cap' },
  { name: 'midOn', x: -9.5, z: -19.5, hat: 'floppy' },
  { name: 'midWicket', x: -19.5, z: -5.8, hat: 'cap' },
  { name: 'squareLeg', x: -20.2, z: 8.6, hat: 'cap' },
  { name: 'longOff', x: 18.2, z: -38.0, hat: 'floppy' },
];

/**
 * Creates all stylized articulated cricket characters and adds them to the scene.
 * @param {THREE.Scene} scene
 * @param {object} config
 */
export function createCharacters(scene, config = {}) {
  const pitch = { ...DEFAULT_PITCH, ...(config.PITCH || {}) };
  const colors = config.COLORS || {};

  const batterPrimary = colors.batterPrimary ?? 0x1e56d9;
  const batterAccent = colors.batterGold ?? colors.batterAccent ?? 0xffc93c;
  const batterPad = colors.batterPad ?? 0xfaf7f0;
  const bowlerPrimary = colors.bowlerPrimary ?? 0xd9383a;
  const bowlerAccent = colors.bowlerWhite ?? colors.bowlerAccent ?? 0xf7f5f0;
  const keeperPrimary = colors.stadiumTeal ?? colors.keeperPrimary ?? 0x1e8fa3;
  const keeperAccent = colors.stadiumAmber ?? colors.keeperAccent ?? 0xf5a623;
  const umpireCoat = colors.umpireCoat ?? 0x223047;
  const umpireHat = colors.umpireHat ?? 0xfaf6ec;
  const skinPalette = Array.isArray(colors.skinTones) && colors.skinTones.length ? colors.skinTones : SKIN_TONES;

  // --- BATTER ---
  const batterRig = createHumanoidRig({
    jersey: batterPrimary,
    accent: batterAccent,
    trousers: batterPad,
    shoes: 0xf8fafc,
    shoeAccent: batterPrimary,
    skin: skinPalette[1 % skinPalette.length],
    hatType: 'helmet',
    hatColor: batterPrimary,
    hatAccent: batterAccent,
    battingPads: true,
    gloves: { color: batterPad, accent: batterPrimary, bulky: false },
    scale: 1.02,
    build: 1.04,
    shadowRadius: 0.48,
  });

  // Attach willow bat cleanly to batter's bottom (right) hand
  const batPivot = new THREE.Group();
  const batMesh = createCricketBat();
  batPivot.add(batMesh);
  batterRig.rightHand.add(batPivot);

  const batterHomeX = pitch.batterStandX;
  const batterHomeZ = pitch.batterStandZ;
  const batterBaseYaw = Math.PI * 0.56; // Right-handed stance: left shoulder at bowler (-Z), chest faces off side (+X)
  batterRig.root.position.set(batterHomeX, 0, batterHomeZ);
  batterRig.root.rotation.y = batterBaseYaw;
  scene.add(batterRig.root);

  const batter = {
    group: batterRig.root,
    rig: batterRig,
    bat: batMesh,
    batPivot,
    pos: batterRig.root.position,
    homeX: batterHomeX,
    homeZ: batterHomeZ,
    radius: 0.55,
  };

  // --- BOWLER ---
  const bowlerRig = createHumanoidRig({
    jersey: bowlerPrimary,
    accent: bowlerAccent,
    trousers: bowlerAccent,
    shoes: bowlerPrimary,
    shoeAccent: bowlerAccent,
    skin: skinPalette[2 % skinPalette.length],
    hatType: 'cap',
    hatColor: bowlerPrimary,
    hatAccent: bowlerAccent,
    scale: 1.03,
    build: 1.02,
    shadowRadius: 0.44,
  });

  // Visible crimson cricket ball held in bowler's right hand until release (runupProgress >= 0.85)
  const handBallRadius = (config.FIELD?.ballRadius ?? 0.065) * 1.28;
  const handBallGroup = new THREE.Group();
  const handBallMesh = new THREE.Mesh(
    new THREE.SphereGeometry(handBallRadius, 12, 10),
    new THREE.MeshStandardMaterial({
      color: colors.ballCrimson ?? 0xc82333,
      roughness: 0.3,
      metalness: 0.08,
    })
  );
  handBallMesh.castShadow = true;
  handBallGroup.add(handBallMesh);
  const handBallSeam = new THREE.Mesh(
    new THREE.TorusGeometry(handBallRadius * 0.99, handBallRadius * 0.09, 6, 16),
    stdMat(colors.ballSeam ?? 0xfaf3e0, 0.72, 0.02)
  );
  handBallGroup.add(handBallSeam);
  handBallGroup.position.set(0, -0.05, 0.03);
  bowlerRig.rightHand.add(handBallGroup);

  bowlerRig.root.position.set(0.32, 0, pitch.bowlerRunupStartZ);
  bowlerRig.root.rotation.y = 0; // faces batter (+Z)
  scene.add(bowlerRig.root);

  const bowler = {
    group: bowlerRig.root,
    rig: bowlerRig,
    handBall: handBallGroup,
    pos: bowlerRig.root.position,
    startZ: pitch.bowlerRunupStartZ,
    releaseZ: pitch.bowlerReleaseZ,
    radius: 0.5,
    _followThroughZ: pitch.bowlerReleaseZ,
  };

  // --- WICKETKEEPER ---
  const keeperRig = createHumanoidRig({
    jersey: keeperPrimary,
    accent: keeperAccent,
    trousers: batterPad,
    shoes: keeperPrimary,
    shoeAccent: keeperAccent,
    skin: skinPalette[0 % skinPalette.length],
    hatType: 'helmet',
    hatColor: keeperPrimary,
    hatAccent: keeperAccent,
    battingPads: true,
    gloves: { color: keeperAccent, accent: keeperPrimary, bulky: true },
    scale: 0.99,
    build: 1.06,
    shadowRadius: 0.5,
  });
  // Slightly off-side & deeper so keeper never blocks the stumps/ball in close or broadcast cams
  const keeperHomeX = 0.86;
  const keeperHomeZ = pitch.batterStumpZ + 3.05; // ~13.11
  keeperRig.root.position.set(keeperHomeX, 0, keeperHomeZ);
  keeperRig.root.rotation.y = Math.PI + 0.14; // faces bowler (-Z) slightly angled toward stumps
  scene.add(keeperRig.root);

  const keeper = {
    group: keeperRig.root,
    rig: keeperRig,
    pos: keeperRig.root.position,
    homePos: new THREE.Vector3(keeperHomeX, 0, keeperHomeZ),
    heading: Math.PI + 0.14,
    chasing: false,
    diveTimer: 0,
    radius: 0.72,
    _reactTimer: 0,
  };

  // --- FIELDERS (8 balanced around 30-yard circle & deep outfield) ---
  const fielders = FIELDER_SPOTS.map((spot, idx) => {
    const fRig = createHumanoidRig({
      jersey: bowlerPrimary,
      accent: bowlerAccent,
      trousers: bowlerAccent,
      shoes: bowlerPrimary,
      shoeAccent: bowlerAccent,
      skin: skinPalette[(idx + 1) % skinPalette.length],
      hatType: spot.hat,
      hatColor: spot.hat === 'floppy' ? bowlerAccent : bowlerPrimary,
      hatAccent: spot.hat === 'floppy' ? bowlerPrimary : bowlerAccent,
      scale: 0.98 + (idx % 3) * 0.025,
      build: 1.0,
      shadowRadius: 0.42,
    });

    const homePos = new THREE.Vector3(spot.x, 0, spot.z);
    const pos = homePos.clone();
    const heading = Math.atan2(0 - spot.x, pitch.idealHitZ - spot.z);
    fRig.root.position.copy(pos);
    fRig.root.rotation.y = heading;
    fRig.root.name = `fielder_${spot.name}`;
    scene.add(fRig.root);

    return {
      name: spot.name,
      group: fRig.root,
      pos,
      homePos,
      heading,
      chasing: false,
      diveTimer: 0,
      radius: 1.15,
      _rig: fRig,
      _phaseOffset: idx * 1.17,
      _prevX: spot.x,
      _prevZ: spot.z,
      _stridePhase: idx * 0.7,
    };
  });

  // --- UMPIRE ---
  const umpireRig = createHumanoidRig({
    jersey: umpireHat,
    accent: umpireCoat,
    trousers: umpireCoat,
    shoes: 0x111827,
    shoeAccent: 0x334155,
    skin: skinPalette[4 % skinPalette.length],
    hatType: 'floppy',
    hatColor: umpireHat,
    hatAccent: umpireCoat,
    scale: 1.02,
    build: 1.08,
    shadowRadius: 0.44,
  });

  // Crisp subtle navy umpire tie on chest
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.02), stdMat(umpireCoat, 0.75));
  tie.position.set(0, 0.31, 0.132);
  umpireRig.torso.add(tie);

  umpireRig.root.position.set(-1.15, 0, -11.4);
  umpireRig.root.rotation.y = 0; // faces batter (+Z)
  umpireRig.root.name = 'umpire';
  scene.add(umpireRig.root);

  const umpire = {
    group: umpireRig.root,
    rig: umpireRig,
    pos: umpireRig.root.position,
    radius: 0.5,
  };

  // Internal animation state
  let localRunupProgress = 0;
  let bowlerFollowTimer = 0;
  let keeperJumpPhase = 0;

  function updateBatter(dt, t, ctx) {
    const phase = ctx.phase || 'READY';
    const shotType = ctx.shotType || 'drive';
    const aimAngle = THREE.MathUtils.clamp(ctx.aimAngle || 0, -1.25, 1.25);
    const swingP = typeof ctx.swingProgress === 'number' ? THREE.MathUtils.clamp(ctx.swingProgress, 0, 1) : 0;
    const outcome = ctx.lastOutcome || '';
    const isHitCelebrate =
      (phase === 'BALL_DEAD' || phase === 'OVER_COMPLETE' || phase === 'MATCH_OVER') &&
      (outcome === 'FOUR' || outcome === 'SIX' || outcome === 'WIN');
    const isOut =
      phase === 'WICKET' ||
      ((phase === 'BALL_DEAD' || phase === 'MATCH_OVER') && (outcome === 'BOWLED' || outcome === 'CAUGHT' || outcome === 'OUT'));

    const baseTargetX = Number.isFinite(ctx.batterX) ? ctx.batterX : batterHomeX;
    // Diegetic subtle stance adjustment when player taps A/D aim
    const aimShuffle = (phase === 'READY' || phase === 'RUNUP' || phase === 'BALL_FLIGHT')
      ? -aimAngle * 0.14
      : 0;
    const targetX = THREE.MathUtils.clamp(baseTargetX + aimShuffle, batterHomeX - 0.34, batterHomeX + 0.32);
    batterRig.root.position.x = damp(batterRig.root.position.x, targetX, 11, dt);
    batterRig.root.position.z = damp(batterRig.root.position.z, batterHomeZ, 11, dt);

    // Base athletic crouch stance facing off side, visibly rotating with aimAngle
    const breathe = Math.sin(t * 2.8);
    const shotPreCrouch = shotType === 'loft' ? 0.045 : shotType === 'defend' ? 0.015 : 0;
    let rootYaw = batterBaseYaw - aimAngle * 0.48;
    let hipsY = 0.78 - shotPreCrouch + breathe * 0.015;
    let torsoX = 0.26 + shotPreCrouch * 1.4 + breathe * 0.015;
    let torsoY = 0.12 - aimAngle * 0.18;
    let torsoZ = 0.05;
    let headX = -0.14;
    let headY = Math.PI - rootYaw - torsoY * 0.45; // keep eyes locked straight down pitch at bowler!

    // Legs in athletic slight-bend ready stance
    let lLegX = -0.26 - shotPreCrouch * 1.2;
    let lKneeX = 0.36 + shotPreCrouch * 1.8;
    let rLegX = 0.22 + shotPreCrouch * 0.9;
    let rKneeX = 0.28 + shotPreCrouch * 1.2;

    // Textbook right-handed batting stance: BOTH hands close together in front of right thigh pad,
    // left shoulder & elbow pointing down the pitch toward the bowler, gentle bat tap.
    const batTap = Math.max(0, Math.sin(t * 3.4));
    let rArmX = -0.34 + batTap * 0.08 - shotPreCrouch * 1.4;
    let rArmZ = 0.24 + (shotType === 'loft' ? 0.06 : 0) - aimAngle * 0.06; // +Z brings right (-X) arm INWARD toward body center
    let rForeX = -0.68;
    let lArmX = -0.52 + batTap * 0.06 - shotPreCrouch * 1.2;
    let lArmZ = -0.34 - (shotType === 'loft' ? 0.04 : 0) - aimAngle * 0.06; // -Z brings left (+X) arm INWARD across body to meet handle
    let lForeX = -0.62;
    let batX = 0.42 - batTap * 0.09 + (shotType === 'loft' ? 0.14 : 0);
    let batY = -0.18 + aimAngle * 0.22;
    let batZ = 0.14 - (shotType === 'loft' ? 0.10 : 0) + aimAngle * 0.08;

    if (phase === 'RUNUP' || phase === 'BALL_FLIGHT') {
      // Compact athletic backlift behind right hip toward slips (both hands firmly on handle!)
      const coil = phase === 'BALL_FLIGHT' ? 1.0 : Math.min(1, localRunupProgress * 1.15);
      const loftLoad = shotType === 'loft' ? 1.0 : shotType === 'defend' ? 0.45 : 0.75;
      hipsY = 0.76 - coil * (0.04 + loftLoad * 0.05);
      torsoX = 0.28 + loftLoad * 0.08 * coil;
      torsoY = -0.18 * coil * loftLoad - aimAngle * 0.22;
      rArmX = -0.44 - coil * (0.20 + loftLoad * 0.16);
      rArmZ = 0.26 - coil * (0.08 + loftLoad * 0.10) - aimAngle * 0.05;
      rForeX = -0.78 - coil * 0.24;
      lArmX = -0.56 - coil * (0.16 + loftLoad * 0.14);
      lArmZ = -0.38 - coil * (0.08 + loftLoad * 0.06) - aimAngle * 0.05;
      lForeX = -0.68;
      batX = 0.48 + coil * (0.34 + loftLoad * 0.28);
      batY = -0.12 + aimAngle * 0.24;
      batZ = 0.06 - coil * (0.14 + loftLoad * 0.12);
      headY = Math.PI - rootYaw - torsoY * 0.4;
    }

    if (swingP > 0 && swingP < 1) {
      // 3-phase athletic swing anchored squarely across contact plane at swingP = 0.48–0.52!
      const rawSweep = THREE.MathUtils.clamp((swingP - 0.12) / 0.76, 0, 1);
      const swingCurve = rawSweep < 0.5
        ? 4 * rawSweep * rawSweep * rawSweep
        : 1 - Math.pow(-2 * rawSweep + 2, 3) / 2;
      const loadKick = swingP < 0.24 ? Math.sin((swingP / 0.24) * Math.PI) : 0;
      const followBlend = THREE.MathUtils.smoothstep(swingP, 0.46, 0.96);

      // Step front foot forward toward chosen line
      lLegX = -0.48 * Math.min(1, swingCurve * 1.15);
      lKneeX = 0.58 * Math.min(1, swingCurve * 1.15);
      rLegX = 0.40 * Math.min(1, swingCurve * 1.15);
      rKneeX = 0.24 * Math.min(1, swingCurve * 1.15);

      if (shotType === 'loft') {
        // Dramatic crouching load -> soaring high-elbow contact -> towering finish!
        hipsY = 0.68 - loadKick * 0.05 + followBlend * 0.20;
        rootYaw = batterBaseYaw - aimAngle * 0.58;
        torsoX = THREE.MathUtils.lerp(0.40, -0.28, followBlend) + loadKick * 0.05;
        torsoY = THREE.MathUtils.lerp(-0.56, 0.96, swingCurve) - aimAngle * 0.16;
        torsoZ = THREE.MathUtils.lerp(0.10, -0.14, followBlend);
        rArmX = THREE.MathUtils.lerp(-0.72, -2.35, swingCurve);
        rArmZ = THREE.MathUtils.lerp(0.12, 0.48, swingCurve);
        rForeX = THREE.MathUtils.lerp(-0.92, -0.22, followBlend);
        lArmX = THREE.MathUtils.lerp(-0.76, -2.28, swingCurve);
        lArmZ = THREE.MathUtils.lerp(-0.44, -0.22, swingCurve);
        lForeX = THREE.MathUtils.lerp(-0.78, -0.20, followBlend);
        batX = THREE.MathUtils.lerp(1.05, -0.35, swingCurve);
        batY = THREE.MathUtils.lerp(-0.14, 0.36, followBlend) + aimAngle * 0.18;
        batZ = THREE.MathUtils.lerp(-0.24, 0.28, swingCurve);
      } else if (shotType === 'defend') {
        // Compact soft dead-bat forward block — minimal backlift, firm angled blade
        hipsY = 0.74;
        rootYaw = batterBaseYaw - aimAngle * 0.36;
        torsoX = THREE.MathUtils.lerp(0.32, 0.44, swingCurve);
        torsoY = THREE.MathUtils.lerp(-0.08, 0.12, swingCurve) - aimAngle * 0.14;
        rArmX = THREE.MathUtils.lerp(-0.58, -0.62, swingCurve);
        rArmZ = THREE.MathUtils.lerp(0.26, 0.30, swingCurve);
        rForeX = -0.44;
        lArmX = THREE.MathUtils.lerp(-0.66, -0.72, swingCurve);
        lArmZ = THREE.MathUtils.lerp(-0.34, -0.26, swingCurve);
        lForeX = -0.38;
        batX = THREE.MathUtils.lerp(0.56, 0.72, swingCurve);
        batY = aimAngle * 0.16;
        batZ = THREE.MathUtils.lerp(-0.06, 0.08, swingCurve);
      } else {
        // Crisp textbook flat cover/straight drive sweeping squarely through contact at ~0.50
        hipsY = 0.74 - loadKick * 0.025 + followBlend * 0.04;
        rootYaw = batterBaseYaw - aimAngle * 0.50;
        torsoX = THREE.MathUtils.lerp(0.30, 0.08, followBlend);
        torsoY = THREE.MathUtils.lerp(-0.38, 0.72, swingCurve) - aimAngle * 0.16;
        rArmX = THREE.MathUtils.lerp(-0.68, -1.42, swingCurve);
        rArmZ = THREE.MathUtils.lerp(0.16, 0.46, swingCurve);
        rForeX = THREE.MathUtils.lerp(-0.84, -0.28, followBlend);
        lArmX = THREE.MathUtils.lerp(-0.74, -1.38, swingCurve);
        lArmZ = THREE.MathUtils.lerp(-0.42, -0.22, swingCurve);
        lForeX = THREE.MathUtils.lerp(-0.72, -0.26, followBlend);
        batX = THREE.MathUtils.lerp(0.86, 0.22, swingCurve);
        batY = THREE.MathUtils.lerp(-0.08, 0.22, followBlend) + aimAngle * 0.18;
        batZ = THREE.MathUtils.lerp(-0.18, 0.24, swingCurve);
      }

      headY = THREE.MathUtils.clamp(Math.PI - rootYaw - torsoY * 0.38, -1.2, 1.8);
    } else if (phase === 'BALL_HIT') {
      // Hold stylish balanced follow-through watching the ball sail!
      rootYaw = batterBaseYaw - aimAngle * (shotType === 'loft' ? 0.56 : 0.46);
      hipsY = shotType === 'loft' ? 0.85 : 0.79;
      torsoX = shotType === 'loft' ? -0.24 : 0.08;
      torsoY = shotType === 'defend' ? 0.12 : shotType === 'loft' ? 0.84 : 0.64;
      torsoZ = shotType === 'loft' ? -0.12 : 0.02;
      rArmX = shotType === 'loft' ? -2.28 : shotType === 'defend' ? -0.62 : -1.38;
      rArmZ = shotType === 'defend' ? 0.30 : 0.44;
      rForeX = shotType === 'loft' ? -0.22 : -0.28;
      lArmX = shotType === 'loft' ? -2.22 : shotType === 'defend' ? -0.72 : -1.32;
      lArmZ = shotType === 'defend' ? -0.26 : -0.22;
      batX = shotType === 'loft' ? -0.28 : shotType === 'defend' ? 0.70 : 0.20;
      batY = shotType === 'loft' ? 0.30 : 0.16;
      batZ = shotType === 'defend' ? 0.08 : 0.26;
      headY = Math.PI - rootYaw - torsoY * 0.35;
    } else if (isHitCelebrate) {
      // Celebratory raised bat salute on FOUR/SIX!
      const fistPump = Math.sin(t * 9.5) * 0.08;
      rootYaw = Math.PI; // turn playfully toward camera/crowd!
      hipsY = 0.84 + Math.abs(Math.sin(t * 6)) * 0.04;
      torsoX = -0.10;
      torsoY = 0;
      rArmX = -2.45 + fistPump;
      rArmZ = 0.18;
      rForeX = -0.35;
      lArmX = -2.20 - fistPump;
      lArmZ = -0.32;
      lForeX = -0.45;
      batX = 0.12;
      batZ = 0.05;
      headX = -0.18;
      headY = 0;
    } else if (isOut) {
      // Classic slumped disappointed batter look
      hipsY = 0.78;
      torsoX = 0.40;
      torsoY = 0.0;
      headX = 0.36;
      rArmX = -0.18;
      rArmZ = 0.22;
      rForeX = -0.42;
      lArmX = -0.22;
      lArmZ = -0.26;
      lForeX = -0.40;
      batX = 0.22;
      batZ = 0.06;
    }

    const rate = swingP > 0 && swingP < 1 ? 26 : 12;
    batterRig.root.rotation.y = dampAngle(batterRig.root.rotation.y, rootYaw, rate, dt);
    batterRig.hips.position.y = damp(batterRig.hips.position.y, hipsY, rate, dt);
    batterRig.torso.rotation.x = damp(batterRig.torso.rotation.x, torsoX, rate, dt);
    batterRig.torso.rotation.y = damp(batterRig.torso.rotation.y, torsoY, rate, dt);
    batterRig.torso.rotation.z = damp(batterRig.torso.rotation.z, torsoZ, rate, dt);
    batterRig.head.rotation.x = damp(batterRig.head.rotation.x, headX, rate, dt);
    batterRig.head.rotation.y = dampAngle(batterRig.head.rotation.y, headY, rate, dt);

    batterRig.leftLeg.rotation.x = damp(batterRig.leftLeg.rotation.x, lLegX, rate, dt);
    batterRig.leftKnee.rotation.x = damp(batterRig.leftKnee.rotation.x, lKneeX, rate, dt);
    batterRig.rightLeg.rotation.x = damp(batterRig.rightLeg.rotation.x, rLegX, rate, dt);
    batterRig.rightKnee.rotation.x = damp(batterRig.rightKnee.rotation.x, rKneeX, rate, dt);

    batterRig.rightArm.rotation.x = damp(batterRig.rightArm.rotation.x, rArmX, rate, dt);
    batterRig.rightArm.rotation.z = damp(batterRig.rightArm.rotation.z, rArmZ, rate, dt);
    batterRig.rightForearm.rotation.x = damp(batterRig.rightForearm.rotation.x, rForeX, rate, dt);
    batterRig.leftArm.rotation.x = damp(batterRig.leftArm.rotation.x, lArmX, rate, dt);
    batterRig.leftArm.rotation.z = damp(batterRig.leftArm.rotation.z, lArmZ, rate, dt);
    batterRig.leftForearm.rotation.x = damp(batterRig.leftForearm.rotation.x, lForeX, rate, dt);

    batPivot.rotation.x = damp(batPivot.rotation.x, batX, rate, dt);
    batPivot.rotation.y = damp(batPivot.rotation.y, batY, rate, dt);
    batPivot.rotation.z = damp(batPivot.rotation.z, batZ, rate, dt);

    // --- Two-Handed Exact 2-Bone Analytical IK (welds top left glove onto upper bat handle to ~0.00m) ---
    if (!isHitCelebrate && !isOut) {
      batterRig.root.updateMatrixWorld(true);
      const gripTarget = new THREE.Vector3(0, 0.075, 0); // top of rubber handle above right glove
      batPivot.localToWorld(gripTarget);
      batterRig.torso.worldToLocal(gripTarget);

      const sx = batterRig.leftArm.position.x;
      const sy = batterRig.leftArm.position.y;
      const sz = batterRig.leftArm.position.z;
      const toTarget = new THREE.Vector3(gripTarget.x - sx, gripTarget.y - sy, gripTarget.z - sz);
      const rawDist = toTarget.length();

      const L1 = 0.21;
      const L2 = 0.265;
      if (rawDist > 0.05) {
        const d = THREE.MathUtils.clamp(rawDist, Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.004);
        const dir = toTarget.multiplyScalar(1 / rawDist);

        // Elbow flexion angle (Law of Cosines)
        const cosElbow = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
        const elbowFlex = Math.PI - Math.acos(cosElbow);

        // Upper-arm offset angle from target ray (Law of Cosines)
        const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
        const alpha = Math.acos(cosAlpha);

        // Pole vector keeps elbow angled outward-forward naturally (pointing toward bowler!)
        const pole = new THREE.Vector3(0.48, -0.10, 0.87).normalize();
        const bendOut = pole.clone().addScaledVector(dir, -pole.dot(dir));
        if (bendOut.lengthSq() < 1e-5) bendOut.set(1, 0, 0);
        bendOut.normalize();

        // Exact unit vector for upper arm (local -Y)
        const upperDir = dir.clone()
          .multiplyScalar(Math.cos(alpha))
          .addScaledVector(bendOut, Math.sin(alpha))
          .normalize();

        // Build exact right-handed basis so negative forearm X-rotation bends straight back to gripTarget
        const yAxis = upperDir.clone().negate();
        const zAxis = bendOut.clone().negate().addScaledVector(upperDir, bendOut.dot(upperDir)).normalize();
        const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
        const basisMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);

        batterRig.leftArm.quaternion.setFromRotationMatrix(basisMat);
        batterRig.leftForearm.rotation.set(-elbowFlex, 0, 0);
      }
    }
  }

  function updateBowler(dt, t, ctx) {
    const phase = ctx.phase || 'READY';
    const outcome = ctx.lastOutcome || '';
    const isWicketCelebrate =
      phase === 'WICKET' ||
      ((phase === 'BALL_DEAD' || phase === 'MATCH_OVER') && (outcome === 'BOWLED' || outcome === 'CAUGHT' || outcome === 'OUT'));

    // Show ball visibly in bowler's right hand until release moment (runupProgress >= 0.85)
    const released = Boolean(ctx.bowlerReleased) || (phase === 'RUNUP' && (ctx.runupProgress ?? localRunupProgress) >= 0.85);
    handBallGroup.visible =
      phase === 'TITLE' ||
      phase === 'READY' ||
      (phase === 'RUNUP' && !released);

    if (phase === 'RUNUP') {
      if (typeof ctx.runupProgress === 'number') {
        localRunupProgress = THREE.MathUtils.clamp(ctx.runupProgress, 0, 1);
      } else {
        localRunupProgress = Math.min(1, localRunupProgress + dt / 1.15);
      }
      bowlerFollowTimer = 0;

      const p = localRunupProgress;
      const z = THREE.MathUtils.lerp(bowler.startZ, bowler.releaseZ, Math.min(1, p / 0.88));
      bowlerRig.root.position.z = z;
      bowlerRig.root.position.x = damp(bowlerRig.root.position.x, 0.32, 10, dt);
      bowlerRig.root.rotation.y = 0;

      if (p < 0.72) {
        // Energetic acceleration run-up stride
        applyRunPose(bowlerRig, t * 14.5, 0.75 + p * 0.45);
      } else {
        // Gather leap & true overarm windmill bowling action (down -> back -> up -> forward toward +Z)
        const ap = THREE.MathUtils.clamp((p - 0.72) / 0.28, 0, 1);
        const hop = Math.sin(Math.min(1, ap * 1.45) * Math.PI) * 0.42;
        bowlerRig.hips.position.y = 0.84 + hop;
        bowlerRig.torso.rotation.x = 0.16 + ap * 0.24;
        bowlerRig.torso.rotation.y = THREE.MathUtils.lerp(0.65, -0.58, ap);
        bowlerRig.head.rotation.x = -0.14;

        // Positive rotX sweeps right arm back (-Z), overhead (+Y) at release, then forward (+Z)
        bowlerRig.rightArm.rotation.x = 0.25 + ap * Math.PI * 1.55;
        bowlerRig.rightArm.rotation.z = -0.16;
        bowlerRig.rightForearm.rotation.x = -0.06;

        // High front-arm pull-down guide (raised forward -PI*0.75, pulling down toward chest)
        bowlerRig.leftArm.rotation.x = THREE.MathUtils.lerp(-2.35, -0.15, ap);
        bowlerRig.leftArm.rotation.z = 0.22;
        bowlerRig.leftForearm.rotation.x = -0.45;

        bowlerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(-0.65, 0.55, ap);
        bowlerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(0.55, -0.65, ap);
        bowlerRig.leftKnee.rotation.x = 0.3;
        bowlerRig.rightKnee.rotation.x = 0.35;
      }
      bowler._followThroughZ = bowlerRig.root.position.z;
    } else if (phase === 'BALL_FLIGHT') {
      // Smooth follow-through trot past crease
      bowlerFollowTimer += dt;
      const ft = Math.min(1, bowlerFollowTimer / 0.8);
      bowlerRig.root.position.z = THREE.MathUtils.lerp(bowler.releaseZ, bowler.releaseZ + 2.8, 1 - Math.pow(1 - ft, 2));
      if (ft < 0.78) {
        applyRunPose(bowlerRig, t * 11, (1 - ft) * 0.85 + 0.18);
      } else {
        resetRigPose(bowlerRig);
        bowlerRig.hips.position.y = 0.84 + Math.sin(t * 4.2) * 0.02;
      }
    } else if (isWicketCelebrate) {
      // Signature wings-out airplane wicket celebration!
      const hop = Math.abs(Math.sin(t * 8.2)) * 0.16;
      const bank = Math.sin(t * 3.8) * 0.22;
      bowlerRig.hips.position.y = 0.84 + hop;
      bowlerRig.torso.rotation.x = damp(bowlerRig.torso.rotation.x, 0.26, 10, dt);
      bowlerRig.torso.rotation.y = damp(bowlerRig.torso.rotation.y, Math.sin(t * 3.2) * 0.25, 10, dt);
      bowlerRig.torso.rotation.z = bank;
      bowlerRig.rightArm.rotation.x = -0.18;
      bowlerRig.rightArm.rotation.z = -1.42;
      bowlerRig.rightForearm.rotation.x = -0.08;
      bowlerRig.leftArm.rotation.x = -0.18;
      bowlerRig.leftArm.rotation.z = 1.42;
      bowlerRig.leftForearm.rotation.x = -0.08;
      bowlerRig.leftLeg.rotation.x = Math.sin(t * 10) * 0.48;
      bowlerRig.rightLeg.rotation.x = -Math.sin(t * 10) * 0.48;
      bowlerRig.leftKnee.rotation.x = 0.35;
      bowlerRig.rightKnee.rotation.x = 0.35;
    } else if (phase === 'BALL_HIT') {
      // Watch ball fly toward outfield!
      bowlerRig.hips.position.y = damp(bowlerRig.hips.position.y, 0.84, 10, dt);
      bowlerRig.torso.rotation.x = damp(bowlerRig.torso.rotation.x, 0.04, 8, dt);
      bowlerRig.torso.rotation.y = damp(bowlerRig.torso.rotation.y, 0, 8, dt);
      bowlerRig.torso.rotation.z = damp(bowlerRig.torso.rotation.z, 0, 8, dt);
      bowlerRig.leftArm.rotation.x = damp(bowlerRig.leftArm.rotation.x, -0.25, 8, dt);
      bowlerRig.rightArm.rotation.x = damp(bowlerRig.rightArm.rotation.x, -0.25, 8, dt);
      bowlerRig.leftArm.rotation.z = 0.22;
      bowlerRig.rightArm.rotation.z = -0.22;
      bowlerRig.leftLeg.rotation.x = damp(bowlerRig.leftLeg.rotation.x, 0, 8, dt);
      bowlerRig.rightLeg.rotation.x = damp(bowlerRig.rightLeg.rotation.x, 0, 8, dt);
      bowlerRig.leftKnee.rotation.x = damp(bowlerRig.leftKnee.rotation.x, 0, 8, dt);
      bowlerRig.rightKnee.rotation.x = damp(bowlerRig.rightKnee.rotation.x, 0, 8, dt);
      if (ctx.ballPos) {
        const lookYaw = Math.atan2(ctx.ballPos.x - bowlerRig.root.position.x, ctx.ballPos.z - bowlerRig.root.position.z);
        bowlerRig.root.rotation.y = dampAngle(bowlerRig.root.rotation.y, lookYaw, 6, dt);
      }
    } else {
      // READY / TITLE / BALL_DEAD / OVER_COMPLETE -> walk cleanly back with authentic ball-polish rub
      localRunupProgress = 0;
      bowlerFollowTimer = 0;
      bowlerRig.root.position.x = damp(bowlerRig.root.position.x, 0.32, 6, dt);
      bowlerRig.root.position.z = damp(bowlerRig.root.position.z, bowler.startZ, 5.5, dt);
      bowlerRig.root.rotation.y = dampAngle(bowlerRig.root.rotation.y, 0, 8, dt);

      const breathe = Math.sin(t * 2.6 + 1.2);
      const polish = phase === 'READY' ? Math.sin(t * 10.5) * 0.18 : 0;
      bowlerRig.hips.position.y = damp(bowlerRig.hips.position.y, 0.84 + breathe * 0.018, 10, dt);
      bowlerRig.torso.rotation.x = damp(bowlerRig.torso.rotation.x, 0.08, 8, dt);
      bowlerRig.torso.rotation.y = damp(bowlerRig.torso.rotation.y, 0, 8, dt);
      bowlerRig.torso.rotation.z = damp(bowlerRig.torso.rotation.z, 0, 8, dt);
      bowlerRig.head.rotation.x = damp(bowlerRig.head.rotation.x, phase === 'READY' ? 0.14 : 0, 8, dt);
      bowlerRig.leftArm.rotation.x = damp(bowlerRig.leftArm.rotation.x, -0.1 + breathe * 0.05, 8, dt);
      bowlerRig.rightArm.rotation.x = damp(bowlerRig.rightArm.rotation.x, -0.32 + polish, 10, dt);
      bowlerRig.leftArm.rotation.z = 0.14;
      bowlerRig.rightArm.rotation.z = -0.06;
      bowlerRig.leftForearm.rotation.x = -0.25;
      bowlerRig.rightForearm.rotation.x = -0.68 - Math.abs(polish) * 0.4;
      bowlerRig.leftLeg.rotation.x = damp(bowlerRig.leftLeg.rotation.x, 0, 8, dt);
      bowlerRig.rightLeg.rotation.x = damp(bowlerRig.rightLeg.rotation.x, 0, 8, dt);
      bowlerRig.leftKnee.rotation.x = damp(bowlerRig.leftKnee.rotation.x, 0, 8, dt);
      bowlerRig.rightKnee.rotation.x = damp(bowlerRig.rightKnee.rotation.x, 0, 8, dt);
    }
  }

  function updateKeeper(dt, t, ctx) {
    const phase = ctx.phase || 'READY';
    const ballPos = ctx.ballPos;
    let targetX = keeperHomeX;
    let reactLeap = 0;

    if (ballPos && (phase === 'BALL_FLIGHT' || phase === 'BALL_DEAD')) {
      // Track ball lateral line while keeping central stumps/close-cam sightline clear
      const rawTrack = THREE.MathUtils.clamp(keeperHomeX + ballPos.x * 0.65, -1.65, 1.85);
      targetX = ballPos.z > pitch.batterStumpZ - 1.2 ? THREE.MathUtils.clamp(ballPos.x * 0.9, -1.65, 1.65) : Math.max(0.55, rawTrack);
      // React leap/gloves-up when ball zips past the batter zone toward keeper
      if (ballPos.z > pitch.batterStumpZ - 1.2 && ballPos.z < keeperHomeZ + 1.5) {
        reactLeap = THREE.MathUtils.clamp(ballPos.y * 0.35, 0.08, 0.42);
        keeperJumpPhase = 0.45;
      }
    }

    if (keeperJumpPhase > 0) {
      keeperJumpPhase = Math.max(0, keeperJumpPhase - dt);
    }

    keeper.pos.x = damp(keeper.pos.x, targetX, 8, dt);
    keeper.pos.z = damp(keeper.pos.z, keeperHomeZ, 8, dt);
    keeperRig.root.rotation.y = dampAngle(keeperRig.root.rotation.y, Math.PI + keeper.pos.x * 0.12, 8, dt);

    const isAlert = phase === 'RUNUP' || phase === 'BALL_FLIGHT';
    const bounce = Math.sin(t * (isAlert ? 6.2 : 3.1)) * 0.024;
    const squatY = phase === 'WICKET' ? 0.94 + Math.abs(Math.sin(t * 9)) * 0.25 : 0.62 + bounce + reactLeap * 0.5;

    keeperRig.hips.position.y = damp(keeperRig.hips.position.y, squatY, 12, dt);
    keeperRig.torso.rotation.x = damp(keeperRig.torso.rotation.x, phase === 'WICKET' ? -0.1 : 0.56 - reactLeap * 0.5, 10, dt);
    keeperRig.head.rotation.x = damp(keeperRig.head.rotation.x, phase === 'WICKET' ? -0.15 : -0.45, 10, dt);

    // Wide crouched legs
    keeperRig.leftLeg.rotation.x = damp(keeperRig.leftLeg.rotation.x, phase === 'WICKET' ? 0 : -0.78, 10, dt);
    keeperRig.rightLeg.rotation.x = damp(keeperRig.rightLeg.rotation.x, phase === 'WICKET' ? 0 : -0.78, 10, dt);
    keeperRig.leftLeg.rotation.z = phase === 'WICKET' ? 0.06 : 0.18;
    keeperRig.rightLeg.rotation.z = phase === 'WICKET' ? -0.06 : -0.18;
    keeperRig.leftKnee.rotation.x = damp(keeperRig.leftKnee.rotation.x, phase === 'WICKET' ? 0 : 1.05, 10, dt);
    keeperRig.rightKnee.rotation.x = damp(keeperRig.rightKnee.rotation.x, phase === 'WICKET' ? 0 : 1.05, 10, dt);

    // Chunky keeping gloves cupped ready (or raised cheering on wicket)
    if (phase === 'WICKET') {
      keeperRig.leftArm.rotation.x = -2.4 + Math.sin(t * 10) * 0.2;
      keeperRig.rightArm.rotation.x = -2.4 - Math.sin(t * 10) * 0.2;
      keeperRig.leftArm.rotation.z = 0.3;
      keeperRig.rightArm.rotation.z = -0.3;
    } else if (keeperJumpPhase > 0) {
      keeperRig.leftArm.rotation.x = -1.45;
      keeperRig.rightArm.rotation.x = -1.45;
      keeperRig.leftArm.rotation.z = 0.22;
      keeperRig.rightArm.rotation.z = -0.22;
      keeperRig.leftForearm.rotation.x = -0.4;
      keeperRig.rightForearm.rotation.x = -0.4;
    } else {
      keeperRig.leftArm.rotation.x = -0.82;
      keeperRig.rightArm.rotation.x = -0.82;
      keeperRig.leftArm.rotation.z = 0.16;
      keeperRig.rightArm.rotation.z = -0.16;
      keeperRig.leftForearm.rotation.x = -0.65;
      keeperRig.rightForearm.rotation.x = -0.65;
    }
  }

  function updateFielders(dt, t, ctx) {
    const phase = ctx.phase || 'READY';
    const ballPos = ctx.ballPos;
    const isWicket = phase === 'WICKET';

    for (let i = 0; i < fielders.length; i++) {
      const f = fielders[i];
      const rig = f._rig;

      // Sync group position from pos (which fielding.js updates)
      f.pos.y = 0;
      f.group.position.x = f.pos.x;
      f.group.position.z = f.pos.z;
      f.group.position.y = 0;

      // Detect motion to auto-drive heading & stride smoothly
      const dx = f.pos.x - f._prevX;
      const dz = f.pos.z - f._prevZ;
      const moveSpeed = Math.hypot(dx, dz) / Math.max(dt, 0.001);
      f._prevX = f.pos.x;
      f._prevZ = f.pos.z;

      let targetYaw = f.heading;
      if (f.chasing && moveSpeed > 0.35) {
        targetYaw = Math.atan2(dx, dz);
      } else if (ballPos && phase === 'BALL_HIT') {
        targetYaw = Math.atan2(ballPos.x - f.pos.x, ballPos.z - f.pos.z);
      } else if (!f.chasing) {
        targetYaw = Math.atan2(0 - f.pos.x, pitch.idealHitZ - f.pos.z);
      }

      f.heading = dampAngle(f.heading, targetYaw, 10, dt);
      f.group.rotation.y = f.heading;

      // Diving lunge pose if diving!
      if (f.diveTimer > 0) {
        rig.hips.position.y = damp(rig.hips.position.y, 0.38, 16, dt);
        rig.hips.rotation.x = damp(rig.hips.rotation.x, 1.18, 16, dt);
        rig.leftArm.rotation.x = -2.7;
        rig.rightArm.rotation.x = -2.7;
        rig.leftLeg.rotation.x = 0.2;
        rig.rightLeg.rotation.x = 0.35;
        continue;
      } else {
        rig.hips.rotation.x = damp(rig.hips.rotation.x, 0, 12, dt);
      }

      if (f.chasing || moveSpeed > 0.65) {
        const sprintRate = THREE.MathUtils.clamp(moveSpeed * 1.4, 9, 17);
        f._stridePhase += dt * sprintRate;
        applyRunPose(rig, f._stridePhase, 1.0);
      } else if (isWicket) {
        // Excited cheering hop!
        rig.hips.position.y = 0.84 + Math.abs(Math.sin(t * 7.5 + f._phaseOffset)) * 0.16;
        rig.torso.rotation.x = -0.08;
        rig.leftArm.rotation.x = -2.35;
        rig.rightArm.rotation.x = -2.35;
        rig.leftArm.rotation.z = 0.3;
        rig.rightArm.rotation.z = -0.3;
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.leftKnee.rotation.x = 0;
        rig.rightKnee.rotation.x = 0;
      } else {
        // Alert sporty ready bounce watching the batter
        const alertBounce = Math.sin(t * (phase === 'BALL_FLIGHT' ? 5.2 : 2.7) + f._phaseOffset) * 0.024;
        const crouch = phase === 'RUNUP' || phase === 'BALL_FLIGHT' ? 0.77 : 0.82;
        rig.hips.position.y = damp(rig.hips.position.y, crouch + alertBounce, 10, dt);
        rig.torso.rotation.x = damp(rig.torso.rotation.x, phase === 'BALL_FLIGHT' ? 0.28 : 0.12, 8, dt);
        rig.torso.rotation.y = damp(rig.torso.rotation.y, 0, 8, dt);
        rig.head.rotation.x = damp(rig.head.rotation.x, -0.1, 8, dt);
        rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, -0.35, 8, dt);
        rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, -0.35, 8, dt);
        rig.leftArm.rotation.z = 0.22;
        rig.rightArm.rotation.z = -0.22;
        rig.leftForearm.rotation.x = -0.55;
        rig.rightForearm.rotation.x = -0.55;
        rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, -0.16, 8, dt);
        rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, -0.16, 8, dt);
        rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, 0.22, 8, dt);
        rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, 0.22, 8, dt);
      }
    }
  }

  function updateUmpire(dt, t, ctx) {
    const signal = ctx.umpireSignal || 'idle';
    const rig = umpireRig;

    let lArmX = -0.05;
    let lArmZ = 0.16;
    let lForeX = -0.18;
    let rArmX = -0.05;
    let rArmZ = -0.16;
    let rForeX = -0.18;
    let torsoX = 0.02;

    if (signal === 'six') {
      // Both arms raised high overhead!
      lArmX = -3.02;
      lArmZ = 0.12;
      lForeX = -0.05;
      rArmX = -3.02;
      rArmZ = -0.12;
      rForeX = -0.05;
      torsoX = -0.06;
    } else if (signal === 'four') {
      // Classic sweeping horizontal boundary wave across chest!
      const wave = Math.sin(t * 9.5) * 0.42;
      rArmX = -1.48;
      rArmZ = -0.45 + wave;
      rForeX = -0.15;
    } else if (signal === 'out') {
      // Authoritative raised right arm!
      rArmX = -2.95;
      rArmZ = -0.08;
      rForeX = -0.08;
      torsoX = -0.04;
    } else if (signal === 'wide') {
      // Both arms outstretched horizontally to sides
      lArmX = -0.08;
      lArmZ = 1.52;
      lForeX = -0.05;
      rArmX = -0.08;
      rArmZ = -1.52;
      rForeX = -0.05;
    } else {
      // Relaxed umpire breathing at bowler's end
      const breathe = Math.sin(t * 2.1 + 0.5) * 0.02;
      torsoX = breathe;
      lArmZ = 0.14 + breathe * 0.5;
      rArmZ = -0.14 - breathe * 0.5;
    }

    const rate = 11;
    rig.hips.position.y = damp(rig.hips.position.y, 0.84 + Math.sin(t * 2.1) * 0.012, rate, dt);
    rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoX, rate, dt);
    rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, lArmX, rate, dt);
    rig.leftArm.rotation.z = damp(rig.leftArm.rotation.z, lArmZ, rate, dt);
    rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, lForeX, rate, dt);
    rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, rArmX, rate, dt);
    rig.rightArm.rotation.z = damp(rig.rightArm.rotation.z, rArmZ, rate, dt);
    rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, rForeX, rate, dt);
  }

  function update(dt, elapsed = 0, ctx = {}) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    const t = Number.isFinite(ctx.elapsed) ? ctx.elapsed : elapsed;

    updateBatter(safeDt, t, ctx);
    updateBowler(safeDt, t, ctx);
    updateKeeper(safeDt, t, ctx);
    updateFielders(safeDt, t, ctx);
    updateUmpire(safeDt, t, ctx);
  }

  function reset() {
    localRunupProgress = 0;
    bowlerFollowTimer = 0;
    keeperJumpPhase = 0;

    batterRig.root.position.set(batterHomeX, 0, batterHomeZ);
    batterRig.root.rotation.y = batterBaseYaw;
    resetRigPose(batterRig);
    batPivot.rotation.set(0.55, -0.25, 0.32);

    bowlerRig.root.position.set(0.32, 0, bowler.startZ);
    bowlerRig.root.rotation.y = 0;
    handBallGroup.visible = true;
    resetRigPose(bowlerRig);

    keeper.pos.copy(keeper.homePos);
    keeper.chasing = false;
    keeper.diveTimer = 0;
    keeperRig.root.rotation.y = Math.PI + 0.14;
    resetRigPose(keeperRig);

    for (let i = 0; i < fielders.length; i++) {
      const f = fielders[i];
      f.pos.copy(f.homePos);
      f.group.position.copy(f.homePos);
      f.heading = Math.atan2(0 - f.homePos.x, pitch.idealHitZ - f.homePos.z);
      f.group.rotation.y = f.heading;
      f.chasing = false;
      f.diveTimer = 0;
      f._prevX = f.homePos.x;
      f._prevZ = f.homePos.z;
      resetRigPose(f._rig);
    }

    umpireRig.root.position.set(-1.15, 0, -11.4);
    umpireRig.root.rotation.y = 0;
    resetRigPose(umpireRig);
  }

  return {
    batter,
    bowler,
    keeper,
    fielders,
    umpire,
    update,
    reset,
  };
}
