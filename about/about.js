/* About page: time-of-day greeting, tree rings that grow with the story, stack of prints */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* Greeting, the St. Croix way */
  const greet = $("[data-greet]");
  if (greet) {
    const h = new Date().getHours();
    greet.textContent = h < 12 ? "Good mahnin." : h < 18 ? "Good afternoon." : "Good night.";
  }

  /* Tree rings: each chapter adds a ring; the last one completes the mark */
  const section = $(".rings");
  const rings = $$(".ring");
  const chapters = $$(".ring-ch");
  const now = $("[data-ring-now]");
  const show = (i) => {
    rings.forEach((r, n) => r.classList.toggle("is-drawn", n <= i));
    chapters.forEach((c, n) => c.classList.toggle("is-on", n === i));
    if (now) now.textContent = String(i + 1).padStart(2, "0");
    section.classList.toggle("is-whole", i >= chapters.length - 1);
  };
  if (section && chapters.length) {
    if (reduce || !("IntersectionObserver" in window)) {
      show(chapters.length - 1);
      chapters.forEach((c) => c.classList.add("is-on"));
    } else {
      let current = -1;
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const i = chapters.indexOf(e.target);
          if (i !== current) { current = i; show(i); }
        });
      }, { rootMargin: "-45% 0px -45% 0px" });
      chapters.forEach((c) => io.observe(c));
    }
  }

  /* Stack of prints: click the top print, use the buttons, or the arrow keys */
  const stack = $(".prints");
  if (stack) {
    const prints = $$(".print", stack);
    const counter = $("[data-prints-now]");
    let top = 0;
    const tilt = [-2.5, 3, -4, 2, -1];
    const layout = () => {
      prints.forEach((p, n) => {
        const d = (n - top + prints.length) % prints.length;
        p.style.zIndex = String(prints.length - d);
        p.style.transform = d === 0 ? "rotate(0deg)" : `translate(${d * 10}px, ${d * 8}px) rotate(${tilt[n % tilt.length]}deg)`;
        p.style.opacity = d > 2 ? "0" : "1";
        p.setAttribute("aria-hidden", d === 0 ? "false" : "true");
      });
      if (counter) counter.textContent = String(top + 1).padStart(2, "0");
    };
    const go = (step) => { top = (top + step + prints.length) % prints.length; layout(); };
    prints.forEach((p) => p.addEventListener("click", () => go(1)));
    $("[data-prints-next]")?.addEventListener("click", () => go(1));
    $("[data-prints-prev]")?.addEventListener("click", () => go(-1));
    stack.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });
    layout();
  }
})();
