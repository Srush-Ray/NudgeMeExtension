/**
 * Offscreen Document Handler for LoopBreaker Audio Chimes (Web Audio API)
 * Plays a 2-second harmonic chime alert
 */

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "play_chime") {
    playChimeSound();
  }
});

function playChimeSound() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const duration = 2.0; // Exactly 2 seconds

    // Tone 1 (C5 = 523.25Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + duration);

    // Tone 2 (E5 = 659.25Hz, staggered 0.15s)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(659.25, now + 0.15);
    gain2.gain.setValueAtTime(0.18, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.15);
    osc2.stop(now + duration);

    console.log("[LoopBreaker Offscreen] Played 2-second audio chime.");
  } catch (err) {
    console.warn("[LoopBreaker Offscreen] Web Audio play failed:", err);
  }
}
