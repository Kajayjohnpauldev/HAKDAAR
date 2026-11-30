/*
 * Hakdaar scheme data + eligibility engine.
 *
 * Each scheme carries its rule (check), a spoken benefit line in three
 * languages, the documents to carry and where to apply. Amounts were checked
 * against public sources on 30 Nov 2026 (see `source`). Rules use simple,
 * explainable proxies (e.g. yearly income for "poor household"); where the
 * real test is a government list we cannot see (SECC, ration card), the match
 * is marked `sure: false` and Hakdaar says "you may qualify", never "you will get".
 */
(function (root) {
  'use strict';

  const VERIFIED = '2026-11-30';

  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

  // proxy for "economically weaker / BPL household" when we only know yearly income
  const poor = (p) => p.income !== undefined && p.income <= (p.area === 'urban' ? 200000 : 150000);
  const lowIncome = (p, limit) => p.income !== undefined && p.income <= limit;
  const govtOrTaxpayer = (p) => p.occupation === 'govt' || (p.income !== undefined && p.income > 700000);
  const between = (p, lo, hi) => p.age !== undefined && p.age >= lo && p.age <= hi;
  const unorganised = (p) => ['labour', 'self', 'farmer', 'homemaker', 'none'].includes(p.occupation);
  const inTelangana = (p) => p.state === 'TG';

  const DOCS = {
    aadhaar: { en: 'Aadhaar card', hi: 'आधार कार्ड', te: 'ఆధార్ కార్డు' },
    bank: { en: 'Bank passbook', hi: 'बैंक पासबुक', te: 'బ్యాంక్ పాస్‌బుక్' },
    ration: { en: 'Ration card or income certificate', hi: 'राशन कार्ड या आय प्रमाण पत्र', te: 'రేషన్ కార్డు లేదా ఆదాయ ధృవీకరణ పత్రం' },
    land: { en: 'Land passbook (Pattadar)', hi: 'ज़मीन के कागज़ (पट्टादार पासबुक)', te: 'పట్టాదారు పాస్‌బుక్' },
    age: { en: 'Age proof', hi: 'उम्र का प्रमाण', te: 'వయస్సు ధృవీకరణ' },
    death: { en: "Husband's death certificate", hi: 'पति का मृत्यु प्रमाण पत्र', te: 'భర్త మరణ ధృవీకరణ పత్రం' },
    disability: { en: 'Disability certificate (SADAREM)', hi: 'दिव्यांग प्रमाण पत्र', te: 'సదరం / వైకల్య ధృవీకరణ పత్రం' },
    mcp: { en: 'Mother and Child Protection (MCP) card', hi: 'मातृ-शिशु सुरक्षा (MCP) कार्ड', te: 'తల్లీ బిడ్డ సంరక్షణ (MCP) కార్డు' },
    caste: { en: 'Caste certificate', hi: 'जाति प्रमाण पत्र', te: 'కుల ధృవీకరణ పత్రం' },
    college: { en: 'College admission / fee receipt', hi: 'कॉलेज प्रवेश / फीस रसीद', te: 'కాలేజీ అడ్మిషన్ / ఫీజు రసీదు' },
    photo: { en: 'Passport photo', hi: 'पासपोर्ट फोटो', te: 'పాస్‌పోర్ట్ ఫోటో' },
    mobile: { en: 'Mobile number linked to Aadhaar', hi: 'आधार से जुड़ा मोबाइल नंबर', te: 'ఆధార్‌కు లింక్ అయిన మొబైల్ నంబర్' }
  };

  const WHERE = {
    meeseva: { en: 'MeeSeva centre or Gram Panchayat office', hi: 'मीसेवा केंद्र या ग्राम पंचायत कार्यालय', te: 'మీసేవ కేంద్రం లేదా గ్రామ పంచాయతీ కార్యాలయం' },
    csc: { en: 'Common Service Centre (CSC) or Gram Panchayat', hi: 'जन सेवा केंद्र (CSC) या ग्राम पंचायत', te: 'కామన్ సర్వీస్ సెంటర్ (CSC) లేదా గ్రామ పంచాయతీ' },
    bank: { en: 'Your bank branch', hi: 'अपनी बैंक शाखा', te: 'మీ బ్యాంక్ శాఖ' },
    aeo: { en: 'Agriculture Extension Officer (AEO) at the Rythu Vedika', hi: 'रायतु वेदिका पर कृषि विस्तार अधिकारी (AEO)', te: 'రైతు వేదికలో వ్యవసాయ విస్తరణ అధికారి (AEO)' },
    anganwadi: { en: 'Your Anganwadi centre', hi: 'अपना आंगनवाड़ी केंद्र', te: 'మీ అంగన్వాడీ కేంద్రం' },
    lpg: { en: 'Nearest LPG gas distributor', hi: 'नज़दीकी एलपीजी गैस वितरक', te: 'దగ్గరలోని ఎల్‌పీజీ గ్యాస్ డిస్ట్రిబ్యూటర్' },
    epass: { en: 'Telangana ePASS portal at a MeeSeva centre', hi: 'मीसेवा केंद्र पर तेलंगाना ePASS पोर्टल', te: 'మీసేవ కేంద్రంలో తెలంగాణ ఈపాస్ పోర్టల్' },
    nsp: { en: 'National Scholarship Portal at a CSC', hi: 'CSC पर राष्ट्रीय छात्रवृत्ति पोर्टल', te: 'CSC లో నేషనల్ స్కాలర్‌షిప్ పోర్టల్' },
    hospital: { en: 'CSC, or the Ayushman Mitra desk at a listed hospital', hi: 'CSC या सूचीबद्ध अस्पताल का आयुष्मान मित्र', te: 'CSC లేదా జాబితాలోని ఆసుపత్రిలో ఆయుష్మాన్ మిత్ర' }
  };

  const SCHEMES = [
    {
      id: 'rythu-bharosa', level: 'Telangana',
      name: { en: 'Rythu Bharosa', hi: 'रायतु भरोसा', te: 'రైతు భరోసా' },
      check: (p) => inTelangana(p) && p.occupation === 'farmer' && p.land > 0,
      sure: () => true,
      value: (p) => 12000 * (p.land || 1),
      benefit: (p) => {
        const amt = inr(12000 * (p.land || 1));
        return {
          en: `₹12,000 per acre every year. For your ${p.land} acres, that is about ${amt} a year.`,
          hi: `हर साल प्रति एकड़ ₹12,000। आपकी ${p.land} एकड़ ज़मीन के लिए लगभग ${amt} सालाना।`,
          te: `ప్రతి సంవత్సరం ఎకరానికి ₹12,000. మీ ${p.land} ఎకరాలకు సంవత్సరానికి సుమారు ${amt}.`
        };
      },
      docs: ['aadhaar', 'land', 'bank'], where: 'aeo',
      source: 'https://sarkariyojana.com/rythu-bandhu-scheme/'
    },
    {
      id: 'pm-kisan', level: 'Central',
      name: { en: 'PM-KISAN', hi: 'पीएम-किसान', te: 'పీఎం-కిసాన్' },
      check: (p) => p.occupation === 'farmer' && p.land > 0 && !govtOrTaxpayer(p),
      sure: () => true,
      value: () => 6000,
      benefit: () => ({
        en: '₹6,000 a year, paid in three parts of ₹2,000 straight into your bank account.',
        hi: 'साल में ₹6,000, ₹2,000 की तीन किस्तों में सीधे आपके बैंक खाते में।',
        te: 'సంవత్సరానికి ₹6,000, మూడు విడతలుగా ₹2,000 చొప్పున నేరుగా మీ బ్యాంక్ ఖాతాలో.'
      }),
      docs: ['aadhaar', 'land', 'bank', 'mobile'], where: 'csc',
      source: 'https://pmkisan.gov.in'
    },
    {
      id: 'cheyutha', level: 'Telangana',
      name: { en: 'Cheyutha (Aasara) pension', hi: 'चेयूता (आसरा) पेंशन', te: 'చేయూత (ఆసరా) పింఛను' },
      check: (p) => inTelangana(p) && lowIncome(p, p.area === 'urban' ? 200000 : 150000) &&
        ((p.age >= 57) || p.widow || p.disability),
      sure: () => true,
      value: (p) => 12 * (p.disability ? 4016 : 2016),
      benefit: (p) => p.disability ? {
        en: 'A monthly pension of about ₹4,016 for persons with disability, paid to your bank.',
        hi: 'दिव्यांग व्यक्तियों के लिए लगभग ₹4,016 महीने की पेंशन, सीधे बैंक में।',
        te: 'దివ్యాంగులకు నెలకు సుమారు ₹4,016 పింఛను, మీ బ్యాంక్‌లో.'
      } : {
        en: 'A monthly pension of about ₹2,016, paid to your bank every month.',
        hi: 'हर महीने लगभग ₹2,016 की पेंशन, सीधे आपके बैंक में।',
        te: 'ప్రతి నెలా సుమారు ₹2,016 పింఛను, నేరుగా మీ బ్యాంక్‌లో.'
      },
      docs: (p) => ['aadhaar', 'bank', 'ration', 'age'].concat(p.widow ? ['death'] : []).concat(p.disability ? ['disability'] : []).concat(['photo']),
      where: 'meeseva',
      source: 'https://www.saiindia.gov.in (CAG Report No. 1 of 2023, Govt. of Telangana)'
    },
    {
      id: 'pmjay', level: 'Central',
      name: { en: 'Ayushman Bharat (PM-JAY)', hi: 'आयुष्मान भारत (PM-JAY)', te: 'ఆయుష్మాన్ భారత్ (PM-JAY)' },
      check: (p) => p.age >= 70 || poor(p),
      sure: (p) => p.age >= 70,
      value: () => 30000,
      benefit: (p) => p.age >= 70 ? {
        en: 'Free hospital treatment up to ₹5 lakh a year. Everyone aged 70 and above qualifies, whatever their income.',
        hi: 'हर साल ₹5 लाख तक का मुफ़्त अस्पताल इलाज। 70 साल से ऊपर हर व्यक्ति को, आय चाहे जो हो।',
        te: 'సంవత్సరానికి ₹5 లక్షల వరకు ఉచిత ఆసుపత్రి చికిత్స. 70 ఏళ్లు పైబడిన ప్రతి ఒక్కరికీ, ఆదాయంతో సంబంధం లేకుండా.'
      } : {
        en: 'Free hospital treatment up to ₹5 lakh a year for your whole family at listed hospitals.',
        hi: 'सूचीबद्ध अस्पतालों में पूरे परिवार का हर साल ₹5 लाख तक मुफ़्त इलाज।',
        te: 'జాబితాలోని ఆసుపత్రుల్లో మీ కుటుంబం మొత్తానికి సంవత్సరానికి ₹5 లక్షల వరకు ఉచిత చికిత్స.'
      },
      docs: ['aadhaar', 'ration', 'mobile'], where: 'hospital',
      source: 'https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2330009'
    },
    {
      id: 'nsap-old-age', level: 'Central',
      name: { en: 'Old Age Pension (NSAP)', hi: 'वृद्धावस्था पेंशन (NSAP)', te: 'వృద్ధాప్య పింఛను (NSAP)' },
      check: (p) => !inTelangana(p) && p.age >= 60 && poor(p),
      sure: () => false,
      value: (p) => 12 * (p.age >= 80 ? 500 : 200),
      benefit: () => ({
        en: '₹200 a month from the Centre (₹500 after age 80), plus your state government’s share.',
        hi: 'केंद्र से हर महीने ₹200 (80 साल के बाद ₹500), साथ में राज्य सरकार का हिस्सा।',
        te: 'కేంద్రం నుంచి నెలకు ₹200 (80 ఏళ్ల తర్వాత ₹500), దానితో పాటు రాష్ట్ర ప్రభుత్వ వాటా.'
      }),
      docs: ['aadhaar', 'age', 'ration', 'bank'], where: 'csc',
      source: 'https://nsap.nic.in'
    },
    {
      id: 'nsap-widow', level: 'Central',
      name: { en: 'Widow Pension (NSAP)', hi: 'विधवा पेंशन (NSAP)', te: 'వితంతు పింఛను (NSAP)' },
      check: (p) => !inTelangana(p) && p.widow && between(p, 40, 79) && poor(p),
      sure: () => false,
      value: () => 3600,
      benefit: () => ({
        en: '₹300 a month from the Centre, plus your state government’s share.',
        hi: 'केंद्र से हर महीने ₹300, साथ में राज्य सरकार का हिस्सा।',
        te: 'కేంద్రం నుంచి నెలకు ₹300, దానితో పాటు రాష్ట్ర ప్రభుత్వ వాటా.'
      }),
      docs: ['aadhaar', 'death', 'ration', 'bank'], where: 'csc',
      source: 'https://nsap.nic.in'
    },
    {
      id: 'nsap-disability', level: 'Central',
      name: { en: 'Disability Pension (NSAP)', hi: 'दिव्यांग पेंशन (NSAP)', te: 'వికలాంగుల పింఛను (NSAP)' },
      check: (p) => !inTelangana(p) && p.disability && between(p, 18, 79) && poor(p),
      sure: () => false,
      value: () => 3600,
      benefit: () => ({
        en: '₹300 a month from the Centre, plus your state government’s share.',
        hi: 'केंद्र से हर महीने ₹300, साथ में राज्य सरकार का हिस्सा।',
        te: 'కేంద్రం నుంచి నెలకు ₹300, దానితో పాటు రాష్ట్ర ప్రభుత్వ వాటా.'
      }),
      docs: ['aadhaar', 'disability', 'ration', 'bank'], where: 'csc',
      source: 'https://nsap.nic.in'
    },
    {
      id: 'pmay-g', level: 'Central',
      name: { en: 'PM Awas Yojana – Gramin (housing)', hi: 'प्रधानमंत्री आवास योजना – ग्रामीण', te: 'ప్రధానమంత్రి ఆవాస్ యోజన – గ్రామీణ' },
      check: (p) => p.area === 'rural' && p.kutcha && lowIncome(p, 300000) && p.occupation !== 'govt',
      sure: () => false,
      value: () => 40000,
      benefit: () => ({
        en: 'Up to ₹1.2 lakh (₹1.3 lakh in hill areas) to build a pucca house.',
        hi: 'पक्का घर बनाने के लिए ₹1.2 लाख तक (पहाड़ी इलाकों में ₹1.3 लाख)।',
        te: 'పక్కా ఇల్లు కట్టుకోవడానికి ₹1.2 లక్షల వరకు (కొండ ప్రాంతాల్లో ₹1.3 లక్షలు).'
      }),
      docs: ['aadhaar', 'bank', 'ration', 'mobile'], where: 'csc',
      source: 'https://pmayg.nic.in'
    },
    {
      id: 'post-matric', level: 'Central + State',
      name: { en: 'Post-Matric Scholarship', hi: 'पोस्ट-मैट्रिक छात्रवृत्ति', te: 'పోస్ట్-మెట్రిక్ స్కాలర్‌షిప్' },
      check: (p) => p.occupation === 'student' && ['SC', 'ST', 'OBC'].includes(p.category) && lowIncome(p, 250000),
      sure: (p) => p.category !== 'OBC',
      value: () => 20000,
      benefit: () => ({
        en: 'Your college fees paid, plus a monthly allowance while you study.',
        hi: 'आपकी कॉलेज फ़ीस का भुगतान, और पढ़ाई के दौरान हर महीने भत्ता।',
        te: 'మీ కాలేజీ ఫీజు చెల్లింపు, చదువుకునే సమయంలో ప్రతి నెలా భత్యం.'
      }),
      docs: ['aadhaar', 'caste', 'ration', 'college', 'bank'],
      where: (p) => inTelangana(p) ? 'epass' : 'nsp',
      source: 'https://scholarships.gov.in'
    },
    {
      id: 'pmmvy', level: 'Central',
      name: { en: 'PM Matru Vandana Yojana', hi: 'प्रधानमंत्री मातृ वंदना योजना', te: 'ప్రధానమంత్రి మాతృ వందన యోజన' },
      check: (p) => p.gender === 'f' && p.pregnant && p.age >= 19 && p.occupation !== 'govt' && lowIncome(p, 799999),
      sure: () => true,
      value: () => 5000,
      benefit: () => ({
        en: '₹5,000 for your first child, and ₹6,000 if your second child is a girl, paid to your bank.',
        hi: 'पहले बच्चे के लिए ₹5,000, और दूसरी संतान बेटी हो तो ₹6,000, सीधे बैंक में।',
        te: 'మొదటి బిడ్డకు ₹5,000, రెండో బిడ్డ ఆడపిల్ల అయితే ₹6,000, నేరుగా బ్యాంక్‌లో.'
      }),
      docs: ['aadhaar', 'mcp', 'bank'], where: 'anganwadi',
      source: 'https://pmmvy.wcd.gov.in'
    },
    {
      id: 'ujjwala', level: 'Central',
      name: { en: 'PM Ujjwala Yojana (free gas)', hi: 'प्रधानमंत्री उज्ज्वला योजना (मुफ़्त गैस)', te: 'ప్రధానమంత్రి ఉజ్వల యోజన (ఉచిత గ్యాస్)' },
      check: (p) => p.gender === 'f' && p.age >= 18 && p.noGas && lowIncome(p, 250000),
      sure: () => false,
      value: () => 2200,
      benefit: () => ({
        en: 'A free LPG gas connection, with the first refill and stove.',
        hi: 'मुफ़्त एलपीजी गैस कनेक्शन, पहली रिफ़िल और चूल्हे के साथ।',
        te: 'ఉచిత ఎల్‌పీజీ గ్యాస్ కనెక్షన్, మొదటి రీఫిల్ మరియు స్టవ్‌తో.'
      }),
      docs: ['aadhaar', 'ration', 'bank'], where: 'lpg',
      source: 'https://pmuy.gov.in'
    },
    {
      id: 'pm-kmy', level: 'Central',
      name: { en: 'PM Kisan Maandhan (farmer pension)', hi: 'पीएम किसान मानधन (किसान पेंशन)', te: 'పీఎం కిసాన్ మాన్‌ధన్ (రైతు పింఛను)' },
      check: (p) => p.occupation === 'farmer' && p.land > 0 && p.land <= 4.94 && between(p, 18, 40),
      sure: () => true,
      value: () => 6000,
      benefit: () => ({
        en: 'A ₹3,000 monthly pension after age 60. You pay a small amount each month and the government matches it.',
        hi: '60 साल के बाद हर महीने ₹3,000 पेंशन। आप हर महीने थोड़ा जमा करते हैं, उतना ही सरकार जोड़ती है।',
        te: '60 ఏళ్ల తర్వాత నెలకు ₹3,000 పింఛను. మీరు ప్రతి నెలా కొంచెం కడతారు, అంతే మొత్తం ప్రభుత్వం జోడిస్తుంది.'
      }),
      docs: ['aadhaar', 'land', 'bank'], where: 'csc',
      source: 'https://maandhan.in'
    },
    {
      id: 'pm-sym', level: 'Central',
      name: { en: 'PM Shram Yogi Maandhan (worker pension)', hi: 'पीएम श्रम योगी मानधन (मज़दूर पेंशन)', te: 'పీఎం శ్రమ యోగి మాన్‌ధన్ (కార్మికుల పింఛను)' },
      check: (p) => ['labour', 'self', 'homemaker'].includes(p.occupation) && between(p, 18, 40) && lowIncome(p, 180000),
      sure: () => true,
      value: () => 6000,
      benefit: () => ({
        en: 'A ₹3,000 monthly pension after age 60 for informal workers. You pay a small monthly amount; the government matches it.',
        hi: 'असंगठित मज़दूरों को 60 साल के बाद हर महीने ₹3,000 पेंशन। आप थोड़ा जमा करते हैं, सरकार उतना ही जोड़ती है।',
        te: 'అసంఘటిత కార్మికులకు 60 ఏళ్ల తర్వాత నెలకు ₹3,000 పింఛను. మీరు కొంచెం కడతారు, ప్రభుత్వం అంతే జోడిస్తుంది.'
      }),
      docs: ['aadhaar', 'bank', 'mobile'], where: 'csc',
      source: 'https://maandhan.in'
    },
    {
      id: 'e-shram', level: 'Central',
      name: { en: 'e-Shram card', hi: 'ई-श्रम कार्ड', te: 'ఈ-శ్రమ్ కార్డు' },
      check: (p) => unorganised(p) && between(p, 16, 59) && !govtOrTaxpayer(p),
      sure: () => true,
      value: () => 3000,
      benefit: () => ({
        en: 'A free national ID card for informal workers that links you to welfare schemes.',
        hi: 'असंगठित मज़दूरों का मुफ़्त राष्ट्रीय पहचान कार्ड, जो आपको कल्याण योजनाओं से जोड़ता है।',
        te: 'అసంఘటిత కార్మికులకు ఉచిత జాతీయ గుర్తింపు కార్డు, ఇది మిమ్మల్ని సంక్షేమ పథకాలకు కలుపుతుంది.'
      }),
      docs: ['aadhaar', 'bank', 'mobile'], where: 'csc',
      source: 'https://eshram.gov.in'
    },
    {
      id: 'apy', level: 'Central',
      name: { en: 'Atal Pension Yojana', hi: 'अटल पेंशन योजना', te: 'అటల్ పెన్షన్ యోజన' },
      check: (p) => between(p, 18, 40) && !govtOrTaxpayer(p),
      sure: () => true,
      value: () => 4000,
      benefit: () => ({
        en: 'A guaranteed pension of ₹1,000 to ₹5,000 a month after age 60, for a small monthly saving.',
        hi: 'थोड़ी मासिक बचत पर 60 साल के बाद ₹1,000 से ₹5,000 तक की पक्की पेंशन।',
        te: 'చిన్న నెలవారీ పొదుపుతో 60 ఏళ్ల తర్వాత నెలకు ₹1,000 నుంచి ₹5,000 వరకు హామీ పింఛను.'
      }),
      docs: ['aadhaar', 'bank', 'mobile'], where: 'bank',
      source: 'https://npscra.nsdl.co.in/scheme-details.php'
    },
    {
      id: 'pmsby', level: 'Central',
      name: { en: 'PM Suraksha Bima (accident cover)', hi: 'पीएम सुरक्षा बीमा (दुर्घटना बीमा)', te: 'పీఎం సురక్ష బీమా (ప్రమాద బీమా)' },
      check: (p) => between(p, 18, 70),
      sure: () => true,
      value: () => 2000,
      benefit: () => ({
        en: '₹2 lakh accident insurance for just ₹20 a year, taken from your bank account.',
        hi: 'सिर्फ़ ₹20 सालाना में ₹2 लाख का दुर्घटना बीमा, बैंक खाते से।',
        te: 'సంవత్సరానికి కేవలం ₹20 కే ₹2 లక్షల ప్రమాద బీమా, మీ బ్యాంక్ ఖాతా నుంచి.'
      }),
      docs: ['aadhaar', 'bank'], where: 'bank',
      source: 'https://jansuraksha.gov.in'
    },
    {
      id: 'pmjjby', level: 'Central',
      name: { en: 'PM Jeevan Jyoti Bima (life cover)', hi: 'पीएम जीवन ज्योति बीमा (जीवन बीमा)', te: 'పీఎం జీవన్ జ్యోతి బీమా (జీవిత బీమా)' },
      check: (p) => between(p, 18, 50),
      sure: () => true,
      value: () => 2000,
      benefit: () => ({
        en: '₹2 lakh life insurance for ₹436 a year, taken from your bank account.',
        hi: '₹436 सालाना में ₹2 लाख का जीवन बीमा, बैंक खाते से।',
        te: 'సంవత్సరానికి ₹436 కే ₹2 లక్షల జీవిత బీమా, మీ బ్యాంక్ ఖాతా నుంచి.'
      }),
      docs: ['aadhaar', 'bank'], where: 'bank',
      source: 'https://jansuraksha.gov.in'
    }
  ];

  function resolve(v, p) { return typeof v === 'function' ? v(p) : v; }

  /**
   * Returns matching schemes, best first. Each result has everything the
   * voice layer needs: name, benefit sentence, sure/maybe, docs and where.
   */
  function match(profile, lang) {
    const L = lang || 'en';
    const out = [];
    for (const s of SCHEMES) {
      let ok = false;
      try { ok = !!s.check(profile); } catch (e) { ok = false; }
      if (!ok) continue;
      const sure = !!s.sure(profile);
      const docKeys = resolve(s.docs, profile);
      const whereKey = resolve(s.where, profile);
      out.push({
        id: s.id,
        level: s.level,
        name: s.name[L] || s.name.en,
        benefit: s.benefit(profile)[L] || s.benefit(profile).en,
        sure,
        score: s.value(profile) * (sure ? 1 : 0.6),
        docs: docKeys.map((k) => (DOCS[k] ? DOCS[k][L] || DOCS[k].en : k)),
        where: WHERE[whereKey] ? WHERE[whereKey][L] || WHERE[whereKey].en : whereKey,
        source: s.source,
        verified: VERIFIED
      });
    }
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  const Schemes = { SCHEMES, match, DOCS, WHERE, VERIFIED, inr };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schemes; else root.Schemes = Schemes;
})(typeof self !== 'undefined' ? self : this);
