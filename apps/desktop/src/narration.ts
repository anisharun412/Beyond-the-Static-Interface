// Only on-device voices are eligible for private scene text.
export function narrate(text: string, started: () => void, finished: (ok: boolean) => void) {
  const engine = window.speechSynthesis;
  const voices = engine?.getVoices().filter(voice => voice.localService);
  const voice = voices?.find(voice => voice.lang === navigator.language) ?? voices?.[0];
  if (!voice || !text) {
    finished(false);
    return () => {};
  }
  const speech = new SpeechSynthesisUtterance(text);
  speech.voice = voice;
  speech.lang = voice.lang;
  let active = true;
  const stop = () => {
    active = false;
    clearTimeout(timeout);
    engine.cancel();
  };
  const timeout = window.setTimeout(() => {
    if (active) { stop(); finished(false); }
  }, Math.max(15000, text.length * 200));
  speech.onstart = () => { if (active) started(); };
  speech.onend = () => {
    clearTimeout(timeout);
    if (active) finished(true);
  };
  speech.onerror = () => {
    clearTimeout(timeout);
    if (active) finished(false);
  };
  engine.speak(speech);
  return stop;
}
