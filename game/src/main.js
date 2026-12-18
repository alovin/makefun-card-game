// Tidebound Sigils — an original card duel.
// Chain elements in the resonance cycle (Ember -> Thorn -> Tide -> Ember)
// to grow creatures and charge Sigils, then unleash them. Beat three rivals.
import { CARDS, ELEMENTS, PLAYER_DECK, RIVALS, byId } from "./cards.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const app = document.getElementById("app");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);

// ---------- seeded randomness (deterministic for screenshots) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(Number(params.get("seed")) || (Date.now() % 2147483647));
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- persistent ladder progress ----------
const store = {
  get unlocked() { return Math.min(2, Number(localStorage.getItem("ts-unlocked") || 0)); },
  set unlocked(v) { localStorage.setItem("ts-unlocked", String(v)); },
  stars(i) { return Number(localStorage.getItem("ts-stars-" + i) || 0); },
  setStars(i, v) { if (v > this.stars(i)) localStorage.setItem("ts-stars-" + i, String(v)); },
};

// ---------- game state ----------
let screen = "title"; // title | game | win | lose
let showHow = false;
let G = null;
let uidCounter = 1;

function newSide(deckIds, life) {
  return {
    life, maxLife: life,
    deck: shuffle(deckIds), hand: [], board: [],
    energy: 0, maxEnergy: 0, sigils: 0, fatigue: 0,
  };
}

function startGame(rivalIdx) {
  const rival = RIVALS[rivalIdx];
  G = {
    rivalIdx, rival,
    player: newSide(PLAYER_DECK, 26),
    enemy: newSide(rival.deck, rival.life),
    turn: 0, phase: "player",
    selected: -1, attacker: null, pending: null,
    lastElement: null, unleashed: false,
    banner: "", log: [],
    stats: { played: 0, damage: 0, kills: 0 },
    busy: false,
  };
  for (let i = 0; i < 4; i++) { drawCard(G.player, true); drawCard(G.enemy, true); }
  screen = "game";
  log(`<b>${rival.name}</b> takes the far chair. ${rival.title}.`);
  log("Chain <b>Ember ◆ → Thorn ▲ → Tide ● → Ember</b> to trigger Resonance: +1 Sigil, and creatures arrive +1/+1.");
  beginPlayerTurn(true);
}

function log(html) { G.log.push(html); if (G.log.length > 40) G.log.shift(); }
function announce(text) { statusEl.textContent = text; }

function drawCard(side, silent = false) {
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    if (!silent) log(`An empty deck bites back: ${side.fatigue} fatigue damage.`);
    return null;
  }
  const id = side.deck.pop();
  if (side.hand.length < 9) side.hand.push(id);
  else if (!silent) log(`${byId[id].name} burned away — hand was full.`);
  if (!silent && side === G.player) sfx.draw();
  return id;
}

function beginPlayerTurn(first = false) {
  G.turn += 1;
  G.phase = "player";
  G.selected = -1; G.attacker = null; G.pending = null;
  G.lastElement = null; G.unleashed = false;
  const p = G.player;
  p.maxEnergy = Math.min(7, p.maxEnergy + 1);
  p.energy = p.maxEnergy;
  for (const c of p.board) c.ready = true;
  drawCard(p);
  G.banner = first
    ? "Your move. Click a glowing card (or press 1–9) — chain Ember ◆ → Thorn ▲ → Tide ● for Resonance."
    : `Turn ${G.turn}. Energy refilled to ${p.maxEnergy}.`;
  announce(G.banner);
  sfx.turn();
  checkEnd();
  render();
}

// ---------- playing cards ----------
function resonance(card) {
  if (!G.lastElement) return false;
  if (card.el === "star") return true;
  return ELEMENTS[G.lastElement].beats === card.el;
}

function summon(side, card, resonant) {
  const bonus = resonant ? 1 : 0;
  const creature = {
    uid: uidCounter++, cardId: card.id,
    atk: card.atk + bonus, hp: card.hp + bonus, maxHp: card.hp + bonus,
    kw: card.kw || [], ready: (card.kw || []).includes("swift"),
    fresh: true,
  };
  side.board.push(creature);
  return creature;
}

function applySurge(side, foe, card, who) {
  if (!card.surge) return;
  const name = who === "player" ? "You" : G.rival.name.split(",")[0];
  switch (card.surge) {
    case "face2": foe.life -= 2; if (who === "player") G.stats.damage += 2; log(`${card.name} scorches ${who === "player" ? "the rival" : "you"} for 2.`); break;
    case "heal2": side.life = Math.min(side.maxLife, side.life + 2); log(`${name} mend${who === "player" ? "" : "s"} 2 life.`); sfx.heal(); break;
    case "draw1": drawCard(side); log(`${card.name} reads the water: ${who === "player" ? "you draw" : "they draw"} a card.`); break;
    case "draw2": drawCard(side); drawCard(side); log(`${card.name} surfaces with two cards.`); break;
    case "sigil2": side.sigils += 2; log(`${card.name} banks 2 Sigils.`); sfx.sigil(); break;
  }
}

const TARGETED = { bolt2: 2, bolt3: 3, bolt5: 5 };

function playFromHand(index) {
  if (G.phase !== "player" || G.busy) return;
  const p = G.player;
  const card = byId[p.hand[index]];
  if (!card) return;
  if (card.cost > p.energy) { sfx.error(); G.banner = `Not enough energy for ${card.name} (needs ${card.cost}).`; render(); return; }
  if (card.kind === "creature" && p.board.length >= 5) { sfx.error(); G.banner = "Your side of the table is full (5 creatures)."; render(); return; }
  if (card.kind === "spell" && TARGETED[card.effect]) {
    G.pending = { index, effect: card.effect };
    G.selected = index; G.attacker = null;
    G.banner = `<b>${card.name}</b>: click an enemy creature or the rival's portrait (or your own creature to be cheeky). Esc cancels.`;
    sfx.click(); render(); return;
  }
  commitPlay(index, null);
}

function commitPlay(index, target) {
  const p = G.player, e = G.enemy;
  const card = byId[p.hand[index]];
  p.hand.splice(index, 1);
  p.energy -= card.cost;
  G.stats.played += 1;
  const resonant = resonance(card);
  if (resonant) { p.sigils += 1; sfx.sigil(); }
  if (card.el !== "star") G.lastElement = card.el;
  G.selected = -1; G.pending = null;
  if (card.kind === "creature") {
    summon(p, card, resonant);
    sfx.play();
    log(`You play <b>${card.name}</b> (${card.cost}⚡ ${card.atk}/${card.hp})${resonant ? " — <b>Resonance!</b> +1/+1 and a Sigil." : "."}`);
    applySurge(p, e, card, "player");
  } else {
    sfx.spell();
    log(`You cast <b>${card.name}</b>${resonant ? " — <b>Resonance!</b> +1 Sigil." : "."}`);
    resolveSpell(p, e, card, target, "player");
  }
  G.banner = resonant ? "Resonance! The chain sings — keep it going or bank the Sigil." : "";
  afterAction();
}

function resolveSpell(side, foe, card, target, who) {
  switch (card.effect) {
    case "rain":
      for (const c of [...foe.board]) damageCreature(foe, c, 2, who);
      log("Ember Rain hisses across the far side for 2 each.");
      break;
    case "bounce": {
      if (!foe.board.length) { log("Undertow finds nothing to pull."); break; }
      const strongest = [...foe.board].sort((a, b) => b.atk + b.hp - (a.atk + a.hp))[0];
      foe.board = foe.board.filter((c) => c !== strongest);
      if (foe.hand.length < 9) foe.hand.push(strongest.cardId);
      log(`Undertow drags <b>${byId[strongest.cardId].name}</b> back to hand.`);
      break;
    }
    case "spring":
      side.life = Math.min(side.maxLife, side.life + 6);
      drawCard(side);
      sfx.heal();
      log("Second Spring: +6 life and a fresh card.");
      break;
    case "draw2":
      drawCard(side); drawCard(side);
      log("The Star Chart unfolds: two cards drawn.");
      break;
    default:
      if (TARGETED[card.effect] && target) {
        const dmg = TARGETED[card.effect];
        if (target.hero) {
          target.side.life -= dmg;
          if (who === "player" && target.side === G.enemy) G.stats.damage += dmg;
          sfx.hurt();
          log(`${card.name} strikes ${target.side === G.enemy ? "the rival" : "you"} for ${dmg}.`);
        } else {
          damageCreature(target.side, target.creature, dmg, who);
          log(`${card.name} hits <b>${byId[target.creature.cardId].name}</b> for ${dmg}.`);
        }
      }
  }
}

function damageCreature(side, creature, dmg, who) {
  creature.hp -= dmg;
  sfx.hit();
  if (creature.hp <= 0) {
    side.board = side.board.filter((c) => c !== creature);
    if (who === "player" && side === G.enemy) G.stats.kills += 1;
    log(`<b>${byId[creature.cardId].name}</b> is swept from the table.`);
  }
}

// ---------- combat ----------
function legalTargets() {
  const guards = G.enemy.board.filter((c) => c.kw.includes("guard"));
  return guards.length ? guards : G.enemy.board;
}

function clickCreature(sideName, uid) {
  if (!G || G.phase !== "player" || G.busy) return;
  const side = sideName === "player" ? G.player : G.enemy;
  const creature = side.board.find((c) => c.uid === uid);
  if (!creature) return;
  if (G.pending) { commitPlay(G.pending.index, { side, creature }); return; }
  if (sideName === "player") {
    if (!creature.ready) { sfx.error(); G.banner = `${byId[creature.cardId].name} is still catching its breath (Swift creatures attack at once).`; render(); return; }
    G.attacker = G.attacker === uid ? null : uid;
    G.selected = -1;
    G.banner = G.attacker ? `<b>${byId[creature.cardId].name}</b> lunges — click its target.` : "";
    sfx.click(); render(); return;
  }
  if (G.attacker) {
    const guards = G.enemy.board.filter((c) => c.kw.includes("guard"));
    if (guards.length && !creature.kw.includes("guard")) {
      sfx.error(); G.banner = "A <b>Guard</b> creature blocks the way — it must be attacked first."; render(); return;
    }
    attack(G.player, G.enemy, G.attacker, { creature }, "player");
  }
}

function clickHero(sideName) {
  if (!G || G.phase !== "player" || G.busy) return;
  const side = sideName === "player" ? G.player : G.enemy;
  if (G.pending) { commitPlay(G.pending.index, { side, hero: true }); return; }
  if (G.attacker && sideName === "enemy") {
    const guards = G.enemy.board.filter((c) => c.kw.includes("guard"));
    if (guards.length) { sfx.error(); G.banner = "A <b>Guard</b> creature blocks the way — it must be attacked first."; render(); return; }
    attack(G.player, G.enemy, G.attacker, { hero: true }, "player");
  }
}

function attack(side, foe, attackerUid, target, who) {
  const attacker = side.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready) return;
  attacker.ready = false;
  const aName = byId[attacker.cardId].name;
  if (target.hero) {
    foe.life -= attacker.atk;
    if (who === "player") G.stats.damage += attacker.atk;
    if (attacker.kw.includes("drain")) { side.life = Math.min(side.maxLife, side.life + attacker.atk); sfx.heal(); }
    sfx.hurt();
    log(`<b>${aName}</b> hits ${who === "player" ? "the rival" : "you"} for ${attacker.atk}${attacker.kw.includes("drain") ? " and drains life back" : ""}.`);
  } else {
    const defender = target.creature;
    const dName = byId[defender.cardId].name;
    log(`<b>${aName}</b> (${attacker.atk}/${attacker.hp}) crashes into <b>${dName}</b> (${defender.atk}/${defender.hp}).`);
    const dealt = attacker.atk;
    damageCreature(foe, defender, dealt, who);
    if (attacker.kw.includes("drain") && dealt > 0) side.life = Math.min(side.maxLife, side.life + dealt);
    if (side.board.includes(attacker)) damageCreature(side, attacker, defender.atk, who === "player" ? "enemy" : "player");
  }
  if (who === "player") { G.attacker = null; G.banner = ""; }
  afterAction();
}

function unleash() {
  const p = G.player;
  if (G.phase !== "player" || G.busy || G.unleashed) return;
  if (p.sigils < 3) { sfx.error(); G.banner = "Unleashing needs 3 Sigils — chain elements to charge them."; render(); return; }
  p.sigils -= 3; G.unleashed = true;
  G.enemy.life -= 3; G.stats.damage += 3;
  p.life = Math.min(p.maxLife, p.life + 2);
  sfx.spell();
  log("<b>Sigils unleashed!</b> 3 damage to the rival, 2 life restored to you.");
  G.banner = "The sigils flare and fade. Once per turn.";
  afterAction();
}

function afterAction() {
  if (!checkEnd()) render();
}

function checkEnd() {
  if (!G || screen !== "game") return false;
  if (G.enemy.life <= 0 || G.player.life <= 0) {
    const won = G.enemy.life <= 0 && G.player.life > 0;
    screen = won ? "win" : "lose";
    if (won) {
      const stars = G.player.life >= 15 ? 3 : G.player.life >= 8 ? 2 : 1;
      G.stars = stars;
      store.setStars(G.rivalIdx, stars);
      if (G.rivalIdx < 2) store.unlocked = Math.max(store.unlocked, G.rivalIdx + 1);
      sfx.win();
    } else sfx.lose();
    render();
    return true;
  }
  return false;
}

function score() {
  const s = G.stats;
  if (screen === "win") return 500 + G.player.life * 20 + Math.max(0, 320 - G.turn * 16) + s.damage * 5 + s.kills * 25;
  return s.damage * 5 + s.kills * 25 + s.played * 10;
}

// ---------- enemy AI ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function endTurn() {
  if (G.phase !== "player" || G.busy) return;
  G.phase = "enemy"; G.busy = true;
  G.selected = -1; G.attacker = null; G.pending = null;
  G.banner = `${G.rival.name} considers the table…`;
  render();
  await wait(650);
  const e = G.enemy, p = G.player;
  e.maxEnergy = Math.min(7, e.maxEnergy + 1);
  e.energy = e.maxEnergy;
  for (const c of e.board) c.ready = true;
  drawCard(e);
  let lastEl = null;
  // Play cards: best value first, respecting energy and board space.
  for (let guard = 0; guard < 8; guard++) {
    const options = e.hand.map((id, i) => ({ card: byId[id], i }))
      .filter(({ card }) => card.cost <= e.energy && (card.kind !== "creature" || e.board.length < 5))
      .sort((a, b) => (b.card.cost + (b.card.atk + b.card.hp) / 3) - (a.card.cost + (a.card.atk + a.card.hp) / 3));
    if (!options.length) break;
    const { card, i } = options[0];
    e.hand.splice(i, 1);
    e.energy -= card.cost;
    const resonant = lastEl && (card.el === "star" || ELEMENTS[lastEl].beats === card.el);
    if (resonant) e.sigils += 1;
    if (card.el !== "star") lastEl = card.el;
    if (card.kind === "creature") {
      summon(e, card, resonant);
      sfx.play();
      log(`${G.rival.name.split(",")[0]} plays <b>${card.name}</b> (${card.cost}⚡ ${card.atk}/${card.hp})${resonant ? " with Resonance" : ""}.`);
      applySurge(e, p, card, "enemy");
    } else {
      sfx.spell();
      log(`${G.rival.name.split(",")[0]} casts <b>${card.name}</b>.`);
      let target = null;
      if (TARGETED[card.effect]) {
        const killable = p.board.filter((c) => c.hp <= TARGETED[card.effect]).sort((a, b) => b.atk - a.atk)[0];
        if (killable) target = { side: p, creature: killable };
        else if (p.life <= TARGETED[card.effect] + 2 || rng() < G.rival.aggression) target = { side: p, hero: true };
        else if (p.board.length) target = { side: p, creature: [...p.board].sort((a, b) => b.atk - a.atk)[0] };
        else target = { side: p, hero: true };
      }
      resolveSpell(e, p, card, target, "enemy");
    }
    render();
    if (checkEnd()) { G.busy = false; return; }
    await wait(620);
  }
  if (e.sigils >= 3 && p.life > 0) {
    e.sigils -= 3; p.life -= 3;
    e.life = Math.min(e.maxLife, e.life + 2);
    sfx.spell();
    log(`<b>${G.rival.name.split(",")[0]} unleashes Sigils!</b> 3 damage to you.`);
    render();
    if (checkEnd()) { G.busy = false; return; }
    await wait(620);
  }
  // Attacks.
  for (const creature of [...e.board]) {
    if (!creature.ready || !e.board.includes(creature)) continue;
    const guards = p.board.filter((c) => c.kw.includes("guard"));
    let target;
    if (guards.length) {
      target = { creature: [...guards].sort((a, b) => a.hp - b.hp)[0] };
    } else if (p.life <= creature.atk || rng() < G.rival.aggression || !p.board.length) {
      target = { hero: true };
    } else {
      const favorable = p.board.filter((c) => c.hp <= creature.atk && c.atk < creature.hp).sort((a, b) => b.atk - a.atk)[0];
      const threat = [...p.board].sort((a, b) => b.atk - a.atk)[0];
      target = { creature: favorable || threat };
    }
    attack(e, p, creature.uid, target, "enemy");
    render();
    if (checkEnd()) { G.busy = false; return; }
    await wait(620);
  }
  G.busy = false;
  if (!checkEnd()) beginPlayerTurn();
}

// ---------- rendering ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function cardHTML(card, opts = {}) {
  const el = ELEMENTS[card.el];
  const stats = card.kind === "creature"
    ? `<div class="stats"><span class="atk">⚔ ${card.atk}</span><span class="hp">♥ ${card.hp}</span></div>` : "";
  return `<div class="card ${opts.cls || ""}" ${opts.attrs || ""} style="--el:${el.color};--soft:${el.soft};${opts.style || ""}" tabindex="0" role="button" aria-label="${esc(card.name)}, cost ${card.cost}">
    <div class="cost">${card.cost}</div><div class="el" title="${el.name}">${el.glyph}</div>
    <h3>${esc(card.name)}</h3>
    <div class="art">${card.icon}</div>
    <div class="kind">${el.name} ${card.kind}</div>
    <p>${esc(card.text)}</p>${stats}
    ${opts.key ? `<span class="key-hint">[${opts.key}]</span>` : ""}
  </div>`;
}

function creatureHTML(c, sideName) {
  const card = byId[c.cardId];
  const el = ELEMENTS[card.el];
  const classes = ["creature"];
  if (sideName === "player" && c.ready && G.phase === "player") classes.push("ready");
  if (sideName === "player" && !c.ready) classes.push("sleepy");
  if (G.attacker === c.uid) classes.push("attacker");
  const targeting = G.pending || G.attacker;
  if (targeting && sideName === "enemy") {
    const guards = G.enemy.board.filter((x) => x.kw.includes("guard"));
    if (G.pending || !guards.length || c.kw.includes("guard")) classes.push("targetable");
  }
  if (c.fresh) { classes.push("pop"); c.fresh = false; }
  return `<div class="${classes.join(" ")}" data-creature="${sideName}:${c.uid}" style="--el:${el.color};--soft:${el.soft}" tabindex="0" role="button" aria-label="${esc(card.name)} ${c.atk} attack ${c.hp} health">
    ${sideName === "player" && !c.ready ? '<span class="zzz">💤</span>' : ""}
    <div class="art">${card.icon}</div><h3>${esc(card.name)}</h3>
    <div class="kw">${c.kw.join(" · ") || el.name}</div>
    <div class="stats"><span class="atk">⚔ ${c.atk}</span><span class="hp ${c.hp < c.maxHp ? "hurt" : ""}">♥ ${c.hp}</span></div>
  </div>`;
}

function energyHTML(side) {
  let out = "";
  for (let i = 0; i < side.maxEnergy; i++) out += `<span class="${i < side.energy ? "" : "spent"}">⚡</span>`;
  return `<span class="energy" title="Energy">${out || "⚡"}</span>`;
}

function heroHTML(sideName) {
  const side = sideName === "player" ? G.player : G.enemy;
  const isEnemy = sideName === "enemy";
  const name = isEnemy ? G.rival.name : "You — the Sigilwright";
  const sub = isEnemy ? G.rival.title : `Turn ${G.turn} · deck ${side.deck.length} · hand ${side.hand.length}`;
  const targetable = isEnemy && (G.pending || (G.attacker && !G.enemy.board.some((c) => c.kw.includes("guard"))));
  return `<div class="hero ${targetable ? "targetable" : ""}" data-hero="${sideName}" style="--hue:${isEnemy ? G.rival.hue : "#ffd166"}" tabindex="0" role="button" aria-label="${esc(name)}, ${side.life} life">
    <div class="face">${isEnemy ? G.rival.portrait : "✦"}</div>
    <div><b>${esc(name)}</b><span class="sub">${esc(sub)}</span><br>${energyHTML(side)} <span class="sigils" title="Sigils">${"✦".repeat(Math.min(6, side.sigils))}${side.sigils ? ` ${side.sigils}` : ""}</span></div>
    <div class="life">♥ ${side.life}<small>life</small></div>
  </div>`;
}

function renderTitle() {
  const showcase = ["magma-heart", "venom-bloom", "deep-leviathan"].map((id, i) =>
    cardHTML(byId[id], { style: `--tilt:${[-5, 0, 5][i]}deg` })).join("");
  const rivals = RIVALS.map((r, i) => {
    const locked = i > store.unlocked;
    const stars = store.stars(i);
    return `<button class="rival-pick" data-rival="${i}" ${locked ? "disabled" : ""}>
      <span class="face" style="color:${r.hue}">${r.portrait}</span>
      <b>${locked ? "🔒 " : ""}${esc(r.name)}</b>
      <span>${esc(r.title)} · ♥ ${r.life}</span>
      <span class="stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>
    </button>`;
  }).join("");
  app.innerHTML = `<div class="title-wrap">
    <div class="crest">✦</div>
    <h1 class="game-title">Tidebound Sigils</h1>
    <p class="tagline">A card duel of chained elements. Ember feeds Thorn, Thorn drinks Tide, Tide quenches Ember.</p>
    <div class="title-cards">${showcase}</div>
    <div class="rival-row">${rivals}</div>
    <div class="menu-btns">
      <button class="btn" data-action="start">⚔ Duel ${esc(RIVALS[store.unlocked].name.split(",")[0])}</button>
      <button class="btn ghost" data-action="how">${showHow ? "Hide" : "How to play"} [H]</button>
      <button class="btn ghost" data-action="mute">${isMuted() ? "🔇 Sound off" : "🔊 Sound on"} [M]</button>
    </div>
    ${showHow ? `<div class="howto"><h2>How to play</h2><ul>
      <li>Each turn your energy grows (to 7) and refills. Click a glowing card — or press <kbd>1</kbd>–<kbd>9</kbd> — to play it.</li>
      <li><b>Resonance:</b> play elements in the cycle <b>Ember ◆ → Thorn ▲ → Tide ● → Ember</b> (Star ✦ is wild). Each resonant card banks a Sigil; resonant creatures arrive +1/+1.</li>
      <li>Bank <b>3 Sigils</b> and press <kbd>U</kbd> (or the button) to unleash: 3 damage to the rival, heal 2. Once per turn.</li>
      <li>Creatures attack the turn after they arrive, unless <b>Swift</b>. Click a green-ringed creature, then its target. <b>Guard</b> creatures must be attacked first; <b>Drain</b> heals you for damage dealt; <b>Surge</b> fires when played.</li>
      <li>Targeted spells ask you to click a creature or portrait. <kbd>E</kbd> ends your turn, <kbd>Esc</kbd> cancels a selection.</li>
      <li>Reduce the rival to 0 life before they do the same to you. Beat all three rivals; win with life to spare for ★★★.</li>
    </ul></div>` : ""}
  </div>`;
}

function renderGame() {
  const p = G.player, e = G.enemy;
  const backs = e.hand.map(() => `<div class="card-back">✦</div>`).join("");
  const hand = p.hand.map((id, i) => {
    const card = byId[id];
    const playable = G.phase === "player" && !G.busy && card.cost <= p.energy;
    return cardHTML(card, {
      cls: `${playable ? "playable" : "unplayable"} ${G.selected === i ? "selected" : ""}`,
      attrs: `data-hand="${i}"`, key: i + 1,
    });
  }).join("");
  const chain = G.lastElement
    ? `Chain: <b style="color:${ELEMENTS[G.lastElement].color}">${ELEMENTS[G.lastElement].glyph} ${ELEMENTS[G.lastElement].name}</b> → next <b>${ELEMENTS[ELEMENTS[G.lastElement].beats].glyph} ${ELEMENTS[ELEMENTS[G.lastElement].beats].name}</b> resonates`
    : "Chain: play any element to start";
  app.innerHTML = `<div class="table">
    <div class="topbar">
      <span class="brand">✦ Tidebound Sigils</span>
      <span class="pill">Turn ${G.turn}</span>
      <span class="pill">${chain}</span>
      <span class="pill">Score pace ${score()}</span>
      <button class="icon-btn" data-action="mute">${isMuted() ? "🔇" : "🔊"} [M]</button>
      <button class="icon-btn" data-action="restart">↻ Restart</button>
      <button class="icon-btn" data-action="concede">🏳 Concede</button>
    </div>
    <div class="hero-row">${heroHTML("enemy")}
      <div class="hand-backs"><span class="deck-count">rival hand ${e.hand.length} · deck ${e.deck.length}</span>${backs}</div>
    </div>
    <div class="board">
      <div class="lane">${e.board.length ? e.board.map((c) => creatureHTML(c, "enemy")).join("") : '<span class="empty">The rival\'s side of the table is empty — strike now.</span>'}</div>
      <div class="midline">✦ the tide line ✦</div>
      <div class="lane">${p.board.length ? p.board.map((c) => creatureHTML(c, "player")).join("") : '<span class="empty">Your creatures will gather here.</span>'}</div>
    </div>
    <div class="banner">${G.banner || "&nbsp;"}</div>
    <div class="hero-row">${heroHTML("player")}
      <div class="controls" style="margin-left:auto">
        <button class="btn small ghost" data-action="unleash" ${p.sigils < 3 || G.unleashed || G.phase !== "player" ? "disabled" : ""}>✦ Unleash Sigils (${p.sigils}/3) [U]</button>
        <button class="btn" data-action="end" ${G.phase !== "player" || G.busy ? "disabled" : ""}>End turn [E] →</button>
      </div>
    </div>
    <div class="hand">${hand || '<span class="empty" style="color:#ffffff66;font-style:italic">Your hand is empty. End the turn and draw.</span>'}</div>
    <div class="log" id="log">${G.log.map((l) => `<div>${l}</div>`).join("")}</div>
  </div>`;
  const logEl = document.getElementById("log");
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
}

function renderEnd() {
  const won = screen === "win";
  const next = G.rivalIdx + 1;
  app.innerHTML = `<div class="end-wrap ${won ? "win" : "lose"}">
    <div class="crest">${won ? "🏆" : "🌊"}</div>
    <h1>${won ? "Victory!" : "Defeat"}</h1>
    <div class="score-line">${won
      ? `${"★".repeat(G.stars || 1)}${"☆".repeat(3 - (G.stars || 1))} — ${esc(G.rival.name)} bows across the tide line.`
      : `${esc(G.rival.name)} keeps the table… this time.`}</div>
    <p class="flavor">${won
      ? (next < 3 ? `The next chair scrapes back: ${esc(RIVALS[next].name)} is waiting.` : "All three rivals beaten. The sigils settle, the tide goes out, and the table is yours.")
      : "Every drowned hand teaches the current. Shuffle up and chain the elements again."}</p>
    <div class="end-stats">
      <div class="stat"><b>${score()}</b><span>score</span></div>
      <div class="stat"><b>${G.turn}</b><span>turns</span></div>
      <div class="stat"><b>${G.stats.damage}</b><span>damage dealt</span></div>
      <div class="stat"><b>${G.stats.kills}</b><span>creatures felled</span></div>
      <div class="stat"><b>${Math.max(0, G.player.life)}</b><span>life left</span></div>
    </div>
    <div class="menu-btns">
      ${won && next < 3 ? `<button class="btn" data-action="next">⚔ Face ${esc(RIVALS[next].name.split(",")[0])}</button>` : ""}
      <button class="btn ${won && next < 3 ? "ghost" : ""}" data-action="rematch">↻ Rematch</button>
      <button class="btn ghost" data-action="title">Title screen</button>
    </div>
  </div>`;
}

function render() {
  if (screen === "title") renderTitle();
  else if (screen === "game") renderGame();
  else renderEnd();
}

// ---------- input ----------
app.addEventListener("click", (ev) => {
  const rivalBtn = ev.target.closest("[data-rival]");
  if (rivalBtn && !rivalBtn.disabled) { sfx.click(); startGame(Number(rivalBtn.dataset.rival)); return; }
  const handEl = ev.target.closest("[data-hand]");
  if (handEl) { playFromHand(Number(handEl.dataset.hand)); return; }
  const creatureEl = ev.target.closest("[data-creature]");
  if (creatureEl) { const [side, uid] = creatureEl.dataset.creature.split(":"); clickCreature(side, Number(uid)); return; }
  const heroEl = ev.target.closest("[data-hero]");
  if (heroEl) { clickHero(heroEl.dataset.hero); return; }
  const btn = ev.target.closest("[data-action]");
  if (!btn || btn.disabled) return;
  switch (btn.dataset.action) {
    case "start": sfx.click(); startGame(store.unlocked); break;
    case "how": showHow = !showHow; sfx.click(); render(); break;
    case "mute": setMuted(!isMuted()); render(); break;
    case "end": endTurn(); break;
    case "unleash": unleash(); break;
    case "restart": startGame(G.rivalIdx); break;
    case "concede": G.player.life = 0; log("You concede the table."); checkEnd(); break;
    case "rematch": startGame(G.rivalIdx); break;
    case "next": startGame(Math.min(2, G.rivalIdx + 1)); break;
    case "title": screen = "title"; G = null; render(); break;
  }
});

document.addEventListener("keydown", (ev) => {
  const key = ev.key.toLowerCase();
  if (key === "m") { setMuted(!isMuted()); render(); return; }
  if (screen === "title") {
    if (key === "h") { showHow = !showHow; render(); }
    if (key === "enter" || key === " ") { ev.preventDefault(); startGame(store.unlocked); }
    return;
  }
  if (screen !== "game" || !G) {
    if (key === "enter") startGame(G ? G.rivalIdx : store.unlocked);
    return;
  }
  if (key === "escape") { G.selected = -1; G.attacker = null; G.pending = null; G.banner = ""; render(); }
  else if (key === "e") endTurn();
  else if (key === "u") unleash();
  else if (/^[1-9]$/.test(key)) playFromHand(Number(key) - 1);
});

// ---------- screenshot staging (?shot=title|play|win|lose) ----------
function stageShot(kind) {
  if (kind === "title") { screen = "title"; showHow = false; render(); return; }
  startGame(kind === "play" ? 1 : 2);
  const p = G.player, e = G.enemy;
  // A mid-duel table: both boards populated, hands full, chain live.
  p.board = []; e.board = [];
  const put = (side, id, ready, dmg = 0) => {
    const c = summon(side, byId[id], false);
    c.ready = ready; c.hp -= dmg; c.fresh = false;
    return c;
  };
  put(e, "briar-warden", true); put(e, "venom-bloom", true); put(e, "tide-reader", false, 1);
  put(p, "flare-dancer", true); put(p, "reef-knight", true, 2); put(p, "glass-oracle", false);
  p.hand = ["kindle", "mossback", "star-chart", "magma-heart", "undertow"];
  e.hand = ["ash-hound", "ember-rain", "kiln-golem", "falling-star"];
  p.life = 19; e.life = kind === "win" ? 0 : 14;
  p.energy = 4; p.maxEnergy = 6; p.sigils = 3;
  e.energy = 2; e.maxEnergy = 6; e.sigils = 1;
  G.turn = 7; G.lastElement = "ember";
  G.stats = { played: 11, damage: 16, kills: 4 };
  G.banner = "<b>Resonance live:</b> Ember ◆ was last — a Thorn ▲ card resonates. Your Sigils are charged: press U!";
  G.log = [
    "Sister Bramble plays <b>Briar Warden</b> (3⚡ 2/6) with Resonance.",
    "You play <b>Flare Dancer</b> (3⚡ 4/3) — <b>Resonance!</b> +1/+1 and a Sigil.",
    "<b>Reef Knight</b> crashes into <b>Venom Bloom</b> (3/3).",
    "Chain <b>Ember ◆ → Thorn ▲</b> to keep the resonance singing.",
  ];
  if (kind === "win") { G.stars = 3; screen = "win"; }
  if (kind === "lose") { p.life = 0; screen = "lose"; }
  render();
}

const shot = params.get("shot");
if (shot) stageShot(shot);
else render();
