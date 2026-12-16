/* jnuru.studio — homepage v2. Vanilla JS, no dependencies. */
(() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Intro clean-up: the timeline is pure CSS (see styles.css "Intro"). Once it ends,
     drop the class so the bars leave the DOM flow and nothing keeps compositing. */
  if (document.documentElement.classList.contains("intro")) {
    setTimeout(() => document.documentElement.classList.remove("intro"), 3800);
  }
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* Selected-work background theme: data-theme on .work (default cream), ?work=cream|stone|charcoal overrides.
     Only the dark theme flags the section for the dark nav glass. */
  const workSec = $("#work");
  if (workSec) {
    const q = new URLSearchParams(location.search).get("work");
    if (["cream", "stone", "charcoal", "flow"].includes(q)) workSec.dataset.theme = q;
    workSec.toggleAttribute("data-nav-dark", ["charcoal", "flow"].includes(workSec.dataset.theme));
  }

  /* ---------- 1. Hero sky ----------
     Real photo (img/hero-1). The slow Ken Burns drift is pure CSS; the scroll
     parallax lives in onScroll() below. The old drawn-cloud canvas is kept in
     main-canvas.js (restore with index-canvas.html + styles-canvas.css). */
  const heroPhoto = $("[data-parallax]");

  /* ---------- Scroll-linked bits (rAF throttled) ---------- */
  const nav = $(".nav");
  const hero = $(".hero");
  const heroContent = $(".hero__content");
  const frame = $("[data-scale]");
  const darkSecs = $$("[data-nav-dark]");
  let ticking = false;
  function onScroll() {
    const y = window.scrollY, vh = window.innerHeight;
    nav.classList.toggle("is-scrolled", y > 24);
    // more opaque cream glass once the hero is behind us
    nav.classList.toggle("is-solid", !!hero && y > hero.offsetHeight - 160);
    // dark-section variant: nav sits over a section marked data-nav-dark
    const ny = 36; let dark = false;
    for (const s of darkSecs) { const r = s.getBoundingClientRect(); if (r.top <= ny && r.bottom >= ny) { dark = true; break; } }
    nav.classList.toggle("is-dark", dark);
    if (!reduce) {
      if (heroPhoto && y < vh) heroPhoto.style.transform = "translate3d(0," + (y * 0.18) + "px,0)";
      if (heroContent && y < vh) {
        const k = y / vh;
        heroContent.style.transform = "translate3d(0," + (y * 0.25) + "px,0)";
        heroContent.style.opacity = String(1 - k * 1.1);
      }
      if (frame) {
        const r = frame.getBoundingClientRect();
        const p = Math.min(Math.max((vh - r.top) / (vh * 0.9), 0), 1);
        frame.style.setProperty("--p", p.toFixed(3));
      }
    }
    ticking = false;
  }
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  const menuBtn = $(".nav__menu"), links = $("#navLinks");
  menuBtn.addEventListener("click", () => {
    const open = menuBtn.getAttribute("aria-expanded") !== "true";
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    links.classList.toggle("is-open", open);
  });
  $$("a", links).forEach(a => a.addEventListener("click", () => { menuBtn.setAttribute("aria-expanded", "false"); links.classList.remove("is-open"); }));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && links.classList.contains("is-open")) { menuBtn.click(); menuBtn.focus(); } });

  /* Active nav link while scrolling */
  const navMap = new Map($$("a[href^='#']", links).map(a => [a.getAttribute("href").slice(1), a]));
  const spy = new IntersectionObserver(es => es.forEach(e => {
    const a = navMap.get(e.target.id); if (a && e.isIntersecting) { navMap.forEach(x => x.classList.remove("is-active")); a.classList.add("is-active"); }
  }), { rootMargin: "-45% 0px -50% 0px" });
  navMap.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

  /* ---------- Scroll reveal ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  $$("[data-reveal]").forEach(el => {
    // light stagger for siblings
    const sibs = $$(":scope > [data-reveal]", el.parentElement);
    el.style.setProperty("--d", (Math.min(sibs.indexOf(el), 4) * 0.06) + "s");
    io.observe(el);
  });

  /* ---------- Package tabs ---------- */
  const tabs = $$(".tabs__btn"), pill = $(".tabs__pill");
  function selectTab(btn, focus) {
    tabs.forEach(t => {
      const on = t === btn;
      t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    pill.style.width = btn.offsetWidth + "px";
    pill.style.transform = "translateX(" + (btn.offsetLeft - 4) + "px)";
    if (focus) btn.focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => selectTab(t));
    t.addEventListener("keydown", e => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault(); selectTab(tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length], true);
      }
    });
  });
  if (tabs.length) { selectTab(tabs[0]); window.addEventListener("resize", () => selectTab($(".tabs__btn[aria-selected='true']"))); }
  // Links that should open a specific tab (e.g. "I need a brand → see packages")
  $$("[data-tab]").forEach(a => a.addEventListener("click", () => {
    const t = document.getElementById("tab-" + a.dataset.tab); if (t) selectTab(t);
  }));

  /* ---------- FAQ accordion ---------- */
  $$(".faq__btn").forEach(btn => btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    btn.closest(".faq__item").classList.toggle("is-open", open);
  }));

  /* ---------- Price list rows ---------- */
  $$(".price__btn").forEach(btn => btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    btn.closest(".price__row").classList.toggle("is-open", open);
  }));

  /* ---------- Copy email ---------- */
  $$("[data-copy]").forEach(b => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; }
    catch { b.textContent = "hello@jnuru.studio"; }
    setTimeout(() => (b.textContent = "Copy"), 1800);
  }));

  /* ---------- Local clock (St. Louis) ---------- */
  const clock = $("#clock");
  if (clock) {
    const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
    const tick = () => (clock.textContent = fmt.format(new Date()) + " in St. Louis");
    tick(); setInterval(tick, 30000);
  }
  const yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- 3. Selected work carousel ----------
     Native horizontal scroll-snap (touch/trackpad swipe for free) + mouse drag + arrows + ←/→ keys.
     The slide nearest the track's start edge is "active" → CSS blooms it gray → colour. */
  const track = $("#workTrack");
  if (track) {
    const slides = $$(".work__slide", track), n = slides.length;
    const now = $("#workNow"), bar = $("#workBar");
    const pad = x => String(x).padStart(2, "0");
    let active = -1, raf = 0;
    const startPad = () => parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    const posOf = i => slides[i].offsetLeft - track.offsetLeft - startPad();
    function setActive(a) {
      if (a === active) return; active = a;
      slides.forEach((s, i) => { s.classList.toggle("is-active", i === a); });
      now.textContent = pad(a + 1);
      bar.style.transform = "scaleX(" + ((a + 1) / n) + ")";
      dotBtns.forEach((d, i) => d.setAttribute("aria-current", String(i === a)));
    }
    function nearest() {
      const x = track.scrollLeft; let best = 0, bd = Infinity;
      slides.forEach((_, i) => { const d = Math.abs(posOf(i) - x); if (d < bd) { bd = d; best = i; } });
      // at the very end the last slide can't reach the start edge
      if (x >= track.scrollWidth - track.clientWidth - 4) best = n - 1;
      return best;
    }
    // per-slide offset (-1..1) for the "flow" theme's parallax + glass seams
    const dotBtns = $$(".work__dots button");
    function flow() {
      const w = track.clientWidth || 1, x = track.scrollLeft;
      slides.forEach((s, i) => {
        const o = Math.max(-1, Math.min(1, (posOf(i) - x) / w));
        s.style.setProperty("--o", o.toFixed(3)); s.style.setProperty("--ao", Math.abs(o).toFixed(3));
      });
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; flow(); setActive(nearest()); }); };
    const goTo = i => { i = Math.max(0, Math.min(n - 1, i)); track.scrollTo({ left: posOf(i), behavior: reduce ? "auto" : "smooth" }); };
    track.addEventListener("scroll", onScroll, { passive: true });
    $$(".work__arrow").forEach(b => b.addEventListener("click", () => goTo(active + Number(b.dataset.dir))));
    dotBtns.forEach(d => d.addEventListener("click", () => goTo(Number(d.dataset.go))));
    track.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(active + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(active - 1); }
    });
    slides.forEach((s, i) => s.addEventListener("focusin", () => { if (i !== active) goTo(i); }));
    // clicking a dimmed (peeking) slide brings it forward instead of following its link
    slides.forEach((s, i) => s.addEventListener("click", e => { if (i !== active && !moved) { e.preventDefault(); goTo(i); } }));
    // mouse drag (touch & trackpads already scroll natively)
    let down = false, moved = false, sx = 0, sl = 0;
    track.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft;
    });
    window.addEventListener("pointermove", e => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add("is-dragging"); }
      if (moved) track.scrollLeft = sl - dx;
    });
    window.addEventListener("pointerup", e => {
      if (!down) return; down = false;
      if (!moved) return;
      track.classList.remove("is-dragging");
      const dx = e.clientX - sx, a = nearest();
      // flick past 60px → move at least one slide in that direction
      goTo(Math.abs(dx) > 60 && a === active ? active + (dx < 0 ? 1 : -1) : a);
      setTimeout(() => (moved = false), 0);
    });
    track.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    window.addEventListener("resize", onScroll);
    flow(); setActive(0);
  }
})();
