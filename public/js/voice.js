/*
 * Hakdaar voice layer: browser speech-to-text and text-to-speech.
 *
 * Uses the Web Speech API that ships in Chrome, Edge and Android, so the
 * prototype needs no API keys. It supports en-IN, hi-IN and te-IN (and other
 * Indian languages) out of the box. A production build would swap this file
 * for an Indic speech provider (e.g. Bhashini / Sarvam) behind the same API.
 */
(function (root) {
  'use strict';

  const SR = root.SpeechRecognition || root.webkitSpeechRecognition;
  const synth = root.speechSynthesis;

  // ---------- speech to text ----------
  function canListen() { return !!SR; }

  /**
   * Listen once. Resolves with { text, confidence, alternatives } or { error }.
   * onInterim(text) streams the partial transcript so the person sees they are heard.
   */
  function listen(lang, onInterim) {
    return new Promise((resolve) => {
      if (!SR) { resolve({ error: 'unsupported' }); return; }
      const rec = new SR();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 3;
      let finalText = '', confidence = null, alternatives = [], error = null, settled = false;
      const finish = (val) => { if (!settled) { settled = true; resolve(val); } };

      rec.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) {
            finalText += res[0].transcript;
            confidence = typeof res[0].confidence === 'number' ? res[0].confidence : null;
            alternatives = Array.from(res).map((a) => a.transcript);
          } else {
            interim += res[0].transcript;
          }
        }
        if (onInterim) onInterim((finalText + ' ' + interim).trim());
      };
      rec.onerror = (e) => { error = e.error || 'error'; };
      rec.onend = () => {
        if (finalText.trim()) finish({ text: finalText.trim(), confidence, alternatives });
        else finish({ error: error || 'no-speech' });
      };
      listen.current = rec;
      try { rec.start(); } catch (e) { finish({ error: 'busy' }); }
    });
  }
  function stopListening() {
    if (listen.current) { try { listen.current.stop(); } catch (e) { /* already stopped */ } }
  }

  // ---------- text to speech ----------
  let voices = [];
  function loadVoices() { voices = synth ? synth.getVoices() : []; return voices; }
  if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

  function pickVoice(lang) {
    if (!voices.length) loadVoices();
    const code = lang.toLowerCase();
    const base = code.split('-')[0];
    const norm = (v) => v.lang.replace('_', '-').toLowerCase();
    const candidates = voices.filter((v) => norm(v) === code).concat(voices.filter((v) => norm(v).split('-')[0] === base && norm(v) !== code));
    if (!candidates.length) return null;
    const score = (v) => (/natural|online|neural/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (norm(v) === code ? 1 : 0);
    return candidates.sort((a, b) => score(b) - score(a))[0];
  }
  function hasVoice(lang) { return !!pickVoice(lang); }

  // Long utterances get cut off in some browsers, so speak sentence by sentence.
  function chunks(text) {
    const parts = String(text).split(/(?<=[.!?।])\s+/);
    const out = [];
    let cur = '';
    for (const p of parts) {
      if ((cur + ' ' + p).length > 180 && cur) { out.push(cur); cur = p; } else cur = (cur ? cur + ' ' : '') + p;
    }
    if (cur) out.push(cur);
    return out;
  }

  let speakToken = 0;
  function speak(text, lang) {
    return new Promise((resolve) => {
      if (!synth || !text) { resolve(false); return; }
      const voice = pickVoice(lang);
      if (!voice) { resolve(false); return; }
      const token = ++speakToken;
      synth.cancel();
      const list = chunks(text);
      let i = 0;
      const next = () => {
        if (token !== speakToken) { resolve(false); return; }
        if (i >= list.length) { resolve(true); return; }
        const u = new SpeechSynthesisUtterance(list[i++]);
        try { u.voice = voice; } catch (e) { /* some engines only accept their own voice objects */ }
        u.lang = voice.lang;
        u.rate = 0.95;
        u.onend = next;
        u.onerror = next;
        synth.speak(u);
      };
      next();
    });
  }
  function stopSpeaking() { speakToken++; if (synth) synth.cancel(); }
  function isSpeaking() { return !!(synth && synth.speaking); }

  // ---------- noise meter ----------
  // Measures the room level while listening so Hakdaar can say "it's noisy here"
  // instead of blaming the person when recognition fails.
  const meter = { stream: null, ctx: null, analyser: null, data: null, samples: [] };
  async function startMeter(onLevel) {
    if (/Android/i.test(navigator.userAgent)) return false; // mic is exclusive on many Android phones
    try {
      if (!meter.stream) {
        meter.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false } });
        meter.ctx = new (root.AudioContext || root.webkitAudioContext)();
        const src = meter.ctx.createMediaStreamSource(meter.stream);
        meter.analyser = meter.ctx.createAnalyser();
        meter.analyser.fftSize = 512;
        meter.data = new Uint8Array(meter.analyser.fftSize);
        src.connect(meter.analyser);
      }
      if (meter.ctx.state === 'suspended') await meter.ctx.resume();
      meter.samples = [];
      meter.running = true;
      const tick = () => {
        if (!meter.running) return;
        meter.analyser.getByteTimeDomainData(meter.data);
        let sum = 0;
        for (let i = 0; i < meter.data.length; i++) { const x = (meter.data[i] - 128) / 128; sum += x * x; }
        const rms = Math.sqrt(sum / meter.data.length);
        meter.samples.push(rms);
        if (onLevel) onLevel(rms);
        requestAnimationFrame(tick);
      };
      tick();
      return true;
    } catch (e) { return false; }
  }
  function stopMeter() {
    meter.running = false;
    const s = meter.samples.slice().sort((a, b) => a - b);
    // the quietest 30% of frames is the room's background noise
    const floor = s.length ? s[Math.floor(s.length * 0.3)] : 0;
    return { floor, noisy: floor > 0.06 };
  }

  const Voice = { canListen, listen, stopListening, speak, stopSpeaking, isSpeaking, hasVoice, pickVoice, startMeter, stopMeter, chunks };
  root.Voice = Voice;
})(typeof self !== 'undefined' ? self : this);
