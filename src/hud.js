/* PROTOTYPE - NOT FOR PRODUCTION
   Question: Can quiet sailing and one-chance encounters share a readable interface?
   Date: 2026-12-07 */
// At sea almost nothing is on screen: hull and level, the tool in hand, a prompt that is an icon and a key, and two
// small buttons. What happens out there is told in pictures: a pill with an icon and at most a number or a word or two.
// Sentences are written only in the field book and the yard.
// Everything else lives in two places. The field book (Tab) is grids of picture tiles with one detail pane. The yard
// is what you enter by docking: the ship stays in the middle of the screen, services down the left, the chosen
// service on the right, the ship's numbers along the bottom.
(() => {
  "use strict";

  const chart = {
    shelf: { color: "#b8deb3", fill: "#355548" },
    kelp: { color: "#bad185", fill: "#4e5d39" },
    shoal: { color: "#e5ca8c", fill: "#647653" },
    current: { color: "#accfef", fill: "#345d66" },
    trench: { color: "#b8afe5", fill: "#242d4c" },
    reef: { color: "#8fe6d8", fill: "#2f6f72" },
    mangrove: { color: "#c2b47a", fill: "#4a4a2c" },
    ice: { color: "#dceef4", fill: "#4c6a78" }
  };
  // [id, icon, name]
  const bookTabs = [["bag", "bag", "Bag"], ["pals", "heart", "Companion"], ["journal", "book", "Journal"], ["quests", "scroll", "Tasks"], ["curios", "urn", "Curios"], ["options", "settings", "Options"]];
  const yardTabs = [["hull", "hull", "Shipwright"], ["forge", "anvil", "Forge"], ["gun", "cannon", "Gunsmith"], ["arms", "spark", "Hunter's weapons"], ["rod", "rod", "Rod & tackle"], ["rig", "sail", "Sail & keel"],
    ["pals", "heart", "Companion"], ["deco", "flag", "Decorations"], ["look", "hat", "Lamplighter"], ["brew", "urn", "Galley"], ["trade", "coin", "Trade"], ["repair", "hammer", "Repair"]];
  // A companion's skill names its icon (`HushWorld.companionSkill(id).icon`); anything unknown gets the heart.
  const skillIcon = { hull: "hull", dig: "winch", rod: "rod", luck: "clover", sail: "sail", eye: "eye", gun: "cannon", shield: "shield", xp: "up", pearl: "pearl" };
  // The trophy forge: four ladders of six rungs, one for each big piece the Lamplighter wears or carries. Each slot has
  // its own glyph, tinted by the item's own colour (`look.color`) or else by the rung.
  const forgeSlots = [["rod", "rod", "Rod"], ["hat", "hat", "Hat"], ["mask", "mask", "Mask"], ["robe", "coat", "Robe"]];
  const forgeStat = { hull: "hull", health: "hull", armor: "shield", armour: "shield", shield: "shield", speed: "wind", sail: "sail", luck: "clover", power: "burst", damage: "burst", shot: "burst",
    reload: "clock", range: "range", guns: "cannon", gun: "cannon", rod: "rod", pull: "rod", reel: "rod", catch: "hook", line: "snap", tension: "snap", stamina: "fish", quiet: "fish", xp: "up",
    dig: "winch", winch: "winch", pearl: "pearl", eye: "eye", sight: "eye", repair: "hammer", regen: "hammer", net: "net", harpoon: "harpoon", bait: "hook", crowns: "coin" };
  // Trophies that are not animals: what was sunk or stormed.
  const trophyLook = { gallows: ["skull", "The Gallows Tide"], corsair: ["cannon", "Corsair Cutter"], fort: ["ruin", "Sea fort"] };
  // What the Lamplighter makes of what just happened: [icon, a word or three, tone]. Shown over the boat, one at a time.
  const REACTS = {
    spot: null, legend: ["star", "Legend nearby", "gold"], hunt: null, omen: null,
    discovery: ["book", "New find", "good"], boss: ["skull", "It wakes", "danger"], damage: ["hull", "Hull hit", "danger"], wreck: ["dive", "Sinking", "danger"],
    catch: ["fish", "Caught", "good"], first: ["book", "New catch", "gold"], shiny: ["spark", "Shiny", "gold"], trophy: ["trophy", "Trophy", "gold"],
    befriend: ["heart", "New friend", "good"], escape: ["dive", "Got away", "calm"], snapped: ["snap", "Line snapped", "danger"], strong: ["rod", "Too strong", "danger"],
    heavy: ["harpoon", "Needs harpoon", "warn"], early: ["early", "Too early", "calm"], late: ["clock", "Too late", "calm"], far: ["out", "Too far", "calm"],
    pickup: ["crate", "Loot: crate", "gold"], barrel: ["barrel", "Loot: barrel", "gold"], bottle: ["bottle", "Loot: bottle", "gold"], chest: ["chest", "Treasure chest", "gold"],
    treasure: ["chest", "Treasure", "gold"], levelup: ["up", "Level up", "gold"], quest: ["scroll", "Task done", "gold"], rod: ["rod", "Angler strength", "gold"],
    excavate: ["winch", "Raised it", "good"], curio: ["urn", "A curio", "gold"], forge: ["anvil", "Forged", "gold"], fight: null
  };
  const statDefs = [["speed", "wind", "Speed"], ["hull", "hull", "Hull"], ["luck", "clover", "Luck"], ["guns", "cannon", "Guns"], ["power", "burst", "Shot"]];
  const legacyPanels = { hold: "bag", bag: "bag", journal: "journal", quests: "quests", curios: "curios", settings: "options", options: "options", pals: "pals", companion: "pals" };
  const yardPanels = { dock: "trade", tackle: "rod", boat: "hull", forge: "forge" };
  const drawn = new Set(["scale", "fiber", "pearl", "plate", "salvage", "chitin", "hide", "ink", "frost", "glimmer", "crowns", "xp"]);
  const drawnBait = new Set(["none", "worm", "shrimp", "glow"]);
  const gearIcon = { rod: "rod", cannon: "cannon", sail: "sail", keel: "keel", draft: "hull", sounder: "lens" };
  const decoIcon = { pennant: "h-icon-flag", bluelamp: "h-icon-lamp", garland: "h-icon-shell", figurehead: "h-icon-fish", goldhat: "h-icon-hat", kitetail: "h-icon-kite", halo: "h-icon-spark" };
  const curioIcon = { bell: "h-curio-bell", compass: "h-icon-compass", mask: "h-curio-mask", astrolabe: "h-curio-astrolabe", figure: "h-curio-figure",
    amphora: "h-icon-urn", coin: "h-curio-coin", lantern: "h-icon-lamp", idol: "h-curio-idol", chart: "h-curio-chart", hook: "h-icon-hook",
    crown: "h-curio-crown", glass: "h-curio-glass", horn: "h-curio-horn" };
  const toolLook = { rod: ["hook", "Rod"], net: ["net", "Net"], harpoon: ["harpoon", "Harpoon"], gun: ["cannon", "Gun"] };
  const toolOrder = ["rod", "harpoon", "gun"];
  const BOAT_LENGTH = 56;

  const use = (href, cls = "") => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true"><use href="#' + href + '"/></svg>';
  const icons = (id, cls = "") => use("h-icon-" + id, cls);
  const ico = (id) => use("h-mat-" + (drawn.has(id) ? id : "any"), "hud-ico");
  const baitIco = (id) => use("h-bait-" + (drawnBait.has(id) ? id : "none"), "hud-ico");
  const attr = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const round = (value) => Math.round(value * 10) / 10;
  const fieldName = (entry, fallback) => entry?.name ?? entry ?? fallback;
  const button = (name, action, id, { primary = false, disabled = false, icon = "" } = {}) =>
    '<button type="button" class="hud-action' + (primary ? ' hud-primary' : '') + '" data-hud-action="' + action +
    '" data-hud-id="' + attr(id) + '"' + (disabled ? ' disabled' : '') + '>' + (icon ? icons(icon) : '') + attr(name) + '</button>';
  const definition = (label, value) => value ? '<dt>' + attr(label) + '</dt><dd>' + attr(value) + '</dd>' : "";
  const lv = (level, short) => '<span class="hud-lv' + (short ? ' hud-lv-short' : '') + '" title="Needs level ' + level + '">Lv ' + level + '</span>';
  // A row of pips: `lit` of them filled. `have` marks how far the player's own rank reaches.
  const pips = (total, lit, { have = null, tone = "" } = {}) => '<span class="hud-pips' + (tone ? ' hud-pips-' + tone : '') + '" role="img" aria-label="' + lit + ' of ' + total + '">' +
    Array.from({ length: total }, (_, index) => '<i class="' + (index < lit ? 'on' : '') + (have !== null && index < have ? ' have' : '') + '"></i>').join("") + '</span>';
  const meter = (value, cls = "") => '<div class="hud-meter hud-fill' + (cls ? ' ' + cls : '') + '"><i style="transform:scaleX(' + round(clamp(value, 0, 1) * 100) / 100 + ')"></i></div>';
  // One line of a comparison: the bar as it is now, the change drawn on behind it, and the two numbers.
  function delta(icon, title, from, to, max, text = (n) => n) {
    const low = clamp(Math.min(from, to) / max, 0, 1), high = clamp(Math.max(from, to) / max, 0, 1);
    const tone = to > from ? "up" : to < from ? "down" : "same";
    return '<div class="hud-delta" data-tone="' + tone + '" title="' + attr(title) + '">' + icons(icon) +
      '<div class="hud-meter hud-fill"><u style="transform:scaleX(' + high.toFixed(3) + ')"></u><i style="transform:scaleX(' + low.toFixed(3) + ')"></i></div><span>' +
      text(from) + (tone === "same" ? '' : '<em>' + text(to) + '</em>') + '</span></div>';
  }
  const fact = (icon, title, content) => content ? '<div class="hud-fact" title="' + attr(title) + '">' + icons(icon) + '<div>' + content + '</div></div>' : "";
  const section = (icon, name, inner, cls = "") => '<section class="hud-sec"><h2>' + icons(icon) + attr(name) + '</h2><div class="hud-grid' + (cls ? ' ' + cls : '') + '">' + inner + '</div></section>';
  const empty = (icon, text = "") => '<div class="hud-empty">' + icons(icon) + (text ? '<p>' + attr(text) + '</p>' : '') + '</div>';
  // A tile is a picture, a count, and nothing else. Its name is only a tooltip; the words are in the detail pane.
  function tile(key, art, o = {}) {
    return '<button type="button" class="hud-tile' + (o.cls ? ' ' + o.cls : '') + '" data-hud-action="' + (o.action || "pick") + '" data-hud-id="' + attr(key) + '" aria-pressed="false"' +
      (o.state ? ' data-state="' + o.state + '"' : '') + (o.pv ? ' data-pv="' + attr(o.pv) + '"' : '') + (o.fresh ? ' data-fresh="true"' : '') +
      (o.title ? ' title="' + attr(o.title) + '" aria-label="' + attr(o.title) + '"' : '') + '>' + art +
      (o.badge !== undefined && o.badge !== "" && o.badge !== null ? '<b class="hud-badge">' + attr(o.badge) + '</b>' : '') +
      (o.mark ? '<i class="hud-mark">' + o.mark + '</i>' : '') + '</button>';
  }
  const press = (html, key) => key ? html.replace('data-hud-id="' + attr(key) + '" aria-pressed="false"', 'data-hud-id="' + attr(key) + '" aria-pressed="true"') : html;

  function create({ world, onNewVoyage, onTitle, onAudio, onDock, onTool, audio = true, art = {} }) {
    const el = (id) => document.getElementById(id);
    const root = el("hush-hud");
    const dialog = el("hud-dialog");
    const yard = el("hud-yard");
    const radial = el("hud-radial");
    const prompt = el("hud-prompt");
    const result = el("hud-result");
    const toastList = el("hud-toast-list");
    const help = el("hud-help");
    const bossBar = el("hud-boss");
    const getWorld = typeof world === "function" ? world : () => world;
    const catalog = () => globalThis.HushWorld;
    const book = { tab: "bag", pick: {}, sig: "" };
    const dockside = { tab: "hull", pick: {}, sig: "" };
    const fresh = new Set();
    const pills = [];
    const results = [];
    let docked = false;
    let hoverPv = null;
    let pickPv = "";
    let statSig = "";
    let journalWater = "all";
    let confirmingNew = false;
    let radialStart = null;
    let reelWho = "";
    let kitSig = "", kitItem = "", kitReady = "", kitPal = "\u0000";
    const reacts = [];
    let reactNow = null, reactEnds = -1, reactAt = "";
    let areaAt = -1;
    let radialChoices = [];
    let radialSelection = null;
    let audioEnabled = audio;
    let lastClocks = -1;
    let uiTime = 0;
    let spotEnds = -1;
    let lastHint = "";
    let noticeEnds = -1;
    let resultEnds = -1;
    let lastPrompt = "";
    let lastTools = "";
    let bossHealth = null;
    let bossId = null;
    let escapeAt = -1;
    let ceiling = null;

    const artOf = (id) => typeof art === "function" ? art(id) : art?.[id];
    function picture(id, lazy = false) {
      const source = artOf(id);
      // Animals that only have a drawn poster are photographed from their real bodies instead; the poster stands in until the picture is taken.
      if (source && globalThis.HushShot && catalog().species?.[id]) {
        const shot = globalThis.HushShot("animal:" + id);
        return '<img src="' + attr(shot || source) + '" data-shot="animal:' + attr(id) + '" alt="" draggable="false"' + (lazy ? ' loading="lazy" decoding="async"' : '') + '>';
      }
      return source ? '<img src="' + attr(source) + '" alt="" draggable="false"' + (lazy ? ' loading="lazy" decoding="async"' : '') + '>' : icons("fish");
    }
    // The same picture, but the renderer will lay the living, moving body over it.
    const living = (id) => '<div class="hud-live" data-live="' + attr(id) + '">' + picture(id) + '</div>';
    const matName = (id) => id === "credits" || id === "crowns" ? "Crowns" : id === "xp" ? "Experience" : fieldName(catalog().materials[id], id);
    const have = (s, id) => id === "credits" || id === "crowns" ? s.credits : s.materials[id] || 0;
    const chip = (id, n, o = {}) => '<span class="hud-chip' + (o.short ? ' hud-chip-short' : '') + '" title="' + attr(matName(id) + (o.have !== undefined ? ' · you have ' + o.have : '')) + '">' +
      ico(id === "credits" ? "crowns" : id) + '<b>' + (o.sign || '') + attr(n) + '</b>' +
      (o.label || o.have !== undefined ? '<small>' + attr(id==="xp" ? "XP" : matName(id)) + '</small>' : '') + '</span>' ;
    // What a thing costs: the level it needs, then an icon and a number for each part, red while the player is short.
    function costs(cost, s, level = 0) {
      const parts = Object.entries(cost || {}).filter(([, count]) => count > 0).map(([id, count]) => chip(id, count, { short: have(s, id) < count, have: have(s, id) }));
      if (level > 1) parts.unshift(lv(level, s.level < level));
      return parts.length ? '<div class="hud-chips">' + parts.join("") + '</div>' : "";
    }
    const affordability = (cost, s) => Object.entries(cost || {}).every(([id, count]) => have(s, id) >= count);
    function gains(pairs, { xp = 0, crowns = 0 } = {}) {
      return '<div class="hud-chips">' + (crowns ? chip("crowns", crowns, { sign: "+" }) : '') +
        (pairs || []).filter(([, n]) => n > 0).map(([id, n]) => chip(id, n, { sign: "+" })).join("") + (xp ? chip("xp", xp, { sign: "+" }) : '') + '</div>';
    }
    // Befriended creatures are `state.friends`; exactly one of them, `state.companion`, swims with the boat and lends
    // its skill. (A world from before that keeps them in `state.tamed`, and the first of `state.fleet` is the one out.)
    const friendsOf = (s) => (Array.isArray(s.friends) ? s.friends : Object.keys(s.tamed || {}).filter((id) => s.tamed[id])).filter((id, i, list) => catalog().species[id] && list.indexOf(id) === i);
    const companionOf = (s) => {
      const id = typeof s.companion === "string" && s.companion ? s.companion : Array.isArray(s.friends) ? null : Array.isArray(s.fleet) ? s.fleet[0] : null;
      return id && catalog().species[id] ? id : null;
    };
    const isFriend = (s, id) => friendsOf(s).includes(id);
    function skillOf(id) {
      let skill = null;
      try { skill = id && typeof catalog().companionSkill === "function" ? catalog().companionSkill(id) : null; } catch { skill = null; }
      return skill && typeof skill === "object" ? skill : null;
    }
    const skillArt = (skill, cls = "") => icons(skillIcon[skill?.icon] || "heart", cls);
    // A skill's number, when it has one: "+12%" for a share, "+3" for a count.
    const amount = (value) => typeof value !== "number" || !Number.isFinite(value) ? String(value ?? "") :
      (value > 0 ? "+" : "") + (Math.abs(value) < 1 && value % 1 ? Math.round(value * 100) + "%" : String(round(value)));
    const skillChip = (skill) => skill ? '<span class="hud-chip hud-chip-skill" title="' + attr(skill.text || skill.name || "") + '">' + skillArt(skill) + '<b>' + attr(skill.name || "") + '</b></span>' : "";

    // ---- the trophy forge: what the world keeps (`HushWorld.forge`, `state.trophies`, `state.forged`, `state.worn`)

    const forgeList = () => Array.isArray(catalog().forge) ? catalog().forge.filter((item) => item && item.id) : [];
    const trophiesOf = (s) => s.trophies && typeof s.trophies === "object" ? s.trophies : {};
    const forgedHas = (s, id) => Array.isArray(s.forged) ? s.forged.includes(id) : Boolean(s.forged?.[id]);
    const forgeNeeds = (item) => {
      const needs = item?.needs || {};
      return { crowns: Math.max(0, Number(needs.crowns) || 0), materials: needs.materials && typeof needs.materials === "object" ? needs.materials : {},
        trophies: needs.trophies && typeof needs.trophies === "object" ? needs.trophies : {} };
    };
    // Per item: owned, worn, whether it can be built now. The world answers (`forgeState`); without it, worked out here.
    function forgeStates(s) {
      const out = {};
      let told = null;
      try { told = typeof catalog().forgeState === "function" ? catalog().forgeState(s) : null; } catch { told = null; }
      for (const entry of Array.isArray(told) ? told : told && typeof told === "object" ? Object.entries(told).map(([id, value]) => ({ id, ...value })) : []) if (entry?.id) out[entry.id] = entry;
      const have = trophiesOf(s);
      for (const item of forgeList()) {
        if (out[item.id]) continue;
        const needs = forgeNeeds(item), owned = forgedHas(s, item.id);
        out[item.id] = { id: item.id, owned, worn: s.worn?.[item.slot] === item.id, missing: [],
          can: !owned && s.level >= (item.level || 1) && s.credits >= needs.crowns && Object.entries(needs.materials).every(([id, n]) => (s.materials[id] || 0) >= n) &&
            Object.entries(needs.trophies).every(([id, n]) => (have[id] || 0) >= n) };
      }
      return out;
    }
    const tint = (value) => typeof value === "number" && Number.isFinite(value) ? "#" + (value & 0xffffff).toString(16).padStart(6, "0") :
      typeof value === "string" && /^(#[0-9a-f]{3,8}|[a-z]{3,20}|(rgb|hsl)a?\([\d\s.,%\/]+\))$/i.test(value.trim()) ? value.trim() : "";
    // Each forged piece is drawn as itself: its slot gives the shape, its rung what has been added to it, its look the colours.
    function forgeGlyph(item, cls = "") {
      const c = tint(item?.look?.color) || "#c98f5e", a = tint(item?.look?.accent) || "#f1e2b4", n = clamp(item?.rung | 0, 1, 6), ink = "#1b1612", slot = item?.slot;
      const P = (d, fill, more = "") => '<path d="' + d + '" fill="' + fill + '" stroke="' + ink + '" stroke-width="2.200" stroke-linejoin="round" ' + more + '/>';
      const L = (d, col, w = 1.6, more = "") => '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" ' + more + '/>';
      let g = "";
      if (slot === "hat") {
        const top = 40 - n * 3, half = 34 + n * 2;
        if (n >= 5) g += P("M" + (60 - half + 8) + " 72 Q" + (60 - half - 14) + " 50 " + (60 - half - 2) + " 30 Q" + (60 - half + 4) + " 52 " + (60 - half + 18) + " 64Z", a) + P("M" + (60 + half - 8) + " 72 Q" + (60 + half + 14) + " 50 " + (60 + half + 2) + " 30 Q" + (60 + half - 4) + " 52 " + (60 + half - 18) + " 64Z", a);
        g += '<ellipse cx="60" cy="86" rx="' + (half + 8) + '" ry="' + (11 + n * .5) + '" fill="' + c + '" stroke="' + ink + '" stroke-width="2.200"/>';
        g += P("M" + (60 - half) + " 84 Q60 " + top + " " + (60 + half) + " 84 Q60 95 " + (60 - half) + " 84Z", c);
        for (let k = 1; k < 4 + n; k++) { const x = 60 - half + 2 * half * k / (4 + n); g += L("M60 " + (top + 22) + " Q" + ((60 + x) / 2) + " " + (top + 40) + " " + x + " 87", ink, .9, 'opacity=".45"'); }
        g += L("M" + (60 - half + 3) + " 82 Q60 92 " + (60 + half - 3) + " 82", a, 3.2);
        if (n >= 2) for (let k = 0; k < 6; k++) { const x = 60 - half * .72 + k * half * 1.44 / 5; g += P("M" + (x - 6) + " 76 Q" + x + " 86 " + (x + 6) + " 76Z", a); }
        if (n >= 3) for (let k = 0; k < 4; k++) { const x = 60 - half * .42 + k * half * .84 / 3; g += P("M" + (x - 5) + " 66 Q" + x + " 75 " + (x + 5) + " 66Z", a); }
        if (n >= 4) for (let k = -1; k <= 1; k++) g += P("M" + (60 + k * 12 - 4) + " " + (top + 30 + Math.abs(k) * 6) + " L" + (60 + k * 14) + " " + (top + 12 + Math.abs(k) * 8) + " L" + (60 + k * 12 + 4) + " " + (top + 30 + Math.abs(k) * 6) + "Z", a);
        if (n >= 6) { g += '<circle cx="60" cy="' + (top + 20) + '" r="5.500" fill="' + a + '" stroke="' + ink + '" stroke-width="2"/>'; for (const x of [22, 98]) g += L("M" + x + " 90 V104", ink, 1.2) + '<circle cx="' + x + '" cy="107" r="4" fill="' + a + '" stroke="' + ink + '" stroke-width="1.500"/>'; }
      } else if (slot === "mask") {
        if (n >= 6) for (let k = -3; k <= 3; k++) g += P("M" + (60 + k * 9 - 5) + " 34 L" + (60 + k * 13) + " " + (8 + Math.abs(k) * 5) + " L" + (60 + k * 9 + 5) + " 34Z", a);
        if (n >= 4) g += P("M38 38 Q22 26 24 8 Q34 22 46 30Z", a) + P("M82 38 Q98 26 96 8 Q86 22 74 30Z", a);
        g += P("M32 42 Q60 22 88 42 Q94 76 60 104 Q26 76 32 42Z", c);
        if (n >= 2) g += P("M36 48 Q48 38 58 50 L54 54 Q46 48 38 54Z", a) + P("M84 48 Q72 38 62 50 L66 54 Q74 48 82 54Z", a);
        const eye = n >= 5 ? a : ink;
        g += '<path d="M40 60 Q48 54 56 60 Q48 65 40 60Z" fill="' + eye + '" stroke="' + ink + '" stroke-width="1.500"/><path d="M80 60 Q72 54 64 60 Q72 65 80 60Z" fill="' + eye + '" stroke="' + ink + '" stroke-width="1.500"/>';
        g += L("M60 60 V76 M54 78 Q60 82 66 78", ink, 1.6) + L("M46 88 Q60 96 74 88", ink, 2);
        if (n >= 3) g += P("M50 89 L53 100 L57 91Z", "#f6f1e2") + P("M70 89 L67 100 L63 91Z", "#f6f1e2");
        for (let k = 0; k < Math.min(n, 3); k++) g += L("M" + (36 + k * 2) + " " + (68 + k * 6) + " l8 3 M" + (84 - k * 2) + " " + (68 + k * 6) + " l-8 3", a, 2.2);
      } else if (slot === "robe") {
        g += P("M60 20 L84 28 L106 62 L92 72 L82 54 L86 106 L34 106 L38 54 L28 72 L14 62 L36 28Z", c);
        g += P("M48 24 L60 48 L72 24 L66 22 L60 34 L54 22Z", a);
        g += '<rect x="36" y="64" width="48" height="8" fill="' + a + '" stroke="' + ink + '" stroke-width="1.800"/>' + L("M56 72 V88 M62 72 V84", a, 2.4);
        for (let k = 0; k < n; k++) g += L("M" + (37 - k * .3) + " " + (100 - k * 5) + " H" + (83 + k * .3), a, 1.5, 'opacity=".85"');
        if (n >= 2) for (let k = 0; k < 4; k++) g += L("M" + (42 + k * 10) + " 82 q5 -6 10 0", ink, 1.1, 'opacity=".5"');
        if (n >= 3) g += L("M18 60 q5 4 9 -2 M102 60 q-5 4 -9 -2", a, 2.4);
        if (n >= 4) g += P("M36 28 L22 40 L34 46 L44 34Z", a) + P("M84 28 L98 40 L86 46 L76 34Z", a);
        if (n >= 5) g += '<circle cx="60" cy="54" r="6" fill="' + a + '" stroke="' + ink + '" stroke-width="1.800"/><circle cx="60" cy="54" r="2" fill="' + ink + '"/>';
        if (n >= 6) for (const x of [40, 50, 60, 70, 80]) g += L("M" + x + " 106 v8", a, 2.2);
      } else {
        g += L("M22 102 L" + (92 + n) + " " + (24 - n), ink, 6.5) + L("M22 102 L" + (92 + n) + " " + (24 - n), c, 4);
        g += L("M26 98 L40 83", a, 5.5) + '<circle cx="46" cy="84" r="6" fill="' + c + '" stroke="' + ink + '" stroke-width="2"/><circle cx="46" cy="84" r="2" fill="' + a + '"/>';
        g += L("M" + (92 + n) + " " + (24 - n) + " Q104 60 96 92", "#f6f1e2", 1.1) + L("M96 92 q-1 8 -7 6", ink, 2);
        if (n >= 1) g += P("M18 106 q-8 -2 -6 -12 q4 6 12 6Z", a);
        if (n >= 2) for (let k = 0; k < 4; k++) g += L("M" + (48 + k * 11) + " " + (72 - k * 12) + " l5 9", a, 2.2);
        if (n >= 3) g += L("M" + (92 + n) + " " + (24 - n) + " l12 -13", a, 3);
        if (n >= 4) for (let k = 0; k < 6; k++) g += L("M" + (40 + k * 8.500) + " " + (86 - k * 9.500) + " l4 -1.500", "#f6f1e2", 1.8);
        if (n >= 5) g += '<circle cx="' + (92 + n) + '" cy="' + (24 - n) + '" r="5" fill="' + a + '" opacity=".85"/>';
        if (n >= 6) g += L("M" + (92 + n) + " " + (24 - n) + " q16 -20 2 -22", a, 1.6);
      }
      return '<svg class="hud-forge-glyph hud-forge-art' + (cls ? ' ' + cls : '') + '" viewBox="0 0 120 120" aria-hidden="true">' + g + '</svg>';
    }
    const trophyName = (id) => catalog().species[id]?.name || trophyLook[id]?.[1] || id;
    const trophyArt = (id, lazy = false) => artOf(id) ? picture(id, lazy) : icons(trophyLook[id]?.[0] || "trophy");
    const trophyChip = (id, text, short = false) => '<span class="hud-chip hud-chip-trophy' + (short ? ' hud-chip-short' : '') + '" title="' + attr(trophyName(id)) + '">' + trophyArt(id, true) + '<b>' + attr(text) + '</b></span>';

    function canBefriend(id) {
      const ask = catalog().canBefriend;
      if (typeof ask === "function") return Boolean(ask(id));
      const item = catalog().species[id];
      return Boolean(item) && (item.size || 0) <= 160 && !item.boss && !item.hostile && !item.vessel && !item.machine;
    }
    const rodRank = (s) => clamp(s.gear?.rod || s.equippedRod || 1, 1, 9);
    const waterChip = (id) => '<i class="hud-water" style="--tone:' + (chart[id]?.color || "#b8deb3") + '" title="' + attr(fieldName(catalog().biomes[id], id)) + '"></i>';
    const recordStatus = (s, id) => s.known[id] ? "known" : s.seen?.[id] ? "seen" : "unknown";

    // ---- the ship's numbers

    function shipStats(s, over = {}) {
      const { boats, weapon } = catalog();
      const sail = catalog().sailSpeed || [0, 65, 95, 120], keel = catalog().keelHull || [0, 34, 94, 204];
      const figure = (id, ranks) => {
        const boat = boats.byId[id] || boats.list[0];
        const gun = weapon[clamp((ranks.cannon || 1) - 1, 0, weapon.length - 1)] || { damage: 1 };
        return { speed: Math.round((146 + (sail[ranks.sail || 0] ?? sail.at(-1))) * boat.speed), hull: 100 + (keel[ranks.keel || 0] ?? keel.at(-1)) + (ranks.draft || 0) * 12 + boat.hull,
          luck: Math.round(boat.luck * 100), guns: boat.guns, power: gun.damage + boat.power };
      };
      const now = figure(s.boatId, s.gear), next = figure(over.boatId || s.boatId, { ...s.gear, ...(over.gear || {}) });
      // The hull the world really has is the one to show; a preview moves it by the difference.
      next.hull = s.boat.maxHull + next.hull - now.hull;
      return next;
    }
    function statCeiling() {
      if (ceiling) return ceiling;
      const { boats, weapon } = catalog();
      const sail = catalog().sailSpeed || [0, 65, 95, 120], keel = catalog().keelHull || [0, 34, 94, 204];
      const most = (key) => Math.max(...boats.list.map((boat) => boat[key]));
      ceiling = { speed: Math.round((146 + Math.max(...sail)) * most("speed")), hull: 100 + Math.max(...keel) + 12 + most("hull"), luck: Math.max(1, Math.round(most("luck") * 100)),
        guns: most("guns"), power: Math.max(...weapon.map((gun) => gun.damage)) + most("power") };
      return ceiling;
    }
    const statText = { speed: (n) => n, hull: (n) => n, luck: (n) => "+" + n + "%", guns: (n) => "×" + n, power: (n) => n };
    // The change a choice would make, as "speed=310,hull=420": only the numbers that move.
    function preview(s, over) {
      const now = shipStats(s), next = shipStats(s, over);
      return statDefs.filter(([key]) => now[key] !== next[key]).map(([key]) => key + "=" + next[key]).join(",");
    }
    function previewFor(key, s) {
      const [kind, id, n] = String(key || "").split(":");
      if (kind === "boat" && id !== s.boatId) return preview(s, { boatId: id });
      if (kind === "gear" && Number(n) >= (s.gear[id] || 0)) return preview(s, { gear: { [id]: Number(n) + 1 } });
      return "";
    }
    function buildStats() {
      el("hud-yard-stats").innerHTML = statDefs.map(([key, icon, name]) => '<div class="hud-stat" title="' + name + '">' + icons(icon) + '<span>' + name + '</span>' +
        '<div class="hud-meter"><u id="hud-stat-' + key + '-ghost"></u><i id="hud-stat-' + key + '-bar"></i></div><output id="hud-stat-' + key + '-num"></output></div>').join("");
      statSig = "";
    }
    function paintStats(w) {
      const s = w.state, now = shipStats(s), max = statCeiling();
      const chosen = hoverPv ?? pickPv ?? "";
      const signature = JSON.stringify(now) + chosen;
      if (signature === statSig) return;
      statSig = signature;
      const next = { ...now };
      for (const part of chosen.split(",")) { const [key, value] = part.split("="); if (key in next && Number.isFinite(Number(value))) next[key] = Number(value); }
      for (const [key] of statDefs) {
        const low = clamp(Math.min(now[key], next[key]) / max[key], 0, 1), high = clamp(Math.max(now[key], next[key]) / max[key], 0, 1);
        const tone = next[key] > now[key] ? "up" : next[key] < now[key] ? "down" : "same";
        el("hud-stat-" + key + "-bar").style.transform = "scaleX(" + low + ")";
        const ghost = el("hud-stat-" + key + "-ghost");
        ghost.style.transform = "scaleX(" + high + ")";
        ghost.dataset.tone = tone;
        const number = el("hud-stat-" + key + "-num");
        number.dataset.tone = tone;
        number.innerHTML = statText[key](now[key]) + (tone === "same" ? '' : '<em>' + statText[key](next[key]) + '</em>');
      }
    }

    // ---- pictures drawn here: the hulls and the Lamplighter

    function boatArt(b) {
      const L = b.look || {};
      if (L.mount && artOf(L.mount)) return picture(L.mount, true);
      const hull = L.hull || "#7a5236", trim = L.trim || "#e5c78a", cloth = L.cloth || "#efe4c6", deck = L.deck || "#c9a877";
      const len = clamp(24 + ((L.long || 1) - 1) * 28, 24, 56), deep = 5 + (L.beam || 1) * 2.4;
      const a = round(32 - len / 2), z = round(32 + len / 2), y = 31, n = L.sails || 0;
      let g = "";
      for (let i = 0; i < n; i++) {
        const x = round(a + len * (i + 1) / (n + 1)), h = round(21 - Math.abs(i - (n - 1) / 2) * 3);
        g += '<path d="M' + x + ' ' + y + 'V' + (y - h - 2) + '" stroke="' + trim + '" stroke-width="1"/><path d="M' + (x + .8) + ' ' + (y - h) + 'q' + round(len / (n + 1) * .6 + 3) + ' ' + round(h * .45) + ' 0 ' + (h - 3) + 'Z" fill="' + cloth + '"/>';
      }
      for (let i = 0; i < (L.funnels || 0); i++) {
        const x = round(30 - ((L.funnels || 1) - 1) * 4 + i * 8);
        g += '<rect x="' + x + '" y="' + (y - 12) + '" width="4" height="12" fill="#2b2f33"/><rect x="' + x + '" y="' + (y - 10) + '" width="4" height="2" fill="' + trim + '"/><circle cx="' + (x - 2) + '" cy="' + (y - 16) + '" r="2.600" fill="#dfe7e6" opacity=".5"/>';
      }
      if (L.roof) g += '<rect x="' + (a + 8) + '" y="' + (y - 7) + '" width="' + round(len - 16) + '" height="7" fill="' + deck + '"/><path d="M' + (a + 4) + ' ' + (y - 6) + 'q' + round(len / 2 - 4) + ' -10 ' + round(len - 8) + ' 0Z" fill="' + trim + '"/>';
      if (L.tower) g += '<rect x="30" y="' + (y - 20) + '" width="4" height="20" fill="#f4f0e6"/><circle cx="32" cy="' + (y - 22) + '" r="2.600" fill="#ffe08a"/>';
      if (L.bell) g += '<path d="M32 ' + (y - 16) + 'v5" stroke="' + trim + '" stroke-width="1"/><circle cx="32" cy="' + (y - 6) + '" r="5" fill="' + trim + '"/>';
      if (L.winch) g += '<path d="M' + (a + 6) + ' ' + y + 'l9 -14v9" stroke="' + trim + '" stroke-width="1.200" fill="none"/>';
      if (L.bones) for (let i = 0; i < 4; i++) g += '<path d="M' + round(a + 5 + i * len / 5) + ' ' + y + 'q2.500 -8 5 0" stroke="' + trim + '" stroke-width="1.100" fill="none"/>';
      for (let i = 0; i < (L.kites || 0); i++) {
        const x = round(z - i * 9), top = 5 + i * 4;
        g += '<path d="M' + (z + 2) + ' ' + (y - 2) + 'L' + x + ' ' + (top + 3) + '" stroke="#f4f0e6" stroke-width=".5"/><path d="M' + x + ' ' + top + 'l3 3-3 4-3-4Z" fill="' + trim + '"/>';
      }
      g += '<path d="M' + (a - 3) + ' ' + (y - 1) + 'L' + (z + 4) + ' ' + (y - 2.5) + 'Q' + z + ' ' + round(y + deep) + ' ' + (z - 7) + ' ' + round(y + deep) + 'L' + (a + 4) + ' ' + round(y + deep) +
        'Q' + (a - 1) + ' ' + round(y + deep - 1) + ' ' + (a - 3) + ' ' + (y - 1) + 'Z" fill="' + hull + '"' + (L.glow ? ' stroke="#7affd8" stroke-width=".8"' : '') + '/>' +
        '<path d="M' + (a - 3) + ' ' + (y - 1) + 'L' + (z + 4) + ' ' + (y - 2.5) + '" stroke="' + trim + '" stroke-width="1.500"/>';
      if (L.swan) g += '<path d="M' + z + ' ' + (y - 2) + 'c5 -4 0 -12 5 -14" stroke="#ffffff" stroke-width="2.400" fill="none" stroke-linecap="round"/>';
      if (L.dragon) g += '<path d="M' + (z + 1) + ' ' + (y - 2) + 'l7 -9-6 2-3 5Z" fill="' + trim + '"/>';
      if (L.paddles) g += '<circle cx="32" cy="' + (y + 2) + '" r="5.500" fill="none" stroke="' + trim + '" stroke-width="1.200"/>';
      const guns = Math.min(3, Math.ceil((L.cannons || 0) / 2));
      for (let i = 0; i < guns; i++) g += '<circle cx="' + (guns > 1 ? round(a + 8 + i * (len - 16) / (guns - 1)) : 32) + '" cy="' + round(y + deep * .42) + '" r="1.300" fill="#0d1516"/>';
      for (let i = 0; i < Math.min(4, L.lamps || 0); i++) g += '<circle cx="' + round(a + 2 + i * (len - 4) / 3) + '" cy="' + (y - 4) + '" r="1.300" fill="#ffd76a"/>';
      if (L.eyes) g += '<circle cx="' + (z - 2) + '" cy="' + (y + 2) + '" r="1.400" fill="#ffffff"/>';
      g += '<path d="M2 ' + round(y + deep - 1) + 'q7.500 -3 15 0t15 0 15 0 15 0" stroke="#bfe6dc" stroke-width="1" opacity=".55" fill="none"/>';
      const shot = globalThis.HushShot?.("boat:" + b.id);
      return '<svg class="hud-drawn hud-shot" data-shot="boat:' + attr(b.id) + '"' + (shot ? ' data-on="1" style="background:url(' + shot + ') center / contain no-repeat"' : '') + ' viewBox="0 0 64 44" aria-hidden="true">' + g + '</svg>';
    }
    function figureArt(look = {}) {
      const hat = look.hat || "#efe4c6", scarf = look.scarf || "#e2452c", coat = look.coat || "#27407a";
      return '<svg class="hud-drawn" viewBox="0 0 64 72" aria-hidden="true">' +
        '<path d="M18 70c0-18 4-30 14-30s14 12 14 30Z" fill="' + coat + '"/><path d="M32 42v28" stroke="#0d1516" stroke-width="1" opacity=".35"/>' +
        '<circle cx="32" cy="30" r="8" fill="#e8c9a0"/>' +
        '<path d="M21 38c7 4 15 4 22 0v6c-7 4-15 4-22 0Z" fill="' + scarf + '"/><path d="M40 43l5 17-6-2-3-13Z" fill="' + scarf + '"/>' +
        '<path d="M8 27c8 5 40 5 48 0L34 8c-1-1-3-1-4 0Z" fill="' + hat + '"/><path d="M8 27c8 5 40 5 48 0" stroke="#0d1516" stroke-width="1" opacity=".3" fill="none"/>' +
        '<path d="M50 44v8" stroke="#e5c78a" stroke-width="1"/><rect x="47" y="52" width="6" height="8" rx="1" fill="#ffd76a"/></svg>';
    }

    // ---- pills, the eye at the edge, and result cards

    // A pill is an icon with at most a number or a word or two. At most three at once; each is gone in 1.6 seconds.
    // The same thing happening again refreshes its pill instead of stacking another.
    function pill(icon, label = "", { tone = "normal", key = "", html = "", cap = "" } = {}) {
      const inner = (icon ? (icon[0] === "<" ? icon : icons(icon)) : "") + (label ? '<b>' + attr(label) + '</b>' : '') + html + (cap ? '<kbd>' + attr(cap) + '</kbd>' : '');
      if (!inner) return;
      const id = key || inner;
      const old = pills.find((entry) => entry.key === id);
      if (old) {
        // Something said every frame (a refusal while a key is held) must not restart the pill each time, or it would
        // never get past its first, invisible, moment: it is shown again only once it has had most of its turn.
        const young = uiTime - old.born < 1;
        if (old.node.innerHTML !== inner) old.node.innerHTML = inner;
        old.node.dataset.tone = tone;
        if (young) return;
        old.born = uiTime;
        old.until = uiTime + 1.6;
        old.node.style.animation = "none";
        void old.node.offsetWidth;
        old.node.style.animation = "";
        return;
      }
      const node = document.createElement("div");
      node.className = "hud-pill";
      node.dataset.tone = tone;
      node.innerHTML = inner;
      toastList.append(node);
      pills.push({ node, key: id, born: uiTime, until: uiTime + 1.6 });
      if (pills.length > 3) pills.shift().node.remove();
    }
    const brief = (text) => {
      const words = String(text ?? "").split(/[.·:;!?]\s|\s[—–-]\s/)[0].trim().split(/\s+/).slice(0, 3).join(" ");
      return words.length > 22 ? words.slice(0, 21) + "…" : words;
    };
    // Sentences are for the field book and the yard, where there is a line to write them on. At sea the same call
    // gives a pill with the first few words.
    function toast(message, { tone = "normal", duration = 3.6, icon = "" } = {}) {
      if (!message) return;
      const notice = dialog.open ? el("hud-dialog-notice") : docked ? el("hud-yard-notice") : null;
      if (!notice) return pill(icon || (tone === "danger" ? "alert" : tone === "good" ? "tick" : ""), brief(message), { tone });
      notice.textContent = message;
      notice.dataset.tone = tone;
      notice.hidden = false;
      noticeEnds = uiTime + duration;
    }

    // What a thing gave, read from the event; older events only said it in their sentence.
    function loot(e) {
      const pairs = (Array.isArray(e.gained) ? e.gained : []).filter((pair) => pair?.[1] > 0).map(([id, n]) => [id, n]);
      let crowns = Math.max(0, Math.round(e.crowns || 0));
      if (!pairs.length && !crowns && e.message) {
        const { materials } = catalog();
        for (const [, n, word] of String(e.message).matchAll(/\+(\d+) ([a-z]+)/gi)) {
          const stem = word.toLowerCase().replace(/s$/, "");
          if (stem === "crown") crowns += Number(n);
          else {
            const id = Object.keys(materials).find((key) => key === stem || String(fieldName(materials[key], key)).toLowerCase().replace(/s$/, "") === stem);
            if (id) pairs.push([id, Number(n)]);
          }
        }
      }
      return { pairs, crowns };
    }
    function gainPill(icon, e, key) {
      const { pairs, crowns } = loot(e);
      for (const [id] of pairs) fresh.add("mat:" + id);
      if (crowns) fresh.add("mat:crowns");
      if (pairs.length || crowns) el("hud-book-dot").hidden = false;
      pill(icon, "", { tone: "good", key, html: (crowns ? chip("crowns", crowns, { sign: "+" }) : '') + pairs.slice(0, 3).map(([id, n]) => chip(id, n, { sign: "+" })).join("") + (e.xp > 0 ? chip("xp", Math.round(e.xp), { sign: "+" }) : '') + trophyGain(e) });
    }
    // An event's `trophy`: true, a count, or the id it is kept under (a species, or 'gallows', 'corsair', 'fort').
    function trophyOf(e) {
      const t = e?.trophy;
      if (!t) return null;
      const id = typeof t === "string" ? t : typeof t === "object" && t.id ? t.id : e.species || e.kind || "";
      const count = typeof t === "number" ? Math.max(1, Math.round(t)) : typeof t === "object" && t.count > 0 ? Math.round(t.count) : 1;
      return { id: String(id), count };
    }
    function trophyGain(e) {
      const won = trophyOf(e);
      if (!won) return "";
      fresh.add("trophy:" + won.id);
      el("hud-book-dot").hidden = false;
      return '<span class="hud-chip hud-chip-trophy hud-chip-won" title="Trophy: ' + attr(trophyName(won.id)) + '">' + icons("trophy") + '<b>+' + won.count + '</b></span>';
    }

    // A refusal, as [icon, label, tone, key cap]. The world says why in `reason`; older worlds only wrote a sentence.
    function refusal(e) {
      const s = getWorld().state, text = String(e.message || ""), why = e.reason || e.why || "";
      const is = (code, pattern) => why ? why === code : pattern.test(text);
      const level = Number(e.level) || Number((text.match(/level (\d+)/i) || [])[1]) || 0;
      if (is("range", /closer|beyond/i)) return ["out", "too far"];
      if (is("deep", /too deep/i)) return ["deep", "too deep"];
      if (is("heavy", /too heavy/i)) return level > s.level ? ["harpoon", "Lv " + level, "danger"] : ["harpoon", "", "", "2"];
      if (is("boss", /will not hold/i)) return ["cannon", "", "danger", "3"];
      if (is("empty", /ripple|shadow/i)) return ["nohook"];
      if (is("fire", /under fire/i)) return ["cannon", "", "danger"];
      if (is("still", /hold the boat still/i)) return ["winch", "hold still"];
      if (is("bait", /out of/i)) return ["hook", "0", "danger"];
      if (is("current", /current is carrying/i)) return ["current"];
      if (is("bubbles", /bubbles/i)) return ["bubbles", "", "good"];
      if (is("oldworld", /streets|rooftops/i)) return ["ruin"];
      if (is("sleep", /lets you go|sinks back/i)) return ["sleep"];
      if (is("lens", /field lens/i)) return ["lens"];
      if (is("chart", /chart in the bottle/i)) return ["bottle", "", "good"];
      if (is("fleet", /fleet|companion/i)) return ["heart", "", "danger"];
      if (is("trophy", /troph/i)) return ["trophy", "", "danger"];
      if (is("cost", /need more|not enough/i)) return ["coin", "", "danger"];
      if (is("level", /level \d+/i)) return ["lock", level ? "Lv " + level : "", "danger"];
      if (is("port", /sail to/i)) return ["anchor"];
      if (is("rod", /rod grows/i)) return ["rod"];
      return ["alert"];
    }

    // Why it got away, the same way.
    function getaway(e) {
      const s = getWorld().state, text = String(e.message || "");
      const fish = catalog().species[e.species];
      const thrown = /harpoon/i.test(text);
      switch (e.reason) {
        case "early": return ["early", "early"];
        case "missed": return thrown ? (/too small/i.test(text) ? ["hook", "too small"] : ["harpoon", "miss"]) : ["clock", "late"];
        case "slip": return thrown ? ["harpoon", "miss"] : ["slip"];
        case "gone": return ["dive"];
        case "range": return ["out", "too far"];
        case "break": return ["snap", "", "danger"];
        case "outmatched": {
          if (fish && (catalog().heavy?.(fish) ?? fish.harpoon)) return ["harpoon", "", "danger"];
          const needs = fish && fish.requiredRod > rodRank(s) ? catalog().gear.rod?.levels[fish.requiredRod - 1]?.level : 0;
          return ["rod", needs ? "Lv " + needs : "", "danger"];
        }
        case "wrecked": return null;
        default: return ["dive"];
      }
    }

    // Everything that used to be a line of words. With the book or the yard open there is a notice line, and the
    // sentence goes there instead.
    function say(e) {
      if ((dialog.open || docked) && e.message && ["notice", "purchase", "harvest", "tame"].includes(e.type)) {
        return toast(e.message, { tone: e.type === "notice" ? "normal" : "good" });
      }
      const show = (look, key) => { if (look) pill(look[0], look[1] || "", { tone: look[2] || "normal", cap: look[3] || "", key }); };
      switch (e.type) {
        case "notice": return show(refusal(e), "notice");
        case "escape": return show(getaway(e), "escape");
        case "damage": return;
        case "omen": return pill("eye", "", { tone: "danger", key: "omen" });
        case "boss": return pill("skull", "", { tone: "danger", key: "boss" });
        case "wreck": return pill("dive", "", { tone: "danger", key: "wreck" });
        case "adrift": return pill("compass", "", { tone: "good", key: "adrift" });
        case "discovery": return /journal/i.test(e.message || "") ? pill("book", "+1", { tone: "good", key: "journal" }) : pill("eye", "", { tone: "good", key: "rare" });
        case "harvest": return gainPill("hammer", e.message || e.crowns || e.gained ? e : { crowns: catalog().species[e.species]?.salvage }, "harvest");
        case "purchase": return pill("tick", "", { tone: "good", key: "purchase" });
        case "tame": return pill("heart", "", { tone: "good", key: "heart" });
        case "sunk": return gainPill("cannon", e, "sunk");
        case "slain": return gainPill("skull", e, "slain");
        case "treasure": return gainPill("chest", e, "treasure");
        case "pickup": return gainPill(["barrel", "bottle", "crate", "chest"].includes(e.kind) ? e.kind : "crate", e, "pickup:" + (e.kind || ""));
        default: return undefined;
      }
    }

    // Something rare has surfaced: an eye opens at the edge of the screen on the side it is on. (+x is right, +y is down.)
    function spot(e) {
      const boat = getWorld().state.boat, node = el("hud-spot");
      const dx = e.x - boat.x, dy = e.y - boat.y;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      const far = Math.hypot(dx, dy) || 1;
      node.style.left = (50 + dx / far * 44).toFixed(1) + "%";
      node.style.top = (50 + dy / far * 38).toFixed(1) + "%";
      node.dataset.tone = e.legend ? "legend" : "rare";
      node.classList.remove("hud-spot-on");
      void node.offsetWidth;
      node.classList.add("hud-spot-on");
      spotEnds = uiTime + 1.7;
    }

    // The card at the side of the screen: what came up and what it gave. The middle is left clear for the Lamplighter
    // holding up the catch. Cards that arrive together take turns.
    function present(card) {
      result.innerHTML = card.html;
      result.dataset.tone = card.tone;
      result.dataset.payout = card.payout ? "yes" : "no";
      result.hidden = false;
      result.style.animation = "none";
      void result.offsetWidth;
      result.style.animation = "";
      resultEnds = uiTime + card.seconds;
    }
    function showResult(html, tone, seconds, payout = false) {
      const card = { html, tone, seconds, payout };
      if (resultEnds < 0) return present(card);
      if (results.length >= 4) results.shift();
      results.push(card);
      if (result.dataset.payout !== "yes") resultEnds = Math.min(resultEnds, uiTime + 1.1);
    }
    const resultInfo = (eyebrow, title, rest = "") => '<div class="hud-result-info">' + (eyebrow ? '<div class="hud-eyebrow">' + eyebrow + '</div>' : '') + '<strong>' + attr(title) + '</strong>' + rest + '</div>';

    function celebrate(e) {
      const fish = catalog().species[e.species];
      if (!fish) return;
      // A mutant (`strain`) is stamped with the twisted strand and the strain's name, if it has one.
      const strain = e.strain ? fieldName(e.strain === true ? "" : e.strain, "") : null;
      const level = Number(e.level) > 0 ? Math.round(e.level) : 0;
      const tags = (level ? '<span class="hud-result-tag hud-result-lv">Lv ' + level + '</span>' : '') + (e.first ? '<span class="hud-result-tag">New</span>' : '') +
        (e.shiny ? '<span class="hud-result-tag hud-result-shiny">Shiny</span>' : '') +
        (strain !== null ? '<span class="hud-result-tag hud-result-mutant" title="Mutant">' + icons("mutant") + attr(typeof strain === "string" ? strain : "") + '</span>' : '');
      // A trophy kept for the forge rides on the same card, as a chip beside what it gave.
      const trophy = trophyGain(e);
      const special = e.first || e.shiny || strain !== null || Boolean(trophy);
      showResult('<div class="hud-result-art' + (e.shiny ? ' hud-result-glow' : '') + (strain !== null ? ' hud-result-warp' : '') + '">' + living(e.species) + (tags ? '<div class="hud-result-tags">' + tags + '</div>' : '') + '</div>' +
        resultInfo(attr(fish.rarity) + ' · ×' + (e.total || 1), e.name || fish.name, gains(e.gained, { xp: e.xp || 0, crowns:e.crowns || 0 }).replace(/<\/div>$/, trophy + '</div>')),
        special ? "first" : "catch", special ? 4.6 : 2.8);
    }

    // A creature has joined the befriended: its picture, a heart, and the skill it brings.
    function befriended(e) {
      const fish = catalog().species[e.species];
      if (!fish) return pill("heart", "", { tone: "good", key: "heart" });
      fresh.add("pal:" + e.species);
      el("hud-book-dot").hidden = false;
      const skill = skillOf(e.species);
      showResult('<div class="hud-result-art">' + living(e.species) + '<div class="hud-result-tags"><span class="hud-result-tag hud-result-heart">' + icons("heart") + '</span></div></div>' +
        resultInfo(icons("heart"), fish.name, skill ? '<div class="hud-chips">' + skillChip(skill) + '</div>' : ''), "first", 3.4);
    }

    // An egg lifted or hatched gets a card of its own, in the colour of its tier.
    function eggNews(e) {
      if (e.stage === "full") return say(e);
      if (e.stage !== "found" && e.stage !== "hatch") return;
      const color = (globalThis.HushWorld?.eggTiers || [])[e.tier]?.color || "#d9e2d2";
      const shell = '<i style="display:block;width:46px;height:60px;border-radius:50% 50% 50% 50%/62% 62% 38% 38%;background:' + color + ';box-shadow:0 0 22px ' + color + ',inset -8px -10px 14px rgba(0,0,0,.28)"></i>';
      const art = e.stage === "hatch" && e.species && catalog().species[e.species] ? living(e.species) : shell;
      const hours = e.minutes >= 60 ? e.minutes / 60 + " h" : e.minutes + " min";
      showResult('<div class="hud-result-art">' + art + '</div>' +
        resultInfo((e.tierName || "") + " egg", e.stage === "found" ? "Hatches in " + hours : e.name + " hatched", ""), "first", 4);
    }

    // Something came off the forge: its glyph and its name.
    function forged(e) {
      const item = forgeList().find((entry) => entry.id === e.id);
      if (!item) return pill("anvil", "", { tone: "good", key: "forge" });
      showResult('<div class="hud-result-find hud-rung-' + clamp(item.rung | 0, 1, 6) + '">' + forgeGlyph(item) + '</div>' + resultInfo(icons("anvil"), item.name || "Forged",
        '<div class="hud-chips">' + forgeStatChips(item) + '</div>'), "first", 4.2);
    }
    function forgeStatChips(item) {
      return Object.entries(item?.stats || {}).filter(([, value]) => value !== 0 && value !== false && value !== null && value !== undefined).map(([key, value]) =>
        '<span class="hud-chip hud-chip-stat" title="' + attr(key) + '">' + icons(forgeStat[key] || "spark") + '<b>' + attr(value === true ? "" : amount(key==="reel" ? value*.32 : value)) + '</b></span>').join("");
    }

    // ---- the bubble over the boat: what the Lamplighter makes of it, as a clear badge and a word or three

    // Which reaction an event calls for, and how much it matters (a higher rank is shown before a lower one waiting).
    function reactionFor(e) {
      const fish = catalog().species[e.species];
      switch (e.type) {
        case "spot": return [e.legend ? "legend" : "spot", 3];
        case "boss": return ["boss", 3];
        case "wreck": return ["wreck", 3];
        case "levelup": return ["levelup", 3];
        case "damage": return ["damage", 2];
        case "catch": return [e.trophy ? "trophy" : e.shiny ? "shiny" : e.first ? "first" : "catch", e.trophy || e.shiny || e.first ? 3 : 2];
        case "befriend": return ["befriend", 2];
        case "forge": return ["forge", 2];
        case "escape":
          if (e.reason === "wrecked") return null;
          if (e.reason === "break") return ["snapped", 2];
          if (e.reason === "outmatched") return [fish && (catalog().heavy?.(fish) ?? fish.harpoon) ? "heavy" : "strong", 2];
          if (e.reason === "early") return ["early", 1];
          if (e.reason === "missed") return /harpoon/i.test(e.message || "") ? null : ["late", 1];
          if (e.reason === "range") return ["far", 1];
          return ["escape", 1];
        case "notice": return (e.reason || e.why) === "heavy" || /too heavy/i.test(e.message || "") ? ["heavy", 1] : null;
        case "reel": return e.stage === "start" ? ["fight", 2] : null;
        case "pickup": return [["barrel", "bottle", "chest"].includes(e.kind) ? e.kind : "pickup", e.wreck ? 2 : 1];
        case "excavate": return [e.curio ? "curio" : "excavate", 2];
        case "sunk": case "slain": return e.trophy ? ["trophy", 3] : null;
        case "hunt": case "omen": case "discovery": case "treasure": case "quest": case "rod": return [e.type, e.type === "hunt" || e.type === "omen" ? 1 : 2];
        default: return null;
      }
    }
    // One bubble at a time: the rest wait their turn, the same thing twice is said once, and a long line is hurried.
    function bubble(e) {
      const found = reactionFor(e);
      if (!found || !REACTS[found[0]]) return;
      const [kind, rank] = found;
      if (reactNow?.kind === kind && uiTime < reactEnds - 0.6) { reactEnds = Math.max(reactEnds, uiTime + 1.4); return; }
      if (reacts.some((entry) => entry.kind === kind)) return;
      // A find says what was in it (the rules' short label), not only that something was found.
      reacts.push({ kind, rank, note: e && e.label && ['pickup', 'treasure', 'excavate', 'spoil'].includes(e.type) ? e.label : null });
      // The most pressing goes first; of the same weight, the oldest.
      reacts.sort((a, b) => b.rank - a.rank);
      if (reacts.length > 4) reacts.length = 4;
      if (!reactNow) nextBubble();
    }
    function nextBubble() {
      const node = el("hud-react");
      reactNow = reacts.shift() || null;
      if (!reactNow) { node.hidden = true; node.dataset.state = ""; reactEnds = -1; return; }
      const [icon, note, tone] = REACTS[reactNow.kind];
      el("hud-react-icon").setAttribute("href", "#h-icon-" + icon);
      el("hud-react-note").textContent = reactNow.note || "";
      node.setAttribute("aria-label",reactNow.note || note);
      node.dataset.tone = tone;
      node.dataset.kind = reactNow.kind;
      node.dataset.state = "in";
      node.hidden = false;
      node.style.animation = "none";
      void node.offsetWidth;
      node.style.animation = "";
      reactEnds = uiTime + (reacts.length > 1 ? 1.2 : 2.1);
    }
    function updateBubble() {
      if (!reactNow) return;
      const node = el("hud-react");
      // Nothing is said over the book or the yard; what was waiting is dropped.
      if (dialog.open || docked) { reacts.length = 0; reactNow = null; node.hidden = true; node.dataset.state = ""; reactEnds = -1; return; }
      if (uiTime >= reactEnds) nextBubble();
      else if (uiTime >= reactEnds - 0.32 && node.dataset.state !== "out") node.dataset.state = "out";
    }
    // Where the boat is on the screen, in pixels: the bubble sits over it. Without it the bubble keeps to the middle.
    function anchor(x, y) {
      const at = Number.isFinite(x) && Number.isFinite(y) ? Math.round(x) + "," + Math.round(y) : "";
      if (at === reactAt) return;
      reactAt = at;
      const node = el("hud-react");
      node.style.setProperty("--react-x", at ? Math.round(x) + "px" : "50%");
      node.style.setProperty("--react-y", at ? Math.round(y) + "px" : "50%");
    }

    // One card for the whole haul: the first kind pictured large, the others as small pictures with their counts.
    function haul(e) {
      const { species } = catalog();
      if (!e.count) return e.torn?.[0] ? pill("net", "too big", { tone: "danger", key: "net" }) : pill("net", "0", { key: "net" });
      const lead = e.caught[0];
      const total = {};
      for (const got of e.caught) for (const [id, n] of got.gained) total[id] = (total[id] || 0) + n;
      const others = e.caught.slice(1, 6).map((got) => '<span class="hud-thumb" title="' + attr(species[got.species]?.name || "") + '">' + picture(got.species) + '<b class="hud-badge">' + got.count + '</b></span>').join("");
      const isNew = e.caught.some((got) => got.first || got.shiny);
      const warped = e.caught.some((got) => got.strain);
      showResult('<div class="hud-result-art">' + living(lead.species) + (isNew || warped ? '<div class="hud-result-tags">' + (isNew ? '<span class="hud-result-tag">New</span>' : '') +
        (warped ? '<span class="hud-result-tag hud-result-mutant" title="Mutant">' + icons("mutant") + '</span>' : '') + '</div>' : '') + '</div>' +
        resultInfo(icons("net") + ' ×' + e.count, (species[lead.species]?.name || "") + (lead.count > 1 ? " ×" + lead.count : ""),
          (others ? '<div class="hud-thumbs">' + others + '</div>' : '') + gains(Object.entries(total), { xp: e.xp || 0 })), isNew ? "first" : "catch", isNew ? 4.4 : 3.2);
      if (e.torn?.length) pill("net", "too big", { tone: "danger", key: "net" });
    }

    // What the winch brought up.
    function unearth(e) {
      const { curios, digKinds } = catalog();
      const curio = curios?.[e.curio];
      showResult('<div class="hud-result-find">' + (curio ? use(curioIcon[e.curio] || "h-icon-urn") : icons("winch")) + '</div>' +
        resultInfo(attr(digKinds?.[e.kind]?.name || "From the sea floor"), curio ? curio.name : "Raised",
          (curio ? '<div class="hud-result-tags"><span class="hud-result-tag">Curio</span></div>' : '') + gains(e.gained, { xp: e.xp || 0, crowns: e.crowns || 0 })),
        curio ? "first" : "catch", curio ? 5.2 : 3.6);
    }

    function questCard(quest, done = Boolean(quest.done)) {
      const fish = quest.species && catalog().species[quest.species];
      const kind = { catch: "hook", variety: "fish", sell: "coin", haul: "harpoon", sink: "cannon", raise: "winch", net: "net" }[quest.kind] || "star";
      const title = catalog().taskName(quest);
      const hint = quest.kinds?.length ? "Counted · " + quest.kinds.map(id => catalog().species[id]?.name).join(", ") : catalog().tasks[quest.kind].hint;
      const need = Math.max(1, quest.need | 0), got = done ? need : clamp(quest.have | 0, 0, need);
      const reward = quest.reward || {};
      return '<article class="hud-quest' + (done ? ' hud-quest-done' : '') + '" title="' + attr(title) + '"><div class="hud-quest-art">' + (fish ? picture(quest.species, true) : icons(kind)) +
        (fish ? '<i class="hud-quest-kind">' + icons(kind) + '</i>' : '') + (done ? '<b class="hud-stamp">Done</b>' : '') + '</div>' +
        '<div class="hud-quest-name">' + attr(title) + '</div><div class="hud-task-hint">' + attr(hint) + '</div><div class="hud-quest-progress">'  + (need <= 10 ? pips(need, got) : meter(got / need)) + '<span>' + got + ' / ' + need + '</span></div>' +
        gains(reward.material ? [[reward.material, reward.amount || 0]] : [], { xp: reward.xp || 0, crowns: reward.crowns || 0 }) + '</article>';
    }

    // A new level: the number, and an icon for each thing it brought. What they do is shown where they are used.
    function levelCard(e) {
      const opened = Array.isArray(e.opened) ? e.opened : [];
      const tools = (e.net ? '<span class="hud-chip">' + icons("net") + '<b>Net</b></span>' : '') + (e.harpoon ? '<span class="hud-chip">' + icons("harpoon") + '<b>Harpoon</b></span>' : '') +
        (opened.length ? '<span class="hud-chip" title="' + attr(opened.join(", ")) + '">' + icons("anchor") + '<b>+' + opened.length + '</b></span>' : '') +
        // The next rung of the ladder, so there is always something in sight to level toward.
        (e.next ? '<span class="hud-chip" style="opacity:.8"><b>Next · Lv ' + attr(e.next.level) + ' · ' + attr(e.next.text) + '</b></span>' : '');
      showResult('<div class="hud-result-find hud-result-level"><b>' + attr(e.level ?? "") + '</b></div>' + resultInfo("Level up", "Level " + (e.level ?? ""),
        tools ? '<div class="hud-chips">' + tools + '</div>' : ''), "first", 4.2);
    }

    function gained(e) {
      const note = (pairs) => { for (const [id] of pairs || []) fresh.add("mat:" + id); };
      if (e.type === "catch") { note(e.gained); fresh.add("fish:" + e.species); }
      else if (e.type === "net") for (const got of e.caught || []) { note(got.gained); fresh.add("fish:" + got.species); }
      else if (e.type === "excavate") { note(e.gained); if (e.crowns) fresh.add("mat:crowns"); if (e.curio) fresh.add("curio:" + e.curio); }
      else if (e.type === "quest") { if (e.quest?.reward?.material) fresh.add("mat:" + e.quest.reward.material); fresh.add("mat:crowns"); }
      else return;
      el("hud-book-dot").hidden = fresh.size === 0;
    }

    // Seen by the renderer or heard only: no pill and no card. (A hunt still gets its bubble over the boat.)
    const silent = new Set(["cast", "bite", "tug", "passive", "dig", "harpoon", "hunt", "dock", "fire", "volley", "splash", "hit", "tool"]);

    function event(e) {
      if (!e) return;
      if (!["damage","reel","catch","quest","levelup","boss","omen","wreck"].includes(e.type)) bubble(e);
      if (silent.has(e.type)) return;
      gained(e);
      if (e.type === "forge") return forged(e);
      if (e.type === "damage") {
        // The hull bar jolts when the hull is hit.
        const gauge = el("hud-vitals");
        gauge.classList.remove("hud-hit");
        void gauge.offsetWidth;
        gauge.classList.add("hud-hit");
        // The impact glow comes from the direction of the blow, opposite the knockback.
        const edge=el("hull-impact"),a=e.impact?.angle;
        const force=clamp(e.amount / Math.max(1,getWorld().state.boat.maxHull)*2,0,1);
        edge.style.setProperty("--impact",.42+force*.55);
        edge.style.setProperty("--source",Number.isFinite(a)?(50-53*Math.cos(a))+"% "+(50-53*Math.sin(a))+"%":"50% 100%");
        edge.classList.remove("struck");void edge.offsetWidth;edge.classList.add("struck");
        return;
      }
      if (e.type === "reel") return reelEvent(e);
      if (e.type === "spot") return spot(e);
      if (e.type === "egg") return eggNews(e);
      if (e.type === "befriend") return befriended(e);
      if (e.type === "net") return haul(e);
      if (e.type === "excavate") return unearth(e);
      if (e.type === "levelup") return levelCard(e);
      if (e.type === "catch") return void setTimeout(() => celebrate(e), 1900);
      if (e.type === "quest" || e.type === "story" && e.stage === "done") {
        const title = e.quest ? catalog().taskName(e.quest) : e.title;
        const reward = e.quest?.reward || e.reward, paid = payment(reward);
        if (docked || dialog.open) toast(title + " complete · " + paid, { tone:"good" });
        showResult(resultInfo(e.quest ? "Task complete" : "Goal complete", title,
          '<div class="hud-chips" aria-label="'+attr(paid)+'">'+chip('crowns',reward.crowns,{sign:'+'})+chip('xp',reward.xp,{sign:'+'})+
          (reward.material?chip(reward.material,reward.amount,{sign:'+'}):'')+'</div>'), "first", 3.2, true);
        return;
      }
      if (e.type === "rod") {
        const rank = clamp(e.rank | 0, 1, 5);
        showResult('<div class="hud-result-find">' + icons("rod") + '</div>' + resultInfo("", e.name || catalog().gear.rod?.levels[rank - 1]?.name || "Rod",
          '<div class="hud-result-row">' + pips(5, rank - 1) + '<em>→</em>' + pips(5, rank, { tone: "new" }) + '</div>'), "first", 4.6);
        return;
      }
      say(e);
    }

    // ---- at sea

    // The prompt is a picture of what to do: an icon, sometimes a second one after a dash, and the key that does it.
    // The only word it ever carries is the name of a place to go in ("Dock").
    function showPrompt(icon = "", { copy = "", cls = "", key = "", more = "" } = {}) {
      const signature = icon + copy + cls + key + more;
      if (lastPrompt === signature) return;
      lastPrompt = signature;
      prompt.hidden = !icon;
      el("hud-prompt-text").textContent = copy;
      if (icon) el("hud-prompt-icon").setAttribute("href", "#h-icon-" + icon);
      const extra = el("hud-prompt-more");
      extra.hidden = !more;
      extra.innerHTML = more ? more.split(" ").map((id) => icons(id)).join("") : "";
      const cap = el("hud-prompt-key");
      cap.hidden = !key;
      cap.textContent = key;
      prompt.className = "hud-prompt" + (cls ? " " + cls : "");
    }

    // The first minutes: beside the tool, a small looping picture. Click the water; then wait, and click on the splash.
    function showHint(kind) {
      if (kind === lastHint) return;
      lastHint = kind;
      const hint = el("hud-hint");
      hint.hidden = !kind;
      hint.dataset.hint = kind;
      hint.innerHTML = kind === "cast" ? icons("click") + '<i></i>' + icons("wave") : kind ? icons("early") : "";
    }

    // The tool in hand, bottom left: a large disc, the other tools on either side, and under it what the
    // tool is loaded with (the bait and how many are left; the gun's tier and what it does).
    const toolNeeds = () => ({ rod: 1, net: catalog().NET_LEVEL ?? 3, harpoon: catalog().HARPOON_LEVEL ?? 5, gun: 1 });
    function toolsOpen(s) {
      const need = toolNeeds();
      return toolOrder.filter((id) => s.level >= need[id]);
    }
    function gunTier(s) {
      const list = catalog().weapon || [];
      const tier = clamp(s.gear?.cannon || 1, 1, Math.max(1, list.length));
      return { tier, stats: list[tier - 1] || {} };
    }
    function updateKit(s) {
      const open = toolsOpen(s), tool = toolLook[s.tool] ? s.tool : "rod";
      const at = Math.max(0, open.indexOf(tool));
      const signature = tool + "|" + open.join();
      if (signature !== kitSig) {
        const swapped = kitSig && kitSig.split("|")[0] !== tool;
        kitSig = signature;
        const kit = el("hud-kit");
        kit.dataset.tool = tool;
        el("hud-tool").title = toolLook[tool][1];
        el("hud-tool-icon").setAttribute("href", "#h-icon-" + toolLook[tool][0]);
        el("hud-kit-slot").textContent = String(toolOrder.indexOf(tool) + 1);
        for (const [side, step] of [["prev",-1],["next",1]]) {
          const icon = el("hud-kit-" + side + "-icon"), button = icon.closest("button");
          const id = open[(at + open.length + step) % open.length];
          button.hidden = open.length < (step < 0 ? 3 : 2);
          icon.setAttribute("href", "#h-icon-" + toolLook[id][0]);
          button.title = toolLook[id][1] + " (" + (toolOrder.indexOf(id) + 1) + ")";
          button.setAttribute("aria-label", button.title);
          button.onclick = () => onTool?.(id);
        }
        el("hud-kit-digits").textContent = open.length === toolOrder.length ? "1-3" : open.map((id) => toolOrder.indexOf(id) + 1).join(" ");
        if (swapped) {
          kit.classList.remove("hud-kit-swap");
          void kit.offsetWidth;
          kit.classList.add("hud-kit-swap");
        }
      }
      // The rim of the disc fills as the tool comes ready again.
      const ready = tool === "gun" ? s.reload ?? 1 : tool === "net" ? (s.net ? 0 : s.netReady ?? 1) : tool === "harpoon" ? s.harpoonReady ?? 1 : 1;
      const rim = clamp(Number(ready) || 0, 0, 1).toFixed(2);
      if (rim !== kitReady) { kitReady = rim; el("hud-tool").style.setProperty("--ready", rim); }
      let html = "", low = false;
      if (tool === "rod") {
        const id = Object.hasOwn(catalog().baits || {}, s.equippedBait) ? s.equippedBait : "none";
        const left = id === "none" ? null : s.bait?.[id] || 0;
        low = left === 0;
        html = baitIco(id) + (left === null ? '' : '<b>' + left + '</b>');
      } else if (tool === "gun") {
        const { tier, stats } = gunTier(s);
        html = icons("burst") + '<b>' + tier + '</b>' + (typeof s.ammo === "number" ? '<b>×' + Math.max(0, Math.floor(s.ammo)) + '</b>' : '') + (stats.auto ? icons("auto") : '') + (stats.pierce ? icons("pierce") : '');
        low = s.ammo === 0;
      } else html = icons(tool === "net" ? "ripple" : "fish");
      if (html + low !== kitItem) {
        kitItem = html + low;
        const item = el("hud-kit-item");
        item.innerHTML = html;
        item.dataset.low = String(low);
      }
      // The companion swimming with the boat: its picture, and the icon of the skill it lends.
      const pal = companionOf(s) || "";
      if (pal !== kitPal) {
        kitPal = pal;
        const slot = el("hud-kit-pal"), skill = skillOf(pal);
        slot.hidden = !pal;
        slot.innerHTML = pal ? '<span class="hud-kit-pal-art">' + picture(pal) + '</span>' + '<i class="hud-kit-pal-skill">' + skillArt(skill) + '</i>' : "";
        slot.title = pal ? (catalog().species[pal]?.name || "") + (skill?.name ? " · " + skill.name : "") : "";
      }
    }

    // A white or gold leap counts toward the catch.
    function updateReel(s) {
      const r=s.reel, box=el("hud-reel");
      box.hidden=!r;
      if(!r){reelWho="";return;}
      const key=r.id+":"+r.hits.join();
      if(key===reelWho)return;
      reelWho=key;
      const secured=r.clean>=r.need;
      box.setAttribute("aria-label",r.name+" · "+r.clean+" / "+r.need+(secured?" secured":""));
      box.innerHTML='<span class="breach-marks">'+
        Array.from({length:r.beats},(_,i)=>'<i class="'+(r.hits[i]||"")+'"></i>').join("")+'</span>'+
        (secured?icons("tick"):'<b>'+r.clean+' / '+r.need+'</b>')+(r.guard?icons("shield"):"");
    }
    function reelEvent(){ updateReel(getWorld().state); }

    // How dangerous these waters are, beside the player's own level: amber three levels over, red six over.
    function updateArea(w) {
      const s = w.state, far = Math.hypot(s.boat.x, s.boat.y);
      const level = Math.round(catalog().dangerAt(s.biome, far));
      const chip = el("hud-area");
      chip.hidden = !(level > 0);
      if (!(level > 0)) return;
      if (el("hud-area-level").textContent !== String(level)) el("hud-area-level").textContent = String(level);
      const water = catalog().isGround(s.biome, far) ? "Fishing grounds" : "Open water";
      chip.title = water + " · Lv " + level;
      const gap = level - s.level, tone = gap >= 6 ? "danger" : gap >= 3 ? "warn" : "calm";
      if (chip.dataset.tone !== tone || chip.dataset.water !== water) {
        chip.dataset.water = water;
        chip.dataset.tone = tone;
        el("hud-area-icon").setAttribute("href", "#h-icon-" + (tone === "danger" ? "skull" : tone === "warn" ? "alert" : water==="Fishing grounds" ? "fish" : "wave"));
      }
    }

    function updateBoss(s) {
      const boss = s.boss && (s.boss.stage ? s.boss : s.boss.active ? s.boss : null);
      bossBar.classList.toggle("hud-boss-on", Boolean(boss));
      bossBar.setAttribute("aria-hidden", String(!boss));
      if (!boss) { bossHealth = null; bossId = null; return; }
      const stalking = boss.stage === "stalk";
      const data = catalog().species[boss.species];
      const name = boss.name || data?.name || "";
      if (el("hud-boss-name").textContent !== name) el("hud-boss-name").textContent = name;
      const level = boss.level ?? data?.level;
      const badge = el("hud-boss-level");
      badge.hidden = !level;
      if (level && badge.textContent !== "Lv " + level) badge.textContent = "Lv " + level;
      if (bossBar.dataset.stage !== (stalking ? "stalk" : "fight")) {
        bossBar.dataset.stage = stalking ? "stalk" : "fight";
        el("hud-boss-icon").setAttribute("href", stalking ? "#h-icon-alert" : "#h-icon-skull");
      }
      el("hud-boss-meter").style.transform = "scaleX(" + clamp(boss.health / Math.max(1, boss.maxHealth), 0, 1) + ")";
      el("hud-boss-flee").hidden = !stalking;
      if (stalking) el("hud-boss-escape").style.transform = "scaleX(" + clamp(boss.escape ?? 1, 0, 1) + ")";
      // A hit: the bar flashes. A different boss, or the first frame of this one, is not a hit.
      if (bossId === boss.id && bossHealth !== null && boss.health < bossHealth - 1e-6) {
        bossBar.classList.remove("hud-boss-hit");
        void bossBar.offsetWidth;
        bossBar.classList.add("hud-boss-hit");
      }
      bossId = boss.id;
      bossHealth = boss.health;
    }

    function updateStatus(w) {
      const s = w.state;
      const b = s.boat;
      const hull = clamp(b.hull / Math.max(1, b.maxHull), 0, 1);
      const danger = hull>0 && hull<.4 && !s.sinking && !s.wrecked;
      const stress=el("hull-stress");
      stress.classList.toggle("critical",danger);
      if(danger) stress.style.setProperty("--stress",(.2+.6*(1-hull/.4)).toFixed(2));
      const hullLabel = Math.ceil(b.hull) + " / " + b.maxHull;
      if (el("hud-hull-count").textContent !== hullLabel) el("hud-hull-count").textContent = hullLabel;
      el("hud-hull-meter").style.transform = "scaleX(" + hull + ")";
      el("hud-vitals").classList.toggle("hud-hull-low", hull < 0.4);
      const { xpForLevel, MAX_LEVEL, NET_LEVEL } = catalog();
      const HARPOON_LEVEL = catalog().HARPOON_LEVEL ?? 5;
      const top = s.level >= MAX_LEVEL, floor = xpForLevel(s.level), next = xpForLevel(s.level + 1);
      if (el("hud-level").textContent !== String(s.level)) el("hud-level").textContent = s.level;
      el("hud-xp-meter").style.transform = "scaleX(" + (top ? 1 : clamp((s.xp - floor) / Math.max(1, next - floor), 0, 1)) + ")";
      const xpLabel = top ? "max" : Math.floor(s.xp - floor) + " / " + (next - floor) + " XP";
      const funds = String(s.credits);
      if (el("hud-funds").textContent !== funds) el("hud-funds").textContent = funds;
      if (el("hud-xp-count").textContent !== xpLabel) el("hud-xp-count").textContent = xpLabel;
      updateKit(s);
      if (uiTime >= areaAt) { areaAt = uiTime + 0.3; updateArea(w); }
      const tools = "1 Rod" + (s.level >= HARPOON_LEVEL ? " / 2 Harpoon" : "") + " / 3 Gun";
      if (lastTools !== tools) { lastTools = tools; el("hud-guide-tools").textContent = tools; }
      // The winch: a bar while something is under the hull, filling while E is held.
      const site = s.digging || s.digSite;
      el("hud-dig").hidden = !site;
      if (site) {
        el("hud-dig").classList.toggle("hud-dig-idle", !s.digging);
        const digName = catalog().digKinds?.[site.kind]?.name || "Something below";
        if (el("hud-dig-name").textContent !== digName) el("hud-dig-name").textContent = digName;
        el("hud-dig-meter").style.transform = "scaleX(" + clamp(site.progress, 0, 1) + ")";
        el("hud-dig-count").textContent = Math.round(site.progress * 100) + "%";
      }
      updateBoss(s);

      const threat = Boolean(s.boss?.active) || s.shots?.some((shot) => shot.enemy);
      const biting = s.line?.phase === "bite";
      if (s.reel || biting) showPrompt("");
      else if (s.sinking) showPrompt("dive", { cls: "hud-danger" });
      else if (s.boss?.stage === "stalk") showPrompt("alert", { cls: "hud-danger", more: "out" });
      else if (threat && s.tool === "gun") showPrompt("cannon", s.reload < 1 ? { cls: "hud-danger", more: "early" } : { cls: "hud-danger", key: "Click" });
      else if (threat) showPrompt("cannon", { cls: "hud-danger", key: "3" });
      else if (s.digging || (s.digSite && !s.line)) showPrompt("winch", { key: "Hold E" });
      else if (s.line) showPrompt("");
      else if (s.tool === "net" && (s.net || s.netReady < 1)) showPrompt("net", { more: "early" });
      else if (s.tool === "harpoon" && (s.harpoonReady ?? 1) < 1) showPrompt("harpoon", { more: "early" });
      else if (!docked && w.atPort()) showPrompt("anchor", { cls: "hud-dockable", key: "E", copy: "Dock" });
      else if (s.tool === "harpoon" && s.level < HARPOON_LEVEL + 2) showPrompt("harpoon", { more: "fish", key: "Click" });
      else if (s.tool === "net" && s.level < NET_LEVEL + 2) showPrompt("net", { more: "ripple", key: "Click" });
      else showPrompt("");
      // Until three catches are in the hold, the rod comes with its picture.
      const learning = (s.catches | 0) < 3 && s.tool === "rod" && !s.reel && !s.sinking && !threat && !s.digging && s.boss?.stage !== "stalk";
      showHint(!learning || biting ? "" : s.line ? "wait" : s.digSite || w.atPort() ? "" : "cast");
    }

    // ---- the field book

    function wallet(s) {
      return chip("crowns", s.credits, {label:true}) + Object.entries(s.materials).filter(([, count]) => count > 0).map(([id, count]) => chip(id, count)).join("");
    }

    // The chosen rod and the separate angler rank.
    function rodBlock(s) {
      const { gear, species } = catalog();
      const levels = gear.rod?.levels || [];
      const rank = clamp(rodRank(s), 1, Math.max(1, levels.length));
      const next = levels[rank];
      const holds = Object.entries(species).filter(([, item]) => item.requiredRod === rank && !item.hostile && !item.vessel && !item.boss).slice(0, 7)
        .map(([id]) => '<span class="hud-thumb" data-state="' + recordStatus(s, id) + '">' + picture(id, true) + '</span>').join("");
      return '<div class="hud-rod">' + icons("rod") + '<div><strong>' + attr(catalog().rodBook[s.worn.rod||"reed"].name)+" · Angler "+rank + '</strong>' +
        '<div class="hud-rod-rank">' + pips(Math.max(5, levels.length), rank) + (next ? '<span class="hud-rod-next">→ ' + lv(next.level, s.level < next.level) + '</span>' : '') + '</div>' +
        (holds ? '<div class="hud-thumbs">' + holds + '</div>' : '') + '</div></div>';
    }

    function baitTiles(s, add) {
      return Object.entries(catalog().baits).map(([id, item]) => add("bait:" + id, baitIco(id), { badge: id === "none" ? "" : s.bait[id] || 0, title: item.name,
        state: id !== "none" && !s.bait[id] ? "none" : "", mark: s.equippedBait === id ? icons("tick") : "" })).join("");
    }

    function bagView(w) {
      const s = w.state;
      const { species, materials } = catalog();
      const keys = [];
      const add = (key, picture, o) => { keys.push(key); return tile(key, picture, { ...o, fresh: fresh.has(key) }); };
      const held = Object.entries(s.inventory).filter(([id, amount]) => amount > 0 && species[id]);
      let html = '<div class="hud-task-summary"><b>Sell catches for crowns at Trade</b><div>Spend crowns on bait, repairs and upgrades. You keep the parts from every sale. Select a material below to see where to use it.</div></div>' +
        section("fish", "Catch", held.length ? held.map(([id, count]) => add("fish:" + id, picture(id, true), { badge: count, title: species[id].name })).join("") : '<i class="hud-none"></i>');
      html += section("bag", "Materials", add("mat:crowns", ico("crowns"), { badge: s.credits, title: "Crowns" }) +
        Object.keys(materials).map((id) => add("mat:" + id, ico(id), { badge: s.materials[id] || "", title: matName(id), state: s.materials[id] ? "" : "none" })).join(""));
      html += section("hook", "Bait", baitTiles(s, add)) + rodBlock(s);
      // Trophies: kept from the catches and wrecks that give them, and spent at the forge.
      const won = Object.entries(trophiesOf(s)).filter(([, count]) => count > 0);
      if (won.length) html += section("trophy", "Trophies", won.map(([id, count]) => add("trophy:" + id, trophyArt(id, true), { badge: count, title: trophyName(id), cls: "hud-tile-trophy" })).join(""));
      return { html, keys };
    }

    // The companion page, in the book and in the yard: every friend as a picture with its skill's icon and name under
    // it. A click sends that one out to swim with the boat (the ringed one); the bare tile calls it back.
    function palTiles(s, add) {
      const { species } = catalog();
      const friends = friendsOf(s), active = companionOf(s);
      return '<div class="hud-grid hud-pals">' + add("pal:", icons("close"), { title: "No companion", action: "companion", state: active ? "" : "current", cls: "hud-tile-pal hud-tile-nopal", mark: active ? "" : icons("tick") }) +
        friends.map((id) => {
          const skill = skillOf(id);
          return add("pal:" + id, picture(id, true) + '<i class="hud-pal-skill">' + skillArt(skill) + '</i>' + (skill?.name ? '<span class="hud-pal-name">' + attr(skill.name) + '</span>' : ''),
            { title: species[id].name + (skill?.name ? " · " + skill.name : ""), action: "companion", state: id === active ? "current" : "owned", cls: "hud-tile-pal", mark: id === active ? icons("heart") : "", fresh: fresh.has("pal:" + id) });
        }).join("") + '</div>' + (friends.length ? '' : '<p class="hud-note">Befriend a catch from the bag and it swims with you.</p>');
    }
    function palsView(w) {
      const s = w.state, keys = [];
      const html = palTiles(s, (key, picture, o) => { keys.push(key); return tile(key, picture, o); });
      return { html, keys, first: "pal:" + (companionOf(s) || "") };
    }

    // The forge: four ladders side by side, the first rung at the bottom. A rung is worn, owned, ready to build, or not yet.
    function forgeView(w, add) {
      const s = w.state, list = forgeList(), states = forgeStates(s);
      if (!list.length) return empty("anvil");
      return '<div class="hud-forge">' + forgeSlots.map(([slot, icon, name]) => {
        const rungs = list.filter((item) => item.slot === slot).sort((a, b) => (a.rung || 0) - (b.rung || 0));
        return '<div class="hud-ladder" data-slot="' + slot + '" role="group" aria-label="' + name + '"><h3 title="' + name + '">' + icons(icon) + '</h3><div class="hud-rungs">' + rungs.map((item) => {
          const st = states[item.id] || {}, locked = s.level < (item.level || 1);
          const state = st.worn ? "current" : st.owned ? "owned" : st.can ? "next" : locked ? "locked" : "later";
          return add("forge:" + item.id, forgeGlyph(item) + '<span class="hud-tile-rank">' + (item.rung || "") + '</span>', { state, title: item.name, cls: "hud-tile-forge hud-rung-" + clamp(item.rung | 0, 1, 6),
            mark: st.worn ? icons("tick") : st.owned ? "" : st.can ? icons("hammer") : icons("lock"), badge: st.owned || !locked ? "" : "Lv " + item.level });
        }).join("") + '</div></div>';
      }).join("") + '</div>';
    }

    function journalView(w) {
      const s = w.state;
      const { species, biomes } = catalog();
      const keys = [];
      const records = Object.entries(species).filter(([, item]) => !item.hostile && !item.vessel);
      const identified = records.filter(([id]) => s.known[id]).length;
      const waters = ["all", ...Object.keys(chart).filter((id) => biomes[id])];
      let html = '<div class="hud-journal-top"><div class="hud-progress" title="Identified">' + icons("compass") + '<span><b>' + identified + '</b> / ' + records.length + '</span>' +
        meter(identified / Math.max(1, records.length)) + '</div><div class="hud-waters" role="group" aria-label="Filter by water">' + waters.map((id) =>
          '<button type="button" class="hud-water-pick" data-hud-action="journalWater" data-hud-id="' + id + '" aria-pressed="' + (id === journalWater) + '" title="' +
          attr(id === "all" ? "All waters" : fieldName(biomes[id], id)) + '" aria-label="' + attr(id === "all" ? "All waters" : fieldName(biomes[id], id)) + '">' +
          (id === "all" ? icons("wave") : waterChip(id)) + '</button>').join("") + '</div></div>';
      const shown = records.filter(([, item]) => journalWater === "all" || item.water?.includes(journalWater));
      html += '<div class="hud-grid hud-grid-wide">' + shown.map(([id, item]) => {
        const status = recordStatus(s, id);
        keys.push("sp:" + id);
        return tile("sp:" + id, picture(id, true) + (status === "known" ? '' : '<span class="hud-q">?</span>'),
          { state: status, badge: s.caught?.[id] || "", title: status === "known" ? item.name : status === "seen" ? "Unidentified" : "Undiscovered", cls: "hud-tile-creature" });
      }).join("") + '</div>';
      return { html, keys };
    }

    function payment(r) {
      return "+" + r.crowns + " crowns · +" + r.xp + " XP" + (r.material ? " · +" + r.amount + " " + matName(r.material).toLowerCase() : "");
    }
    function questsView(w) {
      const s=w.state, goal=s.story.now, next=catalog().nextRung(s.level);
      let html='<div class="hud-task-summary">';
      if (goal) html += '<b>' + attr(goal.title) + ' · ' + attr(goal.text) + '　' + goal.have + ' / ' + goal.need + '</b><div>' + attr(goal.hint) +
        '　+' + goal.pay.credits + ' crowns · +' + goal.pay.xp + ' XP · +' + goal.pay.scale + ' scales</div>';
      html += '<div>Each level adds casting reach. Higher angler ranks make difficult fish easier to hold.</div>';
      if (next) html += '<div>Next at level ' + next.level + ' · ' + attr(next.text) + '</div>';
      html += '</div><div class="hud-quests">' + s.quests.map(q => questCard(q)).join("") + '</div>';
      if (s.receipts.length) html += '<div class="hud-task-summary"><b>Collected automatically</b>' +
        s.receipts.map(r => '<div>✓ ' + attr(r.title) + '　' + attr(payment(r.reward)) + '</div>').join("") + '</div>';
      return { html, keys: [], plain: true };
    }

    function curiosView(w) {
      const { curios } = catalog();
      const keys = [];
      const all = Object.keys(curios || {});
      const kept = all.filter((id) => w.state.curios?.[id]).length;
      const html = '<div class="hud-journal-top"><div class="hud-progress" title="Raised from the sea floor">' + icons("winch") + '<span><b>' + kept + '</b> / ' + all.length + '</span>' + meter(kept / Math.max(1, all.length)) + '</div></div>' +
        '<div class="hud-grid">' + all.map((id) => {
          const owned = Boolean(w.state.curios?.[id]);
          keys.push("curio:" + id);
          return tile("curio:" + id, owned ? use(curioIcon[id] || "h-icon-urn") : '<span class="hud-q">?</span>', { state: owned ? "" : "unknown", title: owned ? curios[id].name : "Not found yet", fresh: fresh.has("curio:" + id) });
        }).join("") + '</div>';
      return { html, keys };
    }

    function segmented(entries, active, action, label) {
      return '<div class="hud-segment" role="group" aria-label="' + attr(label) + '">' + entries.map(([id, label]) =>
        '<button type="button" data-hud-action="' + action + '" data-hud-id="' + attr(id) +
        '" aria-pressed="' + (active === id) + '">' + attr(label) + '</button>'
      ).join("") + '</div>';
    }

    function optionsView() {
      let html = '<div class="hud-options">';
      if (typeof onTitle === "function") html += '<h2>Menu</h2><button type="button" class="hud-tab" data-hud-action="title">Title screen</button>';
      if (typeof onAudio === "function") html += '<h2>Sound</h2>' + segmented([["on", "On"], ["off", "Off"]], audioEnabled ? "on" : "off", "audio", "Sound");
      html += '<h2>Controls</h2><dl class="hud-guide">' + definition("WASD / arrows", "Sail (left and right arrows change how the gun fires while it is in hand). Steer against a harpooned animal. For a rod catch, click or press Space on the leap. On harder fish, wait for the gold ring through feints, dives and rushes") +
        definition("Click / Space", "Rod: cast, then click when the float goes under (it nets small shoals from level 3). Harpoon: throw, then tap on the beat. Gun: fire at the cursor") +
        definition("Scroll", "Zoom in or out") + definition("1 / 2 / 3", "Rod, harpoon (level 5), gun") + definition("Hold Q", "Items and bait wheel") + definition("Hold RMB", "Companion wheel") +
        definition("Hold E", "Raise what lies under the boat") + definition("E", "Dock at a mooring, a trader's landing or a trading ship") +
        definition("M", "Chart, waypoints and passage home") + definition("F", "Fire the gun whatever is in hand") + definition("Tab / I", "Field book") + definition("J", "Journal") +
        definition("Q / E", "Previous / next page in the book or the yard") + definition("H", "Show the controls") +
        definition("Esc", "Close, cast off, or give the line up") + '</dl>';
      if (typeof onNewVoyage === "function") {
        html += '<h2>Voyage</h2>';
        html += confirmingNew ? '<p>Start over in a newly generated sea? This replaces your local voyage.</p>' +
          button("Start over", "newVoyage", "confirmed", { primary: true }) + ' ' + button("Keep sailing", "newVoyage", "cancel") :
          button("New voyage", "newVoyage", "");
      }
      return { html: html + '</div>', keys: [], plain: true };
    }

    // ---- detail cards: the only place names and sentences are written

    const card = (picture, tone, eyebrow, name, body, actions = "", note = "", cls = "") =>
      '<div class="hud-card"><div class="hud-card-art' + (cls ? ' ' + cls : '') + '"' + (tone ? ' style="--tone:' + tone + '"' : '') + '>' + picture + '</div>' +
      (eyebrow ? '<div class="hud-eyebrow">' + eyebrow + '</div>' : '') + '<h3>' + attr(name) + '</h3>' + body +
      (actions ? '<div class="hud-card-actions">' + actions + '</div>' : '') + (note ? '<p class="hud-note">' + attr(note) + '</p>' : '') + '</div>';

    // The monster card: the picture, then rows of icons. The sentence comes last and small.
    function monsterCard(id, w) {
      const s = w.state;
      const { species, baits, biomes } = catalog();
      const item = species[id];
      if (!item) return "";
      const status = recordStatus(s, id);
      const tone = (chart[item.water?.[0]] || chart.shelf).fill;
      const waters = fact("drop", "Lives in " + (item.water || []).map((water) => fieldName(biomes[water], water)).join(", "), (item.water || []).map(waterChip).join(""));
      if (status !== "known") {
        return card(picture(id) + '<span class="hud-q">?</span>', tone, "", status === "seen" ? "Unidentified" : "???", waters, "",
          status === "seen" ? "Catch it, or sail close with the Field Lens, to identify it." : "", status === "seen" ? "hud-art-dim" : "hud-art-shadow");
      }
      const rank = rodRank(s);
      const stars = clamp((item.requiredRod || 1) + (item.rare ? 1 : 0) + (item.boss || item.legend ? 1 : 0), 1, 5);
      const widest = Math.max(BOAT_LENGTH, item.size || 1);
      const size = '<div class="hud-size"><span>' + icons("hull") + '<i style="width:' + Math.max(3, Math.round(BOAT_LENGTH / widest * 100)) + '%"></i></span><span>' + icons("fish") +
        '<i class="hud-size-it" style="width:' + Math.max(3, Math.round((item.size || 1) / widest * 100)) + '%"></i></span></div>';
      const body = waters +
        fact("hook", "Bait: " + fieldName(baits[item.bait], "none"), baitIco(item.bait)) +
        ((catalog().heavy?.(item) ?? item.harpoon) ? fact("harpoon", "Too heavy for a line: needs the harpoon", icons("harpoon", "hud-needs")) : item.requiredRod <= 5 ? fact("rod", "Recommended angler strength " + item.requiredRod,
          pips(5, item.requiredRod, { have: rank, tone: rank >= item.requiredRod ? "ok" : "short" })) : '') +
        fact("ruler", "Size against your boat", size) +
        fact("star", "Difficulty" + (item.fierce ? " · strikes the hull when it breaks free" : ""), '<span class="hud-stars">' + Array.from({ length: 5 }, (_, i) => icons("star", i < stars ? "on" : "")).join("") + '</span>' +
          (item.fierce ? icons("skull", "hud-fierce") : '')) +
        (item.material ? fact("bag", "Gives " + item.amount + " " + matName(item.material) + (item.value ? " · sells for " + item.value : ""),
          '<div class="hud-chips">' + chip(item.material, item.amount, { sign: "×" }) + (item.value ? chip("crowns", item.value) : '') + '</div>') : '') +
        (canBefriend(id) ? fact("heart", isFriend(s, id) ? "Befriended" : "Can be befriended", icons("heart", isFriend(s, id) ? "hud-needs" : "") + (skillOf(id) ? skillChip(skillOf(id)) : '')) : '') +
        (trophiesOf(s)[id] ? fact("trophy", "Trophies kept", '<b class="hud-count">×' + trophiesOf(s)[id] + '</b>') : '') +
        fact("tick", "Times caught", '<b class="hud-count">×' + (s.caught?.[id] || 0) + '</b>');
      return card(picture(id), tone, attr(item.rarity), item.name, body, "", item.description, "hud-bob");
    }

    function detailFor(key, w) {
      const s = w.state;
      const { species, materials, baits, boats, gear, weapon, curios } = catalog();
      const [kind, id, index] = String(key || "").split(":");
      if (kind === "sp") return monsterCard(id, w);
      if (kind === "fish" || kind === "sell") {
        const item = species[id], count = s.inventory[id] || 0;
        if (!item) return "";
        const tone = (chart[item.water?.[0]] || chart.shelf).fill;
        if (kind === "sell") {
          return card(picture(id), tone, attr(item.rarity) + ' · ×' + count, item.name, '<div class="hud-chips">' + chip("crowns", item.value, { sign: "+" }) + '</div>',
            button("Sell", "sell", id, { primary: true, disabled: !count }) + (count > 1 ? button("Sell all ×" + count, "sellAll", id) : ''), "", "hud-bob");
        }
        return card(picture(id), tone, attr(item.rarity) + ' · ×' + count, item.name,
          fact("hammer", "Scrap for crowns", '<div class="hud-chips">' + chip("crowns", item.salvage, { sign: "+" }) + '</div>') +
          fact("anchor", "Sells for more at a port", '<div class="hud-chips">' + chip("crowns", item.value, { sign: "+" }) + '</div>'),
          button("Scrap", "harvest", id, { disabled: !count || !item.material }) + (canBefriend(id) && !isFriend(s, id) ? button("Befriend", "befriend", id, { primary: true, disabled: !count, icon: "heart" }) : ''),
          canBefriend(id) && !isFriend(s, id) ? "Befriend it and it can swim with the boat and lend its skill." : "", "hud-bob");
      }
      if (kind === "mat") {
        const crowns = id === "crowns";
        return card(ico(id), "", "×" + have(s, id), matName(id), "", "", crowns ? "Earn crowns from sales, finds and tasks. At a port, buy bait at Trade, repair your hull or build gear with crowns and materials." : materials[id]?.description || "", "hud-art-icon");
      }
      if (kind === "bait") {
        const item = baits[id];
        if (!item) return "";
        const selected = s.equippedBait === id, bare = id === "none";
        return card(baitIco(id), "", bare ? "" : "×" + (s.bait[id] || 0), item.name, docked && !bare ? '<div class="hud-chips">' + chip("crowns", item.price, { short: s.credits < item.price, have: s.credits }) + '</div>' : "",
          button(selected ? "On the hook" : "Use", "selectBait", id, { disabled: selected || (!bare && !s.bait[id]) }) +
          (docked && !bare ? button("Buy", "buyBait", id, { primary: true, disabled: s.credits < item.price }) : ''), item.description, "hud-art-icon");
      }
      if (kind === "item") {
        const it = itemList().find((entry) => entry.id === id);
        if (!it) return "";
        const count = s.items?.[id] || 0, locked = s.level < (it.level || 1), full = count >= (it.max || 1);
        const short = Object.entries(it.recipe || {}).some(([m, n]) => have(s, m) < n);
        const quick = Array.isArray(s.quick) ? s.quick : [], at = quick.indexOf(id), free = quick.indexOf(null);
        return card(itemArt(it), "", "×" + count + " / " + it.max, it.name,
          it.recipe ? '<div class="hud-chips">' + (locked ? lv(it.level, true) : '') + Object.entries(it.recipe).map(([m, n]) => chip(m, n, { short: have(s, m) < n, have: have(s, m) })).join("") + '</div>' : "",
          (docked && id === "kit" ? button(full ? "Full" : "Buy · 90 crowns", "buyItem", id, { primary: true, disabled: full || s.credits < 90 }) : "") +
          (docked && it.recipe ? button(full ? "Full" : "Brew", "brew", id, { primary: true, disabled: locked || full || short }) : "") +
          (at >= 0 ? button("On the wheel", "quick", at + "=", {}) : free >= 0 ? button("Add to wheel", "quick", free + "=" + id) : ""),
          (it.text || "") + " Q opens the item wheel at sea.", "hud-art-icon");
      }
      if (kind === "arm") {
        const W = globalThis.HushWorld, a = W.arms.find((entry) => entry.id === id);
        if (!a) return "";
        const owned = (s.arms || []).includes(id), current = s.armId === id, animal = species[a.from];
        const locked = s.level < a.level, parent = a.parent && !(s.arms || []).includes(a.parent) ? W.arms.find((e) => e.id === a.parent) : null;
        const caught = s.caught?.[a.from] > 0, short = Object.entries(a.cost).some(([m, n]) => have(s, m) < n);
        const needs = owned ? "" : '<div class="hud-chips">' + (locked ? lv(a.level, true) : "") + Object.entries(a.cost).map(([m, n]) => chip(m === "credits" ? "crowns" : m, n, { short: have(s, m === "credits" ? "crowns" : m) < n, have: have(s, m === "credits" ? "crowns" : m) })).join("") + '</div>' +
          '<p class="hud-arm-need">' + attr((caught ? "✓ " : "Hunt: ") + (animal ? animal.name : a.from)) + (parent ? " · first build the " + attr(parent.name) : "") + '</p>';
        const text = { blaster: "Heavy kick, wide burst.", launcher: "Slow, arcing, the biggest blast.", bow: "Quick and far.", knuckle: "Fast blows, up close.", rifle: "Very long, goes through what it hits." }[a.cls];
        const how = W.armClasses[a.cls]?.how;
        return card(armArt(a), "", "", a.name, needs,
          owned ? button(current ? "In hand" : "Take in hand", "arm", id, { primary: !current, disabled: current }) :
            docked ? button("Build", "forgeArm", id, { primary: true, disabled: locked || short || !caught || Boolean(parent) }) : "",
          (how || text) + (a.element ? " " + a.element[0].toUpperCase() + a.element.slice(1) + " element: great beasts weak to it take much more." : "") + " Press 3 to equip the gun.", "hud-art-icon");
      }
      if (kind === "pal" && id) {
        const item = species[id];
        if (!item) return "";
        const along = companionOf(s) === id, skill = skillOf(id);
        const body = skill ? '<div class="hud-skill">' + skillArt(skill) + '<div><strong>' + attr(skill.name || "") + '</strong>' +
          (skill.value !== undefined && skill.value !== null && skill.value !== "" ? '<b class="hud-count">' + attr(amount(skill.value)) + '</b>' : '') +
          (skill.text ? '<p>' + attr(skill.text) + '</p>' : '') + '</div></div>' : '';
        return card(picture(id), (chart[item.water?.[0]] || chart.shelf).fill, along ? icons("heart") + "With you" : "", item.name, body,
          along ? button("Call back", "companion", "pal:", { icon: "close" }) : button("Swim with me", "companion", "pal:" + id, { primary: true, icon: "heart" }), "", "hud-bob");
      }
      if (kind === "pal") {
        return card(icons("heart"), "", "", "No companion", "", "", friendsOf(s).length ? "The boat sails alone. Pick a friend and it lends its skill." : "Befriend a catch from the bag and it swims with you.", "hud-art-icon");
      }
      if (kind === "trophy") {
        const count = trophiesOf(s)[id] || 0;
        // The rungs that ask for it, as their glyphs: what it is kept for.
        const wanted = forgeList().filter((item) => forgeNeeds(item).trophies[id] > 0);
        const body = wanted.length ? fact("anvil", "Asked for at the forge", wanted.slice(0, 8).map((item) =>
          '<span class="hud-thumb hud-rung-' + clamp(item.rung | 0, 1, 6) + '" data-state="' + (forgedHas(s, item.id) ? "owned" : "") + '" title="' + attr(item.name) + '">' + forgeGlyph(item) + '<b class="hud-badge">' + forgeNeeds(item).trophies[id] + '</b></span>').join("")) : "";
        return card(trophyArt(id), "", "×" + count, trophyName(id), body, "", "A trophy. The forge at a mooring turns these into gear.", artOf(id) ? "hud-bob" : "hud-art-icon");
      }
      if (kind === "forge") {
        const item = forgeList().find((entry) => entry.id === id);
        if (!item) return "";
        const st = forgeStates(s)[id] || {}, needs = forgeNeeds(item), have = trophiesOf(s), locked = s.level < (item.level || 1);
        const stats = forgeStatChips(item);
        // What it is built on: the rung below (its glyph), or the animal it comes from.
        const base = item.from ? forgeList().find((entry) => entry.id === item.from) : null;
        const source = base ? '<span class="hud-thumb hud-rung-' + clamp(base.rung | 0, 1, 6) + '" data-state="' + (forgedHas(s, base.id) ? "owned" : "none") + '" title="' + attr(base.name || "") + '">' + forgeGlyph(base) +
            (forgedHas(s, base.id) ? '<i class="hud-mark">' + icons("tick") + '</i>' : '') + '</span>'
          : item.from && (catalog().species[item.from] || trophyLook[item.from]) ? '<span class="hud-thumb" title="' + attr(trophyName(item.from)) + '">' + trophyArt(item.from, true) + '</span>' : "";
        const body = (stats ? '<div class="hud-chips hud-forge-stats">' + stats + '</div>' : '') + (source ? fact(base ? "up" : "skull", base ? "Built on " + (base.name || "the rung below") : "Made from " + trophyName(item.from), source) : '') +
          (st.owned ? '' : costs({ credits: needs.crowns, ...needs.materials }, s, item.level) +
            (Object.keys(needs.trophies).length ? '<div class="hud-chips hud-forge-needs">' + Object.entries(needs.trophies).filter(([, n]) => n > 0).map(([trophy, n]) =>
              trophyChip(trophy, (have[trophy] || 0) + " / " + n, (have[trophy] || 0) < n)).join("") + '</div>' : ''));
        const control = st.owned ? (st.worn ? button("Take off", "wear", item.slot + "=", { icon: "close" }) : button("Wear", "wear", id, { primary: true, icon: "tick" }))
          : button("Build", "forge", id, { primary: Boolean(st.can), disabled: !st.can, icon: locked ? "lock" : "hammer" });
        return card(forgeGlyph(item), "", (st.worn ? icons("tick") + "Worn · " : st.owned ? "Owned · " : "") + (item.rung || 1) + " / 6", item.name || id, body,
          control.replace('class="hud-action', 'class="hud-action hud-big'), catalog().rodBook[item.id]?.text || item.text || "", "hud-art-icon hud-rung-" + clamp(item.rung | 0, 1, 6));
      }
      if (kind === "curio") {
        const item = curios?.[id], owned = Boolean(s.curios?.[id]);
        if (!item) return "";
        return card(owned ? use(curioIcon[id] || "h-icon-urn") : '<span class="hud-q">?</span>', "", owned ? "Curio" : "", owned ? item.name : "???", "", "",
          owned ? item.description : "Bubbles on the surface mark what lies below. Stop over them and hold E.", "hud-art-icon");
      }
      if (kind === "boat") {
        const boat = boats.byId[id];
        if (!boat) return "";
        const owned = Boolean(s.boats[id]), current = s.boatId === id, locked = s.level < boat.level;
        const now = shipStats(s), next = shipStats(s, { boatId: id }), max = statCeiling();
        const body = statDefs.map(([stat, icon, name]) => delta(icon, name, now[stat], next[stat], max[stat], statText[stat])).join("") +
          (boat.quiet ? fact("fish", "Quiet: wary creatures let it come closer", pips(5, Math.round(boat.quiet * 5))) : '') + (owned ? '' : boat.spoil ? fact("anchor", "Not built: it is won", "") : costs(boat.cost, s, boat.level));
        const control = current ? button("Sailing", "useBoat", id, { disabled: true })
          : owned ? button("Launch", "useBoat", id, { primary: true })
          : boat.spoil ? button("Take it from " + ((globalThis.HushWorld.species[boat.from] || {}).name || "its keeper"), "buyBoat", id, { disabled: true })
          : button("Build", "buyBoat", id, { primary: !locked, disabled: locked || !affordability(boat.cost, s) });
        return card(boatArt(boat), "", boat.spoil ? "" : lv(boat.level, locked), boat.name, body, control, boat.blurb + (boat.look.mount?" Quiet swim up to 95 speed.":boat.id==="dory"?" Slow below 30 for a wider net.":boat.id==="cutter"?" Cruise 25% faster in kelp and reef.":"") + (catalog().sets.some(x=>x.boat===boat.id)?" Matching set in Rod & tackle.":""), "hud-art-boat");
      }
      if (kind === "gear") {
        const kit = gear[id], n = Number(index), level = kit?.levels[n];
        if (!level) return "";
        const rank = s.gear[id] || 0, owned = n < rank, isNext = n === rank, locked = s.level < (level.level || 1);
        let body = "";
        if (id === "cannon") {
          const to = weapon[n] || weapon.at(-1), from = owned ? to : weapon[clamp(rank - 1, 0, weapon.length - 1)] || to;
          const most = (stat) => Math.max(...weapon.map((gun) => gun[stat]));
          body = delta("burst", "Damage", from.damage, to.damage, most("damage")) + delta("range", "Range", from.range, to.range, most("range")) +
            delta("clock", "Shots a second", round(1 / from.reload), round(1 / to.reload), 1 / Math.min(...weapon.map((gun) => gun.reload))) +
            delta("spark", "Blast", from.blast, to.blast, most("blast")) +
            (to.auto || to.pierce ? '<div class="hud-chips">' + (to.auto ? '<span class="hud-chip" title="Fires by itself">' + icons("auto") + '<b>Auto</b></span>' : '') +
              (to.pierce ? '<span class="hud-chip" title="Goes through one hull into the next">' + icons("pierce") + '<b>Pierce</b></span>' : '') + '</div>' : '');
        } else if (!owned) {
          const now = shipStats(s), next = shipStats(s, { gear: { [id]: n + 1 } }), max = statCeiling();
          body = statDefs.filter(([stat]) => now[stat] !== next[stat]).map(([stat, icon, name]) => delta(icon, name, now[stat], next[stat], max[stat], statText[stat])).join("");
        }
        if (!owned) body += costs(level.cost, s, level.level);
        const control = owned ? button("Fitted", "buyGear", id, { disabled: true })
          : button("Fit", "buyGear", id, { primary: isNext && !locked, disabled: !isNext || locked || !affordability(level.cost, s) });
        return card(gearArt(id, n), "", (n + 1) + " / " + kit.levels.length, level.name, body, control,
          id === "cannon" || id === "sounder" ? level.description : "", id === "cannon" || id === "sail" || id === "keel" ? "hud-art-gear" : "hud-art-icon");
      }
      if (kind === "deco") {
        const deco = boats.decos[id];
        if (!deco) return "";
        const owned = Boolean(s.decos[id]);
        return card(use(decoIcon[id] || "h-icon-flag"), "", owned ? (s.wearing[id] ? "Worn" : "Owned") : "", deco.name, owned ? "" : costs(deco.cost, s),
          owned ? button(s.wearing[id] ? "Take off" : "Put on", "wearDeco", id, { primary: !s.wearing[id] }) : button("Craft", "buyDeco", id, { primary: true, disabled: !affordability(deco.cost, s) }),
          deco.blurb, "hud-art-icon");
      }
      return "";
    }

    function bookSignature(w) {
      const s = w.state;
      if (book.tab === "bag") return JSON.stringify([s.inventory, s.materials, s.credits, s.tamed, s.friends, s.trophies, s.bait, s.equippedBait, s.gear?.rod, s.level, docked]);
      if (book.tab === "pals") return JSON.stringify([s.friends, s.tamed, s.companion, s.fleet]);
      if (book.tab === "journal") return JSON.stringify([s.known, s.seen, s.caught, journalWater, s.gear?.rod]);
      if (book.tab === "quests") return JSON.stringify([s.quests,s.story.now,s.receipts,s.level]);
      if (book.tab === "curios") return JSON.stringify(s.curios || null);
      return "";
    }

    const bookViews = { bag: bagView, pals: palsView, journal: journalView, quests: questsView, curios: curiosView, options: optionsView };

    function renderBook(keepScroll = true) {
      const w = getWorld();
      const main = el("hud-book-main"), detail = el("hud-book-detail");
      const scroll = keepScroll ? main.scrollTop : 0;
      const view = bookViews[book.tab](w);
      if (!view.keys.includes(book.pick[book.tab])) book.pick[book.tab] = (view.keys.includes(view.first) ? view.first : view.keys[0]) ?? null;
      el("hud-book-tabs").innerHTML = bookTabs.map(([id, icon, name]) => '<button type="button" class="hud-tab" data-hud-action="bookTab" data-hud-id="' + id + '" aria-pressed="' + (id === book.tab) +
        '" title="' + name + '" aria-label="' + name + '">' + icons(icon) + '</button>').join("");
      el("hud-dialog-title").textContent = bookTabs.find(([id]) => id === book.tab)[2];
      el("hud-book-wallet").innerHTML = wallet(w.state);
      dialog.dataset.panel = book.tab;
      main.innerHTML = press(view.html, book.pick[book.tab]);
      detail.hidden = Boolean(view.plain);
      detail.innerHTML = view.plain ? "" : detailFor(book.pick[book.tab], w) || empty("compass");
      main.scrollTop = scroll;
      book.sig = bookSignature(w);
    }

    // ---- the yard

    // Gear is drawn, not symbolised: each gun shows its own barrel and the shot it throws; sails and keels grow with their level.
    const gunLooks = [["#4a4f54", "#3d4347", "#d5dbd6"], ["#b08a3a", "#e8c060", "#ffd98a"], ["#8a4a2a", "#ffb050", "#ff7a2a"], ["#7a2a1e", "#ff6a3a", "#d8301a"],
      ["#d8c070", "#fff6c0", "#ffe14a"], ["#3a8a6a", "#d8ffe6", "#3ae0a0"], ["#9ad0ee", "#e6fbff", "#6fc8ff"], ["#7a5ac8", "#ffffff", "#b47aff"]];
    function gearArt(id, n) {
      if (id === "cannon") {
        const [metal, head, tail] = gunLooks[clamp(n, 0, 7)], long = 46 + n * 4, bands = Math.min(5, 2 + Math.floor(n / 2)), uid = "g" + n;
        let g = '<defs><linearGradient id="' + uid + '" x1="0" x2="1"><stop offset="0" stop-color="' + tail + '" stop-opacity="0"/><stop offset="1" stop-color="' + tail + '"/></linearGradient></defs>';
        g += '<path d="M4 84q12-5 24 0t24 0 24 0 24 0 24 0 24 0 8 0" stroke="#bfe6dc" stroke-width="1.500" opacity=".4" fill="none"/>';
        g += '<path d="M14 80l8-18h34l8 18Z" fill="#7a5236" stroke="#3a2416" stroke-width="2"/><circle cx="24" cy="80" r="8" fill="#5b3a25" stroke="#2a1a10" stroke-width="2"/><circle cx="54" cy="80" r="8" fill="#5b3a25" stroke="#2a1a10" stroke-width="2"/>';
        g += '<g transform="rotate(-14 38 60)"><rect x="22" y="50" width="' + long + '" height="' + (15 + n * .8) + '" rx="6" fill="' + metal + '" stroke="#1a1410" stroke-width="2"/>';
        for (let k = 0; k < bands; k++) g += '<rect x="' + round(27 + k * (long - 12) / Math.max(1, bands - 1)) + '" y="48" width="3.500" height="' + (19 + n * .8) + '" rx="1.500" fill="' + (n > 3 ? head : "#d9b96a") + '" opacity=".9"/>';
        g += '<circle cx="22" cy="' + (57.5 + n * .4) + '" r="' + (6 + n * .3) + '" fill="' + metal + '" stroke="#1a1410" stroke-width="2"/>';
        if (n >= 4) g += '<circle cx="34" cy="46" r="5.500" fill="none" stroke="' + head + '" stroke-width="2"/><path d="M34 46v-4m0 4h3" stroke="' + head + '" stroke-width="1.500"/>';
        if (n >= 6) g += '<path d="M' + (22 + long) + ' ' + (50) + 'l14 ' + (7.5 + n * .4) + 'l-14 ' + (7.5 + n * .4) + 'Z" fill="' + head + '" stroke="#1a1410" stroke-width="1.500"/>';
        g += '</g>';
        g += '<rect x="' + (72 + n * 3) + '" y="' + (33 - n * .5) + '" width="' + (52 - n * 2) + '" height="' + (5 + n * .7) + '" rx="3" fill="url(#' + uid + ')" transform="rotate(-14 100 36)"/>';
        g += '<circle cx="' + (134) + '" cy="' + (27.5) + '" r="' + (5 + n * .7) + '" fill="' + head + '" stroke="' + tail + '" stroke-width="2"/>';
        if (n >= 4) g += '<circle cx="134" cy="27.500" r="' + (10 + n) + '" fill="none" stroke="' + tail + '" stroke-width="1.500" opacity=".5"/>';
        return '<svg class="hud-drawn hud-gear-art" viewBox="0 0 160 96" aria-hidden="true">' + g + '</svg>';
      }
      if (id === "sail") {
        const cloth = ["#efe4c6", "#e8c060", "#d8452f"][clamp(n, 0, 2)];
        let g = '<path d="M4 84q12-5 24 0t24 0 24 0 24 0 24 0 24 0 8 0" stroke="#bfe6dc" stroke-width="1.500" opacity=".4" fill="none"/><path d="M40 82h80l-10 10H50Z" fill="#7a5236" stroke="#3a2416" stroke-width="2"/><path d="M80 82V10" stroke="#5b3a25" stroke-width="3"/>';
        g += '<path d="M83 14q' + (30 + n * 8) + ' 26 0 ' + (60) + 'Z" fill="' + cloth + '" stroke="#3a2416" stroke-width="2"/>';
        for (let k = 1; k <= 1 + n * 2; k++) g += '<path d="M83 ' + round(14 + k * 60 / (2 + n * 2)) + 'q' + (12 + n * 3) + ' 3 ' + (18 + n * 5) + ' -2" stroke="#3a2416" stroke-width="1.200" fill="none" opacity=".6"/>';
        if (n > 0) g += '<path d="M77 16q-' + (14 + n * 6) + ' 22 0 50Z" fill="' + cloth + '" stroke="#3a2416" stroke-width="2" opacity=".9"/>';
        if (n > 1) g += '<path d="M80 10l16 4-16 5Z" fill="#d8342a"/>';
        return '<svg class="hud-drawn hud-gear-art" viewBox="0 0 160 96" aria-hidden="true">' + g + '</svg>';
      }
      if (id === "keel") {
        const fin = ["#7a5236", "#b08a3a", "#6fc8ff"][clamp(n, 0, 2)];
        let g = '<path d="M4 34q12-5 24 0t24 0 24 0 24 0 24 0 24 0 8 0" stroke="#bfe6dc" stroke-width="1.500" opacity=".5" fill="none"/><path d="M24 30h112q-8 26-36 28H52Q30 54 24 30Z" fill="#8a5a36" stroke="#3a2416" stroke-width="2"/>';
        g += '<path d="M60 58h40l-' + (6 + n * 4) + ' ' + (16 + n * 9) + 'h-' + (22 - n * 2) + 'Z" fill="' + fin + '" stroke="#3a2416" stroke-width="2"/>';
        if (n > 0) g += '<path d="M118 50l14 12-18 2Z" fill="' + fin + '" stroke="#3a2416" stroke-width="1.500"/>';
        if (n > 1) g += '<path d="M40 64q20 10 40 0t40 0" stroke="#bfe6dc" stroke-width="1.500" fill="none" opacity=".6"/>';
        return '<svg class="hud-drawn hud-gear-art" viewBox="0 0 160 96" aria-hidden="true">' + g + '</svg>';
      }
      return icons(gearIcon[id] || "hammer");
    }
    function gearTrack(id, s, add) {
      const kit = catalog().gear[id];
      if (!kit) return "";
      const rank = s.gear[id] || 0;
      return section(gearIcon[id] || "hammer", kit.name, kit.levels.map((level, n) => {
        const key = "gear:" + id + ":" + n;
        const state = n < rank ? "owned" : n === rank ? (s.level < (level.level || 1) ? "locked" : "next") : "later";
        return add(key, gearArt(id, n) + '<span class="hud-tile-rank">' + (n + 1) + '</span>', { state, title: level.name, pv: previewFor(key, s), cls: "hud-tile-gear",
          mark: state === "owned" ? icons("tick") : state === "locked" || state === "later" ? icons("lock") : "", badge: state === "owned" ? "" : "Lv " + (level.level || 1) });
      }).join(""), "hud-track");
    }

    function sellTiles(s, add) {
      const { species } = catalog();
      const held = Object.entries(s.inventory).filter(([id, amount]) => amount > 0 && species[id]);
      return held.length ? held.map(([id, count]) => add("sell:" + id, picture(id, true), { badge: count, title: species[id].name })).join("") : '<i class="hud-none"></i>';
    }

    // A small drawn mark for each family, in the colour of what it throws.
    const armShape = { blaster: "M6 19h20l8-5v18l-8-5H6z M10 27h6v7h-6z", launcher: "M5 17h28v10H5z M33 14l8 8-8 8z M13 27h6v8h-6z", bow: "M14 5c18 6 18 28 0 34l-2-3c13-6 13-22 0-28z M12 6h2v32h-2z M4 21h30v2H4z",
      knuckle: "M7 12h11l5 6-5 14H9l-4-8z M27 10h11l5 6-5 14h-9l-4-8z", rifle: "M2 22h30l4-4h9v6h-9l-6 3H16l-5 8H5l4-9H2z" };
    const armArt = (a) => '<svg viewBox="0 0 46 44" class="hud-arm-art" aria-hidden="true"><path d="' + armShape[a.cls] + '" fill="' + a.color + '" stroke="rgba(0,0,0,.35)" stroke-width="1"/><circle cx="38" cy="9" r="5" fill="' + a.shot + '"/></svg>';

    const yardViews = {
      hull(w, add) {
        const s = w.state;
        return '<div class="hud-grid">' + catalog().boats.list.map((boat) => {
          const owned = s.boats[boat.id], current = s.boatId === boat.id, locked = s.level < boat.level;
          return add("boat:" + boat.id, boatArt(boat), { state: current ? "current" : owned ? "owned" : locked ? "locked" : "next", title: boat.name, pv: previewFor("boat:" + boat.id, s),
            badge: owned ? "" : boat.spoil ? "Prize" : "Lv " + boat.level, mark: current ? icons("anchor") : owned ? icons("tick") : locked ? icons("lock") : "", cls: "hud-tile-boat" });
        }).join("") + '</div>';
      },
      forge: forgeView,
      pals: (w, add) => palTiles(w.state, add),
      gun: (w, add) => button("Inspect cannon & swap parts","bench","gun",{primary:true,icon:"cannon"})+gearTrack("cannon", w.state, add),
      // Five families side by side, each a ladder climbed from the bottom rung: what you hold, what is next, what is far off.
      arms(w, add) {
        const s = w.state, W = globalThis.HushWorld, owned = new Set(s.arms || []);
        return '<div class="hud-arms">' + Object.entries(W.armClasses).map(([cls, c]) => '<div class="hud-arms-line"><h4>' + attr(c.label) + '</h4>' + W.arms.filter((a) => a.cls === cls && (!a.secret || owned.has(a.id))).sort((a, b) => a.tier - b.tier).map((a) => {
          const have_ = owned.has(a.id), current = s.armId === a.id, open = (!a.parent || owned.has(a.parent)) && s.level >= a.level;
          return add("arm:" + a.id, armArt(a), { state: current ? "current" : have_ ? "owned" : open ? "next" : "locked", title: a.name,
            badge: have_ ? "" : "Lv " + a.level, mark: current ? icons("anchor") : have_ ? icons("tick") : open ? "" : icons("lock"), cls: "hud-tile-item" });
        }).join("") + '</div>').join("") + '</div>';
      },
      rod(w, add) {
        const s = w.state;
        return button("Rod case · crafts & sets","bench","rod",{primary:true,icon:"rod"}) + rodBlock(s) + section("hook", "Bait", baitTiles(s, add)) + gearTrack("sounder", s, add);
      },
      rig(w, add) {
        return Object.keys(catalog().gear).filter((id) => !["rod", "cannon", "sounder"].includes(id)).map((id) => gearTrack(id, w.state, add)).join("");
      },
      deco(w, add) {
        const s = w.state;
        return '<div class="hud-grid">' + Object.entries(catalog().boats.decos).map(([id, deco]) => add("deco:" + id, use(decoIcon[id] || "h-icon-flag"),
          { state: s.decos[id] ? (s.wearing[id] ? "current" : "owned") : "next", title: deco.name, mark: s.wearing[id] ? icons("tick") : "" })).join("") + '</div>';
      },
      look(w) {
        const s = w.state, looks = catalog().looks;
        if (!looks) return empty("hat");
        const look = s.look || {};
        return '<div class="hud-look"><div class="hud-look-figure">' + figureArt(look) + '</div>' + ["hat", "scarf", "coat"].filter((part) => Array.isArray(looks[part])).map((part) =>
          '<div class="hud-swatches" role="group" aria-label="' + part + '">' + icons(part) + looks[part].map((colour) =>
            '<button type="button" class="hud-swatch" data-hud-action="setLook" data-hud-id="' + attr(part + "=" + colour) + '" aria-pressed="' + (String(look[part]).toLowerCase() === String(colour).toLowerCase()) +
            '" style="--tone:' + attr(colour) + '" aria-label="' + attr(part + " " + colour) + '"></button>').join("") + '</div>').join("") + '</div>';
      },
      // The galley: what can be brewed from the hold, one tile each, with how many are aboard.
      brew(w, add) {
        const s = w.state;
        return '<div class="hud-grid">' + itemList().filter((it) => it.recipe).map((it) => {
          const count = s.items?.[it.id] || 0, locked = s.level < (it.level || 1);
          const can = !locked && count < (it.max || 1) && Object.entries(it.recipe).every(([m, n]) => have(s, m) >= n);
          return add("item:" + it.id, itemArt(it), { state: locked ? "locked" : can ? "next" : count ? "owned" : "later", title: it.name,
            badge: locked ? "Lv " + it.level : count + " / " + it.max, mark: locked ? icons("lock") : "", cls: "hud-tile-item" });
        }).join("") + '</div>';
      },
      trade(w, add) {
        const s = w.state;
        return section("coin", "Sell", sellTiles(s, add)) + section("hook", "Bait", baitTiles(s, add));
      },
      repair(w) {
        const s = w.state, cost = w.getRepairCost?.() ?? 0, damaged = s.boat.hull < s.boat.maxHull;
        return '<div class="hud-repair">' + icons("hull") + meter(s.boat.hull / Math.max(1, s.boat.maxHull), s.boat.hull < s.boat.maxHull * 0.4 ? "hud-low" : "") +
          '<output>' + Math.ceil(s.boat.hull) + ' / ' + s.boat.maxHull + '</output>' + (damaged ? '<div class="hud-chips">' + chip("crowns", cost, { short: cost > s.credits, have: s.credits }) + '</div>' : '') +
          '<div class="hud-card-actions">' + button(damaged ? "Repair" : "Hull intact", "repair", "", { primary: damaged, disabled: !damaged || cost > s.credits }) +
          button("Repair Kit ×" + (s.items?.kit || 0) + " · buy 90", "buyItem", "kit", { disabled: (s.items?.kit || 0) >= 3 || s.credits < 90 }) + '</div></div>';
      }
    };

    function yardSignature(w) {
      const s = w.state;
      return JSON.stringify([dockside.tab, s.credits, s.materials, s.level, s.gear, s.boatId, s.boats, s.decos, s.wearing, s.inventory, s.bait, s.equippedBait, Math.ceil(s.boat.hull), s.boat.maxHull, s.look, s.dockAt, s.friends, s.tamed, s.companion, s.trophies, s.forged, s.worn, s.work, s.installed, s.hardware, s.items, s.quick, s.arms, s.armId, s.caught]);
    }

    function renderYard(keepScroll = true) {
      const w = getWorld(), s = w.state;
      const main = el("hud-yard-main"), detail = el("hud-yard-detail");
      const scroll = keepScroll ? main.scrollTop : 0;
      const keys = [];
      const html = yardViews[dockside.tab](w, (key, picture, o) => { keys.push(key); return tile(key, picture, o); });
      if (!keys.includes(dockside.pick[dockside.tab])) {
        // Start on what matters: the hull being sailed, or the next level of a piece of gear.
        const states = dockside.tab === "forge" ? forgeStates(s) : null;
        dockside.pick[dockside.tab] = keys.find((key) => key === "boat:" + s.boatId) ?? (dockside.tab === "pals" ? keys.find((key) => key === "pal:" + (companionOf(s) || "")) : undefined) ??
          (states ? keys.find((key) => states[key.slice(6)]?.can) ?? keys.find((key) => !states[key.slice(6)]?.owned) : undefined) ?? keys.find((key) => { const [kind, id, n] = key.split(":"); return kind === "gear" && Number(n) === (s.gear[id] || 0); }) ?? keys[0] ?? null;
      }
      const pick = dockside.pick[dockside.tab];
      el("hud-yard-kicker").textContent = { home: "Home mooring", island: "Trader's landing", ship: "Trading ship" }[s.dockAt?.kind] || "Docked";
      el("hud-yard-title").textContent = s.dockAt?.name || s.port?.name || "The yard";
      el("hud-yard-tabs").innerHTML = openTabs(s).map(([id, icon, name]) => '<button type="button" class="hud-tab" data-hud-action="yardTab" data-hud-id="' + id + '" aria-pressed="' + (id === dockside.tab) +
        '" title="' + name + '" aria-label="' + name + '">' + icons(icon) + '<span>' + name + '</span></button>').join("");
      el("hud-yard-heading").textContent = yardTabs.find(([id]) => id === dockside.tab)[2];
      el("hud-yard-wallet").innerHTML = wallet(s);
      yard.dataset.tab = dockside.tab;
      main.innerHTML = press(html, pick);
      detail.hidden = !pick;
      detail.innerHTML = pick ? detailFor(pick, w) : "";
      main.scrollTop = scroll;
      pickPv = previewFor(pick, s);
      dockside.sig = yardSignature(w);
      paintStats(w);
    }

    function canDock() {
      const w = getWorld(), s = w?.state;
      return Boolean(s) && !docked && !dialog.open && w.atPort() && !s.digSite && !s.digging && !s.sinking && !s.line;
    }

    function dock(tab) {
      if (!canDock()) return false;
      setRadial(false);
      setHelp(false);
      docked = true;
      root.classList.add("hud-docked");
      hoverPv = null;
      if (tab && yardViews[tab]) dockside.tab = tab;
      el("hud-yard-notice").hidden = true;
      buildStats();
      renderYard(false);
      if (!yard.open) yard.showModal();
      el("hud-yard-leave").focus({ preventScroll: true });
      onDock?.(true);
      return true;
    }

    function undock() {
      if (!docked) return false;
      docked = false;
      root.classList.remove("hud-docked");
      if (dialog.open) close();
      if (yard.open) yard.close();
      lastPrompt = "\u0000";
      onDock?.(false);
      return true;
    }

    // ---- opening, closing and acting

    function open(name) {
      if (yardPanels[name]) return docked ? (dockside.tab = yardPanels[name], renderYard(false), true) : dock(yardPanels[name]) || (pill("anchor", "", { key: "port" }), false);
      const tab = legacyPanels[name];
      if (!tab) return false;
      if (dialog.open && book.tab === tab) return close();
      setRadial(false);
      setHelp(false);
      confirmingNew = false;
      el("hud-dialog-notice").hidden = true;
      book.tab = tab;
      renderBook(false);
      if (!dialog.open) dialog.showModal();
      el("hud-dialog-close").focus({ preventScroll: true });
      return true;
    }

    function close() {
      if (dialog.open) dialog.close();
      // What was new has been seen once the bag has been looked at.
      if (fresh.size) { fresh.clear(); el("hud-book-dot").hidden = true; }
      return true;
    }

    function setHelp(shown) {
      help.classList.toggle("hud-help-open", shown);
      el("hud-help-button").setAttribute("aria-expanded", String(shown));
      help.dataset.open = shown ? "true" : "false";
    }

    function refresh(scope, trigger) {
      const name = trigger?.dataset?.hudAction, id = trigger?.dataset?.hudId;
      if (dialog.open) renderBook();
      if (docked) renderYard();
      if (!name) return;
      const container = scope === "yard" ? yard : dialog;
      const again = Array.from(container.querySelectorAll?.("button[data-hud-action]") || []).find((candidate) => candidate.dataset.hudAction === name && candidate.dataset.hudId === id);
      if (again && !again.disabled) again.focus({ preventScroll: true });
    }

    const opensAt = { hull: () => true, rod: () => true, trade: () => true, repair: () => true,
      look: (s) => s.level >= 2, arms: (s) => s.level >= 3 || s.arms.length > 0, rig: (s) => s.level >= 3, gun: (s) => s.level >= 4 || s.gear.cannon > 1,
      brew: (s) => s.level >= 4 || Object.values(s.items || {}).some(Boolean), pals: (s) => (s.friends || []).length > 0 || (s.pets || []).length > 0,
      forge: (s) => Object.values(s.trophies || {}).some(Boolean) || (s.forged || []).length > 0, deco: (s) => (s.materials?.glimmer || 0) > 0 || Object.keys(s.decos || {}).length > 0 };
    const openTabs = (s) => yardTabs.filter(([id]) => !opensAt[id] || opensAt[id](s) || id === dockside.tab);

    function cycle(step) {
      if (dialog.open) {
        const at = bookTabs.findIndex(([id]) => id === book.tab);
        book.tab = bookTabs[(at + step + bookTabs.length) % bookTabs.length][0];
        renderBook(false);
      } else if (docked) {
        const tabs = openTabs(getWorld().state), at = tabs.findIndex(([id]) => id === dockside.tab);
        dockside.tab = tabs[(at + step + tabs.length) % tabs.length][0];
        hoverPv = null;
        renderYard(false);
      }
    }

    function action(name, id, scope = dialog.open ? "book" : docked ? "yard" : "sea", trigger = null) {
      const w = getWorld();
      switch (name) {
        case "pick": {
          const view = scope === "yard" ? dockside : book;
          const main = el(scope === "yard" ? "hud-yard-main" : "hud-book-main"), detail = el(scope === "yard" ? "hud-yard-detail" : "hud-book-detail");
          view.pick[view.tab] = id;
          for (const node of main.querySelectorAll?.('.hud-tile[aria-pressed="true"]') || []) node.setAttribute("aria-pressed", "false");
          trigger?.setAttribute("aria-pressed", "true");
          detail.hidden = false;
          detail.innerHTML = detailFor(id, w) || empty("compass");
          if (scope === "yard") { pickPv = previewFor(id, w.state); paintStats(w); }
          return;
        }
        case "bookTab":
          if (!bookViews[id]) return;
          book.tab = id;
          confirmingNew = false;
          renderBook(false);
          return;
        case "bench":
          if(docked)globalThis.HushWorkshop.open(w,id,()=>renderYard());
          return;
        case "yardTab":
          if (!yardViews[id]) return;
          dockside.tab = id;
          hoverPv = null;
          renderYard(false);
          return;
        case "journalWater":
          journalWater = id;
          renderBook(false);
          return;
        case "audio":
          audioEnabled = id === "on";
          onAudio?.(audioEnabled);
          renderBook();
          return;
        case "title":
          close();
          onTitle?.();
          return;
        case "newVoyage":
          if (id === "confirmed") {
            undock();
            close();
            book.pick = {};
            dockside.pick = {};
            journalWater = "all";
            results.length = 0;
            while (pills.length) pills.shift().node.remove();
            lastHint = "\u0000";
            onNewVoyage?.();
          } else {
            confirmingNew = id !== "cancel";
            renderBook();
          }
          return;
        case "sellAll":
          for (let guard = 0; guard < 999 && w.state.inventory[id] > 0; guard++) if (!w.interact("sell", id)) break;
          refresh(scope, trigger);
          return;
        case "companion": {
          // A friend's tile, or the button on its card: that one swims with the boat now ('' calls it back), and the card stays on it.
          const pal = String(id || "").replace(/^pal:/, "");
          book.pick.pals = dockside.pick.pals = "pal:" + pal;
          try { w.interact("companion", pal); } catch { /* a world from before companions */ }
          refresh(scope, trigger);
          return;
        }
        case "forge":
        case "forgeArm":
        case "arm":
        case "wear": {
          // Build a rung, put it on, or (slot + "=") take it off. The card stays on the rung.
          try { w.interact(name, id); } catch { /* a world from before the forge */ }
          refresh(scope, trigger);
          return;
        }
        case "setTool":
          // The game's own switch reels the line in first and makes the sound; without it the world is asked directly.
          if (id === w.state.tool) return;
          if (typeof onTool === "function") onTool(id);
          else {
            if (id !== "rod" && w.state.line) w.interact("cancelLine", "");
            w.interact("setTool", id);
          }
          return;
        default:
          break;
      }
      const done = w.interact(name, id);
      if (done && name === "befriend" && isFriend(w.state, id)) book.pick.pals = dockside.pick.pals = "pal:" + id;
      refresh(scope, trigger);
    }

    // ---- the wheel: tools on the inner ring, what the tool in hand is loaded with on the outer one

    // It opens where the cursor is (held Q or the right button). Moving the cursor toward a wedge aims at it, letting
    // go picks it, and the sea carries on behind. The dot in the wheel is the cursor's pull from where it opened.
    // Small drawn pictures for what is carried in the item wheel, one per kind of thing, tinted by the item.
    const ITEM_GLYPHS = {
      flask: '<path fill="@" d="M10 3v5l-5 9a3 3 0 0 0 2.6 4.5h8.8A3 3 0 0 0 19 17l-5-9V3z"/><path d="M9 3h6"/><path d="M8 15h8" stroke="#ffffff90"/>',
      kit: '<rect fill="@" x="4" y="8" width="16" height="12" rx="1.5"/><path d="M9 8V5h6v3"/><path d="M12 11v6M9 14h6" stroke="#ffffff"/>',
      tar: '<path fill="@" d="M5 9h14l-1.6 11H6.6z"/><path d="M5 9c0-6 14-6 14 0"/><path d="M8 13v4" stroke="#ffffff70"/>',
      tea: '<path fill="@" d="M4 11h13v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 12h2a2 2 0 0 1 0 5h-2M8 8c0-2 2-2 2-4M12 8c0-2 2-2 2-4"/>',
      powder: '<path fill="@" d="M7 5h10c2 4 2 10 0 14H7C5 15 5 9 7 5z"/><path d="M6 9h12M6 15h12M12 5V2"/>',
      oil: '<path fill="@" d="M10 3h4v4l3 3v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9l3-3z"/><path fill="#fff6c8" stroke="none" d="M12 12c-2 2-2 5 0 5s2-3 0-5z"/>',
      charm: '<path fill="@" d="M12 8l5 6-5 7-5-7z"/><path d="M12 8V3M9 3h6"/><circle cx="12" cy="14" r="1.6" fill="#fff6c8" stroke="none"/>',
      horn: '<path fill="@" d="M4 15c6 1 11-2 13-10l3 1c-1 10-8 15-16 13z"/><path d="M4 15v4M9 15.5l.6 3"/>',
      bait: '<path d="M5 17c3-6 6 2 9-4s4-4 5-7" stroke="@" stroke-width="3.2"/><path d="M5 17c3-6 6 2 9-4s4-4 5-7" stroke-width=".8"/>',
      chum: '<path fill="@" d="M3 12c3-5 9-5 13 0-4 5-10 5-13 0z"/><path fill="@" d="M16 12l5-3v6z"/><circle cx="7.5" cy="11" r=".9" fill="#1a2a2c" stroke="none"/>',
    };
    const itemArt = (item) => {
      const tint = /^#[0-9a-f]{3,8}$/i.test(item?.tint || "") ? item.tint : "#e5c78a";
      return '<svg class="hud-item-art" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#14262a" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">' +
        (ITEM_GLYPHS[item?.glyph] || ITEM_GLYPHS.flask).replaceAll("@", tint) + '</svg>';
    };
    const itemList = () => { const c = catalog(); return Array.isArray(c.items) ? c.items.filter((it) => it && it.id) : c.items && typeof c.items === "object" ? Object.entries(c.items).map(([id, it]) => ({ id, ...it })) : []; };
    globalThis.HushItemArt = (id) => { const item = itemList().find((it) => it.id === id); return item ? itemArt(item) : ""; };

    // The pal wheel (right mouse): every befriended animal and tamed boss in its own place, ten places in all. Aiming at
    // the one that is out calls it back.
    function palChoices(w) {
      const s = w.state, c = catalog(), slots = clamp(Number(c.PAL_SLOTS) || 10, 8, 10), now = typeof s.companion === "string" ? s.companion : "";
      const pals = friendsOf(s).map((id) => ({ pal: id, label: c.species[id].name, sub: skillOf(id)?.name || "", icon: picture(id) }))
        .concat((Array.isArray(s.pets) ? s.pets : []).map((pet) => {
          const face = pet.frog ? globalThis.HushFrogs?.portrait(window.THREE, pet.frog.breed) : globalThis.HushPortrait?.(pet.boss);
          return { pal: "pet:" + pet.id, label: pet.name || c.species[pet.boss]?.name || "Tamed", sub: skillOf("pet:" + pet.id)?.name || "Tamed", icon: face ? '<img src="' + attr(face) + '" alt="" draggable="false">' : icons("heart") };
        })).slice(0, slots);
      const out = pals.map((p) => ({ label: p.label, sub: p.pal === now ? "Call back" : p.sub, icon: p.icon, action: "companion", id: p.pal === now ? "" : p.pal, selected: p.pal === now }));
      while (out.length < slots) out.push({ label: "", icon: "", empty: true, info: true, disabled: true });
      return out;
    }
    // The item wheel (Q): what is carried to drink, burn, throw or blow (`HushWorld.items`, `state.items`, `state.quick`), then the bait.
    function itemChoices(w) {
      const s = w.state, c = catalog(), out = [], list = itemList(), owned = s.items && typeof s.items === "object" ? s.items : {};
      const quick = Array.isArray(s.quick) && s.quick.length ? s.quick : list.filter((it) => owned[it.id] > 0).map((it) => it.id);
      for (const id of quick) {
        const item = list.find((one) => one.id === id);
        if (!item || item.kind === "bait") continue;
        const on = (Array.isArray(s.buffs) ? s.buffs : []).some((buff) => buff.id === id);
        out.push({ label: fieldName(item, id), sub: item.text || "", detail: String(owned[id] || 0), icon: itemArt(item), action: "use", id, selected: on, disabled: !(owned[id] > 0) });
      }
      for (const [id, bait] of Object.entries(c.baits || {})) {
        if (id !== "none" && !s.bait?.[id] && id !== s.equippedBait) continue;
        out.push({ label: bait.name, sub: id === "none" ? "No bait" : "Bait", detail: id === "none" ? "" : String(s.bait?.[id] || 0), icon: baitIco(id), action: "selectBait", id, selected: id === s.equippedBait, disabled: id !== "none" && !s.bait?.[id] });
      }
      const cost = c.quickRepair && typeof w.getRepairCost === "function" ? w.getRepairCost() : 0;
      if (cost > 0) out.push({ label: "Repair", sub: "", detail: String(cost), icon: icons("hammer"), action: "repair", id: "", disabled: s.credits < cost });
      while (out.length < 8) out.push({ label: "", icon: "", empty: true, info: true, disabled: true });
      return out.slice(0, 12);
    }

    let radialHome = "";
    function setRadial(visible, x, y, kind = "pals") {
      radial.hidden = !visible;
      if (!visible) {
        radialStart = null;
        radialSelection = null;
        return;
      }
      const w = getWorld(), s = w.state;
      if (dialog.open || docked || s.reel) {
        radial.hidden = true;
        return;
      }
      const wide = globalThis.innerWidth || 1280, tall = globalThis.innerHeight || 720;
      radialStart = { x: Number.isFinite(x) ? x : wide / 2, y: Number.isFinite(y) ? y : tall / 2 };
      radialSelection = null;
      radial.style.setProperty("--radial-x", clamp(radialStart.x, 175, Math.max(175, wide - 175)) + "px");
      radial.style.setProperty("--radial-y", clamp(radialStart.y, 175, Math.max(175, tall - 175)) + "px");
      radial.style.setProperty("--dot-x", "0px");
      radial.style.setProperty("--dot-y", "0px");
      radial.dataset.kind = kind;
      el("hud-radial-icon").setAttribute("href", "#h-icon-" + (kind === "pals" ? "heart" : "wheel"));
      const items = kind === "pals" ? palChoices(w) : itemChoices(w);
      radialHome = kind === "pals" ? "Pals" : "Items";
      el("hud-radial-label").textContent = radialHome;
      radialChoices = items.map((item, index) => ({ ...item, ring: 1, angle: -Math.PI / 2 + Math.PI * 2 * index / items.length, reach: Math.PI / items.length }));
      el("hud-radial-items").innerHTML = radialChoices.map((choice, index) => {
        const far = 118;
        return '<button class="hud-radial-choice" type="button" data-ring="1"' + (choice.action ? ' data-hud-action="' + choice.action + '" data-hud-id="' + attr(choice.id) + '"' : '') +
          (choice.info ? ' data-info="true"' : '') + (choice.empty ? ' data-empty="true"' : '') + ' data-radial-index="' + index + '" style="--rx:' + Math.round(Math.cos(choice.angle) * far) +
          'px;--ry:' + Math.round(Math.sin(choice.angle) * far) + 'px" aria-pressed="' + Boolean(choice.selected) + '" title="' + attr(choice.label) + '" aria-label="' + attr(choice.label || "Empty") + '"' +
          (choice.disabled ? ' disabled' : '') + '>' + choice.icon + (choice.detail ? '<small>' + attr(choice.detail) + '</small>' : '') + '</button>';
      }).join("");
    }

    function aimRadial(x, y) {
      if (radial.hidden || !radialStart) return null;
      const dx = x - radialStart.x, dy = y - radialStart.y, distance = Math.hypot(dx, dy);
      const hold = distance > 150 ? 150 / distance : 1;
      radial.style.setProperty("--dot-x", Math.round(dx * hold) + "px");
      radial.style.setProperty("--dot-y", Math.round(dy * hold) + "px");
      let index = null;
      if (distance >= 24) {
        const heading = Math.atan2(dy, dx);
        const nearest = (ring) => {
          let best = Infinity, found = null;
          radialChoices.forEach((choice, at) => {
            if (choice.ring !== ring || choice.info) return;
            const off = Math.abs(Math.atan2(Math.sin(heading - choice.angle), Math.cos(heading - choice.angle)));
            if (off <= choice.reach + 1e-9 && off < best) { best = off; found = at; }
          });
          return found;
        };
        // Past the inner ring the cursor is on the outer one; where the outer ring is empty, the tool behind it.
        index = nearest(1);
      }
      if (index !== radialSelection) {
        radial.querySelector('[data-radial-aim="true"]')?.removeAttribute("data-radial-aim");
        if (index !== null && !radialChoices[index].disabled) {
          radial.querySelector('[data-radial-index="' + index + '"]')?.setAttribute("data-radial-aim", "true");
        }
        radialSelection = index;
        const aimed = index === null ? null : radialChoices[index];
        el("hud-radial-label").innerHTML = aimed && aimed.label ? attr(aimed.label) + (aimed.sub ? '<small>' + attr(aimed.sub) + '</small>' : '') : attr(radialHome);
      }
      return index === null || radialChoices[index].disabled ? null : radialChoices[index];
    }

    function commitRadial(x, y) {
      const choice = Number.isFinite(x) && Number.isFinite(y) ? aimRadial(x, y) : null;
      setRadial(false);
      if (choice) action(choice.action, choice.id, "sea");
      return Boolean(choice);
    }

    // ---- keys

    function keyboard(e) {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return false;
      const key = String(e.key || "").toLowerCase();
      if (key === "escape") {
        // Handled here, one layer at a time; the dialogs' own Esc would otherwise close two at once.
        const layered = !radial.hidden || dialog.open || docked || help.dataset.open === "true";
        if (layered) { e.preventDefault?.(); escapeAt = uiTime; }
        if (!radial.hidden) { setRadial(false); return true; }
        if (dialog.open) { close(); return true; }
        if (docked) { undock(); return true; }
        if (help.dataset.open === "true") { setHelp(false); return true; }
        // Esc gives the line up, mid-reel too.
        if (!e.repeat && (getWorld().state.line || getWorld().state.reel)) { action("cancelLine", "", "sea"); return true; }
        return false;
      }
      const layered = dialog.open || docked;
      if (layered && e.target && typeof e.target.closest === "function" && e.target.closest("input, select, textarea")) return false;
      // Inside the book or the yard, Tab moves between the buttons as it does on any page.
      if (key === "tab") {
        if (layered) return true;
        e.preventDefault?.();
        return e.repeat ? true : open("bag");
      }
      if (e.repeat) return layered || ["i", "j", "h"].includes(key);
      if (key === "i") return open("bag");
      if (key === "j") return open("journal");
      if (layered && (key === "q" || key === "e")) { cycle(key === "q" ? -1 : 1); return true; }
      if (key === "h" && !layered) { setHelp(help.dataset.open !== "true"); return true; }
      return false;
    }

    function update(dt) {
      const w = getWorld();
      if (!w?.state) return;
      uiTime += Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
      // The fight and the bubble are read every frame: the bars have to move smoothly.
      updateReel(w.state);
      updateBubble();
      if (uiTime >= lastClocks + 0.055) {
        lastClocks = uiTime;
        if (docked && !w.atPort()) undock();
        updateStatus(w);
        if (spotEnds >= 0 && uiTime > spotEnds) { el("hud-spot").classList.remove("hud-spot-on"); spotEnds = -1; }
        if (noticeEnds >= 0 && uiTime > noticeEnds) { el("hud-dialog-notice").hidden = true; el("hud-yard-notice").hidden = true; noticeEnds = -1; }
        if (resultEnds >= 0 && uiTime > resultEnds) {
          if (results.length) present(results.shift());
          else { result.hidden = true; resultEnds = -1; }
        }
        for (let i = pills.length - 1; i >= 0; i -= 1) {
          if (pills[i].until < uiTime) pills.splice(i, 1)[0].node.remove();
        }
        if (dialog.open && bookSignature(w) !== book.sig) renderBook();
        if (docked) {
          if (yardSignature(w) !== dockside.sig) renderYard();
          else paintStats(w);
        }
      }
    }

    const clicked = (scope) => (e) => {
      const trigger = e.target?.closest?.("button");
      if (!trigger?.dataset) return;
      if (trigger.dataset.hudPanel) open(trigger.dataset.hudPanel);
      if (trigger.dataset.hudAction) {
        action(trigger.dataset.hudAction, trigger.dataset.hudId, scope, trigger);
        if (trigger.dataset.radialIndex !== undefined) setRadial(false);
      }
    };
    const hovered = (e) => {
      const next = e.target?.closest?.("[data-pv]")?.dataset?.pv;
      const value = typeof next === "string" && next ? next : null;
      if (value === hoverPv) return;
      hoverPv = value;
      if (docked) paintStats(getWorld());
    };
    root.addEventListener("click", clicked("sea"));
    dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); else clicked("book")(e); });
    yard.addEventListener("click", clicked("yard"));
    yard.addEventListener("mouseover", hovered);
    yard.addEventListener("focusin", hovered);
    yard.addEventListener("mouseleave", () => { if (hoverPv !== null) { hoverPv = null; if (docked) paintStats(getWorld()); } });
    el("hud-dialog-close").addEventListener("click", close);
    el("hud-yard-leave").addEventListener("click", undock);
    el("hud-help-button").addEventListener("click", () => setHelp(help.dataset.open !== "true"));
    prompt.addEventListener("click", () => { if (canDock()) dock(); });
    // Esc pressed with the focus somewhere the game's own key handler does not see.
    dialog.addEventListener("cancel", (e) => { e.preventDefault(); if (uiTime !== escapeAt) close(); });
    yard.addEventListener("cancel", (e) => { e.preventDefault(); if (uiTime !== escapeAt && !dialog.open) undock(); });
    root.hidden = false;
    update(0);
    return { update, event, isBlocking: () => dialog.open || docked || !radial.hidden, isPaused: () => dialog.open || docked, isDocked: () => docked, canDock, dock, undock,
      open, close, anchor, setRadial, aimRadial, radialActive: () => !radial.hidden, commitRadial, keyboard, toast, pill, tools: () => toolsOpen(getWorld().state) };
  }

  globalThis.HushHUD = { create };
})();
