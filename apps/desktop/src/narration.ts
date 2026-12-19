// Only on-device voices are eligible for private scene text. WebView2 may
// populate voices asynchronously after the first call to getVoices().
export function narrate(text: string, started: () => void, finished: (ok: boolean) => void, rate = 1) {
  const engine = window.speechSynthesis;
  if (!engine || !text.trim() || typeof SpeechSynthesisUtterance === "undefined") {
    finished(false);
    return () => {};
  }
  let active = true;
  let queued = false;
  let timer: number;

  function close(ok?: boolean) {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    engine.removeEventListener("voiceschanged", tryVoice);
    if (queued && ok !== true) engine.cancel();
    if (ok !== undefined) finished(ok);
  }

  function tryVoice() {
    if (!active || queued) return;
    try {
      const voices = engine.getVoices().filter(voice => voice.localService);
      const voice = voices.find(voice => voice.lang === navigator.language) ?? voices[0];
      if (!voice) return;
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.rate = rate;
      speech.onstart = () => { if (active) started(); };
      speech.onend = () => close(true);
      speech.onerror = () => close(false);
      queued = true;
      clearTimeout(timer);
      timer = window.setTimeout(() => close(false), Math.max(15000, text.length * 200 / rate));
      engine.speak(speech);
    } catch { close(false); }
  }

  timer = window.setTimeout(() => close(false), 1500);
  engine.addEventListener("voiceschanged", tryVoice);
  tryVoice();
  return () => close();
}
