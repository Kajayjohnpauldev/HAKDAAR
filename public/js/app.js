/*
 * Hakdaar app shell: wires the conversation engine to the microphone,
 * the speaker and the screen. The screen only mirrors the conversation —
 * every step can be finished by speaking.
 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { Conversation } = window.Dialog;
  const { LANGS, t } = window.I18N;
  const V = window.Voice;

  const state = {
    lang: null,
    conv: null,
    turn: null,
    mode: 'idle', // idle | listening | speaking | thinking
    handsFree: true,
    keypadValue: '',
    typing: false,
    misses: 0
  };

  // ---------- small helpers ----------
  const T = (key, vars) => t(state.lang || 'en', key, vars);
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  function setBanner(msg) {
    const b = $('banner');
    if (!msg) { b.hidden = true; b.textContent = ''; return; }
    b.textContent = msg; b.hidden = false;
  }

  function setMode(mode) {
    state.mode = mode;
    document.body.dataset.mode = mode;
    const label = { idle: 'ui_tap_to_speak', listening: 'ui_listening', speaking: 'ui_speaking', thinking: 'ui_thinking' }[mode];
    $('status').textContent = T(label);
    $('mic').setAttribute('aria-label', T(label));
    if (mode !== 'listening') $('ring').style.transform = 'scale(1)';
  }

  function track(events) {
    (events || []).forEach((type) => {
      try {
        fetch('api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, lang: state.lang }) }).catch(() => {});
      } catch (e) { /* static hosting: no server, that's fine */ }
    });
  }

  const LEVELS = {
    Central: { en: 'Central', hi: 'केंद्र', te: 'కేంద్రం' },
    Telangana: { en: 'Telangana', hi: 'तेलंगाना', te: 'తెలంగాణ' },
    'Central + State': { en: 'Central + State', hi: 'केंद्र + राज्य', te: 'కేంద్రం + రాష్ట్రం' }
  };

  // ---------- rendering ----------
  function addBubble(who, text, meta) {
    const b = el('div', 'bubble ' + who + (text.length > 170 ? ' long' : ''));
    b.appendChild(el('div', 'text', text));
    if (meta) b.appendChild(el('div', 'meta', meta));
    $('log').appendChild(b);
    // keep the log short so the current question stays big and visible
    while ($('log').children.length > 6) $('log').removeChild($('log').firstChild);
    b.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  function renderProfile(turn) {
    const box = $('profileBox');
    const chips = $('profileChips');
    chips.innerHTML = '';
    (turn.profileView || []).forEach((p) => chips.appendChild(el('span', 'chip', p.text)));
    box.hidden = !(turn.profileView && turn.profileView.length);
  }

  function renderOptions(turn) {
    const box = $('options');
    box.innerHTML = '';
    const input = turn.input || {};
    if (input.kind === 'options' || input.kind === 'yesno') {
      input.options.forEach((o) => {
        const b = el('button', 'opt' + (input.kind === 'yesno' ? ' yn' : ''), o.label);
        b.type = 'button';
        b.onclick = () => { addBubble('user', o.label, '👆'); respond(state.conv.tap(o.value)); };
        box.appendChild(b);
      });
    }
    if (turn.showValue) {
      const v = el('div', 'readback', turn.showValue);
      box.prepend(v);
    }
  }

  function renderKeypad(turn) {
    const kind = (turn.input || {}).kind;
    const numeric = kind === 'number' || kind === 'digits';
    $('numToggle').hidden = !numeric;
    if (!numeric) { $('keypad').hidden = true; return; }
    if (turn.keypad) $('keypad').hidden = false;
    state.keypadValue = '';
    $('keypadDisplay').textContent = '';
  }

  function buildKeys() {
    const keys = $('keys');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].forEach((k) => {
      const b = el('button', 'key' + (k === '✓' ? ' ok' : ''), k);
      b.type = 'button';
      b.onclick = () => {
        if (k === '⌫') state.keypadValue = state.keypadValue.slice(0, -1);
        else if (k === '✓') {
          if (!state.keypadValue) return;
          const v = state.keypadValue;
          addBubble('user', v, '⌨');
          $('keypad').hidden = true;
          respond(state.conv.tap(v));
          return;
        } else if (state.keypadValue.length < 12) state.keypadValue += k;
        $('keypadDisplay').textContent = state.keypadValue;
      };
      keys.appendChild(b);
    });
  }

  function renderResults(turn) {
    const show = turn.phase === 'results' && turn.results && turn.results.length;
    $('results').hidden = !show;
    if (!show) return;
    $('resultsTitle').textContent = T('ui_your_schemes');
    const list = $('resultCards');
    list.innerHTML = '';
    turn.results.forEach((r, i) => {
      const li = el('li', 'card');
      const head = el('div', 'card-head');
      head.appendChild(el('span', 'num', String(i + 1)));
      const h = el('div', 'card-title');
      h.appendChild(el('div', 'scheme', r.name));
      h.appendChild(el('div', 'level', (LEVELS[r.level] && LEVELS[r.level][state.lang]) || r.level));
      head.appendChild(h);
      head.appendChild(el('span', 'badge ' + (r.sure ? 'sure' : 'maybe'), r.sure ? T('ui_likely') : T('ui_check')));
      li.appendChild(head);
      li.appendChild(el('p', 'benefit', r.benefit));
      const where = el('p', 'where');
      where.appendChild(el('strong', '', T('ui_where') + ': '));
      where.appendChild(document.createTextNode(r.where));
      li.appendChild(where);
      const btn = el('button', 'apply', T('ui_apply') + ' →');
      btn.type = 'button';
      btn.onclick = () => { addBubble('user', String(i + 1), '👆'); respond(state.conv.tap(i + 1)); };
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function renderDone(turn) {
    const box = $('done');
    const show = turn.phase === 'done' && turn.ref;
    box.hidden = !show;
    if (!show) { box.innerHTML = ''; return; }
    box.innerHTML = '';
    const c = turn.chosen;
    const card = el('div', 'ref-card');
    card.appendChild(el('div', 'ref-label', T('ui_ref')));
    card.appendChild(el('div', 'ref', turn.ref));
    card.appendChild(el('div', 'ref-scheme', c.name));
    card.appendChild(el('div', 'ref-person', [turn.app.name, turn.app.village, turn.app.district].filter(Boolean).join(' · ')));
    box.appendChild(card);

    const docs = el('div', 'doc-list');
    docs.appendChild(el('h3', '', T('ui_docs')));
    const ul = el('ul');
    c.docs.forEach((d) => ul.appendChild(el('li', '', d)));
    docs.appendChild(ul);
    docs.appendChild(el('h3', '', T('ui_where')));
    docs.appendChild(el('p', '', c.where));
    box.appendChild(docs);

    const actions = el('div', 'done-actions');
    const print = el('button', 'secondary', T('ui_print'));
    print.type = 'button';
    print.onclick = () => window.print();
    const share = el('a', 'secondary', T('ui_share'));
    const msg = `Hakdaar · ${c.name}\n${T('ui_ref')}: ${turn.ref}\n${turn.app.name}, ${turn.app.village}, ${turn.app.district}\n${T('ui_docs')}: ${c.docs.join(', ')}\n${T('ui_where')}: ${c.where}`;
    share.href = 'https://wa.me/?text=' + encodeURIComponent(msg);
    share.target = '_blank';
    share.rel = 'noopener';
    actions.appendChild(print);
    actions.appendChild(share);
    box.appendChild(actions);
    box.appendChild(el('p', 'proto-note', T('ui_proto')));
  }

  function render(turn) {
    renderProfile(turn);
    renderOptions(turn);
    renderKeypad(turn);
    renderResults(turn);
    renderDone(turn);
    $('typeInput').placeholder = (turn.input && turn.input.kind === 'digits') ? '98480 22338' : '…';
  }

  // ---------- the loop: speak -> listen -> understand -> respond ----------
  async function respond(turn) {
    state.turn = turn;
    track(turn.events);
    addBubble('bot', turn.display || turn.say);
    render(turn);
    if (turn.phase === 'done') setTimeout(() => $('done').scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    if (turn.phase === 'results' && turn.results.length) setTimeout(() => $('results').scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    await say(turn.say);
    if (state.handsFree && turn.input && turn.input.kind !== 'none' && state.mode !== 'listening' && !state.typing) {
      startListening();
    }
  }

  async function say(text) {
    const speech = LANGS[state.lang].speech;
    if (!V.hasVoice(speech)) return; // banner already explains
    setMode('speaking');
    await V.speak(text, speech);
    if (state.mode === 'speaking') setMode('idle');
  }

  async function startListening() {
    if (!V.canListen()) { showTyping(true); return; }
    V.stopSpeaking();
    setMode('listening');
    $('interim').textContent = '';
    const metering = V.startMeter((lvl) => { $('ring').style.transform = 'scale(' + (1 + Math.min(lvl * 6, 0.6)) + ')'; });
    const result = await V.listen(LANGS[state.lang].speech, (txt) => { $('interim').textContent = txt; });
    const noise = (await metering) ? V.stopMeter() : { noisy: false };
    $('interim').textContent = '';
    if (state.mode !== 'listening') return; // cancelled
    setMode('thinking');

    if (result.error) {
      if (result.error === 'aborted' || result.error === 'busy') { setMode('idle'); return; }
      if (result.error === 'not-allowed' || result.error === 'service-not-allowed') {
        setBanner(T('ui_mic_blocked')); setMode('idle'); showTyping(true); return;
      }
      if (result.error === 'network') { setBanner(T('ui_no_sr')); setMode('idle'); showTyping(true); return; }
      // no-speech: do not loop forever — after two silent turns, wait for a tap
      state.misses++;
      const turn = state.conv.noSpeech({ noisy: noise.noisy });
      if (state.misses >= 2) {
        state.turn = turn; addBubble('bot', turn.display || turn.say); render(turn); await say(turn.say); setMode('idle'); return;
      }
      return respond(turn);
    }
    state.misses = 0;
    const pct = result.confidence ? ' · ' + Math.round(result.confidence * 100) + '%' : '';
    addBubble('user', result.text, '🎙' + pct);
    respond(state.conv.hear({ text: result.text, confidence: result.confidence }));
  }

  function showTyping(on) {
    state.typing = on;
    $('typeRow').hidden = !on;
    if (on) $('typeInput').focus();
  }

  // ---------- setup ----------
  function applyLanguage(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;
    $('tagline').textContent = T('ui_tagline');
    $('handsfreeLabel').textContent = T('ui_handsfree');
    $('restartBtn').textContent = T('ui_restart');
    $('typeToggle').textContent = T('ui_type');
    $('typeSend').textContent = T('ui_send');
    $('profileTitle').textContent = T('ui_profile');
    setMode('idle');
    const warnings = [];
    if (!V.canListen()) warnings.push(T('ui_no_sr'));
    if (!V.hasVoice(LANGS[lang].speech)) warnings.push(T('ui_no_voice', { lang: LANGS[lang].label }));
    setBanner(warnings.join(' '));
  }

  function begin(lang) {
    V.stopSpeaking();
    applyLanguage(lang);
    state.conv = new Conversation(lang);
    state.misses = 0;
    $('log').innerHTML = '';
    $('langScreen').hidden = true;
    $('chatScreen').hidden = false;
    $('dock').hidden = false;
    $('restartBtn').hidden = false;
    $('langBtn').hidden = false;
    if (!V.canListen()) showTyping(true);
    respond(state.conv.start());
  }

  function init() {
    buildKeys();
    document.querySelectorAll('.lang-card').forEach((b) => { b.onclick = () => begin(b.dataset.lang); });
    $('mic').onclick = () => {
      if (!state.conv) return;
      if (state.mode === 'listening') { V.stopListening(); return; }
      state.misses = 0;
      startListening();
    };
    $('handsfree').onchange = (e) => { state.handsFree = e.target.checked; };
    $('restartBtn').onclick = () => { if (state.lang) { V.stopListening(); begin(state.lang); } };
    $('langBtn').onclick = () => {
      V.stopSpeaking(); V.stopListening(); setMode('idle');
      $('chatScreen').hidden = true; $('dock').hidden = true; $('langScreen').hidden = false;
      $('restartBtn').hidden = true; $('langBtn').hidden = true; setBanner('');
    };
    $('typeToggle').onclick = () => showTyping(!state.typing);
    $('numToggle').onclick = () => { $('keypad').hidden = !$('keypad').hidden; };
    $('typeRow').onsubmit = (e) => {
      e.preventDefault();
      const v = $('typeInput').value.trim();
      if (!v || !state.conv) return;
      $('typeInput').value = '';
      V.stopListening(); V.stopSpeaking();
      if (state.mode === 'listening') setMode('idle');
      addBubble('user', v, '⌨');
      respond(state.conv.hear({ text: v, confidence: null }));
    };
    // ?lang=te skips the language screen (handy for demos and shared links)
    const q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS[q]) begin(q);
  }

  // expose for automated tests
  window.Hakdaar = { state, begin, respond };
  document.addEventListener('DOMContentLoaded', init);
})();
