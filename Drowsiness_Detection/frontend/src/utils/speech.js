/**
 * speech.js — Smooth voice selection utility
 *
 * On Windows: Microsoft Aria Online / Jenny Online / Guy Online are the
 * highest quality neural voices. Chrome also ships a "Google US English"
 * which is decent. We rank them in quality order.
 */

// Cache the chosen voice once resolved
let cachedVoice = null;

/**
 * Returns a Promise that resolves with the best available English voice.
 * Waits up to 2 s for voices to load (they arrive asynchronously).
 */
export const getBestVoice = () =>
  new Promise(resolve => {
    const pick = () => {
      const voices = window.speechSynthesis.getVoices();

      // Ranked preference list (checked in order, first match wins)
      const preferences = [
        // Windows – Microsoft Online Neural voices (best quality)
        v => v.name === 'Microsoft Aria Online (Natural) - English (United States)',
        v => v.name === 'Microsoft Jenny Online (Natural) - English (United States)',
        v => v.name === 'Microsoft Guy Online (Natural) - English (United States)',
        v => v.name === 'Microsoft Zira Online (Natural) - English (United States)',
        // Any Microsoft Online Natural EN voice
        v => v.lang.startsWith('en') && v.name.includes('Online (Natural)'),
        // Any Microsoft Neural / Premium voice
        v => v.lang.startsWith('en') && v.name.includes('Microsoft') && v.name.includes('Neural'),
        // Chrome built-in (macOS / Android)
        v => v.name === 'Google US English',
        v => v.lang === 'en-US' && v.name.includes('Google'),
        // macOS built-in
        v => v.name === 'Samantha',
        v => v.name === 'Karen',
        // Any Microsoft desktop EN voice as last resort
        v => v.lang.startsWith('en') && v.name.includes('Microsoft'),
        // Absolute fallback: first en-US voice
        v => v.lang === 'en-US',
        v => v.lang.startsWith('en'),
      ];

      for (const test of preferences) {
        const found = voices.find(test);
        if (found) return found;
      }
      return null;
    };

    if (!('speechSynthesis' in window)) { resolve(null); return; }

    // Voices sometimes already loaded (e.g. on reload)
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      resolve(pick());
      return;
    }

    // Otherwise wait for the voiceschanged event
    let resolved = false;
    const onVoicesChanged = () => {
      if (resolved) return;
      resolved = true;
      resolve(pick());
    };

    window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged, { once: true });

    // Hard timeout: 2 s in case event never fires
    setTimeout(() => {
      if (resolved) return;
      resolved = true;
      resolve(pick());
    }, 2000);
  });

/**
 * Speak `text` using the best available voice.
 * @param {string} text
 * @param {number} rate  — 0.8 to 1.1 (default 0.92 for clear, calm speech)
 * @param {number} pitch — 0.9 to 1.1 (default 1.0)
 * @returns {Promise<void>} resolves when speech finishes
 */
export const speakText = async (text, rate = 0.92, pitch = 1.0) => {
  if (!('speechSynthesis' in window)) return;

  // Stop any current speech immediately
  window.speechSynthesis.cancel();

  const voice = cachedVoice ?? (cachedVoice = await getBestVoice());

  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.rate   = rate;
    u.pitch  = pitch;
    u.volume = 1;
    u.lang   = 'en-US';

    u.onend  = resolve;
    u.onerror = () => resolve();

    window.speechSynthesis.speak(u);
  });
};

/**
 * Pre-warm: call once on app load so the voice is cached before first alert.
 */
export const preloadVoice = async () => {
  if (!cachedVoice) {
    cachedVoice = await getBestVoice();
  }
};
