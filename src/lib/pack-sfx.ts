/**
 * Bộ tổng hợp âm thanh Web Audio API cho Gacha TKSHOP:
 * - Giữ 1 AudioContext dùng chung để tránh bị trình duyệt/iOS chặn tiếng sau setTimeout.
 * - Tạo đầy đủ SFX: click vòng quay giảm dần, xé túi foil, bung thẻ, nhạc hiệu chúc mừng theo độ hiếm.
 */

let sharedCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedCtx && sharedCtx.state !== "closed") {
    if (sharedCtx.state === "suspended") {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  }
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  try {
    sharedCtx = new Ctx();
    if (sharedCtx.state === "suspended") {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

/**
 * Gọi ngay trong sự kiện click của người dùng (Quay / Mở Pack) để mở khóa audio
 * giúp các hiệu ứng âm thanh chạy trễ sau đó (lúc dừng quay / chúc mừng) luôn phát được.
 */
export function unlockGachaAudio(muted = false) {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    // Phát 1 xung im lặng cực nhỏ để đánh thức audio pipeline trên Safari/iOS
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // ignore audio unlock errors
  }
}

export function playWheelSpinStartSfx(muted = false) {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // Punchy arcade kick launch
    const kickOsc = ctx.createOscillator();
    const kickGain = ctx.createGain();
    kickOsc.type = "sine";
    kickOsc.frequency.setValueAtTime(160, now);
    kickOsc.frequency.exponentialRampToValueAtTime(46, now + 0.16);
    kickGain.gain.setValueAtTime(0.16, now);
    kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    kickOsc.connect(kickGain);
    kickGain.connect(ctx.destination);
    kickOsc.start(now);
    kickOsc.stop(now + 0.2);

    // Quick playful coin-up arpeggio (C5-E5-G5-C6)
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  } catch {}
}

const GAME_SHOW_MELODY = [
  523.25, // C5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  880.0,  // A5
  783.99, // G5
  659.25, // E5
  587.33, // D5
  783.99, // G5
  987.77, // B5
  1174.66,// D6
];

const SUSPENSE_NOTES = [783.99, 830.61, 880.0, 932.33, 987.77, 1046.5];

export function playWheelPegTickSfx(
  stepIndex = 0,
  progress = 0,
  isFinalPeg = false,
  muted = false
) {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // 1. Tiếng cò nhựa gõ chốt vòng quay giòn tự nhiên (percussive woodblock snap)
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = "sine";
    snapOsc.frequency.setValueAtTime(1450 - progress * 350, now);
    snapOsc.frequency.exponentialRampToValueAtTime(340, now + 0.022);
    snapGain.gain.setValueAtTime(0.075, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.032);

    // 2. Nốt marimba game-show vui nhộn -> chuyển nhịp hồi hộp ở 20% cuối
    const noteFreq = isFinalPeg
      ? 1318.51
      : progress >= 0.78
        ? SUSPENSE_NOTES[
            Math.min(
              SUSPENSE_NOTES.length - 1,
              Math.floor(((progress - 0.78) / 0.22) * SUSPENSE_NOTES.length)
            )
          ]
        : GAME_SHOW_MELODY[stepIndex % GAME_SHOW_MELODY.length];

    const melOsc = ctx.createOscillator();
    const melGain = ctx.createGain();
    melOsc.type = progress >= 0.78 ? "triangle" : "sine";
    melOsc.frequency.setValueAtTime(noteFreq, now);
    const dur = isFinalPeg ? 0.24 : progress >= 0.78 ? 0.14 : 0.075;
    melGain.gain.setValueAtTime(0.001, now);
    melGain.gain.exponentialRampToValueAtTime(isFinalPeg ? 0.11 : 0.07, now + 0.01);
    melGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    melOsc.connect(melGain);
    melGain.connect(ctx.destination);
    melOsc.start(now);
    melOsc.stop(now + dur + 0.015);

    // 3. Bass nảy nhẹ mỗi 4 nhịp ở đầu vòng quay để nghe có groove giải trí
    if (progress < 0.75 && stepIndex % 4 === 0) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = "triangle";
      bassOsc.frequency.setValueAtTime(stepIndex % 8 === 0 ? 130.81 : 196.0, now);
      bassGain.gain.setValueAtTime(0.065, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.12);
    }
  } catch {}
}

/**
 * Lên lịch chuỗi tiếng chốt vòng quay kèm giai điệu Arcade Game-Show & hồi hộp lúc dừng (~4.8s).
 * Trả về hàm cleanup để hủy timer nếu unmount.
 */
export function startWheelTickSequence(
  durationMs = 4750,
  totalPegs = 48,
  getMuted: () => boolean = () => false
): () => void {
  const timers: number[] = [];
  const totalSafe = Math.max(20, Math.min(64, totalPegs));

  for (let i = 1; i <= totalSafe; i++) {
    const p = i / totalSafe;
    const easedDelay = Math.round(durationMs * (1 - Math.pow(1 - p, 2.35)));
    const isFinal = i === totalSafe;
    const id = window.setTimeout(() => {
      if (!getMuted()) {
        playWheelPegTickSfx(i - 1, p, isFinal, false);
      }
    }, easedDelay);
    timers.push(id);
  }

  return () => {
    timers.forEach((id) => window.clearTimeout(id));
  };
}

export function playPackChargeSfx(muted = false) {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.36);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  } catch {}
}

export function playPackTearSfx(muted = false) {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.62;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      const t = i / sampleRate;
      const crackle = Math.sin(t * 280) > 0 ? 1 : 0.45;
      const env = Math.sin(Math.min(1, t / duration) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * crackle * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(1800, now);
    bandpass.frequency.exponentialRampToValueAtTime(4200, now + duration);
    bandpass.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  } catch {}
}

export function playPackRevealSfx(rarity: string, muted = false) {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const isHigh = rarity === "LEGENDARY" || rarity === "MYTHIC" || rarity === "EPIC";
    const notes = isHigh
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [440, 554.37, 659.25, 880];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isHigh ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.46);
    });
  } catch {}
}

/**
 * Nhạc hiệu chúc mừng khi bật Popup trúng thưởng (phân tầng theo độ hiếm hoặc trượt hụt).
 */
export function playCelebrationFanfareSfx(
  rarity: string,
  isMiss = false,
  muted = false
) {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    if (isMiss) {
      const notes = [392.0, 349.23, 293.66];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.26);
      });
      return;
    }

    const r = (rarity || "COMMON").toUpperCase();
    const isJackpot = r === "LEGENDARY" || r === "MYTHIC";
    const isEpic = r === "EPIC";

    const melody = isJackpot
      ? [
          { freq: 523.25, delay: 0, dur: 0.22 },
          { freq: 659.25, delay: 0.08, dur: 0.22 },
          { freq: 783.99, delay: 0.16, dur: 0.24 },
          { freq: 1046.5, delay: 0.25, dur: 0.52 },
          { freq: 1318.51, delay: 0.34, dur: 0.58 },
          { freq: 1567.98, delay: 0.43, dur: 0.72 },
        ]
      : isEpic
        ? [
            { freq: 440, delay: 0, dur: 0.18 },
            { freq: 554.37, delay: 0.08, dur: 0.18 },
            { freq: 659.25, delay: 0.16, dur: 0.22 },
            { freq: 880, delay: 0.24, dur: 0.48 },
            { freq: 1108.73, delay: 0.33, dur: 0.55 },
          ]
        : [
            { freq: 523.25, delay: 0, dur: 0.16 },
            { freq: 659.25, delay: 0.08, dur: 0.18 },
            { freq: 783.99, delay: 0.16, dur: 0.22 },
            { freq: 1046.5, delay: 0.24, dur: 0.44 },
          ];

    melody.forEach(({ freq, delay, dur }) => {
      const start = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isJackpot ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(isJackpot ? 0.12 : 0.095, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });

    // Thêm hợp âm nền ấm áp khi nổ thưởng lớn
    if (isJackpot || isEpic) {
      [523.25, 783.99].forEach((chordFreq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(chordFreq, now + 0.24);
        gain.gain.setValueAtTime(0.001, now + 0.24);
        gain.gain.exponentialRampToValueAtTime(0.055, now + 0.32);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + 0.24);
        osc.stop(now + 1.08);
      });
    }
  } catch {}
}
