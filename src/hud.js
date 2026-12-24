/* PROTOTYPE - NOT FOR PRODUCTION
   Question: Can quiet sailing and one-chance encounters share a readable interface?
   Date: 2026-12-07 */
(() => {
  "use strict";

  const chart = {
    shelf: { type: "Open water", color: "#b8deb3", fill: "#355548" },
    kelp: { type: "Kelp beds", color: "#bad185", fill: "#4e5d39" },
    shoal: { type: "Shallow water", color: "#e5ca8c", fill: "#647653" },
    current: { type: "Strong current", color: "#accfef", fill: "#345d66" },
    trench: { type: "Deep water", color: "#b8afe5", fill: "#242d4c" },
    reef: { type: "Coral shallows", color: "#8fe6d8", fill: "#2f6f72" },
    mangrove: { type: "Root swamp", color: "#c2b47a", fill: "#4a4a2c" },
    ice: { type: "Cold water", color: "#dceef4", fill: "#4c6a78" }
  };
  const journalWaters = [["all", "All waters"], ["shelf", "Shelf"], ["reef", "Reef"], ["kelp", "Kelp"], ["mangrove", "Roots"],
    ["shoal", "Shoals"], ["current", "Current"], ["trench", "Trench"], ["ice", "Frost"]];
  const journalRecords = [["all", "All records"], ["known", "Identified"], ["seen", "Sightings"],
    ["unknown", "Undiscovered"]];
  const panels = {
    hold: ["Below deck", "Cargo hold"],
    dock: ["Shore leave", "Outfitter"],
    tackle: ["On deck", "Tackle"],
    boat: ["Shipwright", "Boat yard"],
    journal: ["Voyage records", "Field journal"],
    settings: ["Hushwater", "Options"]
  };
  const hotkeys = { i: "hold", o: "dock", q: "tackle", j: "journal", b: "boat" };
  const icons = (id) => '<svg aria-hidden="true"><use href="#h-icon-' + id + '"/></svg>';
  const attr = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const fieldName = (entry, fallback) => entry?.name ?? entry ?? fallback;
  const button = (name, action, id, { primary = false, disabled = false } = {}) =>
    '<button type="button" class="hud-action' + (primary ? ' hud-primary' : '') + '" data-hud-action="' + action +
    '" data-hud-id="' + attr(id) + '"' + (disabled ? ' disabled' : '') + '>' + attr(name) + '</button>';
  // `extra` is ready-made HTML that goes under the subtitle (cost chips); `tone` adds a class to the row.
  const row = (title, subtitle, actions = "", extra = "", tone = "") =>
    '<div class="hud-row hud-row-choices' + (tone ? ' ' + tone : '') + '"><div><div class="hud-row-name">' + attr(title) + '</div>' +
    (subtitle ? '<span class="hud-row-sub">' + attr(subtitle) + '</span>' : '') + extra +
    '</div>' + (actions ? '<div class="hud-row-actions">' + actions + '</div>' : '') + '</div>';
  const definition = (label, value) => value ? '<dt>' + attr(label) + '</dt><dd>' + attr(value) + '</dd>' : "";

  function create({ world, onStyle, onNewVoyage, onAudio, style = "pastel", audio = true, art = {} }) {
    const el = (id) => document.getElementById(id);
    const root = el("hush-hud");
    const dialog = el("hud-dialog");
    const body = el("hud-dialog-body");
    const notice = el("hud-dialog-notice");
    const radar = el("hud-radar");
    const map = radar.getContext("2d");
    const radial = el("hud-radial");
    const prompt = el("hud-prompt");
    const catchTray = el("hud-catch");
    const result = el("hud-result");
    let resultEnds = -1;
    const toastList = el("hud-toast-list");
    const dockButton = root.querySelector('[data-hud-panel="dock"]');
    const getWorld = typeof world === "function" ? world : () => world;
    const catalog = () => globalThis.HushWorld;
    let openPanel = null;
    let outfitterTab = "craft";
    let journalEntry = null;
    let journalWater = "all";
    let journalRecord = "all";
    let journalSearch = "";
    let confirmingNew = false;
    let rmbStart = null;
    let radialChoices = [];
    let lastFish = null;
    let currentStyle = style === "flat" ? "flat" : "pastel";
    let audioEnabled = audio;
    let field = [];
    let lastField = -1;
    let lastRadar = -1;
    let lastClocks = -1;
    let uiTime = 0;
    let catchEnds = -1;
    let noticeEnds = -1;
    let lastPrompt = "";
    let lastBiome = null;
    let previousWorld = null;
    let depthValue = null;
    let panelSignature = "";
    let radialSelection = null;
    const toasts = [];

    function picture(id) {
      const source = typeof art === "function" ? art(id) : art[id];
      return source ? '<img src="' + attr(source) + '" alt="" draggable="false">' : icons("fish");
    }

    function toast(message, { tone = "normal", duration = 3.6 } = {}) {
      if (!message || toasts.some((entry) => entry.node.textContent === message)) return;
      const node = document.createElement("div");
      node.className = "hud-toast";
      node.dataset.tone = tone;
      node.textContent = message;
      toastList.append(node);
      toasts.push({ node, until: uiTime + duration });
      if (toasts.length > 3) toasts.shift().node.remove();
      if (dialog.open) {
        notice.textContent = message;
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

    // The card in the middle of the screen: what came up, what it gave, or why it got away.
    function showResult(html, tone, seconds) {
      result.innerHTML = html;
      result.dataset.tone = tone;
      result.hidden = false;
      result.style.animation = "none";
      void result.offsetWidth;
      result.style.animation = "";
      resultEnds = uiTime + seconds;
    }

    function celebrate(e) {
      const { species, materials } = catalog();
      const fish = species[e.species];
      if (!fish) return;
      const tags = (e.first ? '<span class="hud-result-tag">New discovery · added to the journal</span>' : '') +
        (e.shiny ? '<span class="hud-result-tag hud-result-shiny">Shiny!</span>' : '');
      const gains = (e.gained || []).map(([id, n]) => '<span class="hud-mat"><strong>+' + n + '</strong>' + attr(fieldName(materials[id], id)) + '</span>').join("") +
        '<span class="hud-mat"><strong>+' + (e.xp || 0) + '</strong>experience</span>';
      showResult('<div class="hud-result-art' + (e.shiny ? ' hud-result-glow' : '') + '">' + picture(e.species) + '</div>' +
        '<div class="hud-result-info">' + tags + '<div class="hud-eyebrow">' + attr(fish.rarity) + ' · caught ×' + (e.total || 1) + '</div>' +
        '<strong>' + attr(fish.name) + '</strong><div class="hud-mat-list">' + gains + '</div></div>',
        e.first || e.shiny ? "first" : "catch", e.first || e.shiny ? 4.6 : 2.8);
    }

    const failures = { slip: "It got away", outmatched: "Outmatched", missed: "Too slow", early: "Too early", break: "Line snapped", gone: "Gone", range: "Out of reach" };
    function lament(e) {
      const title = failures[e.reason];
      if (!title) return;
      const fish = catalog().species[e.species];
      const tip = e.reason === "outmatched" && fish ? "The " + fish.name + " needs a " + (catalog().gear.rod.levels[fish.requiredRod - 1]?.name || "stronger rod") + ". Build one at the outfitter."
        : e.reason === "missed" ? "Click as soon as the float goes under." : e.message;
      showResult('<div class="hud-result-info"><div class="hud-eyebrow">No catch</div><strong>' + attr(title) + '</strong><p>' + attr(tip) + '</p></div>', "fail", 2.6);
    }

    // One card for the whole haul: the first kind pictured, the rest listed under it.
    function haul(e) {
      const { species, materials } = catalog();
      if (!e.count) {
        const torn = e.torn?.[0];
        showResult('<div class="hud-result-info"><div class="hud-eyebrow">Fishing net</div><strong>' + (torn ? "Tore through" : "Nothing in the net") + '</strong><p>' +
          attr(torn ? "The " + torn + " is too big or too strong for a net. It needs a rod." : "Throw it over small fish that have come up near the surface.") + '</p></div>', "fail", 2.4);
        return;
      }
      const lead = e.caught[0];
      const total = {};
      for (const got of e.caught) for (const [id, n] of got.gained) total[id] = (total[id] || 0) + n;
      const gains = Object.entries(total).map(([id, n]) => '<span class="hud-mat"><strong>+' + n + '</strong>' + attr(fieldName(materials[id], id)) + '</span>').join("") +
        '<span class="hud-mat"><strong>+' + (e.xp || 0) + '</strong>experience</span>';
      const lines = e.caught.slice(0, 4).map((got) => '<li><b>' + attr(species[got.species]?.name || got.species) + '</b> ×' + got.count +
        (got.first ? ' <em>new</em>' : '') + (got.shiny ? ' <em>shiny</em>' : '') + '</li>').join("") +
        (e.caught.length > 4 ? '<li>and ' + (e.caught.length - 4) + ' more kinds</li>' : '');
      const fresh = e.caught.some((got) => got.first || got.shiny);
      showResult('<div class="hud-result-art">' + picture(lead.species) + '</div><div class="hud-result-info"><div class="hud-eyebrow">In the net · ' + e.count + ' caught</div>' +
        '<strong>' + attr(species[lead.species]?.name || "") + (e.count > lead.count ? ' +' + (e.count - lead.count) + ' more' : lead.count > 1 ? ' ×' + lead.count : '') + '</strong>' +
        (e.caught.length > 1 ? '<ul class="hud-result-list">' + lines + '</ul>' : '') + '<div class="hud-mat-list">' + gains + '</div>' +
        (e.torn?.length ? '<p>The ' + attr(e.torn[0]) + ' tore through. It needs a rod.</p>' : '') + '</div>', fresh ? "first" : "catch", fresh ? 4.4 : 3.2);
      const pet = e.caught.find((got) => species[got.species]?.companion && !getWorld().state.tamed[got.species]);
      if (pet) takeCatch(pet.species);
    }

    // What the winch brought up.
    function unearth(e) {
      const { materials, curios, digKinds } = catalog();
      const curio = curios?.[e.curio];
      const gains = '<span class="hud-mat"><strong>+' + e.crowns + '</strong>crowns</span>' +
        (e.gained || []).map(([id, n]) => '<span class="hud-mat"><strong>+' + n + '</strong>' + attr(fieldName(materials[id], id)) + '</span>').join("") +
        '<span class="hud-mat"><strong>+' + (e.xp || 0) + '</strong>experience</span>';
      showResult('<div class="hud-result-find">' + icons(curio ? "spark" : "winch") + '</div><div class="hud-result-info">' +
        (curio ? '<span class="hud-result-tag">Curio · kept in the boat yard</span>' : '') +
        '<div class="hud-eyebrow">' + attr(digKinds?.[e.kind]?.name || "From the sea floor") + ' · raised</div>' +
        '<strong>' + attr(curio ? curio.name : "Brought up from the bottom") + '</strong>' + (curio ? '<p>' + attr(curio.description) + '</p>' : '') +
        '<div class="hud-mat-list">' + gains + '</div></div>', curio ? "first" : "catch", curio ? 5.2 : 3.6);
    }

    function event(e) {
      if (!e) return;
      if (e.type === "damage") {
        // The hull bar jolts when the hull is hit.
        const gauge = el("hud-vitals");
        gauge.classList.remove("hud-hit");
        void gauge.offsetWidth;
        gauge.classList.add("hud-hit");
      }
      if (e.type === "net") return haul(e);
      if (e.type === "excavate") return unearth(e);
      if (e.type === "catch") {
        celebrate(e);
        const fish = catalog().species?.[e.species];
        if (fish?.companion && !getWorld().state.tamed[e.species]) takeCatch(e.species);
      } else if (e.type === "escape" && failures[e.reason]) {
        lament(e);
      } else if (e.type === "levelup") {
        toast(e.message, { tone: "good", duration: 6 });
      } else if (e.message && !["cast", "bite", "tug", "passive"].includes(e.type)) {
        const danger = ["damage", "escape", "wreck", "boss", "omen"].includes(e.type);
        const good = ["harvest", "tame", "discovery", "purchase", "dock", "sunk", "slain", "treasure"].includes(e.type);
        if (e.type === "dig") return;
        toast(e.message, { tone: danger ? "danger" : good ? "good" : "normal" });
      }
    }

    function showPrompt(copy, icon = "hook", className = "") {
      const signature = copy + icon + className;
      if (lastPrompt === signature) return;
      lastPrompt = signature;
      el("hud-prompt-text").textContent = copy;
      el("hud-prompt-icon").setAttribute("href", "#h-icon-" + icon);
      prompt.className = "hud-prompt" + (className ? " " + className : "");
    }

    function updateStatus(w) {
      const s = w.state;
      const b = s.boat;
      const biome = chart[s.biome] || chart.shelf;
      if (lastBiome !== s.biome) {
        el("hud-biome").textContent = fieldName(catalog().biomes[s.biome], "The Verdant Shelf");
        el("hud-biome-type").textContent = biome.type;
        el("hud-biome-dot").style.background = biome.color;
        lastBiome = s.biome;
      }
      const depth = s.line ? Math.round((s.line.depth ?? 0) * 100) : null;
      if (depthValue !== depth) {
        depthValue = depth;
        const text = el("hud-chart-depth");
        text.hidden = depth === null;
        text.textContent = depth === null ? "" : "Line at " + depth + "% depth";
      }
      const hull = clamp(b.hull / Math.max(1, b.maxHull), 0, 1);
      const hullLabel = Math.ceil(b.hull) + " / " + b.maxHull;
      if (el("hud-hull-count").textContent !== hullLabel) el("hud-hull-count").textContent = hullLabel;
      el("hud-hull-meter").style.transform = "scaleX(" + hull + ")";
      el("hud-vitals").classList.toggle("hud-hull-low", hull < 0.4);
      dockButton.classList.toggle("hud-at-port", w.atPort());
      const { xpForLevel, MAX_LEVEL, NET_LEVEL } = catalog();
      const top = s.level >= MAX_LEVEL, floor = xpForLevel(s.level), next = xpForLevel(s.level + 1);
      if (el("hud-level").textContent !== String(s.level)) el("hud-level").textContent = s.level;
      el("hud-xp-meter").style.transform = "scaleX(" + (top ? 1 : clamp((s.xp - floor) / (next - floor), 0, 1)) + ")";
      const xpLabel = top ? "max" : Math.floor(s.xp - floor) + " / " + (next - floor);
      if (el("hud-xp-count").textContent !== xpLabel) el("hud-xp-count").textContent = xpLabel;
      const tool = el("hud-tool");
      if (tool.dataset.tool !== s.tool) {
        tool.dataset.tool = s.tool;
        el("hud-tool-icon").setAttribute("href", "#h-icon-" + (s.tool === "gun" ? "harpoon" : s.tool === "net" ? "net" : "hook"));
        el("hud-tool-name").textContent = s.tool === "gun" ? "Ship's gun" : s.tool === "net" ? "Fishing net" : "Fishing rod";
      }
      const hasNet = s.level >= NET_LEVEL;
      if (root.dataset.net !== String(hasNet)) {
        root.dataset.net = hasNet;
        el("hud-guide-tools").innerHTML = "<kbd>Scroll</kbd> " + (hasNet ? "Rod / net / gun" : "Rod / gun");
      }
      // The winch: a bar while something is under the hull, filling while E is held.
      const site = s.digging || s.digSite;
      el("hud-dig").hidden = !site;
      if (site) {
        el("hud-dig").classList.toggle("hud-dig-idle", !s.digging);
        const digName = (catalog().digKinds?.[site.kind]?.name || "Something below") + (s.digging ? " · raising" : site.progress > 0 ? " · paused" : "");
        if (el("hud-dig-name").textContent !== digName) el("hud-dig-name").textContent = digName;
        el("hud-dig-meter").style.transform = "scaleX(" + clamp(site.progress, 0, 1) + ")";
        el("hud-dig-count").textContent = Math.round(site.progress * 100) + "%";
      }
      el("hud-boss").hidden = !s.boss?.active;
      if (s.boss?.active) {
        el("hud-boss-name").textContent = catalog().species[s.boss.species]?.name || "";
        el("hud-boss-meter").style.transform = "scaleX(" + clamp(s.boss.health / s.boss.maxHealth, 0, 1) + ")";
      }

      if (s.line?.phase === "bite") showPrompt("A bite! Click to hook", "spark", "hud-biting");
      else if (s.line?.phase === "towing") showPrompt("It’s pulling the boat", "wave", "hud-towing");
      else if (s.sinking) showPrompt("The boat is going down", "wave", "hud-danger");
      else if (s.tool === "gun") showPrompt(s.reload < 1 ? "Reloading…" : "Click to fire · scroll for the rod", "harpoon", s.boss?.active ? "hud-danger" : "");
      else if (s.boss?.active || s.shots?.some((shot) => shot.enemy)) showPrompt("Under fire · scroll to the gun and click to shoot", "harpoon", "hud-danger");
      else if (s.digging) showPrompt("Raising it · keep holding E and keep the boat still", "winch");
      else if (s.digSite && !s.line) showPrompt(s.digSite.progress > 0 ? "Hold E to go on raising it" : "Something lies on the bottom here · hold E to raise it", "winch");
      else if (s.tool === "net") showPrompt(s.net ? "The net is out…" : s.netReady < 1 ? "Hauling the net back in…" : "Click to throw the net over small fish", "net");
      else if (s.line) showPrompt("Wait for the splash, then click", "hook");
      else if (s.blocked) showPrompt("The current here is too strong for this hull", "lock");
      else if (w.atPort()) showPrompt("Outfitter O · Boat yard B", "anchor");
      else showPrompt("Cast near a shoal", "hook");
    }

    function cacheChart(w) {
      const { x, y } = w.state.boat;
      const fieldNext = [];
      for (let rowIndex = 0; rowIndex < 20; rowIndex += 1) {
        for (let column = 0; column < 20; column += 1) {
          const dx = column * 8.4 + 4.2 - 84;
          const dy = rowIndex * 8.4 + 4.2 - 84;
          if (Math.hypot(dx, dy) > 87) continue;
          const id = w.biomeAt(x + dx * 11.8, y + dy * 11.8);
          fieldNext.push([column * 8.4, rowIndex * 8.4, (chart[id] || chart.shelf).fill]);
        }
      }
      field = fieldNext;
    }

    function radarIcon(x, y, kind, color, size) {
      map.save();
      map.translate(x, y);
      map.strokeStyle = color;
      map.fillStyle = color;
      map.lineWidth = 1.1;
      map.beginPath();
      if (kind === "dock") {
        map.moveTo(0, -6);
        map.lineTo(0, 5);
        map.moveTo(-3, -1);
        map.lineTo(3, -1);
        map.moveTo(-5, 1);
        map.quadraticCurveTo(-4, 6, 0, 5);
        map.quadraticCurveTo(4, 6, 5, 1);
        map.stroke();
      } else if (kind === "diamond") {
        map.moveTo(0, -size);
        map.lineTo(size, 0);
        map.lineTo(0, size);
        map.lineTo(-size, 0);
        map.closePath();
        map.stroke();
      } else {
        map.arc(0, 0, size, 0, Math.PI * 2);
        map.fill();
      }
      map.restore();
    }

    function drawRadar(w) {
      if (!map) return;
      const s = w.state;
      const origin = 84;
      const r = 81;
      const position = (entity) => [origin + (entity.x - s.boat.x) / 11.8, origin + (entity.y - s.boat.y) / 11.8];
      map.clearRect(0, 0, 168, 168);
      map.save();
      map.beginPath();
      map.arc(origin, origin, r, 0, Math.PI * 2);
      map.clip();
      map.fillStyle = "#223e35";
      map.fillRect(0, 0, 168, 168);
      for (const [x, y, fill] of field) {
        map.fillStyle = fill;
        map.fillRect(x, y, 9, 9);
      }
      const shading = map.createRadialGradient(84, 84, 0, 84, 84, 84);
      shading.addColorStop(0, "rgba(7,28,27,.24)");
      shading.addColorStop(1, "rgba(6,23,29,.71)");
      map.fillStyle = shading;
      map.fillRect(0, 0, 168, 168);

      for (const island of s.islands) {
        const [x, y] = position(island);
        if (Math.hypot(x - origin, y - origin) < r + 9) {
          radarIcon(x, y, "dot", "#79916aaf", clamp(island.size / 40, 2, 7));
        }
      }

      map.strokeStyle = "#c7d4af50";
      map.lineWidth = 0.8;
      for (const radius of [24, 48, 72, 80]) {
        map.beginPath();
        map.arc(origin, origin, radius, 0, Math.PI * 2);
        map.stroke();
      }
      map.beginPath();
      map.moveTo(origin, 4);
      map.lineTo(origin, 164);
      map.moveTo(4, origin);
      map.lineTo(164, origin);
      map.stroke();
      const sweep = uiTime * 0.83;
      map.beginPath();
      map.moveTo(origin, origin);
      map.arc(origin, origin, r, sweep - 0.57, sweep);
      map.closePath();
      map.fillStyle = "#b5e6b416";
      map.fill();
      map.beginPath();
      map.moveTo(origin, origin);
      map.lineTo(origin + r * Math.cos(sweep), origin + r * Math.sin(sweep));
      map.strokeStyle = "#b9dda54e";
      map.stroke();
      for (const school of s.schools) {
        if (school.visible === false || school.spent) continue;
        const [x, y] = position(school);
        if (Math.hypot(x - origin, y - origin) < 76) radarIcon(x, y, "dot", "#e5dc9ab8", 1.45);
      }
      for (const creature of s.creatures) {
        if (creature.visible === false || creature.spent) continue;
        const [x, y] = position(creature);
        if (Math.hypot(x - origin, y - origin) < 77) {
          const threat = creature.species === "drowncoil" || creature.species === "raider";
          radarIcon(x, y, "diamond", threat ? "#f0a184" : "#e5cb8e", Math.max(2.4, Math.min(4, creature.size / 90)));
        }
      }
      if (s.port) {
        const [x, y] = position(s.port);
        const distance = Math.hypot(x - origin, y - origin);
        const scale = distance > 72 ? 72 / distance : 1;
        radarIcon(origin + (x - origin) * scale, origin + (y - origin) * scale, "dock", "#e8d095", 6);
      }

      map.save();
      map.translate(origin, origin);
      map.rotate(s.boat.angle);
      map.beginPath();
      map.moveTo(6, 0);
      map.lineTo(-4, -3.5);
      map.lineTo(-2, 0);
      map.lineTo(-4, 3.5);
      map.closePath();
      map.fillStyle = "#fff2be";
      map.shadowBlur = 4;
      map.shadowColor = "#eddba9";
      map.fill();
      map.restore();
      map.restore();
    }

    function price(cost) {
      return Object.entries(cost || {}).filter(([, count]) => count > 0).map(([id, count]) =>
        count + " " + (id === "credits" ? (count === 1 ? "crown" : "crowns") : fieldName(catalog().materials[id], id))
      ).join(" · ");
    }

    // The same price as chips: the level it needs first, then each material, each dimmed while the player is short of it.
    function costs(cost, s, level) {
      const chips = Object.entries(cost || {}).filter(([, count]) => count > 0).map(([id, count]) => {
        const have = id === "credits" ? s.credits : s.materials[id] || 0;
        return '<span class="hud-cost' + (have >= count ? '' : ' hud-cost-short') + '" title="You have ' + have + '">' + count + ' ' +
          attr(id === "credits" ? (count === 1 ? "crown" : "crowns") : fieldName(catalog().materials[id], id)) + '</span>';
      });
      if (level > 1) chips.unshift('<span class="hud-cost hud-cost-level' + (s.level >= level ? '' : ' hud-cost-short') + '">' + (s.level >= level ? 'Level ' : 'Needs level ') + level + '</span>');
      return chips.length ? '<div class="hud-cost-list">' + chips.join("") + '</div>' : "";
    }

    function affordability(cost, s) {
      return Object.entries(cost || {}).every(([id, count]) =>
        (id === "credits" ? s.credits : s.materials[id] || 0) >= count
      );
    }

    function money(s) {
      return '<div class="hud-money">' + icons("coin") + '<span>' + attr(s.credits) + (s.credits === 1 ? ' crown' : ' crowns') + '</span></div>';
    }

    function hold(w) {
      const s = w.state;
      const { species, materials } = catalog();
      const held = Object.entries(s.inventory).filter(([, amount]) => amount > 0);
      const saved = Object.entries(s.tamed || {}).filter(([, tamed]) => tamed);
      const parts = Object.entries(s.materials).filter(([, amount]) => amount > 0);
      let html = money(s) + '<h2>Catch</h2>';
      html += held.length ? held.map(([id, count]) => {
        const item = species[id];
        return row(item.name + " ×" + count, item.rarity + " · sells for " + item.value + " at a landing", button("Scrap · " + item.salvage + " crowns", "harvest", id) +
          (item.companion && !s.tamed[id] ? button("Tame", "tame", id) : ""));
      }).join("") : '<p>Catch something to bring it aboard.</p>';
      html += '<h2>Materials</h2>' + (parts.length ? '<div class="hud-mat-list">' + parts.map(([id, count]) =>
        '<span class="hud-mat"><strong>' + count + '</strong>' + attr(fieldName(materials[id], id)) + '</span>'
      ).join("") + '</div>' : '<p>Every catch gives its parts straight away.</p>');
      html += '<h2>Companions</h2>' + (saved.length ? saved.map(([id]) => {
        const item = species[id];
        const deployed = s.companion === id;
        return row(item.name, item.companion,
          button(deployed ? "Aboard" : "Bring aboard", "equipCompanion", id, { disabled: deployed }));
      }).join("") : '<p>Tame an eligible catch to sail with a companion.</p>');
      return html;
    }

    function segmented(entries, active, action, label) {
      return '<div class="hud-segment" role="group" aria-label="' + attr(label) + '">' + entries.map(([id, label]) =>
        '<button type="button" data-hud-action="' + action + '" data-hud-id="' + attr(id) +
        '" aria-pressed="' + (active === id) + '">' + attr(label) + '</button>'
      ).join("") + '</div>';
    }

    function shop(w) {
      const s = w.state;
      const { gear, baits, species } = catalog();
      const atPort = w.atPort();
      const portName = s.port?.name ?? "the dock";
      let html = money(s);
      if (!atPort) html += '<div class="hud-port-tip">' + icons("anchor") + '<span>Follow the anchor at the edge of the view to ' +
        attr(portName) + ' to craft, trade, and repair.</span></div>';
      html += segmented([["craft", "Craft & repair"], ["trade", "Trade"]], outfitterTab, "dockTab", "Outfitter services");
      if (outfitterTab === "trade") {
        html += '<h2>Bait</h2>';
        html += Object.entries(baits).filter(([id]) => id !== "none").map(([id, item]) =>
          row(item.name + " · " + (s.bait[id] || 0) + " aboard", item.description,
            button("Buy · " + item.price + " crowns", "buyBait", id, { disabled: !atPort || s.credits < item.price }))
        ).join("");
        const held = Object.entries(s.inventory).filter(([, quantity]) => quantity > 0);
        html += '<h2>Sell a catch</h2>';
        html += held.length ? held.map(([id, count]) => {
          const item = species[id];
          return row(item.name + " ×" + count, item.rarity,
            button("Sell · " + item.value + " crowns", "sell", id, { disabled: !atPort }));
        }).join("") : '<p>Your hold is empty.</p>';
        return html;
      }
      const repair = w.getRepairCost?.() ?? 0;
      const damaged = s.boat.hull < s.boat.maxHull;
      html += '<h2>Hull</h2>' + row(damaged ? "Patch the hull" : "Hull intact",
        Math.ceil(s.boat.hull) + " / " + s.boat.maxHull + " integrity",
        button(repair > 0 ? "Repair · " + repair + (repair === 1 ? " crown" : " crowns") : "Repair", "repair", "",
          { disabled: !atPort || !damaged || repair > s.credits }));
      html += '<h2>Workshop</h2>';
      html += Object.entries(gear).map(([id, item]) => {
        const level = s.gear[id] || 0;
        const next = item.levels[level];
        const label = next?.name || item.levels[Math.max(0, level - 1)]?.name || item.name;
        const description = next?.description || item.description;
        const locked = next && s.level < (next.level || 1);
        const fitted = level > 0 && next ? " · now: " + item.levels[level - 1].name : "";
        return row(label + (item.levels.length > 1 ? " · " + (next ? level + 1 : level) + " of " + item.levels.length : ""), description + fitted,
          button(!next ? "Fitted" : locked ? "Level " + next.level : "Fit", "buyGear", id,
            { primary: Boolean(next) && !locked && atPort && affordability(next.cost, s), disabled: !next || locked || !atPort || !affordability(next.cost, s) }),
          next ? costs(next.cost, s, next.level) : "", locked ? "hud-locked" : "");
      }).join("");
      return html;
    }

    function boatYard(w) {
      const s = w.state;
      const { boats } = catalog();
      const atPort = w.atPort();
      const { xpForLevel, MAX_LEVEL, curios } = catalog();
      const floor = xpForLevel(s.level), next = xpForLevel(s.level + 1);
      const traits = (b) => [b.speed !== 1 && "speed ×" + b.speed, b.hull && "hull +" + b.hull, b.luck && "catch +" + Math.round(b.luck * 100) + "%",
        b.guns > 1 && b.guns + " guns", b.power && "shot +" + b.power, b.quiet && "quiet"].filter(Boolean).join(" · ");
      let html = money(s) + '<div class="hud-level-card"><strong>Level ' + s.level + '</strong><span>' +
        (s.level >= MAX_LEVEL ? "Every hull and every gun is open to you." : Math.floor(s.xp - floor) + " / " + (next - floor) + " to level " + (s.level + 1) + " · catch, discover, raise and sink things to level up") +
        '</span></div>';
      if (!atPort) html += '<div class="hud-port-tip">' + icons("anchor") + '<span>Boats are built and launched at the mooring or at a trader\'s landing.</span></div>';
      html += '<h2>Hulls</h2>' + boats.list.map((b) => {
        const owned = s.boats[b.id], current = s.boatId === b.id, locked = s.level < b.level;
        const control = current ? button("Sailing", "useBoat", b.id, { disabled: true })
          : owned ? button("Launch", "useBoat", b.id, { primary: true, disabled: !atPort })
          : locked ? button("Level " + b.level, "buyBoat", b.id, { disabled: true })
          : button("Build", "buyBoat", b.id, { primary: true, disabled: !atPort || !affordability(b.cost, s) });
        return '<div class="hud-boat' + (current ? ' hud-boat-current' : locked ? ' hud-boat-locked' : '') + '"><b>' + b.level + '</b>' +
          row(b.name, [b.blurb, traits(b)].filter(Boolean).join(" · "), control, owned ? "" : costs(b.cost, s, b.level)) + '</div>';
      }).join("");
      html += '<h2>Decorations · ' + (s.materials.glimmer || 0) + ' glimmer</h2><p class="hud-dim">Glimmer comes only from shiny creatures: the bright, wrong-coloured ones.</p>' +
        Object.entries(boats.decos).map(([id, d]) => row(d.name, d.blurb + (s.decos[id] ? "" : " · " + price(d.cost)),
          s.decos[id] ? button(s.wearing[id] ? "Take off" : "Put on", "wearDeco", id) : button("Craft", "buyDeco", id, { primary: true, disabled: !affordability(d.cost, s) }))).join("");
      // What the winch has brought up. The ones not found yet are only counted.
      const kept = Object.keys(curios || {}).filter((id) => s.curios?.[id]);
      html += '<h2>Curios · ' + kept.length + ' of ' + Object.keys(curios || {}).length + '</h2>' +
        (kept.length ? kept.map((id) => '<div class="hud-curio"><b>' + attr(curios[id].name) + '</b><span>' + attr(curios[id].description) + '</span></div>').join("")
          : '<p class="hud-dim">Wrecks, caches and relics lie on the sea floor. Bubbles on the surface give them away: stop over one and hold E.</p>');
      return html;
    }

    function tackle(w) {
      const s = w.state;
      const { baits, gear } = catalog();
      let html = '<h2>Bait</h2>' + Object.entries(baits).map(([id, item]) => {
        const selected = s.equippedBait === id;
        const qty = id === "none" ? "" : " · " + (s.bait[id] || 0);
        return row(item.name + qty, item.description, button(selected ? "On hook" : "Select",
          "selectBait", id, { disabled: selected || (id !== "none" && !s.bait[id]) }));
      }).join("");
      html += '<h2>Rods</h2>' + gear.rod.levels.slice(0, s.gear.rod).map((item, index) => {
        const rank = index + 1;
        const selected = rank === s.equippedRod;
        return row(item.name, item.description, button(selected ? "Equipped" : "Equip", "equipRod", rank, {
          disabled: selected
        }));
      }).join("");
      return html;
    }

    function journal() {
      const { biomes } = catalog();
      const filters = journalWaters.map(([id, label]) =>
        '<button type="button" class="hud-journal-water" data-hud-action="journalWater" data-hud-id="' + attr(id) +
        '" title="' + attr(fieldName(biomes[id], label)) + '" aria-label="' + attr(fieldName(biomes[id], label)) +
        '" aria-pressed="' + (id === journalWater) + '">' +
        (chart[id] ? '<span aria-hidden="true" style="--water-tone:' + chart[id].color + '"></span>' : '') + attr(label) + '</button>'
      ).join("");
      return '<div class="hud-journal-summary"><div id="hud-journal-progress" class="hud-journal-progress"></div>' +
        '<progress id="hud-journal-meter" aria-label="Field journal completion" max="1" value="0"></progress></div>' +
        '<div class="hud-journal-waters" role="group" aria-label="Filter by waters">' + filters + '</div>' +
        '<div class="hud-journal-tools">' +
        '<label>Find a creature<input id="hud-journal-search" type="search" autocomplete="off" spellcheck="false" maxlength="64"' +
        ' placeholder="Identified names" value="' + attr(journalSearch) + '"></label>' +
        '<label>Record status<select id="hud-journal-status">' + journalRecords.map(([id, label]) =>
          '<option value="' + id + '"' + (id === journalRecord ? ' selected' : '') + '>' + label + '</option>'
        ).join("") + '</select></label></div>' +
        '<div class="hud-journal-layout"><div class="hud-journal-index">' +
        '<div id="hud-journal-count" class="hud-journal-count" role="status"></div>' +
        '<div id="hud-journal-list" class="hud-journal-list" role="group" aria-label="Creature entries"></div>' +
        '</div><article id="hud-journal-entry" class="hud-entry" aria-label="Creature notes"></article></div>';
    }

    function recordStatus(state, id) {
      if (state.known[id]) return "known";
      return state.seen?.[id] ? "seen" : "unknown";
    }

    function renderJournalEntry(w) {
      const details = el("hud-journal-entry");
      const { species, gear, baits } = catalog();
      const item = species[journalEntry];
      if (!item) {
        details.innerHTML = '<div class="hud-journal-empty">' + icons("compass") +
          '<h2>No matching records</h2><p>Search an identified name or change the filters.</p>' +
          button("Clear filters", "journalReset", "") + '</div>';
        return;
      }

      const s = w.state;
      const status = recordStatus(s, journalEntry);
      const known = status === "known";
      const water = chart[journalWater] || chart[item.water?.[0]] || chart.shelf;
      const portrait = '<div class="hud-entry-art' + (known ? '' : ' hud-entry-unknown') +
        '" style="--portrait-water:' + water.fill + '">' +
        (status === "unknown" ? '' : picture(journalEntry)) +
        (known ? '' : '<span aria-hidden="true">?</span>') + '</div>';
      if (known) {
        details.innerHTML = portrait + '<div class="hud-eyebrow">' + attr(item.rarity) + '</div><h2>' + attr(item.name) +
          '</h2><p>' + attr(item.description) + '</p><dl>' +
          definition("Water", Array.isArray(item.habitat) ? item.habitat.join(", ") : item.habitat) +
          definition("Bait", fieldName(baits[item.bait], "")) + definition("Companion", item.companion) +
          definition("Rod needed", gear.rod.levels[item.requiredRod - 1]?.name) + definition("Gives", item.material ? item.amount + " " + fieldName(catalog().materials[item.material], "") : "") +
          definition("Caught", s.caught?.[journalEntry] ? "×" + s.caught[journalEntry] : "") + '</dl>';
        return;
      }

      const sounder = gear.sounder?.levels[0]?.name || "Field Lens";
      const seen = status === "seen";
      const hint = seen ? (s.gear.sounder ? "Sail closer to identify this sighting with the " + sounder + "." :
        "Catch it or fit the " + sounder + " to identify a nearby sighting.") : "Explore the listed waters to record a sighting.";
      details.innerHTML = portrait + '<h2>' + (seen ? "Unidentified sighting" : "No sighting yet") + '</h2><p>' + attr(hint) + '</p>';
    }

    function renderJournal(w, resetScroll = false) {
      const list = el("hud-journal-list");
      const scroll = resetScroll ? 0 : list.scrollTop;
      const active = document.activeElement;
      const focusedId = list.contains(active) ? active.dataset.hudId : null;
      const species = Object.entries(catalog().species).filter(([, item]) => !item.hostile);
      const rank = { known: 0, seen: 1, unknown: 2 };
      const records = species.map(([id, item]) => ({ id, item, status: recordStatus(w.state, id) }));
      const identified = records.filter(({ status }) => status === "known").length;
      const meter = el("hud-journal-meter");
      meter.max = records.length || 1;
      meter.value = identified;
      el("hud-journal-progress").innerHTML = icons("compass") + '<span><strong>' + identified +
        '</strong> of ' + records.length + ' identified</span>';

      const query = journalSearch.trim().toLocaleLowerCase();
      const entries = records.filter(({ item, status }) =>
        (journalWater === "all" || item.water?.includes(journalWater)) &&
        (journalRecord === "all" || status === journalRecord) &&
        (!query || (status === "known" && item.name.toLocaleLowerCase().includes(query)))
      ).sort((a, b) => rank[a.status] - rank[b.status] || (a.status === "known" ? a.item.name.localeCompare(b.item.name) : 0));
      if (!entries.some(({ id }) => id === journalEntry)) journalEntry = entries[0]?.id ?? null;
      el("hud-journal-count").textContent = entries.length + (entries.length === 1 ? " entry" : " entries");
      list.innerHTML = entries.map(({ id, item, status }, index) => {
        const name = status === "known" ? item.name : status === "seen" ? "Unidentified" : "Undiscovered";
        const mark = status === "known" ? icons("fish") : '<span class="hud-unknown-icon" aria-hidden="true">?</span>';
        const label = status === "known" ? '' : ' aria-label="' + name + ' entry ' + (index + 1) + ' of ' + entries.length + '"';
        return '<button class="hud-journal-item" type="button" data-hud-action="journalEntry" data-hud-id="' + attr(id) +
          '" data-record="' + status + '" aria-controls="hud-journal-entry" aria-current="' + (id === journalEntry) +
          '"' + label + '>' + mark + '<span>' + attr(name) + '</span></button>';
      }).join("");
      for (const control of body.querySelectorAll('[data-hud-action="journalWater"]')) {
        control.setAttribute("aria-pressed", control.dataset.hudId === journalWater);
      }
      list.scrollTop = scroll;
      if (focusedId) {
        const focused = Array.from(list.children).find((entry) => entry.dataset.hudId === focusedId);
        focused?.focus({ preventScroll: true });
      }
      renderJournalEntry(w);
    }

    function settings() {
      let html = '<h2>Art style</h2>' + segmented([
        ["pastel", "Painterly pastel"], ["flat", "Flat-shaded pixel"]
      ], currentStyle, "style", "Art style");
      if (typeof onAudio === "function") {
        html += '<h2>Sound</h2>' + segmented([["on", "On"], ["off", "Off"]],
          audioEnabled ? "on" : "off", "audio", "Sound");
      }
      html += '<h2>Controls</h2><dl class="hud-guide">' + definition("WASD / arrows", "Sail") +
        definition("Click / Space", "Rod: cast, then click again when the float goes under. Net: throw it over small fish. Gun: fire at the cursor") + definition("Scroll", "Switch between rod, net (from level 3) and gun") + definition("Hold E", "Work the winch over something on the sea floor") +
        definition("Hold RMB / Q", "Quick tackle / open tackle") + definition("I / O", "Cargo hold / outfitter") +
        definition("J / B", "Field journal / boat yard") + definition("F", "Fire the ship's gun whatever is in hand") +
        definition("V", "Switch art style") + definition("Esc", "Close a panel or reel in") + '</dl>';
      if (typeof onNewVoyage === "function") {
        html += '<h2>Voyage</h2>';
        html += confirmingNew ? '<p>Start over in a newly generated sea? This replaces your local voyage.</p>' +
          button("Start over", "newVoyage", "confirmed", { primary: true }) + ' ' + button("Keep sailing", "newVoyage", "cancel") :
          button("New voyage", "newVoyage", "");
      }
      return html;
    }

    function renderPanel(keepScroll = true) {
      if (!openPanel) return;
      if (openPanel === "journal" && el("hud-journal-list")) {
        renderJournal(getWorld(), !keepScroll);
        return;
      }
      const oldScroll = keepScroll ? body.scrollTop : 0;
      const active = document.activeElement;
      const action = body.contains(active) ? active.dataset.hudAction : null;
      const id = action ? active.dataset.hudId : null;
      const w = getWorld();
      const contents = { hold, dock: shop, tackle, journal, settings, boat: boatYard };
      body.innerHTML = contents[openPanel](w);
      if (openPanel === "journal") renderJournal(w, true);
      if (action) {
        const replacement = Array.from(body.querySelectorAll("button[data-hud-action]")).find(
          (candidate) => candidate.dataset.hudAction === action && candidate.dataset.hudId === id
        );
        if (replacement && !replacement.disabled) replacement.focus({ preventScroll: true });
      }
      body.scrollTop = oldScroll;
    }

    function signature(w) {
      const s = w.state;
      if (openPanel === "hold") return JSON.stringify([s.inventory, s.materials, s.credits, s.tamed, s.companion]);
      if (openPanel === "dock") return JSON.stringify([w.atPort(), s.inventory, s.materials, s.credits, s.gear, s.bait, Math.ceil(s.boat.hull), s.level]);
      if (openPanel === "tackle") return JSON.stringify([s.bait, s.equippedBait, s.gear.rod, s.equippedRod]);
      if (openPanel === "journal") return JSON.stringify([s.known, s.seen, s.gear.sounder]);
      if (openPanel === "boat") return JSON.stringify([w.atPort(), s.materials, s.credits, s.level, s.boatId, s.boats, s.decos, s.wearing, s.curios]);
      return "";
    }

    function open(name) {
      if (!Object.hasOwn(panels, name)) return false;
      if (openPanel === name && dialog.open) return close();
      setRadial(false);
      confirmingNew = false;
      notice.hidden = true;
      openPanel = name;
      body.replaceChildren();
      dialog.dataset.panel = name;
      el("hud-dialog-kicker").textContent = panels[name][0];
      el("hud-dialog-title").textContent = panels[name][1];
      renderPanel(false);
      panelSignature = signature(getWorld());
      if (!dialog.open) dialog.showModal();
      el("hud-dialog-close").focus({ preventScroll: true });
      return true;
    }

    function close() {
      openPanel = null;
      if (dialog.open) dialog.close();
      return true;
    }

    function changeStyle(next) {
      currentStyle = next === "flat" ? "flat" : "pastel";
      onStyle?.(currentStyle);
      if (openPanel === "settings") renderPanel();
      else toast(currentStyle === "flat" ? "Flat-shaded pixel" : "Painterly pastel", { duration: 2 });
    }

    function action(name, id) {
      switch (name) {
        case "dockTab":
          outfitterTab = id === "trade" ? "trade" : "craft";
          renderPanel(false);
          return;
        case "journalEntry":
          journalEntry = id;
          for (const entry of el("hud-journal-list").children) {
            entry.setAttribute("aria-current", entry.dataset.hudId === id);
          }
          renderJournalEntry(getWorld());
          return;
        case "journalWater":
          journalWater = id;
          renderJournal(getWorld(), true);
          return;
        case "journalReset":
          journalWater = "all";
          journalRecord = "all";
          journalSearch = "";
          el("hud-journal-search").value = "";
          el("hud-journal-status").value = "all";
          renderJournal(getWorld(), true);
          el("hud-journal-search").focus({ preventScroll: true });
          return;
        case "style":
          changeStyle(id);
          return;
        case "audio":
          audioEnabled = id === "on";
          onAudio?.(audioEnabled);
          renderPanel();
          return;
        case "newVoyage":
          if (id === "confirmed") {
            close();
            journalEntry = null;
            journalWater = "all";
            journalRecord = "all";
            journalSearch = "";
            clearCatch();
            while (toasts.length) toasts.shift().node.remove();
            onNewVoyage?.();
          } else {
            confirmingNew = id !== "cancel";
            renderPanel();
          }
          return;
        default:
          break;
      }
      const result = getWorld().interact(name, id);
      if (result && (name === "harvest" || name === "tame" || name === "sell") && id === lastFish) clearCatch();
      if (openPanel) {
        panelSignature = signature(getWorld());
        renderPanel();
      }
    }

    function setRadial(visible, x, y) {
      radial.hidden = !visible;
      if (!visible) {
        rmbStart = null;
        radialSelection = null;
        return;
      }
      if (dialog.open) {
        radial.hidden = true;
        return;
      }
      const s = getWorld().state;
      const { baits, gear } = catalog();
      rmbStart = Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
      radial.style.setProperty("--radial-y", clamp(y ?? innerHeight * 0.55, 145, Math.max(145, innerHeight - 150)) + "px");
      const nextRod = (s.equippedRod % s.gear.rod) + 1;
      radialChoices = Object.entries(baits).map(([id, bait]) => ({
        label: bait.name, detail: id === "none" ? "No bait" : String(s.bait[id] || 0),
        action: "selectBait", id, selected: id === s.equippedBait, disabled: id !== "none" && !s.bait[id]
      }));
      radialChoices.push({ label: "Switch rod", detail: gear.rod.levels[s.equippedRod - 1]?.name || "",
        action: "equipRod", id: nextRod, disabled: s.gear.rod < 2 });
      el("hud-radial-items").innerHTML = radialChoices.map((choice, index) => {
        const angle = -Math.PI / 2 + Math.PI * 2 * index / radialChoices.length;
        choice.angle = angle;
        return '<button class="hud-radial-choice" type="button" data-hud-action="' + choice.action + '" data-hud-id="' +
          attr(choice.id) + '" data-radial-index="' + index + '" style="--rx:' + Math.round(Math.cos(angle) * 86) +
          'px;--ry:' + Math.round(Math.sin(angle) * 86) + 'px" aria-pressed="' + Boolean(choice.selected) + '"' +
          (choice.disabled ? ' disabled' : '') + '>' + attr(choice.label) + '<small>' + attr(choice.detail) + '</small></button>';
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
      if (choice) action(choice.action, choice.id);
      return Boolean(choice);
    }

    function keyboard(e) {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return false;
      const key = e.key.toLowerCase();
      if (key === "escape" && !radial.hidden) {
        setRadial(false);
        return true;
      }
      if (key === "escape" && dialog.open) {
        close();
        return true;
      }
      if (key === "escape" && !e.repeat && getWorld().state.line) {
        action("cancelLine", "");
        return true;
      }
      if (dialog.open && e.target instanceof Element && e.target.closest("input, select, textarea")) return false;
      if (e.repeat) return dialog.open || Boolean(hotkeys[key]) || ["h", "v"].includes(key);
      if (hotkeys[key]) return open(hotkeys[key]);
      if (key === "v") {
        changeStyle(currentStyle === "pastel" ? "flat" : "pastel");
        return true;
      }
      return false;
    }

    function update(dt) {
      const w = getWorld();
      if (!w?.state) return;
      if (w !== previousWorld) {
        previousWorld = w;
        lastField = -1;
        lastBiome = null;
        lastClocks = -1;
      }
      uiTime += Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
      if (uiTime >= lastClocks + 0.055) {
        lastClocks = uiTime;
        updateStatus(w);
        if (catchEnds >= 0 && (uiTime > catchEnds || !w.state.inventory[lastFish])) clearCatch();
        if (noticeEnds >= 0 && uiTime > noticeEnds) notice.hidden = true;
        if (resultEnds >= 0 && uiTime > resultEnds) { result.hidden = true; resultEnds = -1; }
        for (let i = toasts.length - 1; i >= 0; i -= 1) {
          if (toasts[i].until < uiTime) toasts.splice(i, 1)[0].node.remove();
        }
        if (openPanel) {
          const state = signature(w);
          if (state !== panelSignature) {
            panelSignature = state;
            renderPanel();
          }
        }
      }
      if (uiTime >= lastField + 0.36) {
        lastField = uiTime;
        cacheChart(w);
      }
      if (uiTime >= lastRadar + 0.083) {
        lastRadar = uiTime;
        drawRadar(w);
      }
    }

    root.addEventListener("click", (e) => {
      const trigger = e.target.closest("button");
      if (trigger?.dataset.hudPanel) open(trigger.dataset.hudPanel);
      if (trigger?.dataset.hudAction) {
        action(trigger.dataset.hudAction, trigger.dataset.hudId);
        if (trigger.dataset.radialIndex !== undefined) setRadial(false);
      }
    });
    body.addEventListener("click", (e) => {
      const trigger = e.target.closest("button[data-hud-action]");
      if (trigger) action(trigger.dataset.hudAction, trigger.dataset.hudId);
    });
    body.addEventListener("input", (e) => {
      if (e.target.id !== "hud-journal-search") return;
      journalSearch = e.target.value;
      renderJournal(getWorld(), true);
    });
    body.addEventListener("change", (e) => {
      if (e.target.id !== "hud-journal-status") return;
      journalRecord = e.target.value;
      renderJournal(getWorld(), true);
    });
    el("hud-dialog-close").addEventListener("click", close);
    el("hud-catch-dismiss").addEventListener("click", clearCatch);
    dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); });
    dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    root.hidden = false;
    update(0);
    return { update, event, isBlocking: () => dialog.open || !radial.hidden, isPaused: () => dialog.open, open, close, setRadial, aimRadial,
      radialActive: () => !radial.hidden, commitRadial, keyboard, toast };
  }

  globalThis.HushHUD = { create };
})();
