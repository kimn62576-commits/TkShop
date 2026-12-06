/**
 * Bộ tổng hợp âm thanh Web Audio nhẹ mô phỏng cảm giác bóc túi foil & mở thẻ thực tế.
 * An toàn trên mọi trình duyệt (không lỗi nếu bị chặn autoplay hoặc không hỗ trợ AudioContext).
 */

function createAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  try {
    return new Ctx();
  } catch {
    return null;
  }
}

export function playPackChargeSfx(muted = false) {
  if (muted) return;
  const ctx = createAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.72);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.78);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    ctx.close().catch(() => {});
  }
}

export function playPackTearSfx(muted = false) {
  if (muted) return;
  const ctx = createAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.62;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    // Tạo âm thanh xé mép giấy bạc / foil giòn từng nhịp nhanh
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
    noise.onended = () => ctx.close().catch(() => {});
  } catch {
    ctx.close().catch(() => {});
  }
}

export function playPackRevealSfx(rarity: string, muted = false) {
  if (muted) return;
  const ctx = createAudioCtx();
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
      if (idx === notes.length - 1) {
        osc.onended = () => ctx.close().catch(() => {});
      }
    });
  } catch {
    ctx.close().catch(() => {});
  }
}
