/* ==========================================================================
   Pono Digital Solutions — site scripts (vanilla JS, no framework)
   Replaces the original React app's interactive pieces:
   1. Toast notifications
   2. ROI calculator (number inputs + custom sliders)
   3. Footer year
   (Demo booking is handled by the Calendly embed in index.html)
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const fmt = (n) => Number(n).toLocaleString();
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );

  /* ---------- 1. Toasts ---------- */
  const toaster = $("#toaster");
  function toast(message, type = "success") {
    if (!toaster) return;
    const el = document.createElement("div");
    el.className = "pd-toast pd-toast--" + type;
    el.setAttribute("role", "status");
    el.textContent = message;
    toaster.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-visible"));
    setTimeout(() => {
      el.classList.remove("is-visible");
      setTimeout(() => el.remove(), 300);
    }, 4000);
  }

  /* ---------- 2. ROI calculator ---------- */
  function initSlider(root, onChange) {
    const min = Number(root.dataset.min || 0);
    const max = Number(root.dataset.max || 100);
    const range = $(".pd-slider-range", root);
    const wrap = $(".pd-slider-thumb-wrap", root);
    const thumb = $('[role="slider"]', root);
    let value = Number(root.dataset.value || 0);

    function set(v, emit = true) {
      v = Math.round(Math.min(max, Math.max(min, v)));
      value = v;
      const pct = ((v - min) / (max - min)) * 100;
      range.style.right = 100 - pct + "%";
      // Radix keeps the 20px thumb inside the track: offset = (50 - pct) / 50 * 10px
      wrap.style.left = `calc(${pct}% + ${((50 - pct) / 50) * 10}px)`;
      thumb.setAttribute("aria-valuenow", v);
      if (emit) onChange(v);
    }
    function fromPointer(e) {
      const r = root.getBoundingClientRect();
      set(min + ((e.clientX - r.left) / r.width) * (max - min));
    }
    root.addEventListener("pointerdown", (e) => {
      root.setPointerCapture(e.pointerId);
      fromPointer(e);
      thumb.focus();
      const move = (ev) => fromPointer(ev);
      const up = () => {
        root.removeEventListener("pointermove", move);
        root.removeEventListener("pointerup", up);
      };
      root.addEventListener("pointermove", move);
      root.addEventListener("pointerup", up);
    });
    thumb.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 10 : 1;
      const map = {
        ArrowRight: step,
        ArrowUp: step,
        ArrowLeft: -step,
        ArrowDown: -step,
        PageUp: 10,
        PageDown: -10,
      };
      if (e.key in map) set(value + map[e.key]);
      else if (e.key === "Home") set(min);
      else if (e.key === "End") set(max);
      else return;
      e.preventDefault();
    });
    set(value, false);
    return { get: () => value };
  }

  function initCalculator() {
    const root = $("#roi-calculator");
    if (!root) return;
    const out = (k) => $(`[data-out="${k}"]`, root);
    const valueInput = $("#roi-value", root);
    const callsInput = $("#roi-calls", root);
    const state = { value: 500, calls: 100, missed: 30, conv: 25 };

    function render() {
      const missedCalls = Math.round(state.calls * (state.missed / 100));
      const lost = Math.round(missedCalls * (state.conv / 100));
      const monthly = lost * state.value;
      out("value").textContent = "$" + fmt(state.value);
      out("calls").textContent = fmt(state.calls) + " calls";
      out("missed").textContent = state.missed + "%";
      out("conv").textContent = state.conv + "%";
      out("missedCalls").textContent = missedCalls;
      out("lost").textContent = lost;
      out("monthly").textContent = "$" + fmt(monthly);
      out("yearly").textContent = "$" + fmt(monthly * 12);
    }
    valueInput.addEventListener("input", () => {
      state.value = Number(valueInput.value) || 0;
      render();
    });
    callsInput.addEventListener("input", () => {
      state.calls = Number(callsInput.value) || 0;
      render();
    });
    initSlider($("#roi-missed", root), (v) => {
      state.missed = v;
      render();
    });
    initSlider($("#roi-conv", root), (v) => {
      state.conv = v;
      render();
    });
    render();
  }

  /* ---------- 3. Footer year ---------- */
  function initYear() {
    const y = $("#year");
    if (y) y.textContent = new Date().getFullYear();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initCalculator();
    initYear();
  });
})();
