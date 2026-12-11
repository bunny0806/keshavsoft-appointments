// Notification sound + spoken announcement, using only browser APIs
// (Web Audio API for the chime, Speech Synthesis API for the voice).
// Browsers block audio until the user interacts with the page once, so the
// display shows an "Enable sound" button that calls unlockAudio().
let ctx = null;

export const unlockAudio = async () => {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") await ctx.resume();
    return ctx.state === "running";
};

export const isAudioUnlocked = () => ctx?.state === "running";

// Two-tone "ding-dong".
export const playChime = () => {
    if (!isAudioUnlocked()) return;
    const start = ctx.currentTime;
    [[880, 0], [660, 0.35]].forEach(([freq, offset]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start + offset);
        gain.gain.exponentialRampToValueAtTime(0.4, start + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start + offset);
        osc.stop(start + offset + 0.65);
    });
};

export const announce = (text) => {
    if (!isAudioUnlocked() || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    // Wait for the chime to finish before speaking.
    setTimeout(() => window.speechSynthesis.speak(utterance), 900);
};
