/* Client onboarding: turns the long form into steps.
   Without this script the page still works as one long form. */
(function () {
  "use strict";

  var form = document.querySelector("[data-ob-form]");
  if (!form) return;

  var steps = Array.prototype.slice.call(form.querySelectorAll("[data-ob-step]"));
  var bar = document.querySelector("[data-ob-bar]");
  var progress = document.querySelector("[data-ob-progress]");
  var count = document.querySelector("[data-ob-count]");
  var backBtn = form.querySelector("[data-ob-back]");
  var nextBtn = form.querySelector("[data-ob-next]");
  var submitBtn = form.querySelector("[data-ob-submit]");
  var errorEl = form.querySelector("[data-ob-error]");
  var sizeEl = form.querySelector("[data-ob-size]");
  var fileInputs = Array.prototype.slice.call(form.querySelectorAll("[data-ob-file]"));

  var MAX_BYTES = 8 * 1024 * 1024; // Netlify's limit for one submission
  var current = 0;

  form.classList.add("ob-ready");

  function totalUploadBytes() {
    return fileInputs.reduce(function (sum, input) {
      return sum + (input.files && input.files[0] ? input.files[0].size : 0);
    }, 0);
  }

  function formatMB(bytes) {
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function checkSize() {
    var total = totalUploadBytes();
    if (total > MAX_BYTES) {
      sizeEl.textContent =
        "Your files add up to " + formatMB(total) +
        ", over the 8 MB limit. Remove a photo or two and share the rest with a Drive or Dropbox link.";
      return false;
    }
    sizeEl.textContent = total ? "Files attached: " + formatMB(total) + " of 8 MB." : "";
    return true;
  }

  function stepIsValid(step) {
    var fields = step.querySelectorAll("input, textarea, select");
    for (var i = 0; i < fields.length; i++) {
      if (!fields[i].checkValidity()) {
        fields[i].reportValidity();
        fields[i].focus();
        return false;
      }
    }
    return true;
  }

  function show(index, moveFocus) {
    current = index;
    steps.forEach(function (step, i) {
      step.classList.toggle("active", i === index);
    });

    var last = index === steps.length - 1;
    backBtn.hidden = index === 0;
    nextBtn.hidden = last;
    submitBtn.hidden = !last;

    var pct = Math.round(((index + 1) / steps.length) * 100);
    bar.style.width = pct + "%";
    progress.setAttribute("aria-valuenow", String(pct));
    count.textContent =
      "Step " + (index + 1) + " of " + steps.length + " · " + steps[index].getAttribute("data-title");
    errorEl.textContent = "";

    if (moveFocus) {
      var legend = steps[index].querySelector("legend");
      if (legend) {
        legend.setAttribute("tabindex", "-1");
        legend.focus({ preventScroll: true });
      }
      progress.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  nextBtn.addEventListener("click", function () {
    if (!stepIsValid(steps[current])) return;
    if (current < steps.length - 1) show(current + 1, true);
  });

  backBtn.addEventListener("click", function () {
    if (current > 0) show(current - 1, true);
  });

  // Enter in a single-line field moves forward instead of submitting early.
  form.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    if (e.target.type === "submit" || current === steps.length - 1) return;
    e.preventDefault();
    nextBtn.click();
  });

  fileInputs.forEach(function (input) {
    input.addEventListener("change", checkSize);
  });

  form.addEventListener("submit", function (e) {
    // Required fields may sit on an earlier step: jump there first.
    for (var i = 0; i < steps.length; i++) {
      var bad = steps[i].querySelector(":invalid");
      if (bad) {
        e.preventDefault();
        show(i, false);
        bad.reportValidity();
        bad.focus();
        return;
      }
    }
    if (!checkSize()) {
      e.preventDefault();
      show(Math.max(0, steps.indexOf(sizeEl.closest("[data-ob-step]"))), false);
      errorEl.textContent = "Files are over 8 MB. Trim them in step 4, then send again.";
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
  });

  // Coming back with the browser's back button: re-enable the button.
  window.addEventListener("pageshow", function () {
    submitBtn.disabled = false;
    submitBtn.textContent = "Send it over →";
  });

  show(0, false);
})();
