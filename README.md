<p align="center">
  <img src="docs/media/banner.png" alt="Hakdaar: speak, find what you're owed, apply without reading a word" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Kajayjohnpauldev/HAKDAAR/actions/workflows/pages.yml"><img alt="tests" src="https://github.com/Kajayjohnpauldev/HAKDAAR/actions/workflows/pages.yml/badge.svg"></a>
  <img alt="languages" src="https://img.shields.io/badge/speaks-Telugu%20%C2%B7%20Hindi%20%C2%B7%20English-0b3d2e">
  <img alt="api keys" src="https://img.shields.io/badge/API%20keys-none%20needed-f2a900">
  <img alt="docker" src="https://img.shields.io/badge/run-docker%20compose%20up-135c45">
  <img alt="dependencies" src="https://img.shields.io/badge/npm%20dependencies-0-135c45">
  <a href="docs/BUILT_WITH_WISPR_FLOW.md"><img alt="built by voice" src="https://img.shields.io/badge/built%20by%20voice-Wispr%20Flow-c8553d"></a>
  <img alt="license" src="https://img.shields.io/badge/license-MIT-lightgrey">
</p>

<p align="center">
  <b><a href="https://kajayjohnpauldev.github.io/HAKDAAR/">▶ Try it live</a></b> &nbsp;·&nbsp;
  <a href="docs/Hakdaar_Pitch_Deck.pdf">📑 Pitch deck (PDF)</a> · <a href="docs/Hakdaar_Pitch_Deck.pptx">PowerPoint</a> &nbsp;·&nbsp;
  <a href="docs/BUILT_WITH_WISPR_FLOW.md">🎙 How it was built by voice</a> &nbsp;·&nbsp;
  <a href="docs/SCHEMES.md">📋 Schemes covered</a>
</p>

---

**Hakdaar** (హక్‌దార్ · हकदार, *"the rightful claimant"*) is a voice-first assistant that helps people in India **find and apply for the government welfare schemes they are owed**. You just talk, in Telugu, Hindi or English. You don't read and you don't type.

Built for the **Scaler × Wispr Flow · Build for Bharat** hackathon · Theme: *Public infrastructure & civic services* · Launching in **Telangana**.

<table>
<tr>
<td width="340" valign="top"><img src="docs/media/demo-telugu.gif" alt="A full Telugu voice conversation, from hello to reference number" width="330"></td>
<td valign="top">

### ⏱ 60 seconds, in Telugu

A 62-year-old widow near Mahabubnagar says **one sentence**:

> *నా వయస్సు 62 సంవత్సరాలు, నేను విధవ, మహబూబ్‌నగర్ దగ్గర గ్రామంలో ఉంటాను*
> <sub>"I'm 62, a widow, I live in a village near Mahabubnagar"</sub>

Hakdaar fills in **age, woman, widow, village and Telangana** at once, then asks only what's still missing, one question at a time.

She says *"నెలకు మూడు వేలు"* (3,000 a month). Hakdaar converts that to **₹36,000 a year** and **reads it back** before using it.

It tells her, out loud, that she may get **5 schemes**, best first. A **₹2,016/month pension** tops the list.

She says *"ఒకటి"* ("one"). Her name, village, district and mobile are each confirmed by voice, and she gets a **reference number, spoken twice**, plus the list of documents and where to go.

**No reading. No typing. No middleman.**

</td>
</tr>
</table>

---

## 😔 The problem

India runs **4,000+ welfare schemes**: pensions, farmer support, scholarships, health cover. Every door into them is a **text form**. The people the schemes exist for (about **18 crore low-literate adults**, and many more who are fluent only in their mother tongue) are exactly the people who can't use it. India's auditor (CAG) found that eligible people who were *unaware, or lacked the resources to apply*, were simply left out. So benefits go unclaimed, or people pay a middleman.

> Our example user, Lakshmi, is owed about **₹24,000 a year** in pension alone. Today she'll probably never get it.

## 💡 What Hakdaar does

| | Step | What happens |
|---|---|---|
| 1 | **Pick a language once** | తెలుగు · हिंदी · English. After that, everything is by voice. |
| 2 | **Say who you are** | One natural sentence can fill in five or more facts. |
| 3 | **Only what's missing** | One question at a time. Yes/no questions show up only when relevant (pregnancy for women 18–45, scholarship category only for students). |
| 4 | **Hear what you're owed** | Best schemes first, with money in plain words: *"For your 2 acres, about ₹24,000 a year."* |
| 5 | **Apply by voice** | Say *"one"*, *"ఒకటి"* or *"पहला"*. Name, village, district and mobile are each read back. **It never asks for Aadhaar.** |
| 6 | **Walk in ready** | A spoken reference number, your document checklist and where to go (MeeSeva, CSC, bank, Anganwadi). Print it or share it on WhatsApp. |

<details>
<summary><b>🗣 Hear a full conversation (Telugu, with English)</b></summary>

| Who | Said | Meaning |
|---|---|---|
| 🤖 | నమస్కారం! నేను హక్‌దార్… మీ గురించి మీ మాటల్లో చెప్పండి | Hello, I'm Hakdaar… tell me about yourself in your own words |
| 🧑 | నా వయస్సు 62 సంవత్సరాలు, నేను విధవ, మహబూబ్‌నగర్ దగ్గర గ్రామంలో ఉంటాను | I'm 62, a widow, in a village near Mahabubnagar |
| 🤖 | ధన్యవాదాలు. నాకు అర్థమైంది: 62 సంవత్సరాలు, మహిళ, గ్రామం, తెలంగాణ, వితంతువు. మీరు ఏ పని చేస్తారు? | Understood: 62, woman, village, Telangana, widow. What work do you do? |
| 🧑 | ఇంటి పని | Housework |
| 🤖 | సరే, గృహిణి. …ఆదాయం ఎంత? | Okay, homemaker. …how much does the family earn? |
| 🧑 | నెలకు మూడు వేలు | Three thousand a month |
| 🤖 | నేను విన్నది సంవత్సరానికి 36 వేలు రూపాయలు. ఇది సరైనదేనా? | I heard 36,000 rupees a year. Is that right? |
| 🧑 | అవును | Yes |
| 🤖 | మీకు ఏదైనా వైకల్యం ఉందా? | Do you have a disability? |
| 🧑 | లేదు | No |
| 🤖 | శుభవార్త! మీరు 5 పథకాలకు అర్హులు కావచ్చు… నంబర్ 1: చేయూత (ఆసరా) పింఛను… | Good news! You may qualify for 5 schemes… Number 1: Cheyutha pension… |
| 🧑 | ఒకటి | One |
| 🤖 | …మీ రిఫరెన్స్ నంబర్ HK-TG-… మళ్ళీ చెబుతాను… | …your reference number is HK-TG-… I'll say it again… |

</details>

## 🚀 Run it

```bash
git clone https://github.com/Kajayjohnpauldev/HAKDAAR.git && cd HAKDAAR
docker compose up --build
```

Open **http://localhost:3000** in **Edge or Chrome**, allow the microphone, and tap a language.

- **No API keys, no `.env`.** `.env.example` lists only the optional `PORT`.
- **No Docker?** Run `node server.js` (Node 18+, zero npm dependencies).
- **Tests:** `npm test`. 23 tests cover the language parser, the eligibility engine and the conversation.
- `?lang=te` skips the language screen. Edge has the most natural Telugu and Hindi voices.

## 🧠 How it works

```mermaid
flowchart LR
    U["🧑 Person speaks<br/>te-IN · hi-IN · en-IN"] --> STT["Speech → text<br/>browser engine today<br/>Bhashini / Sarvam next"]
    STT --> NLU["Understanding<br/>numbers · yes/no · choices<br/>code-mixing"]
    NLU --> DLG["Conversation engine<br/>one slot at a time<br/>read-back · repair"]
    DLG --> ENG["Eligibility engine<br/>17 schemes · explainable rules"]
    ENG --> DLG
    DLG --> TTS["🔊 Natural Indian voice<br/>+ big-text screen"]
    TTS -->|"hands-free: listens again"| U
    DLG --> APP["📝 Application<br/>+ reference number"]
```

<details>
<summary><b>Conversation state machine</b></summary>

```mermaid
stateDiagram-v2
    [*] --> Intro: pick language
    Intro --> Ask: free sentence parsed
    Ask --> Ask: confident answer, "Okay, 45 years."
    Ask --> Confirm: unsure (low confidence / converted / odd)
    Confirm --> Ask: yes, or a corrected answer
    Ask --> Results: nothing missing
    Results --> Apply: "one" / "ఒకటి" / scheme name
    Apply --> ReadBack: name · village · district · mobile
    ReadBack --> Apply: yes / fix it
    Apply --> Review: all fields done
    Review --> Done: yes, reference number spoken twice
    Done --> [*]
    note right of Ask
      "repeat", "back", "start again", "help"
      work from any state
    end note
```
</details>

**Why rules, not an LLM, for eligibility?** Entitlements must be **explainable and never invented**. A deterministic engine has no hallucinations and no per-token cost, and every match can say *why*.

## 🗣 Built for real-world speech

- **Mishearing.** Confident answers get a short echo (*"Okay, 45 years."*). Hakdaar reads back **only when unsure**: low recogniser confidence, a monthly amount converted to yearly, or a suspiciously small number. **Names and phone numbers are always read back**, digit by digit.
- **Repair without blame.** *"Sorry, I didn't catch that."* Hakdaar takes the blame, re-asks just that item, and after two misses shows **big tap buttons or a number pad**.
- **Noise.** A room-level meter runs while it listens. In a loud room it says *"it's noisy, move somewhere quieter"* instead of "I didn't understand you". After two silent turns it stops listening instead of looping.
- **Code-mixing.** *"naaku 2 acres undi"*, *"मैं student हूँ"* and *"income 1 lakh hai"* all work. So do Indic digits (౪౫ / ४५), *lakh / हज़ार / వేలు*, *"डेढ़ लाख"* (1.5 lakh) and *"double eight"* in phone numbers. Hindi verb endings (*रहता / रहती हूँ*) even reveal gender, so that question gets skipped.
- **Commands at any moment:** *repeat / दोबारा / మళ్ళీ* · *back / पीछे / వెనక్కి* · *start again* · *help*.
- **Safe by design.** It never asks for Aadhaar, bank or OTP numbers. It says *"you may qualify"*, never promises money, and stores no personal data.

## 🎙 Built by voice with Wispr Flow

The builder directed this whole project by **speaking through [Wispr Flow](https://wisprflow.ai)** into an AI coding assistant: the Round 1 idea, prompt and impact, the Round 2 build, the deck and the GitHub launch. Instructions like this one became the code in this repo:

> *"now work on the round 2 and Build a working voice-first prototype for India. with research and make sure we create the prototype"*

Read the real voice prompts, mis-hearings and all (*"scalar"*, *"whisper"*, *"pitch desk"*), and what speaking changed about the build, in **[docs/BUILT_WITH_WISPR_FLOW.md](docs/BUILT_WITH_WISPR_FLOW.md)**.

## 📊 Measuring whether it works

`GET /api/stats` returns an anonymous funnel: flows started → reached results → applications prepared, plus the **completion rate** (target: **60%**). Events carry only an event type and a language code.

`GET /api/schemes` lists every scheme with its source and verification date. The full catalogue is in **[docs/SCHEMES.md](docs/SCHEMES.md)**.

## 🗂 Project map

```
docker-compose.yml   one command, port 3000
Dockerfile           node:22-alpine, nothing to npm install
server.js            static app + /api/health /api/schemes /api/events /api/stats
public/
  index.html · styles.css     mobile-first UI, bundled Noto Telugu/Devanagari fonts
  js/voice.js        speech recognition, natural voices, noise meter (swappable layer)
  js/nlu.js          speech text → numbers, yes/no, choices, profile (te/hi/en + code-mixing)
  js/dialog.js       conversation state machine (no DOM, fully unit-tested)
  js/schemes.js      17 schemes: rules, spoken benefits, documents, where to apply, sources
  js/i18n.js         every prompt in English, Hindi and Telugu
  js/app.js          wires voice + engine + screen
tests/               node:test (23 tests)
docs/                pitch deck, scheme catalogue, Wispr Flow build story, screenshots
```

### ➕ Add a language in 3 steps
1. Add a block to `public/js/i18n.js` (all prompts are short, spoken-style sentences).
2. Add its speech code to `LANGS` (for example `ta: { speech: 'ta-IN' }`).
3. Add any new words (yes/no, numbers, occupations) to the lexicons in `public/js/nlu.js`, then run `npm test`.

## 🛣 Roadmap

- [x] Voice flow in Telugu, Hindi and English, with read-back, repair and noise handling
- [x] 17 central and Telangana schemes, with dated sources
- [x] Application prep with a spoken reference number, print and WhatsApp share
- [x] One-command Docker, live demo, CI tests
- [ ] Bhashini and Sarvam speech behind `voice.js` for low-end phones and more dialects
- [ ] Urdu (Telangana's second official language) and an IVR / missed-call line for feature phones
- [ ] Filing through MeeSeva/CSC partners and voice status tracking (*"what happened to my pension?"*)
- [ ] A myScheme data sync with human review

## ⚖️ Honest limits

Hakdaar is a guide, not the government. Final approval sits with departments, so it says *"you may qualify"* and never promises money. In this prototype, applications are **prepared, not sent**. Scheme rules use simple, explainable proxies (for example, yearly income stands in for "BPL household"), and amounts change every budget. Check [docs/SCHEMES.md](docs/SCHEMES.md) for sources.

---

<p align="center">
<b>Hakdaar</b> · built by <b>K. Ajay John Paul</b> (MBBS, SVS Medical College, Mahabubnagar) · built by voice with Wispr Flow<br>
Code MIT · Fonts: Noto Sans Telugu &amp; Devanagari (SIL OFL)
</p>
