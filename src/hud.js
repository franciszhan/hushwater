/* PROTOTYPE - NOT FOR PRODUCTION
   Question: Can quiet sailing and one-chance encounters share a readable interface?
   Date: 2026-12-07 */
// At sea almost nothing is on screen: hull and level, the tool in hand, a short prompt, and two small buttons.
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
  const bookTabs = [["bag", "bag", "Bag"], ["journal", "book", "Journal"], ["quests", "scroll", "Tasks"], ["curios", "urn", "Curios"], ["options", "settings", "Options"]];
  const yardTabs = [["hull", "hull", "Shipwright"], ["gun", "cannon", "Gunsmith"], ["rod", "rod", "Rod & tackle"], ["rig", "sail", "Sail & keel"],
    ["deco", "flag", "Decorations"], ["look", "hat", "Lamplighter"], ["trade", "coin", "Trade"], ["repair", "hammer", "Repair"]];
  const statDefs = [["speed", "wind", "Speed"], ["hull", "hull", "Hull"], ["luck", "clover", "Luck"], ["guns", "cannon", "Guns"], ["power", "burst", "Shot"]];
  const legacyPanels = { hold: "bag", bag: "bag", journal: "journal", quests: "quests", curios: "curios", settings: "options", options: "options" };
  const yardPanels = { dock: "trade", tackle: "rod", boat: "hull" };
  const drawn = new Set(["scale", "fiber", "pearl", "plate", "salvage", "chitin", "hide", "ink", "frost", "glimmer", "crowns", "xp"]);
  const drawnBait = new Set(["none", "worm", "shrimp", "glow"]);
  const gearIcon = { rod: "rod", cannon: "cannon", sail: "sail", keel: "keel", draft: "hull", sounder: "lens" };
  const decoIcon = { pennant: "h-icon-flag", bluelamp: "h-icon-lamp", garland: "h-icon-shell", figurehead: "h-icon-fish", goldhat: "h-icon-hat", kitetail: "h-icon-kite", halo: "h-icon-spark" };
  const curioIcon = { bell: "h-curio-bell", compass: "h-icon-compass", mask: "h-curio-mask", astrolabe: "h-curio-astrolabe", figure: "h-curio-figure",
    amphora: "h-icon-urn", coin: "h-curio-coin", lantern: "h-icon-lamp", idol: "h-curio-idol", chart: "h-curio-chart", hook: "h-icon-hook",
    crown: "h-curio-crown", glass: "h-curio-glass", horn: "h-curio-horn" };
  const toolLook = { rod: ["hook", "Rod"], net: ["net", "Net"], harpoon: ["harpoon", "Harpoon"], gun: ["cannon", "Gun"] };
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
  const button = (name, action, id, { primary = false, disabled = false } = {}) =>
    '<button type="button" class="hud-action' + (primary ? ' hud-primary' : '') + '" data-hud-action="' + action +
    '" data-hud-id="' + attr(id) + '"' + (disabled ? ' disabled' : '') + '>' + attr(name) + '</button>';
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
    return '<button type="button" class="hud-tile' + (o.cls ? ' ' + o.cls : '') + '" data-hud-action="pick" data-hud-id="' + attr(key) + '" aria-pressed="false"' +
      (o.state ? ' data-state="' + o.state + '"' : '') + (o.pv ? ' data-pv="' + attr(o.pv) + '"' : '') + (o.fresh ? ' data-fresh="true"' : '') +
      (o.title ? ' title="' + attr(o.title) + '" aria-label="' + attr(o.title) + '"' : '') + '>' + art +
      (o.badge !== undefined && o.badge !== "" && o.badge !== null ? '<b class="hud-badge">' + attr(o.badge) + '</b>' : '') +
      (o.mark ? '<i class="hud-mark">' + o.mark + '</i>' : '') + '</button>';
  }
  const press = (html, key) => key ? html.replace('data-hud-id="' + attr(key) + '" aria-pressed="false"', 'data-hud-id="' + attr(key) + '" aria-pressed="true"') : html;

  function create({ world, onStyle, onNewVoyage, onAudio, onDock, style = "pastel", audio = true, art = {} }) {
    const el = (id) => document.getElementById(id);
    const root = el("hush-hud");
    const dialog = el("hud-dialog");
    const yard = el("hud-yard");
    const radial = el("hud-radial");
    const prompt = el("hud-prompt");
    const catchTray = el("hud-catch");
    const result = el("hud-result");
    const toastList = el("hud-toast-list");
    const help = el("hud-help");
    const bossBar = el("hud-boss");
    const getWorld = typeof world === "function" ? world : () => world;
    const catalog = () => globalThis.HushWorld;
    const book = { tab: "bag", pick: {}, sig: "" };
    const dockside = { tab: "hull", pick: {}, sig: "" };
    const fresh = new Set();
    const toasts = [];
    const results = [];
    let docked = false;
    let hoverPv = null;
    let pickPv = "";
    let statSig = "";
    let journalWater = "all";
    let confirmingNew = false;
    let rmbStart = null;
    let radialChoices = [];
    let radialSelection = null;
    let lastFish = null;
    let currentStyle = style === "flat" ? "flat" : "pastel";
    let audioEnabled = audio;
    let lastClocks = -1;
    let uiTime = 0;
    let catchEnds = -1;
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
      return source ? '<img src="' + attr(source) + '" alt="" draggable="false"' + (lazy ? ' loading="lazy" decoding="async"' : '') + '>' : icons("fish");
    }
    const matName = (id) => id === "credits" || id === "crowns" ? "Crowns" : id === "xp" ? "Experience" : fieldName(catalog().materials[id], id);
    const have = (s, id) => id === "credits" || id === "crowns" ? s.credits : s.materials[id] || 0;
    const chip = (id, n, o = {}) => '<span class="hud-chip' + (o.short ? ' hud-chip-short' : '') + '" title="' + attr(matName(id) + (o.have !== undefined ? ' · you have ' + o.have : '')) + '">' +
      ico(id === "credits" ? "crowns" : id) + '<b>' + (o.sign || '') + attr(n) + '</b></span>';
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
      return '<svg class="hud-drawn" viewBox="0 0 64 44" aria-hidden="true">' + g + '</svg>';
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

    // ---- toasts and result cards

    function toast(message, { tone = "normal", duration = 3.6 } = {}) {
      if (!message || toasts.some((entry) => entry.node.textContent === message)) return;
      const node = document.createElement("div");
      node.className = "hud-toast";
      node.dataset.tone = tone;
      node.textContent = message;
      toastList.append(node);
      toasts.push({ node, until: uiTime + duration });
      if (toasts.length > 3) toasts.shift().node.remove();
      // Under an open book or in the yard the toast list is covered, so the same words go in that screen's notice line.
      const notice = dialog.open ? el("hud-dialog-notice") : docked ? el("hud-yard-notice") : null;
      if (notice) {
        notice.textContent = message;
        notice.dataset.tone = tone;
        notice.hidden = false;
        noticeEnds = uiTime + duration;
      }
    }

    function clearCatch() {
      catchTray.hidden = true;
      lastFish = null;
      catchEnds = -1;
    }

    function takeCatch(id) {
      const fish = catalog().species?.[id];
      if (!fish) return;
      lastFish = id;
      catchEnds = uiTime + 18;
      el("hud-catch-name").textContent = fish.name;
      el("hud-catch-art").innerHTML = picture(id);
      el("hud-catch-actions").innerHTML = button("Tame", "tame", id, { primary: true });
      catchTray.hidden = false;
    }

    // The card at the side of the screen: what came up, what it gave, or why it got away. The middle is left clear for
    // the Lamplighter holding up the catch. Cards that arrive together take turns.
    function present(card) {
      result.innerHTML = card.html;
      result.dataset.tone = card.tone;
      result.hidden = false;
      result.style.animation = "none";
      void result.offsetWidth;
      result.style.animation = "";
      resultEnds = uiTime + card.seconds;
    }
    function showResult(html, tone, seconds) {
      const card = { html, tone, seconds };
      if (resultEnds < 0) return present(card);
      if (results.length >= 4) results.shift();
      results.push(card);
      resultEnds = Math.min(resultEnds, uiTime + 1.1);
    }
    const resultInfo = (eyebrow, title, rest = "") => '<div class="hud-result-info">' + (eyebrow ? '<div class="hud-eyebrow">' + eyebrow + '</div>' : '') + '<strong>' + attr(title) + '</strong>' + rest + '</div>';

    function celebrate(e) {
      const fish = catalog().species[e.species];
      if (!fish) return;
      const tags = (e.first ? '<span class="hud-result-tag">New</span>' : '') + (e.shiny ? '<span class="hud-result-tag hud-result-shiny">Shiny</span>' : '');
      showResult('<div class="hud-result-art' + (e.shiny ? ' hud-result-glow' : '') + '">' + picture(e.species) + (tags ? '<div class="hud-result-tags">' + tags + '</div>' : '') + '</div>' +
        resultInfo(attr(fish.rarity) + ' · ×' + (e.total || 1), fish.name, gains(e.gained, { xp: e.xp || 0 })),
        e.first || e.shiny ? "first" : "catch", e.first || e.shiny ? 4.6 : 2.8);
    }

    const failures = { slip: "It got away", outmatched: "Outmatched", missed: "Too slow", early: "Too early", break: "Line snapped", gone: "Gone", range: "Out of reach" };
    function lament(e) {
      const title = failures[e.reason];
      if (!title) return;
      const fish = catalog().species[e.species];
      const rank = rodRank(getWorld().state);
      const needs = e.reason === "outmatched" && fish && !catalog().heavy?.(fish) && fish.requiredRod > rank && fish.requiredRod <= 5
        ? '<div class="hud-result-row">' + icons("rod") + pips(5, fish.requiredRod, { have: rank, tone: "short" }) + '</div>' : '';
      const tip = e.message && e.message !== title ? e.message : e.reason === "missed" ? "Click as soon as the float goes under." : "";
      showResult('<div class="hud-result-find hud-result-miss">' + icons(e.reason === "outmatched" ? "lock" : "wave") + '</div>' +
        resultInfo("", title, needs + (tip ? '<p>' + attr(tip) + '</p>' : '')), "fail", 2.6);
    }

    // One card for the whole haul: the first kind pictured large, the others as small pictures with their counts.
    function haul(e) {
      const { species } = catalog();
      if (!e.count) {
        const torn = e.torn?.[0];
        showResult('<div class="hud-result-find hud-result-miss">' + icons("net") + '</div>' + resultInfo("", torn ? "Tore through" : "Empty net",
          '<p>' + attr(torn ? "The " + torn + " is too big for a net." : "Throw it over small fish near the surface.") + '</p>'), "fail", 2.4);
        return;
      }
      const lead = e.caught[0];
      const total = {};
      for (const got of e.caught) for (const [id, n] of got.gained) total[id] = (total[id] || 0) + n;
      const others = e.caught.slice(1, 6).map((got) => '<span class="hud-thumb" title="' + attr(species[got.species]?.name || "") + '">' + picture(got.species) + '<b class="hud-badge">' + got.count + '</b></span>').join("");
      const isNew = e.caught.some((got) => got.first || got.shiny);
      showResult('<div class="hud-result-art">' + picture(lead.species) + (isNew ? '<div class="hud-result-tags"><span class="hud-result-tag">New</span></div>' : '') + '</div>' +
        resultInfo(icons("net") + ' ×' + e.count, (species[lead.species]?.name || "") + (lead.count > 1 ? " ×" + lead.count : ""),
          (others ? '<div class="hud-thumbs">' + others + '</div>' : '') + gains(Object.entries(total), { xp: e.xp || 0 }) +
          (e.torn?.length ? '<p>The ' + attr(e.torn[0]) + ' tore through.</p>' : '')), isNew ? "first" : "catch", isNew ? 4.4 : 3.2);
      const pet = e.caught.find((got) => species[got.species]?.companion && !getWorld().state.tamed[got.species]);
      if (pet) takeCatch(pet.species);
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
      const kind = { catch: "hook", sink: "cannon", raise: "winch", net: "net" }[quest.kind] || "star";
      const verb = { catch: "Catch", sink: "Sink raiders", raise: "Raise finds", net: "Net small fish" }[quest.kind] || "Task";
      const title = fish ? verb + " " + fish.name : verb;
      const need = Math.max(1, quest.need | 0), got = done ? need : clamp(quest.have | 0, 0, need);
      const reward = quest.reward || {};
      return '<article class="hud-quest' + (done ? ' hud-quest-done' : '') + '" title="' + attr(title) + '"><div class="hud-quest-art">' + (fish ? picture(quest.species, true) : icons(kind)) +
        (fish ? '<i class="hud-quest-kind">' + icons(kind) + '</i>' : '') + (done ? '<b class="hud-stamp">Done</b>' : '') + '</div>' +
        '<div class="hud-quest-name">' + attr(title) + '</div><div class="hud-quest-progress">' + (need <= 10 ? pips(need, got) : meter(got / need)) + '<span>' + got + ' / ' + need + '</span></div>' +
        gains(reward.material ? [[reward.material, reward.amount || 0]] : [], { xp: reward.xp || 0, crowns: reward.crowns || 0 }) + '</article>';
    }

    function levelCard(e) {
      const opened = Array.isArray(e.opened) ? e.opened : [];
      const tools = (e.net ? '<span class="hud-chip">' + icons("net") + '<b>Net</b></span>' : '') + (e.harpoon ? '<span class="hud-chip">' + icons("harpoon") + '<b>Harpoon</b></span>' : '') +
        (opened.length ? '<span class="hud-chip" title="Opened at the yard">' + icons("anchor") + '<b>+' + opened.length + '</b></span>' : '');
      const tip = e.harpoon ? "Scroll to the harpoon for turtles and large fish." : e.net ? "Scroll to the net and throw it over small fish." : opened.slice(0, 3).join(", ");
      showResult('<div class="hud-result-find hud-result-level"><b>' + attr(e.level ?? "") + '</b></div>' + resultInfo("Level up", "Level " + (e.level ?? ""),
        (tools ? '<div class="hud-chips">' + tools + '</div>' : '') + (tip ? '<p>' + attr(tip) + '</p>' : '')), "first", 5);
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

    function event(e) {
      if (!e) return;
      gained(e);
      if (e.type === "damage") {
        // The hull bar jolts when the hull is hit.
        const gauge = el("hud-vitals");
        gauge.classList.remove("hud-hit");
        void gauge.offsetWidth;
        gauge.classList.add("hud-hit");
      }
      if (e.type === "net") return haul(e);
      if (e.type === "excavate") return unearth(e);
      if (e.type === "levelup") return levelCard(e);
      if (e.type === "quest") {
        if (e.quest) showResult('<div class="hud-result-quest">' + questCard(e.quest, true) + '</div>', "first", 4.4);
        return;
      }
      if (e.type === "rod") {
        const rank = clamp(e.rank | 0, 1, 5);
        showResult('<div class="hud-result-find">' + icons("rod") + '</div>' + resultInfo("Rod upgraded", e.name || catalog().gear.rod?.levels[rank - 1]?.name || "Rod",
          '<div class="hud-result-row">' + pips(5, rank - 1) + '<em>→</em>' + pips(5, rank, { tone: "new" }) + '</div>'), "first", 4.6);
        return;
      }
      if (e.type === "catch") {
        celebrate(e);
        const fish = catalog().species?.[e.species];
        if (fish?.companion && !getWorld().state.tamed[e.species]) takeCatch(e.species);
      } else if (e.type === "escape" && failures[e.reason]) {
        lament(e);
      } else if (e.message && !["cast", "bite", "tug", "passive", "dig", "harpoon"].includes(e.type)) {
        const danger = ["damage", "escape", "wreck", "boss", "omen"].includes(e.type);
        const good = ["harvest", "tame", "discovery", "purchase", "dock", "sunk", "slain", "treasure"].includes(e.type);
        toast(e.message, { tone: danger ? "danger" : good ? "good" : "normal" });
      }
    }

    // ---- at sea

    function showPrompt(copy, icon = "hook", className = "", key = "") {
      const signature = copy + icon + className + key;
      if (lastPrompt === signature) return;
      lastPrompt = signature;
      prompt.hidden = !copy;
      el("hud-prompt-text").textContent = copy;
      el("hud-prompt-icon").setAttribute("href", "#h-icon-" + icon);
      const cap = el("hud-prompt-key");
      cap.hidden = !key;
      cap.textContent = key;
      prompt.className = "hud-prompt" + (className ? " " + className : "");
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
        el("hud-boss-icon").setAttribute("href", stalking ? "#h-icon-eye" : "#h-icon-skull");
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
      const hullLabel = Math.ceil(b.hull) + " / " + b.maxHull;
      if (el("hud-hull-count").textContent !== hullLabel) el("hud-hull-count").textContent = hullLabel;
      el("hud-hull-meter").style.transform = "scaleX(" + hull + ")";
      el("hud-vitals").classList.toggle("hud-hull-low", hull < 0.4);
      const { xpForLevel, MAX_LEVEL, NET_LEVEL } = catalog();
      const HARPOON_LEVEL = catalog().HARPOON_LEVEL ?? 5;
      const top = s.level >= MAX_LEVEL, floor = xpForLevel(s.level), next = xpForLevel(s.level + 1);
      if (el("hud-level").textContent !== String(s.level)) el("hud-level").textContent = s.level;
      el("hud-xp-meter").style.transform = "scaleX(" + (top ? 1 : clamp((s.xp - floor) / Math.max(1, next - floor), 0, 1)) + ")";
      const xpLabel = top ? "max" : Math.floor(s.xp - floor) + " / " + (next - floor);
      if (el("hud-xp-count").textContent !== xpLabel) el("hud-xp-count").textContent = xpLabel;
      const tool = el("hud-tool");
      if (tool.dataset.tool !== s.tool) {
        const [icon, name] = toolLook[s.tool] || toolLook.rod;
        tool.dataset.tool = s.tool;
        el("hud-tool-icon").setAttribute("href", "#h-icon-" + icon);
        el("hud-tool-name").textContent = name;
      }
      const tools = "Rod" + (s.level >= NET_LEVEL ? " / net" : "") + (s.level >= HARPOON_LEVEL ? " / harpoon" : "") + " / gun";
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
      if (s.line?.phase === "bite") showPrompt("A bite!", "spark", "hud-biting", "Click");
      else if (s.line?.phase === "towing") showPrompt("It’s pulling the boat", "wave", "hud-towing");
      else if (s.sinking) showPrompt("Going down", "wave", "hud-danger");
      else if (s.boss?.stage === "stalk") showPrompt("It has seen you · sail away", "eye", "hud-danger");
      else if (threat && s.tool === "gun") showPrompt(s.reload < 1 ? "Reloading" : "Fire", "cannon", "hud-danger", s.reload < 1 ? "" : "Click");
      else if (threat) showPrompt("Under fire · take the gun", "cannon", "hud-danger", "Scroll");
      else if (s.digging) showPrompt("Raising · hold still", "winch", "", "Hold E");
      else if (s.digSite && !s.line) showPrompt(s.digSite.progress > 0 ? "Keep raising it" : "Something lies below", "winch", "", "Hold E");
      else if (s.line) showPrompt("Wait for the splash", "hook");
      else if (s.tool === "net" && (s.net || s.netReady < 1)) showPrompt(s.net ? "The net is out" : "Hauling in", "net");
      else if (s.tool === "harpoon" && (s.harpoonReady ?? 1) < 1) showPrompt("Hauling in", "harpoon");
      else if (!docked && w.atPort()) showPrompt("Dock", "anchor", "hud-dockable", "E");
      else if (s.tool === "harpoon" && s.level < HARPOON_LEVEL + 2) showPrompt("Turtles and large fish", "harpoon", "", "Click");
      else if (s.tool === "net" && s.level < NET_LEVEL + 2) showPrompt("Small fish near the surface", "net", "", "Click");
      else if (s.tool === "rod" && !s.catches) showPrompt("Cast near a shoal", "hook", "", "Click");
      else showPrompt("");
    }

    // ---- the field book

    function wallet(s) {
      return chip("crowns", s.credits) + Object.entries(s.materials).filter(([, count]) => count > 0).map(([id, count]) => chip(id, count)).join("");
    }

    // The rod is not bought: it grows with the player. Its rank, its name, when the next one comes, and what this one can hold.
    function rodBlock(s) {
      const { gear, species } = catalog();
      const levels = gear.rod?.levels || [];
      const rank = clamp(rodRank(s), 1, Math.max(1, levels.length));
      const next = levels[rank];
      const holds = Object.entries(species).filter(([, item]) => item.requiredRod === rank && !item.hostile && !item.vessel && !item.boss).slice(0, 7)
        .map(([id]) => '<span class="hud-thumb" data-state="' + recordStatus(s, id) + '">' + picture(id, true) + '</span>').join("");
      return '<div class="hud-rod">' + icons("rod") + '<div><strong>' + attr(levels[rank - 1]?.name || "Rod") + '</strong>' +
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
      const pals = Object.entries(s.tamed || {}).filter(([id, tamed]) => tamed && species[id]);
      let html = section("fish", "Catch", held.length ? held.map(([id, count]) => add("fish:" + id, picture(id, true), { badge: count, title: species[id].name })).join("") : '<i class="hud-none"></i>');
      html += section("bag", "Materials", add("mat:crowns", ico("crowns"), { badge: s.credits, title: "Crowns" }) +
        Object.keys(materials).map((id) => add("mat:" + id, ico(id), { badge: s.materials[id] || "", title: matName(id), state: s.materials[id] ? "" : "none" })).join(""));
      html += section("hook", "Bait", baitTiles(s, add)) + rodBlock(s);
      if (pals.length) html += section("heart", "Companions", pals.map(([id]) => add("pal:" + id, picture(id, true), { title: species[id].name, mark: s.companion === id ? icons("tick") : "" })).join(""));
      return { html, keys };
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

    function questsView(w) {
      const quests = Array.isArray(w.state.quests) ? w.state.quests : [];
      return { html: quests.length ? '<div class="hud-quests">' + quests.map((quest) => questCard(quest)).join("") + '</div>' : empty("scroll"), keys: [], plain: true };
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
      let html = '<div class="hud-options"><h2>Art style</h2>' + segmented([["pastel", "Painterly pastel"], ["flat", "Flat-shaded pixel"]], currentStyle, "style", "Art style");
      if (typeof onAudio === "function") html += '<h2>Sound</h2>' + segmented([["on", "On"], ["off", "Off"]], audioEnabled ? "on" : "off", "audio", "Sound");
      html += '<h2>Controls</h2><dl class="hud-guide">' + definition("WASD / arrows", "Sail") +
        definition("Click / Space", "Rod: cast, then click when the float goes under. Net, harpoon: throw. Gun: fire at the cursor") +
        definition("Scroll", "Rod, net (level 3), harpoon (level 5), gun") + definition("Hold RMB", "Bait wheel") +
        definition("Hold E", "Raise what lies under the boat") + definition("E", "Dock at a mooring, a trader's landing or a trading ship") +
        definition("F", "Fire the gun whatever is in hand") + definition("Tab / I", "Field book") + definition("J", "Journal") +
        definition("Q / E", "Previous / next page in the book or the yard") + definition("H", "Show the controls") + definition("V", "Switch art style") +
        definition("Esc", "Close, cast off, or reel in") + '</dl>';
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
        ((catalog().heavy?.(item) ?? item.harpoon) ? fact("harpoon", "Too heavy for a line: needs the harpoon", icons("harpoon", "hud-needs")) : item.requiredRod <= 5 ? fact("rod", "Rod needed: " + (catalog().gear.rod?.levels[item.requiredRod - 1]?.name || item.requiredRod),
          pips(5, item.requiredRod, { have: rank, tone: rank >= item.requiredRod ? "ok" : "short" })) : '') +
        fact("ruler", "Size against your boat", size) +
        fact("star", "Difficulty" + (item.fierce ? " · strikes the hull when it breaks free" : ""), '<span class="hud-stars">' + Array.from({ length: 5 }, (_, i) => icons("star", i < stars ? "on" : "")).join("") + '</span>' +
          (item.fierce ? icons("skull", "hud-fierce") : '')) +
        (item.material ? fact("bag", "Gives " + item.amount + " " + matName(item.material) + (item.value ? " · sells for " + item.value : ""),
          '<div class="hud-chips">' + chip(item.material, item.amount, { sign: "×" }) + (item.value ? chip("crowns", item.value) : '') + '</div>') : '') +
        (item.companion ? fact("heart", item.companion, '<span class="hud-fact-text">' + attr(item.companion) + '</span>') : '') +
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
          button("Scrap", "harvest", id, { disabled: !count || !item.material }) + (item.companion && !s.tamed[id] ? button("Tame", "tame", id, { primary: true, disabled: !count }) : ''),
          item.companion && !s.tamed[id] ? item.companion : "", "hud-bob");
      }
      if (kind === "mat") {
        const crowns = id === "crowns";
        return card(ico(id), "", "×" + have(s, id), matName(id), "", "", crowns ? "Coin of the moorings. Sell a catch, raise a find or finish a task." : materials[id]?.description || "", "hud-art-icon");
      }
      if (kind === "bait") {
        const item = baits[id];
        if (!item) return "";
        const selected = s.equippedBait === id, bare = id === "none";
        return card(baitIco(id), "", bare ? "" : "×" + (s.bait[id] || 0), item.name, docked && !bare ? '<div class="hud-chips">' + chip("crowns", item.price, { short: s.credits < item.price, have: s.credits }) + '</div>' : "",
          button(selected ? "On the hook" : "Use", "selectBait", id, { disabled: selected || (!bare && !s.bait[id]) }) +
          (docked && !bare ? button("Buy", "buyBait", id, { primary: true, disabled: s.credits < item.price }) : ''), item.description, "hud-art-icon");
      }
      if (kind === "pal") {
        const item = species[id];
        if (!item) return "";
        const aboard = s.companion === id;
        return card(picture(id), (chart[item.water?.[0]] || chart.shelf).fill, "Companion", item.name, "",
          aboard ? button("Leave ashore", "equipCompanion", "none") : button("Bring aboard", "equipCompanion", id, { primary: true }), item.companion || "", "hud-bob");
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
          (boat.quiet ? fact("fish", "Quiet: wary creatures let it come closer", pips(5, Math.round(boat.quiet * 5))) : '') + (owned ? '' : costs(boat.cost, s, boat.level));
        const control = current ? button("Sailing", "useBoat", id, { disabled: true })
          : owned ? button("Launch", "useBoat", id, { primary: true })
          : button("Build", "buyBoat", id, { primary: !locked, disabled: locked || !affordability(boat.cost, s) });
        return card(boatArt(boat), "", lv(boat.level, locked), boat.name, body, control, boat.blurb, "hud-art-boat");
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
        return card(icons(gearIcon[id] || "hammer"), "", (n + 1) + " / " + kit.levels.length, level.name, body, control,
          id === "cannon" || id === "sounder" ? level.description : "", "hud-art-icon");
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
      if (book.tab === "bag") return JSON.stringify([s.inventory, s.materials, s.credits, s.tamed, s.companion, s.bait, s.equippedBait, s.gear?.rod, s.level, docked]);
      if (book.tab === "journal") return JSON.stringify([s.known, s.seen, s.caught, journalWater, s.gear?.rod]);
      if (book.tab === "quests") return JSON.stringify(s.quests || null);
      if (book.tab === "curios") return JSON.stringify(s.curios || null);
      return "";
    }

    const bookViews = { bag: bagView, journal: journalView, quests: questsView, curios: curiosView, options: optionsView };

    function renderBook(keepScroll = true) {
      const w = getWorld();
      const main = el("hud-book-main"), detail = el("hud-book-detail");
      const scroll = keepScroll ? main.scrollTop : 0;
      const view = bookViews[book.tab](w);
      if (!view.keys.includes(book.pick[book.tab])) book.pick[book.tab] = view.keys[0] ?? null;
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

    function gearTrack(id, s, add) {
      const kit = catalog().gear[id];
      if (!kit) return "";
      const rank = s.gear[id] || 0;
      return section(gearIcon[id] || "hammer", kit.name, kit.levels.map((level, n) => {
        const key = "gear:" + id + ":" + n;
        const state = n < rank ? "owned" : n === rank ? (s.level < (level.level || 1) ? "locked" : "next") : "later";
        return add(key, icons(gearIcon[id] || "hammer") + '<span class="hud-tile-rank">' + (n + 1) + '</span>', { state, title: level.name, pv: previewFor(key, s),
          mark: state === "owned" ? icons("tick") : state === "locked" || state === "later" ? icons("lock") : "", badge: state === "owned" ? "" : "Lv " + (level.level || 1) });
      }).join(""), "hud-track");
    }

    function sellTiles(s, add) {
      const { species } = catalog();
      const held = Object.entries(s.inventory).filter(([id, amount]) => amount > 0 && species[id]);
      return held.length ? held.map(([id, count]) => add("sell:" + id, picture(id, true), { badge: count, title: species[id].name })).join("") : '<i class="hud-none"></i>';
    }

    const yardViews = {
      hull(w, add) {
        const s = w.state;
        return '<div class="hud-grid">' + catalog().boats.list.map((boat) => {
          const owned = s.boats[boat.id], current = s.boatId === boat.id, locked = s.level < boat.level;
          return add("boat:" + boat.id, boatArt(boat), { state: current ? "current" : owned ? "owned" : locked ? "locked" : "next", title: boat.name, pv: previewFor("boat:" + boat.id, s),
            badge: owned ? "" : "Lv " + boat.level, mark: current ? icons("anchor") : owned ? icons("tick") : locked ? icons("lock") : "", cls: "hud-tile-boat" });
        }).join("") + '</div>';
      },
      gun: (w, add) => gearTrack("cannon", w.state, add),
      rod(w, add) {
        const s = w.state;
        return rodBlock(s) + section("hook", "Bait", baitTiles(s, add)) + gearTrack("sounder", s, add);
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
      trade(w, add) {
        const s = w.state;
        return section("coin", "Sell", sellTiles(s, add)) + section("hook", "Bait", baitTiles(s, add));
      },
      repair(w) {
        const s = w.state, cost = w.getRepairCost?.() ?? 0, damaged = s.boat.hull < s.boat.maxHull;
        return '<div class="hud-repair">' + icons("hull") + meter(s.boat.hull / Math.max(1, s.boat.maxHull), s.boat.hull < s.boat.maxHull * 0.4 ? "hud-low" : "") +
          '<output>' + Math.ceil(s.boat.hull) + ' / ' + s.boat.maxHull + '</output>' + (damaged ? '<div class="hud-chips">' + chip("crowns", cost, { short: cost > s.credits, have: s.credits }) + '</div>' : '') +
          '<div class="hud-card-actions">' + button(damaged ? "Repair" : "Hull intact", "repair", "", { primary: damaged, disabled: !damaged || cost > s.credits }) + '</div></div>';
      }
    };

    function yardSignature(w) {
      const s = w.state;
      return JSON.stringify([dockside.tab, s.credits, s.materials, s.level, s.gear, s.boatId, s.boats, s.decos, s.wearing, s.inventory, s.bait, s.equippedBait, Math.ceil(s.boat.hull), s.boat.maxHull, s.look, s.dockAt]);
    }

    function renderYard(keepScroll = true) {
      const w = getWorld(), s = w.state;
      const main = el("hud-yard-main"), detail = el("hud-yard-detail");
      const scroll = keepScroll ? main.scrollTop : 0;
      const keys = [];
      const html = yardViews[dockside.tab](w, (key, picture, o) => { keys.push(key); return tile(key, picture, o); });
      if (!keys.includes(dockside.pick[dockside.tab])) {
        // Start on what matters: the hull being sailed, or the next level of a piece of gear.
        dockside.pick[dockside.tab] = keys.find((key) => key === "boat:" + s.boatId) ?? keys.find((key) => { const [kind, id, n] = key.split(":"); return kind === "gear" && Number(n) === (s.gear[id] || 0); }) ?? keys[0] ?? null;
      }
      const pick = dockside.pick[dockside.tab];
      el("hud-yard-kicker").textContent = { home: "Home mooring", island: "Trader's landing", ship: "Trading ship" }[s.dockAt?.kind] || "Docked";
      el("hud-yard-title").textContent = s.dockAt?.name || s.port?.name || "The yard";
      el("hud-yard-tabs").innerHTML = yardTabs.map(([id, icon, name]) => '<button type="button" class="hud-tab" data-hud-action="yardTab" data-hud-id="' + id + '" aria-pressed="' + (id === dockside.tab) +
        '" title="' + name + '" aria-label="' + name + '">' + icons(icon) + '</button>').join("");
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
      if (yardPanels[name]) return docked ? (dockside.tab = yardPanels[name], renderYard(false), true) : dock(yardPanels[name]) || (toast("Sail to a mooring, a trader's landing or a trading ship", { duration: 2.6 }), false);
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

    function changeStyle(next) {
      currentStyle = next === "flat" ? "flat" : "pastel";
      onStyle?.(currentStyle);
      if (dialog.open && book.tab === "options") renderBook();
      else toast(currentStyle === "flat" ? "Flat-shaded pixel" : "Painterly pastel", { duration: 2 });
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

    function cycle(step) {
      if (dialog.open) {
        const at = bookTabs.findIndex(([id]) => id === book.tab);
        book.tab = bookTabs[(at + step + bookTabs.length) % bookTabs.length][0];
        renderBook(false);
      } else if (docked) {
        const at = yardTabs.findIndex(([id]) => id === dockside.tab);
        dockside.tab = yardTabs[(at + step + yardTabs.length) % yardTabs.length][0];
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
        case "style":
          changeStyle(id);
          return;
        case "audio":
          audioEnabled = id === "on";
          onAudio?.(audioEnabled);
          renderBook();
          return;
        case "newVoyage":
          if (id === "confirmed") {
            undock();
            close();
            book.pick = {};
            dockside.pick = {};
            journalWater = "all";
            clearCatch();
            results.length = 0;
            while (toasts.length) toasts.shift().node.remove();
            onNewVoyage?.();
          } else {
            confirmingNew = id !== "cancel";
            renderBook();
          }
          return;
        case "sellAll":
          for (let guard = 0; guard < 999 && w.state.inventory[id] > 0; guard++) if (!w.interact("sell", id)) break;
          if (id === lastFish) clearCatch();
          refresh(scope, trigger);
          return;
        default:
          break;
      }
      const done = w.interact(name, id);
      if (done && (name === "harvest" || name === "tame" || name === "sell") && id === lastFish && !w.state.inventory[id]) clearCatch();
      refresh(scope, trigger);
    }

    // ---- the bait wheel

    function setRadial(visible, x, y) {
      radial.hidden = !visible;
      if (!visible) {
        rmbStart = null;
        radialSelection = null;
        return;
      }
      if (dialog.open || docked) {
        radial.hidden = true;
        return;
      }
      const s = getWorld().state;
      const { baits } = catalog();
      rmbStart = Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
      radial.style.setProperty("--radial-y", clamp(y ?? innerHeight * 0.55, 145, Math.max(145, innerHeight - 150)) + "px");
      radialChoices = Object.entries(baits).map(([id, bait]) => ({
        label: bait.name, detail: id === "none" ? "" : String(s.bait[id] || 0), icon: baitIco(id),
        action: "selectBait", id, selected: id === s.equippedBait, disabled: id !== "none" && !s.bait[id]
      }));
      el("hud-radial-items").innerHTML = radialChoices.map((choice, index) => {
        const angle = -Math.PI / 2 + Math.PI * 2 * index / radialChoices.length;
        choice.angle = angle;
        return '<button class="hud-radial-choice" type="button" data-hud-action="' + choice.action + '" data-hud-id="' +
          attr(choice.id) + '" data-radial-index="' + index + '" style="--rx:' + Math.round(Math.cos(angle) * 86) +
          'px;--ry:' + Math.round(Math.sin(angle) * 86) + 'px" aria-pressed="' + Boolean(choice.selected) + '" title="' + attr(choice.label) + '" aria-label="' + attr(choice.label) + '"' +
          (choice.disabled ? ' disabled' : '') + '>' + choice.icon + (choice.detail ? '<small>' + attr(choice.detail) + '</small>' : '') + '</button>';
      }).join("");
    }

    function aimRadial(x, y) {
      if (radial.hidden) return null;
      const choice = document.elementFromPoint(x, y)?.closest("[data-radial-index]");
      let index = choice ? Number(choice.dataset.radialIndex) : null;
      if (index === null && rmbStart) {
        const dx = x - rmbStart.x;
        const dy = y - rmbStart.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 33 && distance < 205) {
          const f = Math.atan2(dy, dx) + (5 * Math.PI / 2);
          index = Math.round(f * radialChoices.length / (Math.PI * 2)) % radialChoices.length;
        }
      }
      if (index !== null && !radialChoices[index]) index = null;
      if (index !== radialSelection) {
        radial.querySelector('[data-radial-aim="true"]')?.removeAttribute("data-radial-aim");
        if (index !== null && !radialChoices[index].disabled) {
          radial.querySelector('[data-radial-index="' + index + '"]')?.setAttribute("data-radial-aim", "true");
        }
        radialSelection = index;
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
        if (!e.repeat && getWorld().state.line) { action("cancelLine", "", "sea"); return true; }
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
      if (e.repeat) return layered || ["i", "j", "h", "v"].includes(key);
      if (key === "i") return open("bag");
      if (key === "j") return open("journal");
      if (layered && (key === "q" || key === "e")) { cycle(key === "q" ? -1 : 1); return true; }
      if (key === "h" && !layered) { setHelp(help.dataset.open !== "true"); return true; }
      if (key === "v") {
        changeStyle(currentStyle === "pastel" ? "flat" : "pastel");
        return true;
      }
      return false;
    }

    function update(dt) {
      const w = getWorld();
      if (!w?.state) return;
      uiTime += Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
      if (uiTime >= lastClocks + 0.055) {
        lastClocks = uiTime;
        if (docked && !w.atPort()) undock();
        updateStatus(w);
        if (catchEnds >= 0 && (uiTime > catchEnds || !w.state.inventory[lastFish])) clearCatch();
        if (noticeEnds >= 0 && uiTime > noticeEnds) { el("hud-dialog-notice").hidden = true; el("hud-yard-notice").hidden = true; noticeEnds = -1; }
        if (resultEnds >= 0 && uiTime > resultEnds) {
          if (results.length) present(results.shift());
          else { result.hidden = true; resultEnds = -1; }
        }
        for (let i = toasts.length - 1; i >= 0; i -= 1) {
          if (toasts[i].until < uiTime) toasts.splice(i, 1)[0].node.remove();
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
    el("hud-catch-dismiss").addEventListener("click", clearCatch);
    el("hud-help-button").addEventListener("click", () => setHelp(help.dataset.open !== "true"));
    prompt.addEventListener("click", () => { if (canDock()) dock(); });
    // Esc pressed with the focus somewhere the game's own key handler does not see.
    dialog.addEventListener("cancel", (e) => { e.preventDefault(); if (uiTime !== escapeAt) close(); });
    yard.addEventListener("cancel", (e) => { e.preventDefault(); if (uiTime !== escapeAt && !dialog.open) undock(); });
    root.hidden = false;
    update(0);
    return { update, event, isBlocking: () => dialog.open || docked || !radial.hidden, isPaused: () => dialog.open || docked, isDocked: () => docked, canDock, dock, undock,
      open, close, setRadial, aimRadial, radialActive: () => !radial.hidden, commitRadial, keyboard, toast };
  }

  globalThis.HushHUD = { create };
})();
