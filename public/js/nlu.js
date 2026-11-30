/*
 * Hakdaar NLU — turns what a person said (English, Hindi, Telugu or a mix)
 * into structured values: numbers, yes/no, choices, commands and a profile.
 *
 * Works on the transcript text that the speech recogniser returns, so it is
 * deliberately forgiving: native digits, number words, "lakh"/"hazaar",
 * monthly vs yearly income, and English words dropped into Hindi/Telugu
 * sentences ("naaku 2 acres undi", "income 1 lakh hai") all parse.
 */
(function (root) {
  'use strict';

  // ---------- normalisation ----------
  const DEVANAGARI_DIGITS = '०१२३४५६७८९';
  const TELUGU_DIGITS = '౦౧౨౩౪౫౬౭౮౯';

  function norm(text) {
    let s = String(text || '').toLowerCase();
    s = s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
    s = s.replace(/[౦-౯]/g, (d) => String(TELUGU_DIGITS.indexOf(d)));
    s = s.replace(/(\d),(?=\d)/g, '$1'); // 1,50,000 -> 150000
    s = s.replace(/₹/g, ' ');
    s = s.replace(/[!?,;:"'“”‘’()।॥\-–—/]+/g, ' ');
    s = s.replace(/\.(?!\d)/g, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }

  // ---------- numbers ----------
  // value words: units/tens that add to the running number
  const NUM_WORDS = {
    // English
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
    eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
    eighty: 80, ninety: 90, half: 0.5,
    // Hindi (Devanagari + common romanisations)
    'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'छे': 6,
    'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'पंद्रह': 15, 'बीस': 20,
    'पच्चीस': 25, 'तीस': 30, 'चालीस': 40, 'पैंतालीस': 45, 'पचास': 50, 'साठ': 60, 'सत्तर': 70,
    'अस्सी': 80, 'नब्बे': 90, 'आधा': 0.5, 'डेढ़': 1.5, 'डेढ': 1.5, 'ढाई': 2.5,
    // (romanised words that are also English words — "do", "teen", "char" — are left out on purpose)
    ek: 1, paanch: 5, chhe: 6, saat: 7, aath: 8, bees: 20, tees: 30, chalis: 40, pachas: 50,
    sattar: 70, assi: 80, nabbe: 90, aadha: 0.5, dedh: 1.5, dhai: 2.5,
    // Telugu (script + romanisations)
    'సున్నా': 0, 'ఒకటి': 1, 'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'అయిదు': 5,
    'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10, 'ఇరవై': 20, 'ముప్పై': 30,
    'నలభై': 40, 'యాభై': 50, 'అరవై': 60, 'డెబ్బై': 70, 'ఎనభై': 80, 'తొంభై': 90, 'అర': 0.5,
    okati: 1, rendu: 2, moodu: 3, naalugu: 4, aidu: 5, enimidi: 8, tommidi: 9,
    iravai: 20, muppai: 30, nalabhai: 40, yabhai: 50, aravai: 60
  };
  const HUNDRED = new Set(['hundred', 'sau', 'सौ', 'వంద', 'వందలు', 'వందల', 'vanda']);
  const THOUSAND = new Set(['thousand', 'thousands', 'hazaar', 'hazar', 'हज़ार', 'हजार',
    'వేలు', 'వేల', 'వెయ్యి', 'velu', 'vela', 'k']);
  const LAKH = new Set(['lakh', 'lakhs', 'lac', 'lacs', 'लाख', 'లక్ష', 'లక్షలు', 'లక్షల', 'laksha', 'lakshalu']);
  const CRORE = new Set(['crore', 'crores', 'करोड़', 'करोड', 'కోటి', 'కోట్లు']);
  const FILLER_IN_NUMBER = new Set(['and', 'aur', 'और', 'మరియు']);

  function tokenValue(tok) {
    if (/^\d+(\.\d+)?$/.test(tok)) return parseFloat(tok);
    if (Object.prototype.hasOwnProperty.call(NUM_WORDS, tok)) return NUM_WORDS[tok];
    return null;
  }
  function isMultiplier(tok) {
    return HUNDRED.has(tok) || THOUSAND.has(tok) || LAKH.has(tok) || CRORE.has(tok);
  }

  // Replace every spoken number phrase with its digits, e.g.
  // "डेढ़ लाख" -> "150000", "2 lakh 50 thousand" -> "250000", "ఒక లక్ష" -> "100000"
  function wordsToNumbers(text) {
    const toks = norm(text).split(' ').filter(Boolean);
    const out = [];
    let i = 0;
    while (i < toks.length) {
      const startVal = tokenValue(toks[i]);
      if (startVal === null && !(isMultiplier(toks[i]) && toks[i] !== 'k')) { out.push(toks[i]); i++; continue; }
      let total = 0, current = 0, used = false, lastWasNum = false;
      while (i < toks.length) {
        const t = toks[i];
        const v = tokenValue(t);
        if (v !== null) {
          // "twenty five" joins (tens + unit); "45 2" are two separate numbers
          const tensThenUnit = current % 10 === 0 && current >= 20 && current < 100 && v >= 1 && v < 10;
          if (lastWasNum && !tensThenUnit) break;
          current += v; used = true; lastWasNum = true; i++; continue;
        }
        lastWasNum = false;
        if (HUNDRED.has(t)) { current = (current || 1) * 100; used = true; i++; continue; }
        if (THOUSAND.has(t)) { if (t === 'k' && !used) break; total += (current || 1) * 1000; current = 0; used = true; i++; continue; }
        if (LAKH.has(t)) { total += (current || 1) * 100000; current = 0; used = true; i++; continue; }
        if (CRORE.has(t)) { total += (current || 1) * 10000000; current = 0; used = true; i++; continue; }
        // "2 lakh and 50 thousand" — only join across "and" after a multiplier
        if (FILLER_IN_NUMBER.has(t) && total > 0 && i + 1 < toks.length && tokenValue(toks[i + 1]) !== null) { i++; continue; }
        break;
      }
      if (used) out.push(String(Math.round((total + current) * 100) / 100));
      else { out.push(toks[i]); i++; }
    }
    return out.join(' ');
  }

  function allNumbers(text) {
    const s = wordsToNumbers(text);
    return (s.match(/\d+(\.\d+)?/g) || []).map(Number);
  }
  function parseNumber(text) {
    const nums = allNumbers(text);
    return nums.length ? nums[0] : null;
  }

  const MONTH_WORDS = ['month', 'monthly', 'per month', 'mahina', 'mahine', 'mahinā', 'महीना', 'महीने',
    'माह', 'मासिक', 'నెల', 'నెలకు', 'నెలకి', 'nela', 'nelaku'];
  const ZERO_INCOME = ['no income', 'nothing', 'zero', 'kuch nahi', 'कुछ नहीं', 'कोई कमाई नहीं', 'आमदनी नहीं',
    'ఏమీ లేదు', 'ఆదాయం లేదు', 'emi ledu', 'no earning', 'not earning'];

  function hasAny(s, words) { return words.some((w) => containsWord(s, w)); }

  // Latin words need word boundaries ("na" must not match "naam"); Indic words match as substrings
  function containsWord(s, w) {
    if (/^[a-z0-9 .]+$/.test(w)) {
      return new RegExp('(^|\\s)' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s|$)').test(s);
    }
    return s.indexOf(w) !== -1;
  }

  function parseIncome(text) {
    const s = norm(text);
    if (hasAny(s, ZERO_INCOME)) return { value: 0, monthly: false };
    const n = parseNumber(s);
    if (n === null) return null;
    const monthly = hasAny(s, MONTH_WORDS);
    const value = monthly ? n * 12 : n;
    if (value < 0 || value > 50000000) return null;
    return { value: Math.round(value), monthly, suspicious: value > 0 && value < 1000 };
  }

  function parseAge(text) {
    const nums = allNumbers(text).filter((n) => n >= 1 && n <= 110 && n % 1 === 0);
    return nums.length ? nums[0] : null;
  }

  const NO_LAND = ['no land', 'landless', 'zameen nahi', 'ज़मीन नहीं', 'जमीन नहीं', 'భూమి లేదు', 'bhoomi ledu', 'polam ledu', 'పొలం లేదు'];
  function parseAcres(text) {
    const s = norm(text);
    if (hasAny(s, NO_LAND)) return 0;
    const n = parseNumber(s);
    if (n === null || n < 0 || n > 1000) return null;
    return n;
  }

  // Mobile numbers are spoken digit by digit, often with "double"/"triple"
  function parseDigits(text) {
    const toks = norm(text).split(' ').filter(Boolean);
    let digits = '';
    let repeat = 1;
    for (const t of toks) {
      if (['double', 'डबल', 'డబుల్', 'dabal'].includes(t)) { repeat = 2; continue; }
      if (['triple', 'ट्रिपल', 'ట్రిపుల్'].includes(t)) { repeat = 3; continue; }
      if (/^\d+$/.test(t)) { digits += t.repeat(t.length === 1 ? repeat : 1); repeat = 1; continue; }
      const v = NUM_WORDS[t];
      if (v !== undefined && v >= 0 && v <= 9 && v % 1 === 0) { digits += String(v).repeat(repeat); repeat = 1; }
    }
    return digits;
  }

  // ---------- yes / no ----------
  const YES = ['yes', 'yeah', 'yep', 'yup', 'correct', 'right', 'sure', 'ok', 'okay', 'haan', 'han', 'haa', 'ha',
    'ji', 'ji haan', 'sahi', 'bilkul', 'theek', 'thik', 'avunu', 'aunu', 'avnu', 'sare', 'hmm',
    'हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'बिल्कुल', 'అవును', 'ఔను', 'సరే', 'హా', 'కరెక్ట్', 'ఉంది'];
  const NO = ['no', 'nope', 'wrong', 'not', 'nahi', 'nahin', 'na', 'galat', 'ledu', 'kaadu', 'kadu', 'vaddu',
    'नहीं', 'नही', 'ना', 'गलत', 'लेदु', 'లేదు', 'కాదు', 'వద్దు', 'లేరు', 'తప్పు'];

  function parseYesNo(text) {
    const s = norm(text);
    const yes = YES.some((w) => containsWord(s, w));
    const no = NO.some((w) => containsWord(s, w));
    if (yes && !no) return true;
    if (no && !yes) return false;
    if (yes && no) {
      // Hindi/Telugu put the negation last: "ji nahi", "gas nahi hai", "అవును... లేదు" -> no.
      // Only a clear English "yes ..." opening counts as yes.
      return /^(yes|yeah|yep|correct)( |$)/.test(s);
    }
    return null;
  }

  // ---------- choices ----------
  const LEX = {
    gender: {
      f: ['woman', 'female', 'lady', 'girl', 'mahila', 'aurat', 'stree', 'महिला', 'औरत', 'स्त्री', 'लड़की', 'ladki',
        'మహిళ', 'స్త్రీ', 'ఆడ', 'ఆడవాళ్ళు', 'అమ్మాయి', 'aadadi', 'widow', 'विधवा', 'విధవ'],
      m: ['man', 'male', 'boy', 'purush', 'aadmi', 'mard', 'पुरुष', 'आदमी', 'मर्द', 'लड़का', 'ladka',
        'పురుషుడు', 'మగ', 'మగవాడు', 'అబ్బాయి', 'magavadu'],
      o: ['other', 'transgender', 'third gender', 'अन्य', 'ట్రాన్స్‌జెండర్', 'ఇతర']
    },
    occupation: {
      farmer: ['farmer', 'farming', 'agriculture', 'kisan', 'kisaan', 'kheti', 'किसान', 'खेती', 'కిసాన్',
        'రైతు', 'వ్యవసాయం', 'వ్యవసాయ', 'raitu', 'rythu', 'vyavasayam', 'polam', 'పొలం'],
      labour: ['labour', 'labor', 'labourer', 'daily wage', 'daily wages', 'coolie', 'worker', 'construction',
        'mazdoor', 'majdoor', 'मज़दूर', 'मजदूर', 'दिहाड़ी', 'कूली', 'కూలీ', 'కూలి', 'కార్మికుడు', 'kooli', 'mestri',
        'maid', 'house help', 'driver', 'auto driver', 'रिक्शा', 'ఆటో'],
      student: ['student', 'studying', 'college', 'school', 'padhai', 'पढ़ाई', 'पढ़ता', 'पढ़ती', 'छात्र', 'छात्रा',
        'విద్యార్థి', 'విద్యార్థిని', 'చదువు', 'చదువుతున్నా', 'కాలేజీ', 'kaleji', 'chaduvu'],
      homemaker: ['homemaker', 'housewife', 'house wife', 'home maker', 'grihini', 'गृहिणी', 'घर का काम', 'गृहणी',
        'గృహిణి', 'ఇంటి పని', 'intlo'],
      self: ['shop', 'shopkeeper', 'business', 'vendor', 'self employed', 'tailor', 'dukaan', 'dukan', 'दुकान',
        'व्यापार', 'धंधा', 'ठेला', 'దుకాణం', 'షాపు', 'షాప్', 'వ్యాపారం', 'బండి'],
      private: ['private job', 'company', 'office', 'salary', 'salaried', 'naukri', 'नौकरी', 'प्राइवेट', 'ఉద్యోగం',
        'ప్రైవేట్', 'కంపెనీ', 'jeetham', 'జీతం'],
      govt: ['government job', 'govt job', 'government employee', 'sarkari', 'सरकारी नौकरी', 'सरकारी',
        'ప్రభుత్వ ఉద్యోగం', 'ప్రభుత్వ', 'prabhutva'],
      none: ['no work', 'not working', 'unemployed', 'retired', 'nothing', 'berozgar', 'बेरोज़गार', 'बेरोजगार',
        'रिटायर', 'कोई काम नहीं', 'పని లేదు', 'నిరుద్యోగి', 'రిటైర్']
    },
    area: {
      rural: ['village', 'gaon', 'gav', 'gaanv', 'rural', 'गाँव', 'गांव', 'ग्राम', 'గ్రామం', 'ఊరు', 'పల్లె',
        'palle', 'ooru', 'tanda', 'తండా', 'thanda'],
      urban: ['town', 'city', 'urban', 'shahar', 'sheher', 'शहर', 'कस्बा', 'नगर', 'పట్టణం', 'నగరం', 'సిటీ', 'టౌన్',
        'pattanam', 'hyderabad', 'హైదరాబాద్']
    },
    category: {
      SC: ['sc', 's c', 'scheduled caste', 'एससी', 'अनुसूचित जाति', 'ఎస్సీ', 'ఎస్ సి'],
      ST: ['st', 's t', 'scheduled tribe', 'tribal', 'adivasi', 'एसटी', 'अनुसूचित जनजाति', 'आदिवासी', 'ఎస్టీ',
        'గిరిజన', 'ఆదివాసీ', 'lambada', 'లంబాడ'],
      OBC: ['obc', 'o b c', 'bc', 'b c', 'backward', 'ओबीसी', 'पिछड़ा', 'బీసీ', 'ఓబీసీ', 'వెనుకబడిన'],
      GEN: ['general', 'oc', 'o c', 'open', 'forward', 'none', 'सामान्य', 'जनरल', 'ఓసీ', 'జనరల్']
    },
    state: {
      TG: ['telangana', 'telengana', 'तेलंगाना', 'तेलंगना', 'తెలంగాణ', 'తెలంగాణా', 'hyderabad', 'हैदराबाद',
        'హైదరాబాద్', 'mahabubnagar', 'మహబూబ్‌నగర్', 'మహబూబ్ నగర్', 'warangal', 'వరంగల్', 'karimnagar', 'కరీంనగర్',
        'nalgonda', 'నల్గొండ', 'khammam', 'ఖమ్మం', 'nizamabad', 'నిజామాబాద్'],
      AP: ['andhra', 'andhra pradesh', 'आंध्र', 'ఆంధ్ర', 'ఆంధ్రప్రదేశ్', 'vijayawada', 'visakhapatnam'],
      KA: ['karnataka', 'कर्नाटक', 'కర్ణాటక', 'bangalore', 'bengaluru'],
      MH: ['maharashtra', 'महाराष्ट्र', 'మహారాష్ట్ర', 'mumbai', 'pune'],
      TN: ['tamil nadu', 'tamilnadu', 'तमिलनाडु', 'తమిళనాడు', 'chennai'],
      UP: ['uttar pradesh', 'up', 'उत्तर प्रदेश', 'lucknow'],
      BR: ['bihar', 'बिहार', 'బీహార్', 'patna'],
      MP: ['madhya pradesh', 'मध्य प्रदेश', 'mp'],
      RJ: ['rajasthan', 'राजस्थान'],
      WB: ['west bengal', 'bengal', 'पश्चिम बंगाल', 'kolkata'],
      OD: ['odisha', 'orissa', 'ओडिशा'],
      GJ: ['gujarat', 'गुजरात'],
      KL: ['kerala', 'केरल', 'కేరళ'],
      DL: ['delhi', 'दिल्ली', 'ఢిల్లీ'],
      OTHER: ['other state', 'dusra rajya', 'दूसरा राज्य', 'వేరే రాష్ట్రం']
    }
  };

  function parseChoice(text, lexicon) {
    const s = norm(text);
    let best = null, bestLen = 0, bestIdx = Infinity;
    for (const key of Object.keys(lexicon)) {
      for (const w of lexicon[key]) {
        if (!containsWord(s, w)) continue;
        const idx = s.indexOf(w);
        // prefer the longest keyword, then the earliest one
        if (w.length > bestLen || (w.length === bestLen && idx < bestIdx)) { best = key; bestLen = w.length; bestIdx = idx; }
      }
    }
    return best;
  }

  // ---------- commands that work at any point ----------
  const COMMANDS = {
    repeat: ['repeat', 'again', 'say again', 'what', 'dobara', 'phir se', 'fir se', 'दोबारा', 'फिर से', 'क्या',
      'మళ్ళీ', 'మళ్లీ', 'మళ్ళీ చెప్పు', 'malli', 'inkokasari', 'ఇంకోసారి'],
    back: ['back', 'go back', 'previous', 'peeche', 'pichhe', 'पीछे', 'वापस', 'వెనక్కి', 'వెనుకకు', 'venakki'],
    restart: ['start again', 'start over', 'restart', 'shuru se', 'शुरू से', 'फिर से शुरू', 'మొదటి నుంచి', 'మళ్ళీ మొదలు'],
    help: ['help', 'madad', 'मदद', 'సహాయం', 'sahayam']
  };
  function matchCommand(text) {
    const s = norm(text);
    if (!s || s.split(' ').length > 4) return null;
    for (const cmd of ['restart', 'back', 'help', 'repeat']) {
      if (COMMANDS[cmd].some((w) => containsWord(s, w))) return cmd;
    }
    return null;
  }

  const START_WORDS = ['start', 'begin', 'ask me', 'shuru', 'शुरू', 'शुरु', 'మొదలుపెట్టు', 'మొదలు', 'modalu', 'chalo', 'चलो'];
  function isStart(text) { const s = norm(text); return s.split(' ').length <= 4 && hasAny(s, START_WORDS); }

  // ---------- free-form "tell me about yourself" ----------
  const AGE_WORDS = ['year', 'years', 'yrs', 'age', 'old', 'saal', 'sal', 'baras', 'साल', 'वर्ष', 'बरस', 'उम्र',
    'సంవత్సరాలు', 'సంవత్సరం', 'ఏళ్ళు', 'ఏళ్లు', 'వయసు', 'వయస్సు', 'samvatsaralu', 'yellu'];
  const ACRE_WORDS = ['acre', 'acres', 'ekad', 'ekar', 'एकड़', 'एकड', 'ఎకరం', 'ఎకరాలు', 'ఎకరా', 'ekaralu', 'ekaram', 'guntha'];
  const INCOME_WORDS = ['income', 'earn', 'earning', 'salary', 'kamai', 'kamata', 'kamati', 'aamdani', 'कमाई',
    'कमाता', 'कमाती', 'आमदनी', 'आय', 'तनख्वाह', 'ఆదాయం', 'సంపాదన', 'జీతం', 'సంపాదిస్తా', 'aadayam'];
  const FLAG_WORDS = {
    widow: ['widow', 'husband died', 'husband passed', 'single woman', 'vidhwa', 'विधवा', 'पति नहीं', 'पति की मौत',
      'విధవ', 'భర్త చనిపోయ', 'భర్త లేరు', 'ఒంటరి మహిళ'],
    disability: ['disabled', 'disability', 'handicap', 'handicapped', 'blind', 'deaf', 'divyang', 'viklang', 'विकलांग',
      'दिव्यांग', 'अंधा', 'వికలాంగ', 'దివ్యాంగ', 'చూపు లేదు', 'చెవిటి'],
    pregnant: ['pregnant', 'expecting', 'garbhvati', 'गर्भवती', 'पेट से', 'గర్భవతి', 'గర్భిణి', 'కడుపుతో'],
    kutcha: ['kutcha', 'kachcha', 'no house', 'hut', 'जुग्गी', 'कच्चा', 'झोपड़ी', 'घर नहीं', 'గుడిసె', 'ఇల్లు లేదు', 'పూరి గుడిసె'],
    noGas: ['no gas', 'chulha', 'wood stove', 'chulhe', 'गैस नहीं', 'चूल्हा', 'కట్టెల పొయ్యి', 'గ్యాస్ లేదు']
  };

  function numberNear(s, words, maxGap) {
    // number within maxGap tokens before or after one of the words
    const toks = s.split(' ');
    for (let i = 0; i < toks.length; i++) {
      if (!words.some((w) => toks[i].indexOf(w) === 0 || toks[i] === w)) continue;
      for (let d = 1; d <= maxGap; d++) {
        for (const j of [i - d, i + d]) {
          if (j >= 0 && j < toks.length && /^\d+(\.\d+)?$/.test(toks[j])) return parseFloat(toks[j]);
        }
      }
    }
    return null;
  }

  function extractProfile(text) {
    const s = wordsToNumbers(text);
    const p = {};
    const age = numberNear(s, AGE_WORDS, 2);
    if (age !== null && age >= 1 && age <= 110) p.age = age;
    const acres = numberNear(s, ACRE_WORDS, 2);
    if (acres !== null && acres <= 1000) p.land = acres;
    const inc = numberNear(s, INCOME_WORDS, 4);
    if (inc !== null) p.income = hasAny(s, MONTH_WORDS) ? inc * 12 : inc;
    const g = parseChoice(s, LEX.gender); if (g) p.gender = g;
    // Hindi verbs carry gender: "रहता हूँ / करता हूँ" (man), "रहती हूँ / करती हूँ" (woman)
    if (!p.gender) {
      if (/\S+ती (हूँ|हूं|हु)/.test(s) || /\d+ साल की/.test(s)) p.gender = 'f';
      else if (/\S+ता (हूँ|हूं|हु)/.test(s) || /\d+ साल का/.test(s)) p.gender = 'm';
    }
    const o = parseChoice(s, LEX.occupation); if (o) p.occupation = o;
    const a = parseChoice(s, LEX.area); if (a) p.area = a;
    const st = parseChoice(s, LEX.state); if (st && st !== 'UP' && st !== 'MP') p.state = st; // avoid "up"/"mp" false hits
    for (const flag of Object.keys(FLAG_WORDS)) if (hasAny(s, FLAG_WORDS[flag])) p[flag] = true;
    if (p.widow) p.gender = 'f';
    if (p.pregnant) p.gender = 'f';
    if (p.land !== undefined && !p.occupation) p.occupation = 'farmer';
    return p;
  }

  const NLU = { norm, wordsToNumbers, parseNumber, parseIncome, parseAge, parseAcres, parseDigits, parseYesNo,
    parseChoice, matchCommand, isStart, extractProfile, LEX, containsWord };
  if (typeof module !== 'undefined' && module.exports) module.exports = NLU; else root.NLU = NLU;
})(typeof self !== 'undefined' ? self : this);
