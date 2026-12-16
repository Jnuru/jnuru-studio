/* Tambran page: text thread that plays in once, price rows, plan links, join form */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* Text thread: messages arrive one by one the first time it scrolls into view */
  const phone = $("[data-thread]");
  if (phone && !reduce && "IntersectionObserver" in window) {
    const items = $$(".thread > li", phone);
    phone.classList.add("is-ready");
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      let t = 300;
      items.forEach((li) => {
        const mine = li.classList.contains("msg--me");
        if (mine) { setTimeout(() => phone.classList.add("is-typing"), t); t += 900; }
        setTimeout(() => { phone.classList.remove("is-typing"); li.classList.add("is-on"); }, t);
        t += li.classList.contains("msg__day") ? 500 : 700;
      });
    }, { threshold: 0.4 });
    io.observe(phone);
  }

  /* "Start with Root" picks that plan in the form */
  const select = $("#tj-plan");
  $$("[data-plan]").forEach((a) => a.addEventListener("click", () => {
    const opt = [...select.options].find((o) => o.text.startsWith(a.dataset.plan));
    if (opt) select.value = opt.value;
  }));

  /* Join form: checks, then posts to Netlify Forms on the live site.
     Anywhere else (this preview) it just shows the thank-you state. */
  const form = $(".tb-form");
  if (form) form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $(".tb-form__err", form);
    const need = $$("[required]", form).find((f) => !f.value.trim());
    const what = { name: "your name", business: "your business name", contact: "a phone number or email" }[need && need.name] || "this";
    if (need) { err.textContent = "Add " + what + " so I can reach you."; need.focus(); return; }
    err.textContent = "";
    if (/jnuru\.studio$/.test(location.hostname)) {
      try {
        await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form)).toString() });
      } catch { err.textContent = "That didn't send. Email hello@jnuru.studio and I'll get you set up."; return; }
    }
    form.classList.add("is-done");
    $(".tb-form__done", form).focus();
  });
})();
