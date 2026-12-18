// Tidebound Sigils — original card pool.
// Elements form a resonance cycle: Ember warms Thorn, Thorn drinks Tide,
// Tide quenches Ember. Playing a card whose element follows your previous
// card in that cycle grants Resonance (see main.js).
export const ELEMENTS = {
  ember: { name: "Ember", glyph: "◆", color: "#ff7a45", soft: "#5a2418", beats: "thorn" },
  thorn: { name: "Thorn", glyph: "▲", color: "#7ed957", soft: "#1e4423", beats: "tide" },
  tide:  { name: "Tide",  glyph: "●", color: "#4fc3e8", soft: "#173d52", beats: "ember" },
  star:  { name: "Star",  glyph: "✦", color: "#ffd166", soft: "#4d3d12", beats: null },
};

// kind: creature | spell
// effect codes are interpreted by the engine in main.js.
export const CARDS = [
  { id:"cinder-imp",     name:"Cinder Imp",     cost:1, atk:2, hp:1, el:"ember", kind:"creature", icon:"♨", text:"Swift. A spark with somewhere to be.", kw:["swift"] },
  { id:"ash-hound",      name:"Ash Hound",      cost:2, atk:3, hp:2, el:"ember", kind:"creature", icon:"♞", text:"It fetches only bad news.", kw:[] },
  { id:"kiln-golem",     name:"Kiln Golem",     cost:4, atk:4, hp:6, el:"ember", kind:"creature", icon:"♜", text:"Guard. Fired twice, forgiven never.", kw:["guard"] },
  { id:"flare-dancer",   name:"Flare Dancer",   cost:3, atk:4, hp:3, el:"ember", kind:"creature", icon:"♛", text:"Swift. The floor remembers her steps.", kw:["swift"] },
  { id:"magma-heart",    name:"Magma Heart",    cost:5, atk:6, hp:6, el:"ember", kind:"creature", icon:"♥", text:"Surge: deal 2 damage to the enemy hero.", kw:[], surge:"face2" },
  { id:"ember-rain",     name:"Ember Rain",     cost:3, atk:0, hp:0, el:"ember", kind:"spell",    icon:"☂", text:"Deal 2 damage to all enemy creatures.", effect:"rain" },
  { id:"kindle",         name:"Kindle",         cost:1, atk:0, hp:0, el:"ember", kind:"spell",    icon:"✧", text:"Deal 3 damage. Click a target.", effect:"bolt3" },
  { id:"sprout-sprite",  name:"Sprout Sprite",  cost:1, atk:1, hp:2, el:"thorn", kind:"creature", icon:"♧", text:"Surge: heal your hero for 2.", kw:[], surge:"heal2" },
  { id:"briar-warden",   name:"Briar Warden",   cost:3, atk:2, hp:6, el:"thorn", kind:"creature", icon:"♝", text:"Guard. The hedge has opinions.", kw:["guard"] },
  { id:"mossback",       name:"Mossback Elder", cost:5, atk:5, hp:8, el:"thorn", kind:"creature", icon:"♟", text:"Guard. Older than the path.", kw:["guard"] },
  { id:"venom-bloom",    name:"Venom Bloom",    cost:2, atk:3, hp:3, el:"thorn", kind:"creature", icon:"✿", text:"Drain: heals you as it bites.", kw:["drain"] },
  { id:"thorn-volley",   name:"Thorn Volley",   cost:2, atk:0, hp:0, el:"thorn", kind:"spell",    icon:"➶", text:"Deal 2 damage. Click a target.", effect:"bolt2" },
  { id:"second-spring",  name:"Second Spring",  cost:2, atk:0, hp:0, el:"thorn", kind:"spell",    icon:"❀", text:"Heal your hero for 6 and draw a card.", effect:"spring" },
  { id:"mist-finch",     name:"Mist Finch",     cost:1, atk:2, hp:1, el:"tide",  kind:"creature", icon:"♩", text:"Swift. Gone before the ripple closes.", kw:["swift"] },
  { id:"reef-knight",    name:"Reef Knight",    cost:3, atk:3, hp:5, el:"tide",  kind:"creature", icon:"♞", text:"Guard. His shield is a small coastline.", kw:["guard"] },
  { id:"undertow",       name:"Undertow",       cost:2, atk:0, hp:0, el:"tide",  kind:"spell",    icon:"≈", text:"Bounce the strongest enemy creature.", effect:"bounce" },
  { id:"deep-leviathan", name:"Deep Leviathan", cost:7, atk:8, hp:9, el:"tide",  kind:"creature", icon:"♆", text:"Surge: draw 2 cards.", kw:[], surge:"draw2" },
  { id:"tide-reader",    name:"Tide Reader",    cost:2, atk:2, hp:3, el:"tide",  kind:"creature", icon:"☾", text:"Surge: draw a card.", kw:[], surge:"draw1" },
  { id:"glass-oracle",   name:"Glass Oracle",   cost:3, atk:3, hp:4, el:"star",  kind:"creature", icon:"◐", text:"Surge: gain 2 Sigils.", kw:[], surge:"sigil2" },
  { id:"falling-star",   name:"Falling Star",   cost:4, atk:0, hp:0, el:"star",  kind:"spell",    icon:"★", text:"Deal 5 damage. Click a target.", effect:"bolt5" },
  { id:"star-chart",     name:"Star Chart",     cost:1, atk:0, hp:0, el:"star",  kind:"spell",    icon:"✦", text:"Draw 2 cards. The sky, annotated.", effect:"draw2" },
  { id:"dawn-herald",    name:"Dawn Herald",    cost:4, atk:5, hp:4, el:"star",  kind:"creature", icon:"☀", text:"Drain. Morning, with teeth.", kw:["drain"] },
];

export const byId = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// Three rival decks for the ladder. Each is a list of card ids (24 cards).
export const RIVALS = [
  {
    name: "Pell, the Dockside Novice", title: "Rival I — learns fast, bluffs faster",
    life: 22, aggression: 0.35, portrait: "♟", hue: "#4fc3e8",
    deck: ["mist-finch","mist-finch","sprout-sprite","sprout-sprite","tide-reader","tide-reader",
      "ash-hound","ash-hound","venom-bloom","venom-bloom","reef-knight","reef-knight",
      "briar-warden","briar-warden","undertow","kindle","thorn-volley","star-chart",
      "flare-dancer","glass-oracle","second-spring","kiln-golem","dawn-herald","deep-leviathan"],
  },
  {
    name: "Sister Bramble", title: "Rival II — the hedge that hunts",
    life: 26, aggression: 0.55, portrait: "♝", hue: "#7ed957",
    deck: ["sprout-sprite","sprout-sprite","venom-bloom","venom-bloom","venom-bloom",
      "briar-warden","briar-warden","briar-warden","ash-hound","ash-hound","tide-reader",
      "reef-knight","reef-knight","ember-rain","ember-rain","thorn-volley","thorn-volley",
      "second-spring","second-spring","mossback","mossback","kiln-golem","dawn-herald","magma-heart"],
  },
  {
    name: "The Kiln Sovereign", title: "Rival III — final bell, final fire",
    life: 30, aggression: 0.75, portrait: "♛", hue: "#ff7a45",
    deck: ["cinder-imp","cinder-imp","cinder-imp","ash-hound","ash-hound","flare-dancer",
      "flare-dancer","kindle","kindle","ember-rain","ember-rain","kiln-golem","kiln-golem",
      "magma-heart","magma-heart","falling-star","falling-star","glass-oracle","dawn-herald",
      "dawn-herald","mist-finch","reef-knight","deep-leviathan","star-chart"],
  },
];

// The player's starting deck: a balanced tour of every element.
export const PLAYER_DECK = [
  "cinder-imp","mist-finch","sprout-sprite","kindle","star-chart",
  "ash-hound","venom-bloom","tide-reader","thorn-volley","undertow",
  "flare-dancer","briar-warden","reef-knight","glass-oracle","ember-rain",
  "kiln-golem","dawn-herald","second-spring","magma-heart","mossback",
  "falling-star","deep-leviathan","cinder-imp","tide-reader",
];
