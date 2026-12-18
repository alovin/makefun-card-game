# Tidebound Sigils

![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/alovin/makefun-card-game/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/alovin/makefun-card-game/reward.svg)

An original card duel for the [make.fun best card game competition](https://make.fun/c/best-card-game-20261218-0000).
Chain the elements — **Ember ◆ → Thorn ▲ → Tide ● → Ember** — to trigger Resonance,
bank Sigils, and unleash them across the tide line. Beat three rivals, from a
dockside novice to the Kiln Sovereign, and win with life to spare for three stars.

## How to play

- Each turn your energy grows (to 7) and refills. Click a glowing card, or press `1`–`9`.
- **Resonance:** playing an element that follows your previous card in the cycle
  (Star ✦ is wild) banks a Sigil; resonant creatures arrive +1/+1.
- Bank 3 Sigils and press `U` to unleash: 3 damage to the rival, heal 2. Once per turn.
- Creatures attack the turn after they arrive unless **Swift**. Click a green-ringed
  creature, then its target. **Guard** must be attacked first, **Drain** heals you,
  **Surge** fires when a card is played.
- Targeted spells ask you to click a creature or portrait. `E` ends the turn,
  `Esc` cancels, `M` mutes, `H` shows help on the title screen.
- Reduce the rival to 0 life before they return the favour. Progress and stars
  persist in your browser.

## Run it

Static files, no build step, no network requests:

```sh
node serve.ts          # then open http://localhost:8080
# or open game/index.html in desktop Chrome
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

## Layout

- `game/` — the game (`index.html`, `src/cards.js`, `src/main.js`, `src/audio.js`, `src/style.css`)
- `screenshots/` — title, mid-duel table, victory and defeat, rendered from the game itself
- `main.ts` — entrypoint that hands the game in via `vendor/makefun-game.ts`
- `shots.json` — the screenshot staging queries (`?shot=title|play|win|lose`)

All cards, names, art (typographic glyphs) and sounds (synthesized in WebAudio)
are original. MIT licensed.
