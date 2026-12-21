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

    // 1. Resonant English willow wooden body knock
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    const startF = (isPerfect ? 540 : isGood ? 450 : 320) * jitter;
    const endF = (isPerfect ? 215 : isGood ? 185 : 128) * jitter;
    bodyOsc.frequency.setValueAtTime(startF, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(endF, now + 0.09);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(isPerfect ? 0.62 : isGood ? 0.48 : 0.34, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(masterGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.12);

    // 2. Hollow willow wood resonance noise
    spawnNoiseBurst(
      now,
      isPerfect ? 0.085 : 0.065,
      'bandpass',
      (isPerfect ? 940 : isGood ? 820 : 620) * jitter,
      4.5,
      isPerfect ? 0.52 : isGood ? 0.40 : 0.28
    );

    // 3. Sharp leather-on-wood transient slap
    spawnNoiseBurst(
      now,
      0.032,
      'bandpass',
      (isPerfect ? 2750 : isGood ? 2300 : 1700) * jitter,
      2.6,
      isPerfect ? 0.72 : isGood ? 0.54 : 0.36
    );

    // 4. Sweet-spot harmonic ping on PERFECT / bright hint on GOOD
    if (isPerfect || isGood) {
      const ping1 = ctx.createOscillator();
      const ping2 = ctx.createOscillator();
      const pingGain = ctx.createGain();
      ping1.type = 'sine';
      ping2.type = 'sine';
      ping1.frequency.setValueAtTime(isPerfect ? 1318 : 1046, now);
      ping2.frequency.setValueAtTime(isPerfect ? 1975 : 1568, now);

      pingGain.gain.setValueAtTime(0.0001, now);
      pingGain.gain.linearRampToValueAtTime(isPerfect ? 0.16 : 0.07, now + 0.004);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, now + (isPerfect ? 0.24 : 0.14));

      ping1.connect(pingGain);
      ping2.connect(pingGain);
      pingGain.connect(masterGain);

      ping1.start(now);
      ping2.start(now);
      ping1.stop(now + 0.26);
      ping2.stop(now + 0.16);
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
    const level = Math.max(0.15, Math.min(1.4, intensity));
    const duration = 1.45 + level * 1.15;

    // Layer 1: warm chesty stadium roar
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = crowdNoiseBuffer;
    roarSrc.loop = true;

    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(420, now);
    roarFilter.frequency.linearRampToValueAtTime(640, now + 0.28);
    roarFilter.frequency.linearRampToValueAtTime(460, now + duration);
    roarFilter.Q.value = 0.85;

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.0001, now);
    roarGain.gain.linearRampToValueAtTime(0.28 * level, now + 0.2);
    roarGain.gain.setValueAtTime(0.26 * level, now + duration * 0.42);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(masterGain);
    roarSrc.start(now, Math.random() * 1.0);
    roarSrc.stop(now + duration + 0.05);

    // Layer 2: bright cheering shimmer
    const brightSrc = ctx.createBufferSource();
    brightSrc.buffer = crowdNoiseBuffer;
    brightSrc.loop = true;

    const brightFilter = ctx.createBiquadFilter();
    brightFilter.type = 'bandpass';
    brightFilter.frequency.setValueAtTime(1450, now);
    brightFilter.Q.value = 1.1;

    const brightGain = ctx.createGain();
    brightGain.gain.setValueAtTime(0.0001, now);
    brightGain.gain.linearRampToValueAtTime(0.16 * level, now + 0.26);
    brightGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.92);

    brightSrc.connect(brightFilter);
    brightFilter.connect(brightGain);
    brightGain.connect(masterGain);
    brightSrc.start(now, Math.random() * 1.2);
    brightSrc.stop(now + duration + 0.05);

    // Layer 3: scattered crisp rhythmic stadium claps
    const clapCount = Math.round(6 + level * 10);
    for (let i = 0; i < clapCount; i++) {
      const ct = now + 0.14 + Math.random() * (duration * 0.72);
      const cf = 1750 + Math.random() * 1100;
      const cg = (0.045 + Math.random() * 0.055) * Math.min(1.1, level);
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
  };
}
