import * as THREE from 'three';

/**
 * Helper to read/update a fielder's position cleanly regardless of whether
 * the entity exposes { group, pos, homePos } or direct Three.js Object3D.
 */
function getFielderPos(fielder) {
  if (!fielder) return null;
  if (fielder.pos) return fielder.pos;
  if (fielder.group) return fielder.group.position;
  return null;
}

function syncFielderVisual(fielder, heading) {
  if (!fielder) return;
  if (fielder.group && fielder.pos) {
    fielder.group.position.x = fielder.pos.x;
    fielder.group.position.z = fielder.pos.z;
    if (typeof heading === 'number') {
      fielder.heading = heading;
      fielder.group.rotation.y = heading;
    }
  }
}

/**
 * Creates the fielding simulation & stump collision checker.
 */
export function createFieldingController(config, fielders = [], keeper = null) {
  const boundaryRadius = config.FIELD.boundaryRadius;
  const innerCircleRadius = config.FIELD.innerCircleRadius;
  const stumpZ = config.PITCH.batterStumpZ;
  const halfStumpWidth = config.PITCH.stumpSpacing + 0.055;
  const maxStumpHeight = config.PITCH.stumpHeight + 0.06;

  let hitElapsed = 0;
  let lastBallHitOrigin = null;

  // Scratch vectors to avoid per-frame allocations
  const _target = new THREE.Vector3();

  function moveFielderToward(fielder, tx, tz, speed, dt) {
    const pos = getFielderPos(fielder);
    if (!pos) return Infinity;

    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.08) {
      const step = Math.min(dist, speed * dt);
      const inv = step / dist;
      pos.x += dx * inv;
      pos.z += dz * inv;

      // Clamp softly inside boundary cushion so diving fielders don't clip the rope
      const radial = Math.hypot(pos.x, pos.z);
      const maxFielderR = boundaryRadius - 1.35;
      if (radial > maxFielderR) {
        const s = maxFielderR / radial;
        pos.x *= s;
        pos.z *= s;
      }

      const heading = Math.atan2(dx, dz);
      syncFielderVisual(fielder, heading);
    }

    return Math.hypot(tx - pos.x, tz - pos.z);
  }

  /**
   * Computes fair runs (0..3) from distance traveled & time to stop/field.
   */
  function computeRuns(travelDist, fieldedQuickly, inInnerCircle) {
    if (travelDist < 10.5) return 0;
    if (travelDist < 24.5) {
      if (fieldedQuickly && inInnerCircle) return 0;
      return 1;
    }
    if (travelDist < 38.5) {
      return fieldedQuickly && travelDist < 29 ? 1 : 2;
    }
    return 3;
  }

  function makeRunOutcome(runs, ballState) {
    const peakHeight = ballState?.peakHeight ?? ballState?.maxHeight ?? 0;
    if (runs <= 0) {
      return { resolved: true, outcome: 'DOT', runs: 0, label: 'DOT BALL', isBoundary: false, peakHeight };
    }
    if (runs === 1) {
      return { resolved: true, outcome: 'RUN', runs: 1, label: '1 RUN', isBoundary: false, peakHeight };
    }
    return {
      resolved: true,
      outcome: 'RUN',
      runs,
      label: `${runs} RUNS`,
      isBoundary: false,
      peakHeight,
    };
  }

  /**
   * Runs each tick during BALL_HIT.
   * Returns { resolved: false } while live, or outcome descriptor once resolved.
   */
  function evaluateHit(ballState, prevPos, dt, state) {
    if (!ballState || !ballState.active) {
      return { resolved: false };
    }

    // Track per-hit elapsed clock
    if (ballState.hitOrigin !== lastBallHitOrigin) {
      lastBallHitOrigin = ballState.hitOrigin;
      hitElapsed = 0;
    }
    hitElapsed += dt;

    const prevDist = prevPos ? Math.hypot(prevPos.x, prevPos.z) : 0;
    const currDist = Math.hypot(ballState.pos.x, ballState.pos.z);

    // 1. Check boundary rope crossing (FOUR or SIX)
    if (currDist >= boundaryRadius || (prevDist < boundaryRadius && currDist >= boundaryRadius)) {
      ballState.active = false;
      const peakHeight = ballState.peakHeight ?? ballState.maxHeight ?? 0;
      const crossingAngle = Math.atan2(ballState.pos.x, -ballState.pos.z);
      if (ballState.bounceCount === 0) {
        return {
          resolved: true,
          outcome: 'SIX',
          runs: 6,
          label: 'SIX!',
          isBoundary: true,
          peakHeight,
          crossingAngle,
        };
      }
      return {
        resolved: true,
        outcome: 'FOUR',
        runs: 4,
        label: 'FOUR!',
        isBoundary: true,
        peakHeight,
        crossingAngle,
      };
    }

    // 2. Choose nearest chasers using predicted intercept position
    const diffKey = state?.difficulty && config.DIFFICULTY?.[state.difficulty] ? state.difficulty : 'chill';
    const fielderSpeedScale = config.DIFFICULTY?.[diffKey]?.fielderSpeedScale ?? 1.0;
    const sprintSpeed = 7.45 * fielderSpeedScale;
    const backupSpeed = 5.9 * fielderSpeedScale;

    const lookAhead = THREE.MathUtils.clamp(0.45, 0.1, 0.75);
    _target.set(
      ballState.pos.x + ballState.vel.x * lookAhead,
      0,
      ballState.pos.z + ballState.vel.z * lookAhead
    );

    // Sort fielders by distance to current ball position (keep indices)
    const ranked = fielders
      .map((f, idx) => {
        const p = getFielderPos(f);
        if (!p) return { f, idx, dist: Infinity };
        const d = Math.hypot(ballState.pos.x - p.x, ballState.pos.z - p.z);
        return { f, idx, dist: d };
      })
      .sort((a, b) => a.dist - b.dist);

    const ballSpeed = Math.hypot(ballState.vel.x, ballState.vel.z);

    for (let r = 0; r < ranked.length; r++) {
      const { f } = ranked[r];
      if (!f) continue;

      if (r === 0) {
        // Primary chaser sprints toward intercept point (or directly to ball if slow/close)
        f.chasing = true;
        const nearCushion = currDist >= boundaryRadius - 10.5 && ranked[0].dist <= 2.8 && ranked[0].dist > 1.05;
        if (nearCushion && ballSpeed < 22 && ballState.pos.y <= 1.65) {
          f.diveTimer = Math.max(f.diveTimer || 0, 0.28);
        } else if (f.diveTimer > 0) {
          f.diveTimer = Math.max(0, f.diveTimer - dt);
        }
        const lungeBoost = f.diveTimer > 0 ? 1.14 : 1.0;
        const chaseX = ballSpeed < 9 || ranked[0].dist < 6 ? ballState.pos.x : _target.x;
        const chaseZ = ballSpeed < 9 || ranked[0].dist < 6 ? ballState.pos.z : _target.z;
        moveFielderToward(f, chaseX, chaseZ, sprintSpeed * lungeBoost, dt);
      } else if (r === 1 && currDist > 12) {
        // Backup fielder angles slightly deeper toward the ball's path
        f.chasing = true;
        if (f.diveTimer > 0) f.diveTimer = Math.max(0, f.diveTimer - dt);
        moveFielderToward(
          f,
          ballState.pos.x * 0.92 + _target.x * 0.12,
          ballState.pos.z * 0.92 + _target.z * 0.12,
          backupSpeed,
          dt
        );
      } else {
        f.chasing = false;
        if (f.diveTimer > 0) f.diveTimer = Math.max(0, f.diveTimer - dt);
      }
    }

    // Track keeper smoothly along x behind stumps if ball drifts square/behind
    if (keeper && keeper.group) {
      const kx = THREE.MathUtils.clamp(ballState.pos.x * 0.35, -2.5, 2.5);
      keeper.group.position.x += (kx - keeper.group.position.x) * Math.min(1, dt * 6);
    }

    // 3. Check CATCH (unbounced ball inside reachable catch height window)
    if (
      ballState.bounceCount === 0 &&
      hitElapsed > 0.34 &&
      ballState.pos.y >= 0.3 &&
      ballState.pos.y <= 2.15
    ) {
      const catchRadius = 1.15;
      for (let i = 0; i < fielders.length; i++) {
        const f = fielders[i];
        const p = getFielderPos(f);
        if (!p) continue;
        const d = Math.hypot(ballState.pos.x - p.x, ballState.pos.z - p.z);
        if (d <= catchRadius) {
          ballState.active = false;
          ballState.vel.set(0, 0, 0);
          if (f.chasing !== undefined) f.chasing = false;
          return {
            resolved: true,
            outcome: 'CAUGHT',
            runs: 0,
            label: 'CAUGHT!',
            isBoundary: false,
            fielderIndex: i,
          };
        }
      }
    }

    // 4. Check ground intercept / fielded stop (after ball has bounced)
    if (ballState.bounceCount >= 1 && hitElapsed > 0.28) {
      const stopRadius = 1.1;
      for (let i = 0; i < fielders.length; i++) {
        const f = fielders[i];
        const p = getFielderPos(f);
        if (!p) continue;
        const d = Math.hypot(ballState.pos.x - p.x, ballState.pos.z - p.z);
        if (d <= stopRadius && ballSpeed < 20.5 && ballState.pos.y <= 1.25) {
          ballState.active = false;
          ballState.vel.set(0, 0, 0);
          if (f.chasing !== undefined) f.chasing = false;
          const fieldedQuickly = hitElapsed < 1.35;
          const inInnerCircle = currDist <= innerCircleRadius;
          const runs = computeRuns(ballState.travelDist, fieldedQuickly, inInnerCircle);
          return makeRunOutcome(runs, ballState);
        }
      }
    }

    // 5. Ball rolled nearly to rest OR safety timeout
    if ((hitElapsed > 0.55 && ballSpeed < 1.2 && ballState.pos.y <= 0.35) || hitElapsed > 6.8) {
      ballState.active = false;
      ballState.vel.set(0, 0, 0);
      const inInnerCircle = currDist <= innerCircleRadius;
      const runs = computeRuns(ballState.travelDist, false, inInnerCircle);
      return makeRunOutcome(runs, ballState);
    }

    return { resolved: false };
  }

  /**
   * Swept segment test against the batter's stumps plane (z = batterStumpZ).
   * Prevents high-speed yorkers from tunneling past the stumps between frames.
   */
  function checkBowled(ballState, prevPos) {
    if (!ballState || ballState.wasHit) return false;

    const p0 = prevPos || ballState.pos;
    const p1 = ballState.pos;

    const z0 = p0.z;
    const z1 = p1.z;
    const crossed = (z0 <= stumpZ && z1 >= stumpZ) || (z0 >= stumpZ && z1 <= stumpZ);

    if (!crossed) {
      // Fallback tight proximity box check
      if (
        Math.abs(p1.z - stumpZ) <= config.FIELD.ballRadius + 0.045 &&
        Math.abs(p1.x) <= halfStumpWidth &&
        p1.y >= 0 &&
        p1.y <= maxStumpHeight
      ) {
        return true;
      }
      return false;
    }

    const dz = z1 - z0;
    const t = Math.abs(dz) > 0.0001 ? THREE.MathUtils.clamp((stumpZ - z0) / dz, 0, 1) : 1;
    const ix = THREE.MathUtils.lerp(p0.x, p1.x, t);
    const iy = THREE.MathUtils.lerp(p0.y, p1.y, t);

    return Math.abs(ix) <= halfStumpWidth && iy >= 0 && iy <= maxStumpHeight;
  }

  /**
   * Subtly nudges outfield/ring fielders from their home positions toward the
   * batter's favored scoring side (+X off side for positive avgAimAngle,
   * -X leg side for negative avgAimAngle). Safe to call between overs/balls;
   * computed relative to homePos so positions never drift.
   */
  function shiftFieldForTendency(avgAimAngle) {
    if (typeof avgAimAngle !== 'number' || !Number.isFinite(avgAimAngle)) {
      return;
    }

    const maxAim = config.TIMING?.maxAimAngle ?? 1.15;
    const clampedAim = THREE.MathUtils.clamp(avgAimAngle, -maxAim, maxAim);
    const tendencyStrength = Math.abs(clampedAim) / Math.max(0.01, maxAim);
    const maxShiftRad = 0.24; // ~13.7 deg max subtle tactical shift
    const maxFielderR = boundaryRadius - 1.5;

    for (let i = 0; i < fielders.length; i++) {
      const f = fielders[i];
      if (!f || !f.pos || !f.homePos) continue;

      const hx = f.homePos.x;
      const hz = f.homePos.z;
      const homeR = Math.hypot(hx, hz);
      if (homeR < 0.1) continue;

      // Polar angle from straight down the pitch (-Z): + = off side (+X), - = leg side (-X)
      const baseTheta = Math.atan2(hx, -hz);
      let diff = clampedAim - baseTheta;
      // Wrap shortest angular distance to [-PI, PI]
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const rawShift = diff * (0.28 * tendencyStrength);
      const shift = Math.abs(clampedAim) < 0.08
        ? 0
        : THREE.MathUtils.clamp(rawShift, -maxShiftRad, maxShiftRad);

      const newTheta = baseTheta + shift;
      const r = THREE.MathUtils.clamp(homeR, 0, maxFielderR);
      f.pos.x = Math.sin(newTheta) * r;
      f.pos.z = -Math.cos(newTheta) * r;

      const heading = Math.atan2(-f.pos.x, config.PITCH.idealHitZ - f.pos.z);
      syncFielderVisual(f, heading);
    }
  }

  /**
   * Returns fielders smoothly to their home positions and clears chase state.
   */
  function reset() {
    hitElapsed = 0;
    lastBallHitOrigin = null;
    for (let i = 0; i < fielders.length; i++) {
      const f = fielders[i];
      if (!f) continue;
      f.chasing = false;
      f.diveTimer = 0;
      if (f.pos && f.homePos) {
        f.pos.copy(f.homePos);
        const homeHeading = Math.atan2(-f.homePos.x, config.PITCH.idealHitZ - f.homePos.z);
        syncFielderVisual(f, homeHeading);
      }
    }
    if (keeper && keeper.group) {
      keeper.group.position.x = 0;
    }
  }

  return {
    evaluateHit,
    checkBowled,
    shiftFieldForTendency,
    reset,
  };
}
