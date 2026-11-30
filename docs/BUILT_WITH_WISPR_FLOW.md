# 🎙 Built by voice with Wispr Flow

Hakdaar is a voice-first product, and it was **built voice-first too**. Instead of writing specs, the builder directed the project by speaking. **[Wispr Flow](https://wisprflow.ai)** turned his speech into text inside the AI coding assistant (Claude), which then researched, wrote, tested and shipped the code.

That's the whole point of this hackathon: *India runs on voice*. So did this build.

---

## How the build worked

```mermaid
flowchart LR
    A["🗣️ Builder speaks<br/>(Hinglish, fast, unpolished)"] --> B["Wispr Flow<br/>speech → clean text"]
    B --> C["Claude<br/>research + code + tests"]
    C --> D["Hakdaar repo<br/>commit + push"]
    D --> E["Live demo<br/>GitHub Pages"]
    E -->|"builder tries it by voice"| A
```

1. **Idea → prompt → impact (Round 1).** All three activities were spoken with Wispr Flow, as the hackathon asked. The idea came out of researching voice-first gaps in India: kirana bookkeeping is crowded, but voice access to welfare schemes is wide open.
2. **The build (Round 2).** One spoken instruction kicked off the whole prototype: research, scheme data, the voice engine, 23 tests, Docker, the deck.
3. **Shipping.** Pushing to GitHub, turning on the live link and redesigning the deck were all asked for by voice.
4. **Testing.** Hakdaar itself is tested the way its users will use it: by speaking to it in Telugu, Hindi and English.

## The actual voice prompts

These are real instructions from the build, **exactly as Wispr Flow transcribed them**, mis-hearings included. They show how naturally people talk when they don't have to type. That is the experience Hakdaar gives its own users.

> **Round 1, finding the idea**
>
> *"So there is a project is ongoing on the scalar in terms of the whisper flow. Scalar x whisper flow built for Bharat. So today is the submission of the idea of the activity what we are going to do. I want you to analyze this hackathon or event going on. Okay, I want you to suggest the best idea… Which may give the good problem solving and also speak the way to use it."*

> **Round 1, raising the bar**
>
> *"Great. I don't want you to just guess the idea or something else. I want you to analyze, research, and give me the best idea possible… So just start from the scratch and give me the best things possible."*

> **Round 2, the build**
>
> *"now work on the round 2 and Build a working voice-first prototype for India. with research and make sure we create the prototype"*

> **Shipping**
>
> *"i want you to push the complete project to the GitHub and create the repo and publish everything and make the pitch desk more good and interesting"*

Notice "Scaler" became *"scalar"*, "Wispr" became *"whisper"* and "deck" became *"desk"*, and the meaning still came through perfectly. **Hakdaar is designed around the same idea:** people speak loosely, so the software has to understand intent, check only when it's unsure, and never make the speaker feel wrong. See the [voice design rules](../README.md#-built-for-real-world-speech).

## What voice changed

- **Speed.** Long, detailed instructions (research this, cover these four things, make it Telugu-first) took seconds to say. They would have taken minutes to type.
- **Better prompts.** Speaking makes you explain *why*, not just *what*. Context like "I don't want you to just guess" pushed the work toward research-backed choices.
- **Empathy.** Building by voice made it obvious which questions are easy to answer out loud ("How old are you?") and which aren't ("Enter annual household income in INR"). Hakdaar asks only the first kind.

---

*Built for the Scaler × Wispr Flow **Build for Bharat** hackathon. Wispr Flow is a product of Wispr AI; Hakdaar is an independent hackathon project.*
