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

  /* Join: one question per screen, like signing up for an app.
     Posts to Netlify Forms on the live site; anywhere else it just shows the done state. */
  const form = $(".onb");
  if (form) {
    const steps = $$("[data-step]", form);
    const bar = $(".onb__bar span", form), count = $(".onb__count", form), back = $("[data-back]", form);
    const planIn = form.elements.plan, methodIn = form.elements.contactMethod, contact = $("#tj-contact");
    let at = 0, started = false;
    methodIn.value = "Text";
    const first = () => form.elements.name.value.trim().split(/\s+/)[0] || "";

    const show = (n, dir = 1) => {
      at = Math.max(0, Math.min(steps.length - 1, n));
      form.classList.toggle("is-back", dir < 0);
      steps.forEach((s, i) => s.classList.toggle("is-on", i === at));
      bar.style.width = ((at + 1) / steps.length * 100) + "%";
      count.textContent = (at + 1) + " of " + steps.length;
      back.hidden = at === 0;
      const hi = $("[data-hi]", form); if (hi) hi.textContent = first() ? "Nice to meet you, " + first() + "." : "Nice to meet you.";
      if (at === steps.length - 1) {
        $$("[data-show]", form).forEach((d) => {
          const k = d.dataset.show;
          d.textContent = k === "contact" ? methodIn.value + ": " + contact.value.trim()
            : k === "business" ? form.elements.business.value.trim() + (form.elements.site.value.trim() ? " · " + form.elements.site.value.trim() : "")
            : form.elements[k].value.trim();
        });
      }
      const step = steps[at];
      const focusEl = $(".onb__input", step) || $('.onb__opt[aria-checked="true"]', step) || $(".onb__opt", step);
      if (focusEl && started) setTimeout(() => focusEl.focus({ preventScroll: true }), reduce ? 0 : 60);
    };

    const check = () => {
      const step = steps[at], err = $(".onb__err", step);
      const need = step.dataset.need;
      if (!need) return true;
      const v = form.elements[need].value.trim();
      let msg = "";
      if (!v) msg = { name: "Add your name so I know who I'm talking to.", business: "Add your business name.", contact: methodIn.value === "Text" ? "Add a phone number I can text." : "Add an email address." }[need];
      else if (need === "contact" && methodIn.value === "Email" && !/^\S+@\S+\.\S+$/.test(v)) msg = "That email doesn't look right.";
      else if (need === "contact" && methodIn.value === "Text" && v.replace(/\D/g, "").length < 10) msg = "That number looks short.";
      if (err) err.textContent = msg;
      if (msg) { $(".onb__input", step).focus(); return false; }
      return true;
    };
    const next = () => { if (check()) show(at + 1); };

    // pick a plan: highlight, then slide on
    const pick = (btn) => {
      $$(".onb__opt", btn.parentElement).forEach((b) => b.setAttribute("aria-checked", String(b === btn)));
      planIn.value = btn.dataset.value;
      setTimeout(() => show(at + 1), reduce ? 0 : 280);
    };
    $$(".onb__opt", form).forEach((b) => b.addEventListener("click", () => pick(b)));

    // text or email
    $$(".onb__segbtn", form).forEach((b) => b.addEventListener("click", () => {
      $$(".onb__segbtn", form).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      methodIn.value = b.dataset.method;
      const email = b.dataset.method === "Email";
      contact.type = email ? "email" : "tel";
      contact.inputMode = email ? "email" : "tel";
      contact.autocomplete = email ? "email" : "tel";
      contact.placeholder = email ? "you@yourbusiness.com" : "(314) 555-0123";
      contact.value = ""; $(".onb__err", steps[at]).textContent = "";
      contact.focus();
    }));

    $$("[data-next]", form).forEach((b) => b.addEventListener("click", next));
    back.addEventListener("click", () => show(at - 1, -1));
    $$("[data-edit]", form).forEach((b) => b.addEventListener("click", () => show(+b.dataset.edit, -1)));

    // Enter moves on; number keys pick a plan (only while this form has focus)
    form.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); next(); }
      if (steps[at].dataset.pick && /^[1-5]$/.test(e.key) && e.target.tagName !== "INPUT" && e.target.tagName !== "TEXTAREA") {
        const b = $$(".onb__opt", steps[at])[+e.key - 1]; if (b) { e.preventDefault(); b.focus(); pick(b); }
      }
    });

    // "Start with Root" links pick that plan ahead of time
    $$("[data-plan]").forEach((a) => a.addEventListener("click", () => {
      const b = $$(".onb__opt", form).find((o) => o.dataset.value.startsWith(a.dataset.plan));
      if (b) { $$(".onb__opt", form).forEach((x) => x.setAttribute("aria-checked", String(x === b))); planIn.value = b.dataset.value; }
      setTimeout(() => form.elements.name.focus({ preventScroll: true }), 700);
    }));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (at !== steps.length - 1) { next(); return; }
      if (!planIn.value) planIn.value = "Not sure yet";
      const go = $('[type="submit"]', form), err = $(".onb__err", steps[at]);
      go.disabled = true;
      if (/jnuru\.studio$/.test(location.hostname)) {
        try {
          const r = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form)).toString() });
          if (!r.ok) throw 0;
        } catch { err.textContent = "That didn't send. Email hello@jnuru.studio and I'll get you set up."; go.disabled = false; return; }
      }
      $("[data-show-first]", form).textContent = first() ? ", " + first() : "";
      form.classList.add("is-done");
      $(".onb__done", form).focus({ preventScroll: true });
    });

    show(0);
    started = true;
  }
})();
