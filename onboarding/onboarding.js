/* Jnuru Studio client onboarding
   One question per screen. Answers save in the browser as they go.
   Files upload to Google Drive through a small Apps Script (see /reference/onboarding-drive.gs).

   Link format (make one at /onboarding/link/):
   /onboarding/?b=Hill%20Barbers&n=Marcus&s=website&d=2026-12-16
     b = business   n = first name (optional)
     s = website | shopify | brand | brandsite
     d = the day they paid (deadlines count from here) */
(async () => {
  "use strict";

  const DRIVE_URL = "https://script.google.com/macros/s/AKfycbzhlJu5w58jmslowKBtDPSpvFQnjWPBeldrA-zHIOLIul8ByFQ-FxOMTgn5-3cON9Wq/exec";
  const CAL_URL = "https://cal.com/jnuru-goodwin-qhx2ee";
  const ASSET_DAYS = 7, WORDS_DAYS = 10;
  const MAX_MB = 40;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const live = /(^|\.)jnuru\.studio$/.test(location.hostname);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- who this link is for ---------- */
  const q = new URLSearchParams(location.search);
  // A client can have a profile (/onboarding/clients/<c>.json) that fills in what's already known,
  // skips steps, adds their own, and sets custom due dates. Only brand and product facts go in there.
  const cid = (q.get("c") || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  let P = {};
  if (cid) { try { const r = await fetch(`/onboarding/clients/${cid}.json`, { cache: "no-store" }); if (r.ok) P = await r.json(); } catch {} }
  const sIn = P.scope || q.get("s");
  const scope = ["website", "shopify", "brand", "brandsite"].includes(sIn) ? sIn : "website";
  const biz0 = (P.business || q.get("b") || "").trim();
  const first0 = (P.first || q.get("n") || "").trim();
  const dIn = P.paid || q.get("d") || "";
  const paid = /^\d{4}-\d{2}-\d{2}$/.test(dIn) ? new Date(dIn + "T12:00:00") : new Date();
  const skip = new Set(P.skip || []);
  const note = P.note || "";
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmt = (d) => d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  const day = (iso) => new Date(iso + "T12:00:00");
  const due = {
    assets: fmt(P.due && P.due.assets ? day(P.due.assets) : addDays(paid, ASSET_DAYS)),
    words: fmt(P.due && P.due.words ? day(P.due.words) : addDays(paid, WORDS_DAYS)),
  };
  const has = {
    site: scope !== "brand",
    brand: scope === "brand" || scope === "brandsite",
    logoUpload: scope === "website" || scope === "shopify",
    shop: scope === "shopify",
  };
  const scopeName = { website: "Website", shopify: "Shopify store", brand: "Brand identity", brandsite: "Brand + website" }[scope];

  /* ---------- saved progress ---------- */
  const KEY = "jnuru-onb:" + (biz0 || "new").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ":" + scope;
  let state = { a: {}, files: {}, at: 0 };
  try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}
  if (biz0 && !state.a.business) state.a.business = biz0;
  if (first0 && !state.a.name) state.a.name = first0;
  Object.entries(P.prefill || {}).forEach(([k, v]) => { if (state.a[k] == null || state.a[k] === "") state.a[k] = v; });
  let saveT;
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { return; }
    const s = $(".ob-saved"); s.textContent = "Saved"; s.classList.add("is-on");
    clearTimeout(saveT); saveT = setTimeout(() => s.classList.remove("is-on"), 1400);
  };
  const first = () => (state.a.name || "").trim().split(/\s+/)[0] || "";
  const biz = () => (state.a.business || biz0 || "your business").trim();

  /* ---------- the steps ---------- */
  const S = []; // {sec, kind, title, help, fields, need, when}
  const extras = P.extra || [];
  const add = (o) => {
    if (!(o.id && skip.has(o.id))) S.push(Object.assign({ kind: "q", fields: [], need: [] }, o));
    if (o.id) extras.filter((x) => x.after === o.id).forEach((x) => add(Object.assign({}, x, { after: null })));
  };

  add({ sec: "Welcome", kind: "hello" });
  add({ id: "dates", sec: "Welcome", kind: "dates", need: ["agree"] });

  add({ sec: "The basics", title: () => first() ? `Is it ${esc(first())}? What's your full name?` : "First, what's your name?",
    fields: [{ name: "name", type: "text", ph: "Your name", ac: "name" }], need: ["name"] });
  add({ sec: "The basics", title: "What's the business called?",
    fields: [{ name: "business", type: "text", ph: "Business name", ac: "organization" },
      { name: "links", type: "textarea", label: "Current website or social links", opt: true, ph: "yourbusiness.com, @yourbusiness" }], need: ["business"] });
  add({ id: "contact", sec: "The basics", title: "Where do I reach you?",
    fields: [{ name: "email", type: "email", label: "Email", ph: "you@yourbusiness.com", ac: "email" },
      { name: "phone", type: "tel", label: "Phone", ph: "(314) 555-0123", ac: "tel" }], need: ["email", "phone"] });
  add({ sec: "The basics", kind: "cheer", title: () => `Nice${first() ? ", " + esc(first()) : ""}. The easy part's done.`, help: "Next up: your business, in your own words. Short answers are fine." });

  add({ sec: "Your business", title: "What do you do, in a sentence or two?", help: "Say it like you'd say it to a friend.",
    fields: [{ name: "what", type: "textarea", ph: "We cut hair and keep it simple. Walk-ins welcome." }], need: ["what"] });
  add({ sec: "Your business", title: "Who's your best customer?", help: "Who do you wish you had ten more of?",
    fields: [{ name: "who", type: "textarea", ph: "Busy dads in North County who want a clean cut in 30 minutes." }], need: ["who"] });
  add({ sec: "Your business", when: () => has.site, title: "What's the one thing a visitor should do?",
    fields: [{ name: "action", type: "choice", options: [["Call", "Pick up the phone"], ["Book", "Schedule online"], ["Buy", "Order or check out"], ["Visit", "Come to the shop"], ["Something else", "Tell me below"]] },
      { name: "actionOther", type: "text", ph: "Something else? Say what", opt: true, showIf: (a) => a.action === "Something else" }], need: ["action"] });
  add({ sec: "Your business", title: "What makes you different?", help: "Why do people pick you over the place down the street?",
    fields: [{ name: "different", type: "textarea", ph: "" }], need: ["different"] });
  add({ id: "offer", sec: "Your business", title: "Your main services or products, with prices.", help: "A rough list is fine. I'll clean it up.",
    fields: [{ name: "offer", type: "textarea", rows: 5, ph: "Haircut $35\nBeard trim $20\nKids cut $25" }], need: ["offer"] });
  add({ id: "voiceCheer", sec: "Your business", kind: "cheer", title: "This next part makes it sound like you.", help: "Two quick questions about how you want to come across." });

  add({ id: "words", sec: "Your voice", title: "Three words for how people should feel.",
    fields: [{ name: "words", type: "words3" }], need: ["words"] });
  add({ id: "likes", sec: "Your voice", title: "Two or three brands or sites you like. Why?", help: "Any industry. Even one line on why helps a lot.",
    fields: [{ name: "likes", type: "textarea", rows: 4, ph: "Aesop, because it's calm.\nThe Cheesecake Factory menu, because it's easy to scan." }], need: ["likes"] });

  add({ sec: "Your brand", when: () => has.brand, title: "What's the story behind the name?",
    fields: [{ name: "nameStory", type: "textarea", ph: "" }], need: [] });
  add({ sec: "Your brand", when: () => has.brand, title: "Who are you up against?", help: "Name a few competitors, big or small.",
    fields: [{ name: "competitors", type: "textarea", ph: "" }], need: [] });
  add({ sec: "Your brand", when: () => has.brand, title: "Anything you don't want?", help: "Colors, styles, anything that feels off for you.",
    fields: [{ name: "avoid", type: "textarea", ph: "No neon. Nothing that looks like a law firm." }], need: [] });
  add({ sec: "Your brand", when: () => has.brand, title: "Where will the logo show up?", help: "Pick all that apply.",
    fields: [{ name: "logoUse", type: "multi", options: ["Website", "Social media", "Sign or storefront", "Apparel", "Packaging", "Vehicle", "Print"] }], need: [] });

  add({ id: "logo", sec: "Your look", when: () => has.logoUpload, title: "Send your logo.", help: () => `Any format works: PNG, SVG, PDF, AI. Due <b>${due.assets}</b>.`,
    fields: [{ name: "logo", type: "files", slot: "Logo", accept: "image/*,.svg,.pdf,.ai,.eps,.psd,.zip" },
      { name: "noLogo", type: "check", label: "I don't have one. Set my name in a clean type logo." },
      { name: "colors", type: "text", label: "Brand colors, if you know them", opt: true, ph: "Navy #1F2A44, cream" }], need: [] });
  add({ id: "halfway", sec: "Your look", kind: "cheer", title: "Halfway there.", help: "Grab a coffee if you need one. Everything's saved, so you can come back anytime." });

  add({ sec: "Your content", when: () => has.site, title: "Do you have the words for your site?",
    fields: [{ name: "copy", type: "choice", options: [["Yes", "I'll send it"], ["Some", "I have a start"], ["No", "Write it for me"]] }], need: ["copy"] });
  add({ sec: "Your content", when: () => has.site && /Yes|Some/.test(state.a.copy || ""), title: "Send what you have.", help: () => `A doc, a note, anything. Due <b>${due.words}</b>.`,
    fields: [{ name: "copyFiles", type: "files", slot: "Words", accept: ".doc,.docx,.pdf,.txt,.pages,.rtf" },
      { name: "copyText", type: "textarea", label: "Or paste it here", opt: true, rows: 5 }], need: [] });
  add({ id: "photos", sec: "Your content", when: () => has.site, title: "Photos of the real thing.", help: () => `Real beats perfect. Phone photos are great. Due <b>${due.assets}</b>.`,
    fields: [{ name: "photosYou", type: "files", slot: "Photos - You", label: "You", accept: "image/*,video/*", multi: true },
      { name: "photosSpace", type: "files", slot: "Photos - Your space", label: "Your space", accept: "image/*,video/*", multi: true },
      { name: "photosWork", type: "files", slot: "Photos - Your work", label: "Your work", accept: "image/*,video/*", multi: true },
      { name: "photosTeam", type: "files", slot: "Photos - Your team", label: "Your team", accept: "image/*,video/*", multi: true },
      { name: "photoLink", type: "url", label: "Got a big batch? Drop a Google Drive or Dropbox link", opt: true, ph: "https://" }], need: [] });
  add({ id: "photoPlan", sec: "Your content", when: () => has.site, title: "If photos don't come in, what's the plan?",
    fields: [{ name: "photoPlan", type: "choice", options: [["I'll shoot on my phone", "Before the deadline"], ["Use stock for now", "Swap later"], ["I want a photo shoot", "Let's talk about it"]] }], need: ["photoPlan"] });
  add({ sec: "Your content", when: () => has.site, title: "Any reviews you love?", help: "Paste a few, with the person's first name.",
    fields: [{ name: "reviews", type: "textarea", rows: 4, ph: "\"Best fade in St. Louis.\" James" }], need: [] });

  add({ id: "productCount", sec: "Your store", when: () => has.shop, title: "How many products?",
    fields: [{ name: "productCount", type: "choice", options: [["1 to 10", ""], ["11 to 50", ""], ["51 to 200", ""], ["200+", ""]] }], need: ["productCount"] });
  add({ id: "productList", sec: "Your store", when: () => has.shop, title: "Send your product list.", help: () => `A spreadsheet with name, price, sizes and a description. Due <b>${due.words}</b>.`,
    fields: [{ name: "productFiles", type: "files", slot: "Products", accept: ".csv,.xlsx,.xls,.numbers,.pdf,.zip,image/*", multi: true },
      { name: "shipping", type: "textarea", label: "Where do you ship, and how?", opt: true, ph: "US only. Flat $8, free over $75." }], need: [] });

  add({ id: "domain", sec: "Last details", when: () => has.site, title: "Do you own your domain?",
    fields: [{ name: "domain", type: "choice", options: [["Yes", "I'll tell you where"], ["No", "Help me get one"], ["Not sure", "Let's check together"]] },
      { name: "domainWhere", type: "text", label: "Where's it registered?", opt: true, ph: "GoDaddy, Squarespace, Google...", showIf: (a) => a.domain === "Yes" }], need: ["domain"] });
  add({ sec: "Last details", title: "Any date this has to be live by?", help: "An opening, an event, a season. Leave it blank if not.",
    fields: [{ name: "hardDate", type: "text", ph: "Grand opening March 1" }], need: [] });
  add({ sec: "Last details", title: "Anything else I should know?",
    fields: [{ name: "else", type: "textarea", rows: 4, ph: "" }], need: [] });

  add({ sec: "Review", kind: "review" });
  add({ sec: "Done", kind: "done" });

  /* ---------- render ---------- */
  const root = $("#ob");
  const back = $("[data-back]"), go = $("[data-next]"), nav = $(".ob-nav");
  const bar = $(".ob-bar span"), secEl = $(".ob-section");
  const vis = () => S.filter((s) => !s.when || s.when());
  let cur = null;

  const fieldHTML = (f) => {
    const v = state.a[f.name] || "";
    const id = "f-" + f.name;
    const lab = f.label ? `<label class="ob-label" for="${id}">${f.label}${f.opt ? " <i>(optional)</i>" : ""}</label>` : "";
    const hide = f.showIf ? ` data-showif="${f.name}"` : "";
    switch (f.type) {
      case "textarea":
        return `<div class="ob-field"${hide}>${lab}<textarea class="ob-in" id="${id}" name="${f.name}" rows="${f.rows || 3}" placeholder="${esc(f.ph || "")}">${esc(v)}</textarea></div>`;
      case "choice":
        return `<div class="ob-opts" role="radiogroup" data-choice="${f.name}">${f.options.map(([t, sub], i) =>
          `<button type="button" class="ob-opt" role="radio" aria-checked="${v === t}" data-v="${esc(t)}"><span class="ob-key">${i + 1}</span><span><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</span></button>`).join("")}</div>`;
      case "multi": {
        const sel = Array.isArray(v) ? v : [];
        return `<div class="ob-chips" data-multi="${f.name}">${f.options.map((t) =>
          `<button type="button" class="ob-chip" aria-pressed="${sel.includes(t)}" data-v="${esc(t)}">${t}</button>`).join("")}</div>`;
      }
      case "words3": {
        const w = Array.isArray(v) ? v : ["", "", ""];
        return `<div class="ob-words">${[0, 1, 2].map((i) => `<label class="sr-only" for="${id}-${i}">Word ${i + 1}</label><input class="ob-in ob-in--word" id="${id}-${i}" data-word="${i}" value="${esc(w[i] || "")}" placeholder="${["Warm", "Sharp", "Easy"][i]}" autocomplete="off" />`).join("")}</div>`;
      }
      case "check":
        return `<label class="ob-check"><input type="checkbox" name="${f.name}" ${v ? "checked" : ""} /><span>${f.label}</span></label>`;
      case "files": {
        const done = state.files[f.slot] || [];
        return `<div class="ob-drop" data-slot="${esc(f.slot)}" data-fname="${f.name}">
          ${f.label ? `<p class="ob-drop__label">${f.label}</p>` : ""}
          <label class="ob-drop__zone"><input type="file" ${f.multi ? "multiple" : ""} accept="${f.accept || ""}" />
            <span class="ob-drop__plus" aria-hidden="true">+</span><span>${f.multi ? "Add files" : "Add a file"} <i>or drop here</i></span></label>
          <ul class="ob-files">${done.map((n) => `<li class="is-done"><span class="ob-files__name">${esc(n)}</span><span class="ob-files__ok">Sent</span></li>`).join("")}</ul></div>`;
      }
      default:
        return `<div class="ob-field"${hide}>${lab}<input class="ob-in" id="${id}" name="${f.name}" type="${f.type}" value="${esc(v)}" placeholder="${esc(f.ph || "")}" ${f.ac ? `autocomplete="${f.ac}"` : ""} ${f.type === "tel" ? 'inputmode="tel"' : ""} /></div>`;
    }
  };

  const markSVG = '<svg viewBox="0 0 871 762" fill="currentColor" aria-hidden="true"><use href="#tambran-mark" /></svg>';
  const call = (x) => (typeof x === "function" ? x() : x || "");

  const build = (s) => {
    const el = document.createElement("section");
    el.className = "ob-step ob-step--" + s.kind;
    if (s.kind === "hello") {
      el.innerHTML = `<p class="ob-eyebrow">${scopeName} · Jnuru Studio</p>
        <h1 class="ob-big">Welcome to <em>the shade</em>${first() ? `, ${esc(first())}` : ""}.</h1>
        <p class="ob-lead">Let's get everything I need for ${esc(biz())} in one place. It takes about 15 minutes, and it saves as you go.</p>
        <p class="ob-lead">The more you give me here, the faster you launch.</p>`;
    } else if (s.kind === "dates") {
      el.innerHTML = `<p class="ob-eyebrow">Before we start</p>
        <h2 class="ob-q">Two dates to know.</h2>
        <ol class="ob-dates">
          <li><span>${has.site ? "Logo and photos" : "Files and inspiration"}</span><b>${due.assets}</b></li>
          <li><span>Words and answers</span><b>${due.words}</b></li>
        </ol>
        ${note ? `<p class="ob-note">${esc(note)}</p>` : ""}
        <p class="ob-help">These dates are firm. If something isn't in by then, I keep building with stand-ins: stock photos, words I write, a clean type logo. Your launch stays on track, and you can swap in your own later.</p>
        <label class="ob-check"><input type="checkbox" name="agree" ${state.a.agree ? "checked" : ""} /><span>Got it. I'll do my best to beat them.</span></label>
        <p class="ob-err" role="alert"></p>`;
    } else if (s.kind === "cheer") {
      el.innerHTML = `<div class="ob-cheer">${markSVG}<h2 class="ob-big ob-big--sm">${call(s.title)}</h2><p class="ob-lead">${call(s.help)}</p></div>`;
    } else if (s.kind === "review") {
      el.innerHTML = `<p class="ob-eyebrow">Last step</p><h2 class="ob-q">Look good?</h2><p class="ob-help">Tap Edit on anything you want to change.</p><div class="ob-review"></div><p class="ob-err" role="alert"></p>`;
    } else if (s.kind === "done") {
      el.innerHTML = `<div class="ob-cheer ob-cheer--done">${markSVG}
        <h2 class="ob-big">That's everything${first() ? `, ${esc(first())}` : ""}.</h2>
        <p class="ob-lead">Thank you. Seriously, this is the part most people put off.</p>
        <ol class="ob-next">
          ${note ? `<li><span><b>Reminder:</b> ${esc(note)}</span></li>` : ""}
          <li><span><b>Book our kickoff call.</b> I'll come in already knowing your business.</span></li>
          <li><span><b>I start building</b> the day after.</span></li>
          <li><span><b>Still have files to send?</b> Come back to this same link before ${due.assets}.</span></li>
        </ol>
        <a class="ob-go ob-go--link" href="${CAL_URL}" target="_blank" rel="noopener">Book the kickoff call <span aria-hidden="true">→</span></a></div>`;
    } else {
      el.innerHTML = `<p class="ob-eyebrow">${s.sec}</p><h2 class="ob-q">${call(s.title)}</h2>${s.help ? `<p class="ob-help">${call(s.help)}</p>` : ""}
        <div class="ob-fields">${s.fields.map(fieldHTML).join("")}</div><p class="ob-err" role="alert"></p>`;
    }
    wire(el, s);
    return el;
  };

  /* ---------- inputs ---------- */
  const syncShowIf = (el) => $$("[data-showif]", el).forEach((w) => {
    const s = cur, f = s.fields.find((x) => x.name === w.dataset.showif);
    w.hidden = !(f && f.showIf(state.a));
  });

  const wire = (el, s) => {
    $$("input.ob-in, textarea.ob-in", el).forEach((inp) => {
      if (inp.dataset.word != null) {
        inp.addEventListener("input", () => {
          const w = Array.isArray(state.a.words) ? state.a.words : ["", "", ""];
          w[+inp.dataset.word] = inp.value; state.a.words = w; save();
        });
      } else inp.addEventListener("input", () => { state.a[inp.name] = inp.value; save(); });
    });
    $$('input[type="checkbox"]', el).forEach((c) => c.addEventListener("change", () => { state.a[c.name] = c.checked; save(); }));
    $$("[data-choice]", el).forEach((g) => $$(".ob-opt", g).forEach((b) => b.addEventListener("click", () => pick(g, b))));
    $$("[data-multi]", el).forEach((g) => $$(".ob-chip", g).forEach((b) => b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      state.a[g.dataset.multi] = $$('.ob-chip[aria-pressed="true"]', g).map((x) => x.dataset.v); save();
    })));
    $$(".ob-drop", el).forEach(wireDrop);
  };

  const pick = (g, b) => {
    $$(".ob-opt", g).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    state.a[g.dataset.choice] = b.dataset.v; save();
    syncShowIf(b.closest(".ob-step"));
    const onlyField = cur.fields.every((f) => f.type === "choice" || (f.showIf && !f.showIf(state.a)));
    if (onlyField) setTimeout(next, reduce ? 0 : 320);
  };

  /* ---------- uploads ---------- */
  const toB64 = (file) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] || "");
    r.onerror = rej; r.readAsDataURL(file);
  });
  let uploading = 0, toReview = false;
  const wireDrop = (drop) => {
    const input = $("input", drop), list = $(".ob-files", drop), zone = $(".ob-drop__zone", drop);
    ["dragenter", "dragover"].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add("is-over"); }));
    ["dragleave", "drop"].forEach((t) => zone.addEventListener(t, () => zone.classList.remove("is-over")));
    zone.addEventListener("drop", (e) => { e.preventDefault(); send([...e.dataTransfer.files]); });
    input.addEventListener("change", () => { send([...input.files]); input.value = ""; });

    const send = (files) => files.forEach(async (file) => {
      const li = document.createElement("li");
      const thumb = file.type.startsWith("image/") ? `<img src="${URL.createObjectURL(file)}" alt="" />` : "";
      li.innerHTML = `${thumb}<span class="ob-files__name">${esc(file.name)}</span><span class="ob-files__bar"><i></i></span><span class="ob-files__ok"></span>`;
      list.append(li);
      const ok = $(".ob-files__ok", li), fill = $(".ob-files__bar i", li);
      if (file.size > MAX_MB * 1024 * 1024) { li.classList.add("is-bad"); ok.textContent = `Over ${MAX_MB} MB. Use the Drive or Dropbox link.`; return; }
      uploading++; go.disabled = true;
      try {
        if (!DRIVE_URL) {
          if (live) throw new Error("off");
          for (let p = 0; p <= 100; p += 20) { fill.style.width = p + "%"; await new Promise((r) => setTimeout(r, 120)); }
        } else {
          const data = await toB64(file);
          await new Promise((res, rej) => {
            const x = new XMLHttpRequest();
            x.open("POST", DRIVE_URL);
            x.setRequestHeader("Content-Type", "text/plain;charset=utf-8");
            x.upload.onprogress = (e) => { if (e.lengthComputable) fill.style.width = Math.round(e.loaded / e.total * 95) + "%"; };
            x.onload = () => { try { const r = JSON.parse(x.responseText); r.ok ? res() : rej(new Error(r.error)); } catch { rej(new Error("bad")); } };
            x.onerror = () => rej(new Error("net"));
            x.send(JSON.stringify({ type: "file", client: biz(), slot: drop.dataset.slot, name: file.name, mime: file.type, data }));
          });
        }
        fill.style.width = "100%"; li.classList.add("is-done"); ok.textContent = "Sent";
        (state.files[drop.dataset.slot] = state.files[drop.dataset.slot] || []).push(file.name); save(); if (cur && cur.el && cur.el.contains(drop)) setNav();
      } catch {
        li.classList.add("is-bad"); ok.textContent = "Didn't send. Try again, or email it to hello@jnuru.studio.";
      } finally {
        uploading--; if (!uploading) go.disabled = false;
      }
    });
  };

  /* ---------- review + send ---------- */
  const LABELS = {
    name: "Name", business: "Business", links: "Links", email: "Email", phone: "Phone", what: "What you do", who: "Best customer",
    action: "Main action", actionOther: "Main action (other)", different: "What makes you different", offer: "Services and prices",
    words: "Three words", likes: "Brands you like", nameStory: "Name story", competitors: "Competitors", avoid: "Avoid", logoUse: "Logo shows up on",
    noLogo: "No logo yet", colors: "Brand colors", copy: "Has words", copyText: "Words", photoLink: "Photo link", photoPlan: "Photo plan",
    reviews: "Reviews", productCount: "Products", shipping: "Shipping", domain: "Owns domain", domainWhere: "Domain registered at",
    hardDate: "Must be live by", else: "Anything else",
  };
  const show = (v) => Array.isArray(v) ? v.filter(Boolean).join(", ") : v === true ? "Yes" : String(v || "").trim();

  const buildReview = (el) => {
    const box = $(".ob-review", el);
    const rows = [];
    vis().forEach((s) => s.fields.forEach((f) => {
      if (f.type === "files") {
        const n = (state.files[f.slot] || []).length;
        rows.push({ s, label: f.slot, val: n ? `${n} file${n > 1 ? "s" : ""} sent` : "" });
      } else if (!f.showIf || f.showIf(state.a)) rows.push({ s, label: LABELS[f.name] || f.review || f.label || f.name, val: show(state.a[f.name]) });
    }));
    box.innerHTML = rows.map((r) => `<div><dt>${esc(r.label)}</dt><dd>${r.val ? esc(r.val) : '<span class="ob-skip">Skipped</span>'}</dd><button type="button" data-edit="${vis().indexOf(r.s)}">Edit</button></div>`).join("");
    box.outerHTML = `<dl class="ob-review">${box.innerHTML}</dl>`;
    $$("[data-edit]", el).forEach((b) => b.addEventListener("click", () => { toReview = true; goTo(+b.dataset.edit, -1); }));
  };

  const answersText = () => {
    const out = [`Business: ${biz()}`, `Scope: ${scopeName}`, `Paid: ${paid.toDateString()}`, `Logo and photos due: ${due.assets}`, `Words due: ${due.words}`];
    let sec = "";
    vis().forEach((s) => s.fields.forEach((f) => {
      if (s.sec !== sec) { sec = s.sec; out.push("", "## " + sec); }
      if (f.type === "files") out.push(`${f.slot}: ${(state.files[f.slot] || []).join(", ") || "none"}`);
      else if (!f.showIf || f.showIf(state.a)) out.push(`${LABELS[f.name] || f.review || f.label || f.name}: ${show(state.a[f.name]) || "(skipped)"}`);
    }));
    return out.join("\n");
  };

  const submit = async () => {
    const err = $(".ob-err", cur.el);
    go.disabled = true; go.innerHTML = "Sending…";
    const text = answersText();
    try {
      if (live) {
        const fd = new URLSearchParams({ "form-name": "client-onboarding", business: biz(), name: state.a.name || "", email: state.a.email || "", phone: state.a.phone || "",
          scope: scopeName, paid: paid.toDateString(), answers: text, files: JSON.stringify(state.files) });
        const netlify = fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: fd.toString() });
        const drive = DRIVE_URL ? fetch(DRIVE_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ type: "answers", client: biz(), text }) }) : Promise.resolve();
        const [n] = await Promise.all([netlify, drive.catch(() => {})]);
        if (!n.ok) throw 0;
      }
      state.sent = true; save();
      goTo(vis().length - 1);
    } catch {
      err.textContent = "That didn't send. Your answers are saved here, so try again in a minute or email hello@jnuru.studio.";
    } finally { go.disabled = false; setNav(); }
  };

  /* ---------- moving between steps ---------- */
  const check = () => {
    const s = cur, err = $(".ob-err", s.el);
    for (const n of s.need) {
      const v = state.a[n];
      const empty = n === "words" ? !(Array.isArray(v) && v.filter((x) => x && x.trim()).length >= 1) : !(v && String(v).trim());
      if (empty) {
        err.textContent = n === "agree" ? "Check the box so we're on the same page." : "This one helps a lot. Give it a quick answer.";
        const f = $(`[name="${n}"], [data-choice="${n}"] .ob-opt, [data-word]`, s.el); if (f) f.focus();
        return false;
      }
      if (n === "email" && !/^\S+@\S+\.\S+$/.test(v)) { err.textContent = "That email doesn't look right."; $('[name="email"]', s.el).focus(); return false; }
    }
    if (err) err.textContent = "";
    return true;
  };

  const setNav = () => {
    const list = vis(), i = list.indexOf(cur);
    back.hidden = i === 0 || cur.kind === "done";
    nav.hidden = cur.kind === "done";
    go.innerHTML = cur.kind === "hello" ? "Let's go <span aria-hidden=\"true\">→</span>"
      : cur.kind === "review" ? "Send it over <span aria-hidden=\"true\">→</span>"
      : toReview ? "Back to review <span aria-hidden=\"true\">→</span>"
      : (cur.fields.length && cur.need.length === 0 && cur.fields.every((f) => !state.a[f.name] && !(state.files[f.slot] || []).length)) ? "Skip for now <span aria-hidden=\"true\">→</span>"
      : "Continue <span aria-hidden=\"true\">→</span>";
  };

  const goTo = (i, dir = 1) => {
    const list = vis();
    i = Math.max(0, Math.min(list.length - 1, i));
    const s = list[i];
    if (cur && cur.el) cur.el.remove();
    s.el = build(s);
    s.el.classList.toggle("is-back", dir < 0);
    root.append(s.el);
    requestAnimationFrame(() => s.el.classList.add("is-on"));
    cur = s; state.at = i; if (s.kind !== "done") save();
    if (s.kind === "review") buildReview(s.el);
    syncShowIf(s.el);
    const content = list.filter((x) => x.kind !== "done");
    bar.style.width = Math.min(100, ((i + 1) / content.length) * 100) + "%";
    const secs = [...new Set(content.filter((x) => !["hello", "dates", "review"].includes(x.kind)).map((x) => x.sec))];
    const n = secs.indexOf(s.sec);
    secEl.textContent = n >= 0 ? `${n + 1} of ${secs.length} · ${s.sec}` : s.sec;
    setNav();
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    const f = $(".ob-in, .ob-opt[aria-checked='true'], .ob-opt, .ob-check input", s.el);
    if (f && started) setTimeout(() => f.focus({ preventScroll: true }), reduce ? 0 : 380);
  };

  const next = () => {
    if (uploading) return;
    if (cur.kind === "review") return submit();
    if (!check()) return;
    if (toReview) { toReview = false; return goTo(vis().findIndex((x) => x.kind === "review")); }
    goTo(vis().indexOf(cur) + 1);
  };

  // the button reads "Skip for now" only while an optional screen is still empty
  ["input", "change"].forEach((t) => root.addEventListener(t, () => { if (cur && cur.kind === "q" && !go.disabled) setNav(); }));
  go.addEventListener("click", next);
  back.addEventListener("click", () => goTo(vis().indexOf(cur) - 1, -1));
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (e.key === "Enter" && t.tagName === "INPUT" && t.type !== "checkbox" && t.type !== "file") { e.preventDefault(); next(); }
    if (/^[1-9]$/.test(e.key) && !/INPUT|TEXTAREA/.test(t.tagName)) {
      const g = $("[data-choice]", cur.el); const b = g && $$(".ob-opt", g)[+e.key - 1];
      if (b) { e.preventDefault(); b.focus(); pick(g, b); }
    }
  });

  /* ---------- start: loader, then pick up where they left off ---------- */
  let started = false;
  const startAt = state.sent ? vis().length - 1 : Math.min(state.at || 0, vis().length - 2);
  goTo(startAt);
  started = true;
  const ld = $(".ld");
  setTimeout(() => { ld.classList.add("is-gone"); document.body.classList.add("is-ready"); }, reduce ? 0 : 1700);
  setTimeout(() => ld.remove(), reduce ? 50 : 2400);
})();
