/*
 * Hakdaar conversation engine.
 *
 * A small state machine that turns "what the person said" into "what Hakdaar
 * says next". It has no DOM and no audio, so it is fully testable in Node and
 * the same logic runs behind the microphone, the on-screen buttons and the
 * typed fallback.
 *
 * Voice design rules it enforces (from research on low-literacy voice UX):
 *  - one question at a time, only the next missing item
 *  - accept confident answers silently with a short "Okay, 45 years." (implicit confirm)
 *  - read back and ask "is that right?" only when unsure (low recogniser confidence,
 *    odd numbers, names and phone numbers)
 *  - on a miss, Hakdaar takes the blame, stays brief, re-asks just that item,
 *    and after two misses offers big tap targets / a number pad
 *  - "repeat", "back", "start again" and "help" work at any moment
 *  - never asks for Aadhaar or bank numbers by voice
 */
(function (root) {
  'use strict';
  const NLU = root.NLU || (typeof require !== 'undefined' && require('./nlu.js'));
  const Schemes = root.Schemes || (typeof require !== 'undefined' && require('./schemes.js'));
  const I18N = root.I18N || (typeof require !== 'undefined' && require('./i18n.js'));

  const LOW_CONFIDENCE = 0.6;
  const MAX_SPOKEN_RESULTS = 3;

  const OCCUPATIONS = ['farmer', 'labour', 'student', 'homemaker', 'self', 'private', 'govt', 'none'];

  function makeSlots(lang) {
    const t = (k, v) => I18N.t(lang, k, v);
    const yesNo = (key, invert) => ({
      kind: 'yesno', ask: 'ask_' + key,
      parse: (text) => { const v = NLU.parseYesNo(text); return v === null ? null : (invert ? !v : v); },
      display: (v) => t((invert ? !v : v) ? 'v_yes' : 'v_no'),
      options: [{ value: invert ? false : true, label: t('v_yes') }, { value: invert ? true : false, label: t('v_no') }]
    });
    const choice = (key, lex, values, prefix) => ({
      kind: 'choice', ask: 'ask_' + key,
      parse: (text) => NLU.parseChoice(text, lex),
      display: (v) => t(prefix + v) !== prefix + v ? t(prefix + v) : v,
      options: values.map((v) => ({ value: v, label: t(prefix + v) }))
    });
    return {
      state: Object.assign(choice('state', NLU.LEX.state, ['TG', 'OTHER'], 's_'), {
        display: (v) => (v === 'TG' ? t('s_TG') : v === 'OTHER' ? t('s_OTHER') : v)
      }),
      age: { kind: 'number', ask: 'ask_age', parse: NLU.parseAge, display: (n) => t('v_age', { n }) },
      gender: choice('gender', NLU.LEX.gender, ['f', 'm', 'o'], 'g_'),
      occupation: choice('occupation', NLU.LEX.occupation, OCCUPATIONS, 'o_'),
      land: { kind: 'number', ask: 'ask_land', parse: NLU.parseAcres, display: (n) => t('v_land', { n }) },
      income: {
        kind: 'number', ask: 'ask_income',
        parse: (text) => { const r = NLU.parseIncome(text); return r ? r.value : null; },
        unsure: (text) => { const r = NLU.parseIncome(text); return !!(r && (r.monthly || r.suspicious)); },
        display: (n) => t('v_income_year', { n: I18N.spokenMoney(n, lang) })
      },
      area: choice('area', NLU.LEX.area, ['rural', 'urban'], 'a_'),
      widow: yesNo('widow'),
      disability: yesNo('disability'),
      pregnant: yesNo('pregnant'),
      kutcha: yesNo('kutcha'),
      noGas: yesNo('noGas', true),
      category: choice('category', NLU.LEX.category, ['SC', 'ST', 'OBC', 'GEN'], 'c_')
    };
  }

  // Which question comes next? Only what is still missing AND relevant.
  function nextSlot(p) {
    const has = (k) => p[k] !== undefined;
    if (!has('state')) return 'state';
    if (!has('age')) return 'age';
    if (!has('gender')) return 'gender';
    if (!has('occupation')) return 'occupation';
    if (p.occupation === 'farmer' && !has('land')) return 'land';
    if (!has('income')) return 'income';
    if (!has('area')) return 'area';
    const poorish = p.income <= 300000;
    if (p.gender === 'f' && p.age >= 18 && !has('widow')) return 'widow';
    if (!has('disability')) return 'disability';
    if (p.gender === 'f' && p.age >= 18 && p.age <= 45 && !has('pregnant')) return 'pregnant';
    if (p.area === 'rural' && poorish && !has('kutcha')) return 'kutcha';
    if (p.gender === 'f' && p.age >= 18 && poorish && !has('noGas')) return 'noGas';
    if (p.occupation === 'student' && !has('category')) return 'category';
    return null;
  }

  const APPLY_FIELDS = ['name', 'village', 'district', 'mobile'];
  const NAME_FILLERS = [
    'my name is', 'my full name is', 'name is', 'i am', "i'm", 'this is', 'it is', 'the village is', 'my village is',
    'district is', 'the district is', 'mera naam', 'mera pura naam', 'naam', 'hai', 'mera gaon', 'mera zila',
    'मेरा नाम', 'मेरा पूरा नाम', 'नाम', 'है', 'मेरा गाँव', 'मेरा गांव', 'गाँव', 'ज़िला', 'जिला', 'मेरा',
    'నా పేరు', 'నా పూర్తి పేరు', 'పేరు', 'మా ఊరు', 'ఊరు', 'జిల్లా', 'నా', 'అండి', 'గారు'
  ];
  function cleanText(text) {
    let s = ' ' + String(text || '').replace(/[.,!?।]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
    const sorted = NAME_FILLERS.slice().sort((a, b) => b.length - a.length);
    for (const f of sorted) s = s.split(new RegExp('(^|\\s)' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'gi')).join(' ');
    s = s.replace(/\s+/g, ' ').trim();
    return s.replace(/(^|\s)\S/g, (m) => m.toUpperCase());
  }
  const spokenDigits = (d) => d.split('').join(' ');
  const groupedDigits = (d) => (d.length === 10 ? d.slice(0, 5) + ' ' + d.slice(5) : d);

  const ORDINALS = {
    1: ['first', 'pehla', 'pehli', 'पहला', 'पहली', 'మొదటిది', 'మొదటి', 'modati'],
    2: ['second', 'doosra', 'dusra', 'doosri', 'दूसरा', 'दूसरी', 'రెండవది', 'రెండో', 'రెండవ'],
    3: ['third', 'teesra', 'tisra', 'तीसरा', 'तीसरी', 'మూడవది', 'మూడో', 'మూడవ']
  };

  class Conversation {
    constructor(lang, opts) {
      this.lang = lang || 'en';
      this.slots = makeSlots(this.lang);
      this.now = (opts && opts.now) || (() => new Date());
      this.random = (opts && opts.random) || Math.random;
      this.reset();
    }

    t(key, vars) { return I18N.t(this.lang, key, vars); }

    reset() {
      this.profile = {};
      this.phase = 'intro';
      this.slot = null;
      this.pending = null;
      this.retries = {};
      this.history = [];
      this.results = [];
      this.chosen = null;
      this.app = {};
      this.lastSay = '';
      this.applyHistory = [];
    }

    // ---------- public API ----------
    start() {
      this.reset();
      return this.turn(this.t('welcome'), { kind: 'free' }, ['flow_start']);
    }

    hear(input) {
      const text = String((input && input.text) || '').trim();
      const confidence = input && typeof input.confidence === 'number' && input.confidence > 0 ? input.confidence : null;
      if (!text) return this.noSpeech();

      const cmd = NLU.matchCommand(text);
      if (cmd) return this.command(cmd);
      switch (this.phase) {
        case 'intro': return this.handleIntro(text);
        case 'slot': return this.handleSlot(text, confidence);
        case 'confirm': return this.handleConfirm(text, confidence);
        case 'results': return this.handlePick(text);
        case 'apply': return this.handleApply(text);
        case 'applyConfirm': return this.handleApplyConfirm(text);
        case 'review': return this.handleReview(text);
        default: return this.turn(this.lastSay, this.inputFor());
      }
    }

    // A tap on a big button / number pad / typed digits. Tapped values are certain.
    tap(value) {
      if (this.phase === 'slot' || this.phase === 'confirm') {
        if (this.phase === 'confirm') this.phase = 'slot';
        let v = value;
        const def = this.slots[this.slot];
        if (def.kind === 'number' && typeof v === 'string') v = def.parse(v);
        if (v === null || v === undefined || Number.isNaN(v)) return this.reask('not_understood');
        return this.accept(this.slot, v, false);
      }
      if (this.phase === 'results') return this.choose(Number(value));
      if (this.phase === 'apply') {
        if (this.slot === 'mobile') return this.handleApply(String(value));
        this.pending = { slot: this.slot, value: String(value) };
        return this.acceptApply();
      }
      if (this.phase === 'applyConfirm') return this.handleApplyConfirm(value ? 'yes' : 'no');
      if (this.phase === 'review') return this.handleReview(value ? 'yes' : 'no');
      if (this.phase === 'intro') return this.handleIntro(String(value));
      return this.turn(this.lastSay, this.inputFor());
    }

    noSpeech(opts) {
      const key = opts && opts.noisy ? 'noisy' : 'no_speech';
      this.bump();
      return this.turn(this.t(key) + ' ' + this.currentQuestion(), this.inputFor(), [], { keypad: this.manyMisses() });
    }

    // ---------- intro ----------
    handleIntro(text) {
      if (NLU.isStart(text)) return this.askNext(null);
      const found = NLU.extractProfile(text);
      const keys = Object.keys(found).filter((k) => this.slots[k]);
      for (const k of keys) { this.profile[k] = found[k]; this.history.push({ slot: k }); }
      if (!keys.length) return this.askNext(this.t('intro_nothing'));
      const summary = keys.map((k) => (this.slots[k].kind === 'yesno' ? (found[k] ? this.t('f_' + k) : null) : this.slots[k].display(found[k])))
        .filter(Boolean).join(', ');
      return this.askNext(this.t('heard_intro', { v: summary }));
    }

    // ---------- eligibility questions ----------
    askNext(prefix) {
      const s = nextSlot(this.profile);
      if (!s) return this.showResults(prefix);
      this.phase = 'slot';
      this.slot = s;
      const q = this.t(this.slots[s].ask);
      return this.turn((prefix ? prefix + ' ' : '') + q, this.inputFor());
    }

    handleSlot(text, confidence) {
      const def = this.slots[this.slot];
      const v = def.parse(text);
      if (v === null || v === undefined) return this.reask(this.manyMisses(1) ? 'not_understood_tap' : 'not_understood');
      const unsure = (confidence !== null && confidence < LOW_CONFIDENCE) || (def.unsure && def.unsure(text));
      if (unsure) {
        this.phase = 'confirm';
        this.pending = { slot: this.slot, value: v };
        return this.turn(this.t('confirm', { v: def.display(v) }), { kind: 'yesno', options: this.yesNoOptions() });
      }
      return this.accept(this.slot, v, true);
    }

    handleConfirm(text, confidence) {
      const yn = NLU.parseYesNo(text);
      const def = this.slots[this.pending.slot];
      if (yn === true) { const p = this.pending; this.pending = null; return this.accept(p.slot, p.value, false); }
      if (yn === false) {
        this.phase = 'slot'; this.pending = null;
        return this.turn(this.t('confirm_retry', { q: this.t(def.ask) }), this.inputFor());
      }
      // not a yes/no: maybe they simply said the corrected answer
      this.phase = 'slot';
      return this.handleSlot(text, confidence);
    }

    accept(slot, value, sayAck) {
      this.profile[slot] = value;
      this.history.push({ slot });
      this.retries[slot] = 0;
      this.pending = null;
      // yes/no answers get a plain "Okay." — repeating "Okay, no." sounds odd
      const ack = !sayAck ? '' : this.slots[slot].kind === 'yesno' ? this.t('ack_plain') : this.t('ack', { v: this.slots[slot].display(value) });
      return this.askNext(ack);
    }

    reask(key) {
      this.bump();
      return this.turn(this.t(key, { q: this.currentQuestion() }), this.inputFor(), [], { keypad: this.manyMisses() });
    }

    // ---------- results ----------
    showResults(prefix) {
      this.phase = 'results';
      this.slot = null;
      this.results = Schemes.match(this.profile, this.lang);
      const parts = [];
      if (prefix) parts.push(prefix);
      if (!this.results.length) {
        parts.push(this.t('no_results'));
        return this.turn(parts.join(' '), { kind: 'none' }, ['results_empty']);
      }
      parts.push(this.t('results_intro', { n: this.results.length }));
      this.results.slice(0, MAX_SPOKEN_RESULTS).forEach((r, i) => parts.push(this.t('result_item', { i: i + 1, name: r.name, benefit: r.benefit })));
      if (this.results.slice(0, MAX_SPOKEN_RESULTS).some((r) => !r.sure)) parts.push(this.t('maybe_note'));
      if (this.results.length > MAX_SPOKEN_RESULTS) parts.push(this.t('results_more', { n: this.results.length - MAX_SPOKEN_RESULTS }));
      parts.push(this.t('results_pick'));
      // the cards show the details, so the bubble stays short
      const display = [prefix, this.t('results_intro', { n: this.results.length }).replace(/:$/, '.'), this.t('results_pick')].filter(Boolean).join(' ');
      return this.turn(parts.join(' '), { kind: 'results' }, ['results'], { display });
    }

    handlePick(text) {
      const s = NLU.norm(text);
      let idx = null;
      for (const n of Object.keys(ORDINALS)) if (ORDINALS[n].some((w) => NLU.containsWord(s, w))) idx = Number(n);
      if (idx === null) {
        const num = NLU.parseNumber(s);
        if (num !== null && num % 1 === 0) idx = num;
      }
      if (idx === null) {
        // or they said the scheme's name: "Rythu Bharosa", "pension", "ఆయుష్మాన్"
        const hit = this.results.findIndex((r) => {
          const def = Schemes.SCHEMES.find((x) => x.id === r.id);
          const names = Object.values(def.name).join(' ').toLowerCase().split(/[\s()\-–]+/).filter((w) => w.length > 3);
          return names.some((w) => s.indexOf(w) !== -1);
        });
        if (hit >= 0) idx = hit + 1;
      }
      if (idx === null || idx < 1 || idx > this.results.length) return this.turn(this.t('pick_again'), { kind: 'results' });
      return this.choose(idx);
    }

    choose(idx) {
      if (!(idx >= 1 && idx <= this.results.length)) return this.turn(this.t('pick_again'), { kind: 'results' });
      this.chosen = this.results[idx - 1];
      this.app = {};
      this.applyHistory = [];
      return this.askApply('name', this.t('apply_intro', { name: this.chosen.name }));
    }

    // ---------- application ----------
    askApply(field, prefix) {
      this.phase = 'apply';
      this.slot = field;
      return this.turn((prefix ? prefix + ' ' : '') + this.t('ask_' + field), this.inputFor());
    }

    handleApply(text) {
      if (this.slot === 'mobile') {
        const d = NLU.parseDigits(text);
        if (d.length !== 10) {
          this.bump();
          return this.turn(this.t('mobile_bad', { n: d.length }), { kind: 'digits' }, [], { keypad: true });
        }
        this.pending = { slot: 'mobile', value: d };
        this.phase = 'applyConfirm';
        return this.turn(this.t('confirm_text', { v: spokenDigits(d) }), { kind: 'yesno', options: this.yesNoOptions() },
          [], { showValue: groupedDigits(d) });
      }
      const v = cleanText(text);
      if (!v) return this.reask('not_understood');
      // names and places are easy to mishear, so they are always read back
      this.pending = { slot: this.slot, value: v };
      this.phase = 'applyConfirm';
      return this.turn(this.t('confirm_text', { v }), { kind: 'yesno', options: this.yesNoOptions() }, [], { showValue: v });
    }

    handleApplyConfirm(text) {
      const yn = typeof text === 'boolean' ? text : NLU.parseYesNo(text);
      if (yn === true) return this.acceptApply();
      if (yn === false) {
        this.pending = null;
        this.phase = 'apply';
        return this.turn(this.t('confirm_retry', { q: this.t('ask_' + this.slot) }), this.inputFor());
      }
      // they just said the corrected value
      this.phase = 'apply';
      return this.handleApply(text);
    }

    acceptApply() {
      this.app[this.pending.slot] = this.pending.value;
      this.applyHistory.push(this.pending.slot);
      this.retries[this.pending.slot] = 0;
      this.pending = null;
      const next = APPLY_FIELDS.find((f) => this.app[f] === undefined);
      if (next) return this.askApply(next);
      this.phase = 'review';
      this.slot = null;
      return this.turn(this.t('review', {
        scheme: this.chosen.name, name: this.app.name, village: this.app.village,
        district: this.app.district, mobile: spokenDigits(this.app.mobile)
      }), { kind: 'yesno', options: this.yesNoOptions() });
    }

    handleReview(text) {
      const yn = typeof text === 'boolean' ? text : NLU.parseYesNo(text);
      if (yn === false) {
        this.app = {};
        this.applyHistory = [];
        return this.askApply('name', this.t('review_no', { q: '' }).trim());
      }
      if (yn !== true) return this.turn(this.lastSay, { kind: 'yesno', options: this.yesNoOptions() });
      const d = this.now();
      const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      let code = '';
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      for (let i = 0; i < 4; i++) code += alphabet[Math.floor(this.random() * alphabet.length)];
      const ref = 'HK-' + (this.profile.state === 'TG' ? 'TG' : 'IN') + '-' + ymd + '-' + code;
      this.app.ref = ref;
      this.phase = 'done';
      const spokenRef = ref.replace(/-/g, ' ').split('').join(' ').replace(/\s+/g, ' ');
      const vars = { where: this.chosen.where, docs: this.chosen.docs.join(', ') };
      // spoken letter by letter, shown compact
      return this.turn(this.t('done', Object.assign({ ref: spokenRef }, vars)),
        { kind: 'none' }, ['apply_done'], { ref, display: this.t('done', Object.assign({ ref }, vars)) });
    }

    // ---------- commands ----------
    command(cmd) {
      if (cmd === 'restart') { const lang = this.lang; this.reset(); this.lang = lang; return this.turn(this.t('restart') + ' ' + this.t('welcome'), { kind: 'free' }); }
      if (cmd === 'help') return this.turn(this.t('help') + ' ' + this.currentQuestion(), this.inputFor());
      if (cmd === 'repeat') return this.turn(this.lastSay, this.inputFor(), [], { repeat: true });
      if (cmd === 'back') {
        if (this.phase === 'apply' || this.phase === 'applyConfirm' || this.phase === 'review') {
          const last = this.applyHistory.pop();
          if (last) { delete this.app[last]; this.pending = null; return this.askApply(last, this.t('back')); }
          this.phase = 'results';
          return this.showResults(this.t('back'));
        }
        const last = this.history.pop();
        if (last) delete this.profile[last.slot];
        this.pending = null;
        return this.askNext(this.t('back'));
      }
      return this.turn(this.lastSay, this.inputFor());
    }

    // ---------- helpers ----------
    currentQuestion() {
      if (this.phase === 'slot' || this.phase === 'confirm') return this.t(this.slots[this.slot].ask);
      if (this.phase === 'apply' || this.phase === 'applyConfirm') return this.t('ask_' + this.slot);
      if (this.phase === 'results') return this.t('results_pick');
      if (this.phase === 'intro') return this.t('welcome');
      return '';
    }
    bump() { const k = this.slot || this.phase; this.retries[k] = (this.retries[k] || 0) + 1; }
    manyMisses(extra) { const k = this.slot || this.phase; return (this.retries[k] || 0) + (extra || 0) >= 2; }
    yesNoOptions() { return [{ value: true, label: this.t('v_yes') }, { value: false, label: this.t('v_no') }]; }

    inputFor() {
      if (this.phase === 'intro') return { kind: 'free' };
      if (this.phase === 'results') return { kind: 'results' };
      if (this.phase === 'confirm' || this.phase === 'applyConfirm' || this.phase === 'review') return { kind: 'yesno', options: this.yesNoOptions() };
      if (this.phase === 'apply') return { kind: this.slot === 'mobile' ? 'digits' : 'text' };
      if (this.phase === 'slot') {
        const def = this.slots[this.slot];
        if (def.kind === 'number') return { kind: 'number' };
        return { kind: 'options', options: def.options };
      }
      return { kind: 'none' };
    }

    profileView() {
      // yes/no facts are shown only when true, as a label ("widow"), never as a bare "yes"
      return Object.keys(this.profile).filter((k) => this.slots[k]).map((k) => {
        if (this.slots[k].kind === 'yesno') return this.profile[k] === true ? { key: k, text: this.t('f_' + k) } : null;
        return { key: k, text: this.slots[k].display(this.profile[k]) };
      }).filter(Boolean);
    }

    turn(say, input, events, extra) {
      this.lastSay = say;
      return Object.assign({
        say,
        phase: this.phase,
        slot: this.slot,
        input: input || { kind: 'none' },
        profile: Object.assign({}, this.profile),
        profileView: this.profileView(),
        results: this.results,
        chosen: this.chosen,
        app: Object.assign({}, this.app),
        events: events || [],
        keypad: false
      }, extra || {});
    }
  }

  const Dialog = { Conversation, nextSlot, cleanText };
  if (typeof module !== 'undefined' && module.exports) module.exports = Dialog; else root.Dialog = Dialog;
})(typeof self !== 'undefined' ? self : this);
