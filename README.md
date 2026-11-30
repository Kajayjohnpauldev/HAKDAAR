# Hakdaar · హక్‌దార్ · हकदार

**Speak in Telugu, Hindi or English. Find the government schemes you are owed, and get your application ready, without reading or typing a single word.**

Built for the Scaler × Wispr Flow *Build for Bharat* hackathon, theme **Public infrastructure and civic services**.

**Try it live:** https://kajayjohnpauldev.github.io/hakdaar/ (Chrome or Edge, allow the microphone) · **Pitch deck:** [docs/Hakdaar_Pitch_Deck.pdf](docs/Hakdaar_Pitch_Deck.pdf)

| Telugu: what you may get, best first | Unsure? It reads back | Reference number + documents |
|---|---|---|
| ![results](docs/screenshots/te-results.png) | ![read-back](docs/screenshots/te-readback.png) | ![done](docs/screenshots/te-done.png) |

![Hakdaar results in English](docs/screenshots/en-results.png)

---

## The problem

India runs more than 4,000 central and state welfare schemes: pensions, farmer support, scholarships, health cover. The government even has a portal, myScheme, to find them. But every route in is a **text form in English or formal Hindi**. The people these schemes are for are exactly the people who can't use them: a widow in a Mahabubnagar village, a small farmer, a daily-wage worker. India has about 18 crore low-literate adults. So benefits go unclaimed, or people pay a middleman to fill the form for them.

## What Hakdaar does (one flow, end to end)

1. **Pick a language once** (తెలుగు / हिंदी / English). After that, everything is by voice.
2. **Say who you are, in your own words.** *"నా వయస్సు 62 సంవత్సరాలు, నేను విధవ, మహబూబ్‌నగర్ దగ్గర గ్రామంలో ఉంటాను"* fills in age, widow, village and Telangana in one go.
3. **Hakdaar asks only what is still missing, one question at a time:** state, age, work, land, income, village or town, and a few yes/no questions that only show up when they matter (pregnancy only for women 18–45, scholarship category only for students).
4. **It tells you, out loud, which schemes you may get**, best first, with the money in plain words: *"Rythu Bharosa: ₹12,000 per acre every year. For your 2 acres, that is about ₹24,000 a year."*
5. **Say "one"** (or "ఒకటి", "पहला", or the scheme's name) and it prepares the application: your name, village, district and mobile number, each read back for you to confirm.
6. **You get a spoken reference number** (repeated twice), the list of documents to carry, and where to go (MeeSeva, CSC, bank, Anganwadi). You can print it or share it on WhatsApp.

## Run it (one command, no keys)

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Chrome or Edge**, allow the microphone, and pick a language.

- No API keys, no `.env` needed. `.env.example` only lists the optional `PORT`.
- Without Docker: `node server.js` (Node 18+, zero npm dependencies).
- Tests: `npm test` (23 tests for the language parser, the eligibility engine and the conversation).
- Tip: `http://localhost:3000/?lang=te` skips the language screen.
- **Best voices:** Microsoft Edge has natural Telugu and Hindi voices built in. Chrome on Android also works well. If a device has no voice for a language, Hakdaar shows the text and says so.

## How the voice part works

| Piece | What it does |
|---|---|
| Speech to text | Browser Web Speech API in `te-IN`, `hi-IN`, `en-IN`. Runs on the phone/browser, so there are no keys and no cost. |
| Understanding | `public/js/nlu.js` reads numbers spoken any way: "डेढ़ लाख", "ఒక లక్ష యాభై వేలు", "2 lakh 50 thousand", "నెలకు 8000" (it converts monthly to yearly), native digits ౪౫/४५, and mobile numbers with "double eight". It also understands yes/no, choices and commands in all three languages, with English words mixed into Hindi/Telugu sentences. |
| Conversation | `public/js/dialog.js` is a small state machine with no DOM, fully tested in Node. |
| Eligibility | `public/js/schemes.js`: 17 real schemes (central + Telangana) with explainable rules, spoken benefit lines, documents and where to apply. |
| Text to speech | Browser voices, picking the most natural Indian voice installed, spoken sentence by sentence. |

### Voice design rules (what happens when things go wrong)

- **One question at a time**, and only the next missing item.
- **Confident answers are accepted silently**, with a short echo: *"Okay, 45 years."* (implicit confirmation).
- **Unsure answers are read back:** low recogniser confidence, monthly income converted to yearly, or a number that looks too small. *"I heard 36,000 rupees a year. Is that right?"*
- **Names, places and phone numbers are always read back**, because they are easy to mishear. Phone numbers are read digit by digit.
- **On a miss, Hakdaar takes the blame and stays brief:** *"Sorry, I didn't catch that."* Then it re-asks only that one item. After two misses it shows large tap buttons or a number pad.
- **Noise:** while listening it measures the room level. If recognition fails in a loud room, it says *"It's noisy around you, move somewhere quieter"* instead of "I didn't understand you".
- **Silence:** after two silent turns it stops listening and waits for a tap, so it never loops forever.
- **Commands that work at any time:** "repeat / दोबारा / మళ్ళీ", "back / पीछे / వెనక్కి", "start again", "help".
- **It never asks for Aadhaar or bank numbers by voice.** Those are checked in person at the office.
- **It is honest about certainty:** where the real test is a government list Hakdaar can't see (SECC, ration card), it says *"you may qualify; the office makes the final decision"*.

## Project map

```
docker-compose.yml   one command to run (port 3000)
Dockerfile           node:22-alpine, no npm installs
server.js            static server + /api/health, /api/schemes, /api/events, /api/stats
public/
  index.html         the app
  styles.css         mobile-first UI, bundled Noto Sans Telugu/Devanagari
  js/nlu.js          speech text -> numbers, yes/no, choices, profile
  js/dialog.js       conversation state machine
  js/schemes.js      scheme data + eligibility engine
  js/i18n.js         every prompt in English, Hindi, Telugu
  js/voice.js        speech recognition, speech synthesis, noise meter
  js/app.js          wires voice + engine + screen
tests/               node:test, no dependencies
```

## Measuring whether it works

`GET /api/stats` reports anonymous funnel counts: flows started, people who reached their results, applications prepared, and the **completion rate**. That is the success metric in our pitch. Events carry only a type and a language code, never personal data.

## Scheme data

Amounts and rules were checked on 30 Nov 2026 against official and public sources (each scheme lists its `source` in `schemes.js`; `GET /api/schemes` shows them). Rules use simple, explainable proxies. For example, yearly income stands in for "BPL household". Results that depend on lists we can't see are marked **"May qualify"**. Hakdaar is a guide, not the government. In this prototype, applications are prepared and **not** sent anywhere.

## What's next

- Plug in an Indic speech provider (Bhashini / Sarvam) for low-end phones and more languages and dialects.
- An IVR / missed-call version for feature phones.
- Real submission through MeeSeva/CSC partners, plus status tracking by voice ("what happened to my pension?").
- Scheme data synced from myScheme, with a human review step.

## License

MIT for the code. Fonts: Noto Sans Telugu and Noto Sans Devanagari, SIL Open Font License (`public/fonts/OFL-LICENSE.txt`).
