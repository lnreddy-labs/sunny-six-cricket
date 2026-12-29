import * as THREE from 'three';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

function dampScalar(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function springStep(pos, vel, target, omega, dt) {
  // Critically damped analytical spring step for rock-solid smoothness
  const steps = dt > 0.025 ? 2 : 1;
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const f = 1 + 2 * h * omega;
    const oo = omega * omega;
    const hoo = h * oo;
    const hhoo = h * hoo;
    const detInv = 1 / (f + hhoo);
    const detX = f * pos + h * vel + hhoo * target;
    const detV = vel + hoo * (target - pos);
    pos = detX * detInv;
    vel = detV * detInv;
  }
  return [pos, vel];
}

export function createCameraController(camera, config = {}) {
  const pitch = config.PITCH || {};
  const field = config.FIELD || {};
  const states = config.STATES || {
    TITLE: 'TITLE',
    READY: 'READY',
    RUNUP: 'RUNUP',
    BALL_FLIGHT: 'BALL_FLIGHT',
    BALL_HIT: 'BALL_HIT',
    BALL_DEAD: 'BALL_DEAD',
    WICKET: 'WICKET',
    OVER_COMPLETE: 'OVER_COMPLETE',
    MATCH_OVER: 'MATCH_OVER',
  };

  const batterStumpZ = pitch.batterStumpZ ?? 10.06;
  const boundaryRadius = field.boundaryRadius ?? 52;
  const maxCamRadius = Math.max(30, boundaryRadius - 6);

  const baseFov = camera && typeof camera.fov === 'number' ? camera.fov : 48;
  let mode = 'broadcast';
  let replayMode = null;
  let initialized = false;
  let lastPhase = null;
  let hitElapsed = 0;

  // Track soaring lofted hits for epic upward sky framing
  let loftBlend = 0;
  let peakHitHeight = 0;

  // Dynamic spring state
  const currentPos = new THREE.Vector3(0, 4.15, 17.8);
  const currentPosVel = new THREE.Vector3();
  const currentLook = new THREE.Vector3(0, 1.05, -2.5);
  const currentLookVel = new THREE.Vector3();

  // FOV punch state
  let fovOffset = 0;
  let fovVel = 0;
  let dynamicFovTarget = 0;

  // Screen shake state
  let shakeMag = 0;
  let shakeTime = 0;

  // Pre-allocated scratch vectors
  const _desiredPos = new THREE.Vector3();
  const _desiredLook = new THREE.Vector3();
  const _ballPos = new THREE.Vector3();
  const _ballVel = new THREE.Vector3();
  const _targetPos = new THREE.Vector3();
  const _shotDir = new THREE.Vector3();
  const _shakeOffset = new THREE.Vector3();

  function setMode(nextMode) {
    if (nextMode === 'broadcast' || nextMode === 'close') {
      mode = nextMode;
    }
  }

  function setReplayMode(nextMode) {
    if (nextMode === 'stump' || nextMode === 'bowler') {
      replayMode = nextMode;
    } else {
      replayMode = null;
    }
  }

  function shake(amount = 0.25) {
    shakeMag = clamp(shakeMag + Math.max(0, amount), 0, 1.25);
  }

  function punchFov(amount = 5.0) {
    // Instant crisp kick that springs smoothly back to baseFov
    fovOffset = clamp(fovOffset + amount, -10, 16);
    fovVel = amount * 0.6;
  }

  function dampVecSpring(vec, vel, target, omega, dt) {
    let r = springStep(vec.x, vel.x, target.x, omega, dt);
    vec.x = r[0]; vel.x = r[1];
    r = springStep(vec.y, vel.y, target.y, omega, dt);
    vec.y = r[0]; vel.y = r[1];
    r = springStep(vec.z, vel.z, target.z, omega, dt);
    vec.z = r[0]; vel.z = r[1];
  }

  function clampInsideBowl(pos, maxR) {
    const rSq = pos.x * pos.x + pos.z * pos.z;
    if (rSq > maxR * maxR) {
      const inv = maxR / Math.sqrt(rSq);
      pos.x *= inv;
      pos.z *= inv;
    }
    if (pos.y < 1.35) pos.y = 1.35;
  }

  function getPortraitFactor() {
    const aspect = camera && typeof camera.aspect === 'number' ? camera.aspect : 1.77;
    return clamp((0.95 - aspect) / 0.5, 0, 1);
  }

  function applyBattingFraming(aimAngle, ballPos, inFlight) {
    const aimSin = Math.sin(clamp(aimAngle || 0, -1.2, 1.2));
    const bx = ballPos ? clamp(ballPos.x, -3.5, 3.5) : 0;
    const by = ballPos ? clamp(ballPos.y, 0, 5.5) : 1.0;
    const pFactor = getPortraitFactor();

    if (mode === 'close') {
      _desiredPos.set(
        -0.25 + aimSin * 0.42 + (inFlight ? bx * 0.14 : 0),
        2.5 + pFactor * 0.45 + (inFlight ? clamp((by - 1.2) * 0.08, -0.1, 0.24) : 0),
        13.85 + pFactor * 1.9 + (inFlight ? -0.3 : 0)
      );
      _desiredLook.set(
        aimSin * 0.25 + (inFlight ? bx * 0.26 : 0),
        1.0 - pFactor * 0.18 + (inFlight ? (by - 1.0) * 0.12 : 0),
        -3.5
      );
    } else {
      // Broadcast TV camera: pulls back slightly & tilts cleanly on portrait phones so batter sits above touch dock
      _desiredPos.set(
        aimSin * 0.72 + (inFlight ? bx * 0.15 : 0),
        3.45 + pFactor * 0.55 + (inFlight ? clamp((by - 1.35) * 0.1, -0.12, 0.28) : 0),
        17.65 + pFactor * 2.2 + (inFlight ? -0.35 : 0)
      );
      _desiredLook.set(
        aimSin * 0.28 + (inFlight ? bx * 0.28 : 0),
        1.45 - pFactor * 0.22 + (inFlight ? (by - 1.0) * 0.12 : 0),
        -4.5
      );
    }
  }

  function computeBallHitFraming(ballPos, ballVel, shotType, safeDt) {
    const distFromOrigin = Math.hypot(ballPos.x, ballPos.z);
    const dx = ballPos.x;
    const dz = ballPos.z - (batterStumpZ - 1.0);
    const shotDist = Math.hypot(dx, dz);

    if (ballPos.y > peakHitHeight) peakHitHeight = ballPos.y;
    const isLoftSignal =
      shotType === 'loft' ||
      (ballVel && ballVel.y > 7.2) ||
      ballPos.y > 4.8 ||
      peakHitHeight > 6.5;
    loftBlend = dampScalar(loftBlend, isLoftSignal ? 1 : 0, isLoftSignal ? 3.8 : 2.2, safeDt);

    // Direction of shot in XZ plane; blend with velocity when ball just left bat
    if (ballVel && ballVel.lengthSq() > 1.5 && hitElapsed < 0.45) {
      const vx = ballVel.x;
      const vz = ballVel.z;
      const vLen = Math.hypot(vx, vz) || 1;
      const pLen = shotDist || 1;
      const blend = clamp(hitElapsed / 0.45, 0, 1);
      _shotDir.set(
        lerp(vx / vLen, dx / pLen, blend),
        0,
        lerp(vz / vLen, dz / pLen, blend)
      );
    } else if (shotDist > 0.25) {
      _shotDir.set(dx / shotDist, 0, dz / shotDist);
    } else {
      _shotDir.set(0, 0, -1);
    }

    if (_shotDir.lengthSq() > 0.0001) {
      _shotDir.normalize();
    } else {
      _shotDir.set(0, 0, -1);
    }

    // Pull back and rise gracefully as the ball arcs; for towering lofts drop slightly lower
    // and tilt upward so the ball rockets dramatically across the golden-hour sky & stands!
    const arcFactor = clamp(hitElapsed / 0.72, 0, 1);
    const driveHeightBoost = clamp(ballPos.y * 0.42, 0, 8.0);
    const loftHeightBoost = clamp(ballPos.y * 0.14, 0, 3.2);
    const heightBoost = lerp(driveHeightBoost, loftHeightBoost, loftBlend);

    const basePullback = lerp(11.5, 16.5, arcFactor) + clamp(shotDist * 0.12, 0, 5.5);
    const pullback = basePullback + loftBlend * 4.8;

    // Position behind the shot line, offset slightly for cinematic diagonal framing
    const sideMag = lerp(1.6, 3.4, arcFactor) + loftBlend * 1.4;
    const sideOffsetX = -_shotDir.z * sideMag;
    const sideOffsetZ = _shotDir.x * sideMag;

    const camBaseY = lerp(lerp(5.2, 8.6, arcFactor), lerp(3.4, 5.1, arcFactor), loftBlend);

    _desiredPos.set(
      ballPos.x * lerp(0.36, 0.22, loftBlend) - _shotDir.x * pullback + sideOffsetX,
      camBaseY + heightBoost,
      clamp(ballPos.z * lerp(0.36, 0.22, loftBlend) - _shotDir.z * pullback + sideOffsetZ, -maxCamRadius, maxCamRadius)
    );

    // Keep camera smoothly inside the stadium bowl & above turf
    clampInsideBowl(_desiredPos, maxCamRadius);
    if (_desiredPos.y < 2.2) _desiredPos.y = 2.2;

    // Epic dynamic FOV breath on booming hits & towering sixes
    const ballSpeed = ballVel ? ballVel.length() : 0;
    const speedBreath = clamp((ballSpeed - 16) * 0.18, 0, 4.0);
    const skyBreath = loftBlend * clamp((ballPos.y - 2.5) * 0.28, 0, 3.2);
    dynamicFovTarget = clamp(speedBreath + skyBreath, 0, 6.8);

    // Look ahead & higher on soaring lofts so ball + sky + bowl canopy frame heroically
    const leadX = ballVel ? clamp(ballVel.x * 0.16, -5.5, 5.5) : 0;
    const leadZ = ballVel ? clamp(ballVel.z * 0.16, -5.5, 5.5) : 0;
    const lookYBias = lerp(ballPos.y * 0.72 + 0.85, ballPos.y * 0.86 + 1.15, loftBlend);
    _desiredLook.set(
      clamp(ballPos.x * 0.92 + leadX, -boundaryRadius, boundaryRadius),
      clamp(lookYBias, 0.7, 26),
      clamp(ballPos.z * 0.92 + leadZ, -boundaryRadius, boundaryRadius)
    );

    if (distFromOrigin > boundaryRadius * 0.75 && loftBlend < 0.4) {
      _desiredPos.y = Math.max(_desiredPos.y, 10.2);
    }
  }

  function update(dt, elapsed = 0, ctx = {}) {
    if (!camera) return;
    const safeDt = clamp(dt || 0.016, 0.0001, 0.05);
    const phase = ctx.phase || states.TITLE;
    const aimAngle = ctx.aimAngle ?? 0;

    const hasBall = Boolean(ctx.ballPos);
    if (hasBall) {
      _ballPos.set(ctx.ballPos.x, ctx.ballPos.y, ctx.ballPos.z);
    }
    const hasVel = Boolean(ctx.ballVel);
    if (hasVel) {
      _ballVel.set(ctx.ballVel.x, ctx.ballVel.y, ctx.ballVel.z);
    }

    if (phase !== lastPhase) {
      if (phase === states.BALL_HIT) {
        hitElapsed = 0;
        peakHitHeight = hasBall ? _ballPos.y : 0;
        loftBlend = ctx.shotType === 'loft' ? 0.35 : 0;
      } else if (phase === states.READY || phase === states.RUNUP) {
        loftBlend = 0;
        peakHitHeight = 0;
      }
      lastPhase = phase;
    }

    let posOmega = 6.2;
    let lookOmega = 8.0;
    dynamicFovTarget = 0;

    if (replayMode === 'stump') {
      // Dramatic low stump-cam behind batter's stumps looking down the pitch & shattered bails
      _desiredPos.set(0.45, 0.72, batterStumpZ + 1.15);
      _desiredLook.set(
        hasBall ? clamp(_ballPos.x * 0.18, -1.6, 1.6) : 0,
        hasBall ? clamp(_ballPos.y * 0.25 + 0.42, 0.42, 2.2) : 0.55,
        batterStumpZ - 3.2
      );
      posOmega = 9.0;
      lookOmega = 11.0;
      dynamicFovTarget = 4.5;
    } else if (replayMode === 'bowler') {
      // Dramatic bowler's-end angle watching follow-through & soaring ball across the stadium
      _desiredPos.set(-1.8, 2.3, -13.5);
      if (hasBall) {
        _desiredLook.set(
          clamp(_ballPos.x * 0.9, -boundaryRadius, boundaryRadius),
          clamp(_ballPos.y * 0.8 + 0.65, 0.7, 24),
          clamp(_ballPos.z * 0.9, -boundaryRadius, boundaryRadius)
        );
      } else {
        _desiredLook.set(0, 1.1, batterStumpZ * 0.45);
      }
      posOmega = 7.0;
      lookOmega = 9.5;
      dynamicFovTarget = 3.0;
    } else if (phase === states.TITLE) {
      // Graceful low panoramic orbit around the sunlit stadium, pitch, and characters
      const angle = elapsed * 0.12 + 0.55;
      const radius = 38.5 + Math.sin(elapsed * 0.18) * 3.5;
      const height = 10.8 + Math.sin(elapsed * 0.24) * 2.2;
      _desiredPos.set(
        Math.sin(angle) * radius,
        height,
        Math.cos(angle) * radius
      );
      _desiredLook.set(
        Math.sin(elapsed * 0.1) * 1.8,
        2.0 + Math.sin(elapsed * 0.16) * 0.4,
        1.0
      );
      posOmega = 2.8;
      lookOmega = 3.2;
      dynamicFovTarget = 2.0;
    } else if (phase === states.MATCH_OVER) {
      // Gentle golden-hour victory sweep around the ground
      const angle = elapsed * 0.16 + 0.25;
      const radius = 34.0 + Math.sin(elapsed * 0.21) * 2.5;
      const height = 11.5 + Math.sin(elapsed * 0.28) * 1.8;
      _desiredPos.set(
        Math.sin(angle) * radius,
        height,
        Math.cos(angle) * radius
      );
      _desiredLook.set(0, 2.2, 2.0);
      posOmega = 2.4;
      lookOmega = 2.8;
      dynamicFovTarget = 1.5;
    } else if (phase === states.WICKET) {
      // Quick tense push-in near the shattered stumps
      _desiredPos.set(2.8, 1.9, batterStumpZ + 3.14);
      _desiredLook.set(0, 0.5, batterStumpZ);
      posOmega = 8.5;
      lookOmega = 10.5;
      dynamicFovTarget = -4.0;
    } else if (phase === states.BALL_HIT && hasBall) {
      hitElapsed += safeDt;
      computeBallHitFraming(_ballPos, hasVel ? _ballVel : null, ctx.shotType, safeDt);
      posOmega = 4.6;
      lookOmega = 7.4;
    } else if (phase === states.BALL_FLIGHT) {
      applyBattingFraming(aimAngle, hasBall ? _ballPos : null, true);
      posOmega = 7.5;
      lookOmega = 11.0;
    } else if (phase === states.RUNUP) {
      applyBattingFraming(aimAngle, null, false);
      // Subtle anticipation sway during bowler run-up
      _desiredPos.y += Math.sin(elapsed * 1.6) * 0.04;
      posOmega = 6.2;
      lookOmega = 8.5;
    } else if (phase === states.BALL_DEAD || phase === states.OVER_COMPLETE) {
      if (hasBall && Math.hypot(_ballPos.x, _ballPos.z) > 15.0) {
        // Gently linger on a big hit / outfield stop before next delivery
        computeBallHitFraming(_ballPos, null, ctx.shotType, safeDt);
        posOmega = 2.6;
        lookOmega = 4.0;
      } else {
        applyBattingFraming(aimAngle, null, false);
        posOmega = 4.5;
        lookOmega = 6.0;
      }
    } else {
      // READY / fallback
      applyBattingFraming(aimAngle, null, false);
      posOmega = 5.4;
      lookOmega = 7.2;
    }

    // Optional explicit targetPos bias if caller supplies one
    if (ctx.targetPos) {
      _targetPos.set(ctx.targetPos.x, ctx.targetPos.y, ctx.targetPos.z);
      _desiredLook.lerp(_targetPos, phase === states.WICKET ? 0.35 : 0.25);
    }

    if (!initialized) {
      currentPos.copy(_desiredPos);
      currentLook.copy(_desiredLook);
      currentPosVel.set(0, 0, 0);
      currentLookVel.set(0, 0, 0);
      initialized = true;
    } else {
      dampVecSpring(currentPos, currentPosVel, _desiredPos, posOmega, safeDt);
      dampVecSpring(currentLook, currentLookVel, _desiredLook, lookOmega, safeDt);
    }

    // Decaying multi-frequency micro screen shake
    shakeTime += safeDt;
    if (shakeMag > 0.001) {
      const s = shakeMag * shakeMag * 1.35 + shakeMag * 0.18;
      _shakeOffset.set(
        (Math.sin(shakeTime * 57.3) * 0.6 + Math.sin(shakeTime * 93.7) * 0.4) * s,
        (Math.cos(shakeTime * 64.1) * 0.6 + Math.sin(shakeTime * 111.3) * 0.4) * s,
        (Math.sin(shakeTime * 43.9) * 0.5) * s
      );
      shakeMag = Math.max(0, shakeMag * Math.exp(-7.8 * safeDt) - safeDt * 0.08);
    } else {
      shakeMag = 0;
      _shakeOffset.set(0, 0, 0);
    }

    camera.position.copy(currentPos).add(_shakeOffset);
    camera.lookAt(
      currentLook.x + _shakeOffset.x * 0.45,
      currentLook.y + _shakeOffset.y * 0.45,
      currentLook.z
    );

    // Smooth FOV punch + dynamic flight FOV breath
    const fovRes = springStep(fovOffset, fovVel, 0, 8.5, safeDt);
    fovOffset = fovRes[0];
    fovVel = fovRes[1];
    if (Math.abs(fovOffset) < 0.01 && Math.abs(fovVel) < 0.01) {
      fovOffset = 0;
      fovVel = 0;
    }
    const pFovBoost = getPortraitFactor() * 16;
    const targetFov = clamp(baseFov + pFovBoost + dynamicFovTarget + fovOffset, 34, 84);
    const nextFov = dampScalar(camera.fov, targetFov, 14, safeDt);
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }

  return {
    setMode,
    setReplayMode,
    shake,
    punchFov,
    update,
  };
}
