export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let whiteNoiseBuffer = null;
  let crowdNoiseBuffer = null;
  let murmurSource = null;
  let murmurGain = null;
  let muted = false;
  let initialized = false;

  const TARGET_MASTER_GAIN = 0.82;
  const MURMUR_GAIN = 0.032;

  function ensureContext() {
    if (initialized) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      ctx = new AudioCtx();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.16;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : TARGET_MASTER_GAIN;

      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      whiteNoiseBuffer = buildWhiteNoise(ctx, 1.5);
      crowdNoiseBuffer = buildCrowdNoise(ctx, 3.0);

      initialized = true;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function buildWhiteNoise(audioCtx, durationSec) {
    const length = Math.floor(audioCtx.sampleRate * durationSec);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function buildCrowdNoise(audioCtx, durationSec) {
    // Soft pink-ish noise that sounds lush and warm for stadium atmosphere
    const length = Math.floor(audioCtx.sampleRate * durationSec);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  function startMurmur() {
    if (!ctx || !crowdNoiseBuffer || murmurSource) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = crowdNoiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 390;
      filter.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      // Subtle slow swell LFO for living stadium breeze/chatter
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 0.009;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      src.start();
      lfo.start();
      gain.gain.setTargetAtTime(MURMUR_GAIN, ctx.currentTime, 0.9);

      murmurSource = src;
      murmurGain = gain;
    } catch {
      // Ignore Web Audio start edge cases
    }
  }

  function ready() {
    if (!ctx || !masterGain || muted) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx.state === 'running' || ctx.state === 'interrupted';
  }

  function unlock() {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().then(() => {
        startMurmur();
      }).catch(() => {});
    } else {
      startMurmur();
    }
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(muted ? 0 : TARGET_MASTER_GAIN, now, 0.03);
    if (murmurGain) {
      murmurGain.gain.setTargetAtTime(muted ? 0.0001 : MURMUR_GAIN, now, 0.08);
    }
  }

  function spawnNoiseBurst(startTime, duration, filterType, freq, Q, peakGain, endFreq) {
    if (!ctx || !whiteNoiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = whiteNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }
    filter.Q.value = Q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.006, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    src.start(startTime, Math.random() * 0.6);
    src.stop(startTime + duration + 0.03);
  }

  function playBatCrack(quality = 'GOOD') {
    if (!ready()) return;
    const now = ctx.currentTime;
    const q = String(quality || 'GOOD').toUpperCase();
    const jitter = 0.96 + Math.random() * 0.08;

    const isPerfect = q === 'PERFECT';
    const isGood = q === 'GOOD';
    const isMishit = q === 'EARLY' || q === 'LATE' || q === 'MISS';

    // 0. Deep punchy sweet-spot sub-thwack on PERFECT so hitting the middle feels thunderous!
    if (isPerfect) {
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(148 * jitter, now);
      subOsc.frequency.exponentialRampToValueAtTime(56 * jitter, now + 0.13);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.55, now + 0.004);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      subOsc.connect(subGain);
      subGain.connect(masterGain);
      subOsc.start(now);
      subOsc.stop(now + 0.16);
    }

    // 1. Resonant English willow wooden body knock
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = isMishit ? 'sine' : 'triangle';
    const startF = (isPerfect ? 580 : isGood ? 440 : 285) * jitter;
    const endF = (isPerfect ? 225 : isGood ? 180 : 120) * jitter;
    bodyOsc.frequency.setValueAtTime(startF, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(endF, now + (isMishit ? 0.065 : 0.095));

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(isPerfect ? 0.72 : isGood ? 0.48 : 0.28, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + (isMishit ? 0.075 : 0.115));

    bodyOsc.connect(bodyGain);
    bodyGain.connect(masterGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.13);

    // 2. Hollow willow wood resonance noise (tight & dull off-center on EARLY/LATE)
    spawnNoiseBurst(
      now,
      isPerfect ? 0.095 : isGood ? 0.062 : 0.048,
      'bandpass',
      (isPerfect ? 980 : isGood ? 800 : 540) * jitter,
      isMishit ? 7.2 : 4.2,
      isPerfect ? 0.62 : isGood ? 0.38 : 0.26
    );

    // 3. Sharp leather-on-wood transient slap
    spawnNoiseBurst(
      now,
      isMishit ? 0.024 : 0.036,
      'bandpass',
      (isPerfect ? 2950 : isGood ? 2250 : 1450) * jitter,
      isMishit ? 4.0 : 2.4,
      isPerfect ? 0.85 : isGood ? 0.52 : 0.28
    );

    // 4. Sparkling sweet-spot harmonic ring on PERFECT / gentle hint on GOOD (none on mishit!)
    if (isPerfect) {
      const freqs = [1318, 1975, 2637];
      const gains = [0.16, 0.11, 0.055];
      for (let i = 0; i < freqs.length; i++) {
        const ping = ctx.createOscillator();
        const pingGain = ctx.createGain();
        ping.type = 'sine';
        ping.frequency.setValueAtTime(freqs[i], now);
        pingGain.gain.setValueAtTime(0.0001, now);
        pingGain.gain.linearRampToValueAtTime(gains[i], now + 0.004);
        pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28 - i * 0.04);
        ping.connect(pingGain);
        pingGain.connect(masterGain);
        ping.start(now);
        ping.stop(now + 0.3);
      }
    } else if (isGood) {
      const ping = ctx.createOscillator();
      const pingGain = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(1046, now);
      pingGain.gain.setValueAtTime(0.0001, now);
      pingGain.gain.linearRampToValueAtTime(0.065, now + 0.004);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      ping.connect(pingGain);
      pingGain.connect(masterGain);
      ping.start(now);
      ping.stop(now + 0.15);
    }
  }

  function playBounce() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const jitter = 0.93 + Math.random() * 0.14;

    // Tight clay pitch thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(66 * jitter, now + 0.075);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.1);

    spawnNoiseBurst(now, 0.05, 'lowpass', 460 * jitter, 1.2, 0.22);
  }

  function playStumpCrash() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Heavy initial leather-on-timber impact
    spawnNoiseBurst(now, 0.065, 'bandpass', 1450, 3.0, 0.65);
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(260, now);
    thump.frequency.exponentialRampToValueAtTime(92, now + 0.085);
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.55, now + 0.003);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    thump.connect(thumpGain);
    thumpGain.connect(masterGain);
    thump.start(now);
    thump.stop(now + 0.11);

    // Multi-impulse hollow wooden stump & bail clatter
    const clacks = [
      { t: 0.032, f: 980, g: 0.36, d: 0.065 },
      { t: 0.088, f: 1480, g: 0.30, d: 0.055 },
      { t: 0.135, f: 1180, g: 0.24, d: 0.06 },
      { t: 0.205, f: 1720, g: 0.17, d: 0.05 },
      { t: 0.285, f: 910, g: 0.14, d: 0.05 },
    ];

    for (const c of clacks) {
      const t = now + c.t;
      spawnNoiseBurst(t, c.d, 'bandpass', c.f, 7.5, c.g);

      const wood = ctx.createOscillator();
      const woodGain = ctx.createGain();
      wood.type = 'triangle';
      wood.frequency.setValueAtTime(c.f * 0.58, t);
      wood.frequency.exponentialRampToValueAtTime(c.f * 0.34, t + c.d);
      woodGain.gain.setValueAtTime(0.0001, t);
      woodGain.gain.linearRampToValueAtTime(c.g * 0.55, t + 0.003);
      woodGain.gain.exponentialRampToValueAtTime(0.0001, t + c.d + 0.01);
      wood.connect(woodGain);
      woodGain.connect(masterGain);
      wood.start(t);
      wood.stop(t + c.d + 0.02);
    }
  }

  function playCrowdCheer(intensity = 0.8) {
    if (!ready() || !crowdNoiseBuffer) return;
    const now = ctx.currentTime;
    const level = Math.max(0.15, Math.min(1.5, intensity));
    const isHuge = level >= 1.05; // Soaring SIX / match-winning roar!
    const duration = isHuge ? 2.4 + level * 1.15 : 1.45 + level * 1.15;

    // Layer 1: warm chesty stadium roar
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = crowdNoiseBuffer;
    roarSrc.loop = true;

    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(420, now);
    roarFilter.frequency.linearRampToValueAtTime(isHuge ? 780 : 640, now + 0.35);
    roarFilter.frequency.linearRampToValueAtTime(460, now + duration);
    roarFilter.Q.value = isHuge ? 0.72 : 0.85;

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.0001, now);
    roarGain.gain.linearRampToValueAtTime((isHuge ? 0.36 : 0.28) * level, now + 0.18);
    if (isHuge) {
      // Exhilarating secondary crescendo wave as the ball clears the rope
      roarGain.gain.linearRampToValueAtTime(0.42 * level, now + 0.78);
    }
    roarGain.gain.setValueAtTime((isHuge ? 0.34 : 0.26) * level, now + duration * 0.48);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(masterGain);
    roarSrc.start(now, Math.random() * 1.0);
    roarSrc.stop(now + duration + 0.05);

    // Layer 2: bright soaring cheering shimmer
    const brightSrc = ctx.createBufferSource();
    brightSrc.buffer = crowdNoiseBuffer;
    brightSrc.loop = true;

    const brightFilter = ctx.createBiquadFilter();
    brightFilter.type = 'bandpass';
    brightFilter.frequency.setValueAtTime(isHuge ? 1350 : 1450, now);
    if (isHuge) {
      brightFilter.frequency.linearRampToValueAtTime(2100, now + 0.65);
      brightFilter.frequency.linearRampToValueAtTime(1400, now + duration);
    }
    brightFilter.Q.value = 1.05;

    const brightGain = ctx.createGain();
    brightGain.gain.setValueAtTime(0.0001, now);
    brightGain.gain.linearRampToValueAtTime((isHuge ? 0.22 : 0.16) * level, now + 0.24);
    brightGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.94);

    brightSrc.connect(brightFilter);
    brightFilter.connect(brightGain);
    brightGain.connect(masterGain);
    brightSrc.start(now, Math.random() * 1.2);
    brightSrc.stop(now + duration + 0.05);

    // Layer 3: scattered crisp rhythmic stadium claps
    const clapCount = Math.round(isHuge ? 14 + level * 14 : 6 + level * 10);
    for (let i = 0; i < clapCount; i++) {
      const ct = now + 0.12 + Math.random() * (duration * 0.78);
      const cf = 1750 + Math.random() * 1200;
      const cg = (0.048 + Math.random() * 0.058) * Math.min(1.15, level);
      spawnNoiseBurst(ct, 0.042, 'bandpass', cf, 3.2, cg);
    }
  }

  function playGasp() {
    if (!ready() || !crowdNoiseBuffer) return;
    const now = ctx.currentTime;
    const dur = 0.72;

    const src = ctx.createBufferSource();
    src.buffer = crowdNoiseBuffer;
    src.loop = true;

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(380, now);
    f1.frequency.exponentialRampToValueAtTime(920, now + 0.16);
    f1.frequency.exponentialRampToValueAtTime(310, now + dur);
    f1.Q.value = 2.4;

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.32, now + 0.1);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(f1);
    f1.connect(g1);
    g1.connect(masterGain);
    src.start(now, Math.random() * 1.0);
    src.stop(now + dur + 0.05);
  }

  function playWhoosh() {
    if (!ready()) return;
    const now = ctx.currentTime;
    spawnNoiseBurst(now, 0.16, 'bandpass', 480, 1.8, 0.2, 1650);
  }

  function playOverChime() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, t: 0.0, d: 0.24 }, // C5
      { freq: 659.25, t: 0.16, d: 0.42 }, // E5
    ];

    for (const n of notes) {
      const start = now + n.t;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      oscA.frequency.setValueAtTime(n.freq, start);
      oscB.frequency.setValueAtTime(n.freq * 1.002, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, start);
      filter.frequency.exponentialRampToValueAtTime(950, start + n.d);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.d);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + n.d + 0.03);
      oscB.stop(start + n.d + 0.03);
    }
  }

  function playClick() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(960, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.025);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  function playStadiumHorn() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Warm C-major stadium brass fanfare bus so it blends cleanly under crowd roar
    const hornBus = ctx.createGain();
    hornBus.gain.setValueAtTime(0.32, now);
    hornBus.connect(masterGain);

    // Subtle brassy breath puff on the opening horn attack
    spawnNoiseBurst(now, 0.09, 'bandpass', 880, 1.8, 0.08, 1200);
    spawnNoiseBurst(now + 0.14, 0.12, 'bandpass', 1050, 1.6, 0.09, 1450);

    // Uplifting two-stage stadium brass swell: G4 call into lush C-major chord
    const voices = [
      // Brief energetic pickup note (G4)
      { freq: 392.0, t: 0.0, d: 0.24, g: 0.28, atk: 0.035, openF: 1650 },
      // Soaring main chord swell (C3 pedal, G4, C5, E5)
      { freq: 130.81, t: 0.13, d: 1.15, g: 0.24, atk: 0.08, openF: 780 },
      { freq: 392.0, t: 0.13, d: 1.05, g: 0.22, atk: 0.075, openF: 1950 },
      { freq: 523.25, t: 0.14, d: 1.12, g: 0.30, atk: 0.08, openF: 2350 },
      { freq: 659.25, t: 0.16, d: 1.10, g: 0.22, atk: 0.095, openF: 2600 },
    ];

    for (const v of voices) {
      const start = now + v.t;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscA.type = 'sawtooth';
      oscB.type = 'sawtooth';
      oscA.frequency.setValueAtTime(v.freq, start);
      oscB.frequency.setValueAtTime(v.freq, start);
      // Gentle chorus detune for authentic multi-player brass warmth
      oscA.detune.setValueAtTime(-7, start);
      oscB.detune.setValueAtTime(7, start);

      // Brass lip-bloom filter envelope
      filter.type = 'lowpass';
      filter.Q.value = 1.35;
      filter.frequency.setValueAtTime(Math.max(260, v.freq * 1.1), start);
      filter.frequency.exponentialRampToValueAtTime(v.openF, start + v.atk + 0.12);
      filter.frequency.exponentialRampToValueAtTime(Math.max(380, v.openF * 0.48), start + v.d);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(v.g, start + v.atk);
      gain.gain.setValueAtTime(v.g * 0.86, start + v.d * 0.42);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + v.d);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(hornBus);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + v.d + 0.04);
      oscB.stop(start + v.d + 0.04);
    }
  }

  function playGloveThwack() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const jitter = 0.93 + Math.random() * 0.14;

    // 1. Padded leather pocket thump absorbing ball momentum
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(195 * jitter, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(62 * jitter, now + 0.075);

    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.48, now + 0.003);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(masterGain);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.1);

    // 2. Hollow cupped leather body slap
    spawnNoiseBurst(now, 0.055, 'bandpass', 620 * jitter, 2.2, 0.42);

    // 3. Crisp leather-on-leather seam pop
    spawnNoiseBurst(now, 0.028, 'bandpass', 2100 * jitter, 3.1, 0.36);
  }

  function playEdgeSnick() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const jitter = 0.95 + Math.random() * 0.1;

    // 1. Thin woody willow edge tick
    const tickOsc = ctx.createOscillator();
    const tickGain = ctx.createGain();
    tickOsc.type = 'triangle';
    tickOsc.frequency.setValueAtTime(2200 * jitter, now);
    tickOsc.frequency.exponentialRampToValueAtTime(1250 * jitter, now + 0.022);

    tickGain.gain.setValueAtTime(0.0001, now);
    tickGain.gain.linearRampToValueAtTime(0.18, now + 0.0015);
    tickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    tickOsc.connect(tickGain);
    tickGain.connect(masterGain);
    tickOsc.start(now);
    tickOsc.stop(now + 0.032);

    // 2. Crisp UltraEdge-style high-mid snick transient
    spawnNoiseBurst(now, 0.016, 'bandpass', 4200 * jitter, 3.8, 0.26);

    // 3. Subtle dry upper harmonic snap
    spawnNoiseBurst(now, 0.012, 'bandpass', 6800 * jitter, 2.6, 0.14);
  }

  function playComboStinger(comboLevel = 2) {
    if (!ready()) return;
    const now = ctx.currentTime;
    // Ascending major pentatonic scale for escalating dopamine feedback
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.max(0, Math.min(scale.length - 1, Math.round(comboLevel) - 1));
    const baseFreq = scale[idx];

    const notes = [
      { f: baseFreq, t: 0, d: 0.19, g: 0.15 },
      { f: baseFreq * 1.5, t: 0.055, d: 0.24, g: 0.11 },
    ];
    for (const n of notes) {
      const start = now + n.t;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(n.g, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.d);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + n.d + 0.02);
    }
  }

  function playBullseyeDing() {
    if (!ready()) return;
    const now = ctx.currentTime;
    // Sparkling golden arpeggio chord (C6 - E6 - G6 - C7)
    const freqs = [1046.5, 1318.51, 1567.98, 2093.0];
    freqs.forEach((freq, i) => {
      const start = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.14 - i * 0.015, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  function playBlazeActivate() {
    if (!ready()) return;
    const now = ctx.currentTime;
    // Fiery upward whoosh
    spawnNoiseBurst(now, 0.38, 'bandpass', 320, 1.4, 0.28, 2600);
    // Heroic rising synth power chord (C4 - G4 - C5 - E5)
    const chord = [261.63, 392.0, 523.25, 659.25];
    chord.forEach((f, i) => {
      const start = now + 0.05 + i * 0.035;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.94, start);
      osc.frequency.exponentialRampToValueAtTime(f, start + 0.14);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, start);
      filter.frequency.exponentialRampToValueAtTime(3200, start + 0.24);
      filter.frequency.exponentialRampToValueAtTime(900, start + 0.72);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.78);
    });
  }

  function playFireworkBurst(count = 2) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const bursts = Math.max(1, Math.min(4, Math.round(count)));
    for (let b = 0; b < bursts; b++) {
      const t = now + b * 0.24 + Math.random() * 0.08;
      // Distant booming shell pop
      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(118 + Math.random() * 25, t);
      boom.frequency.exponentialRampToValueAtTime(36, t + 0.22);
      boomGain.gain.setValueAtTime(0.0001, t);
      boomGain.gain.linearRampToValueAtTime(0.28, t + 0.008);
      boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      boom.connect(boomGain);
      boomGain.connect(masterGain);
      boom.start(t);
      boom.stop(t + 0.28);

      // Sparkling crackle scatter
      for (let c = 0; c < 6; c++) {
        const ct = t + 0.06 + Math.random() * 0.36;
        spawnNoiseBurst(ct, 0.028, 'bandpass', 3200 + Math.random() * 3400, 3.6, 0.075);
      }
    }
  }

  function playVictoryFanfare() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const notes = [
      { f: 523.25, t: 0.0, d: 0.18 },
      { f: 659.25, t: 0.12, d: 0.18 },
      { f: 783.99, t: 0.24, d: 0.22 },
      { f: 1046.5, t: 0.38, d: 0.65 },
    ];
    for (const n of notes) {
      const start = now + n.t;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(n.f, start);
      oscB.frequency.setValueAtTime(n.f * 0.5, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, start);
      filter.frequency.exponentialRampToValueAtTime(1100, start + n.d);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.d);
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + n.d + 0.04);
      oscB.stop(start + n.d + 0.04);
    }
  }

  return {
    unlock,
    setMuted,
    playBatCrack,
    playBounce,
    playStumpCrash,
    playCrowdCheer,
    playGasp,
    playWhoosh,
    playOverChime,
    playClick,
    playStadiumHorn,
    playGloveThwack,
    playEdgeSnick,
    playComboStinger,
    playBullseyeDing,
    playBlazeActivate,
    playFireworkBurst,
    playVictoryFanfare,
  };
}
