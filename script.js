/* ==========================================================================
   Pono Digital Solutions — site scripts (vanilla JS, no framework)
   Replaces the original React app's interactive pieces:
   1. Toast notifications
   2. ROI calculator (number inputs + custom sliders)
   3. Demo booking calendar (GoHighLevel / LeadConnector free-slots + booking)
   4. Footer year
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

  /* ---------- 3. Booking calendar ---------- */
  const API_BASE = "https://backend.leadconnectorhq.com";
  const BOOKING_API = "https://backend.leadconnectorhq.com/vibe-ai";
  const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

  const BTN_BASE =
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
  const BTN = {
    default:
      BTN_BASE +
      " bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2",
    outline:
      BTN_BASE +
      " border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2",
    ghost:
      BTN_BASE + " hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2",
  };
  const INPUT =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm";
  const LABEL = "text-sm font-medium leading-none";
  const DAY_BTN =
    "inline-flex items-center justify-center rounded-md text-sm ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none h-9 w-9 p-0 font-normal";
  const NAV_BTN =
    "inline-flex items-center justify-center rounded-md border border-input hover:bg-accent hover:text-accent-foreground h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 absolute";
  const CHEV_L =
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4"><path d="m15 18-6-6 6-6"/></svg>';
  const CHEV_R =
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4"><path d="m9 18 6-6-6-6"/></svg>';

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const sameDay = (a, b) => a && b && ymd(a) === ymd(b);
  const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
  const endOfMonth = (d) =>
    new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
  const fmtLong = (d) =>
    d.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  const fmtDayHead = (d) =>
    d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  const fmtTime = (iso) =>
    new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

  async function fetchSlots(calendarId, start, end) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const s = Math.max(start, today.getTime());
    const max = s + 31 * 24 * 60 * 60 * 1000;
    const e = Math.min(Math.max(end, s), max);
    const params = new URLSearchParams({
      startDate: String(s),
      endDate: String(e),
      timezone: tz(),
    });
    const res = await fetch(
      `${API_BASE}/calendars/${calendarId}/free-slots?${params}`,
    );
    if (!res.ok) throw new Error("Failed to fetch calendar availability");
    return res.json(); // { "yyyy-MM-dd": { slots: [isoString, ...] }, ... }
  }

  async function submitBooking(payload) {
    const res = await fetch(`${BOOKING_API}/booking/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        selectedTimezone: tz(),
        sessionId: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        customFields: [],
      }),
    });
    if (!res.ok) throw new Error("Booking submission failed");
    return res.json();
  }

  function initBooking() {
    const root = $("#booking-widget");
    if (!root) return;
    const calendarId = root.dataset.calendarId;
    const locationId = root.dataset.locationId;

    const st = {
      month: startOfMonth(new Date()),
      date: null,
      slot: null,
      slots: {},
      loading: false,
      step: "date", // date | form | success
      form: { firstName: "", lastName: "", email: "", phone: "", notes: "" },
      submitting: false,
    };
    let reqId = 0;

    async function loadMonth() {
      const id = ++reqId;
      st.loading = true;
      render();
      try {
        const data = await fetchSlots(
          calendarId,
          startOfMonth(st.month).getTime(),
          endOfMonth(st.month).getTime(),
        );
        if (id === reqId) st.slots = data || {};
      } catch (err) {
        console.error("Failed to fetch slots:", err);
        if (id === reqId) toast("Failed to load available times.", "error");
      } finally {
        if (id === reqId) {
          st.loading = false;
          render();
        }
      }
    }

    function isDisabled(d) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const entry = st.slots[ymd(d)];
      return d < today || !entry || !entry.slots || entry.slots.length === 0;
    }

    function calendarHTML() {
      const m = st.month;
      const first = startOfMonth(m);
      const gridStart = new Date(first);
      gridStart.setDate(1 - first.getDay());
      const last = endOfMonth(m);
      const weeks = Math.ceil((first.getDay() + last.getDate()) / 7);
      const today = new Date();
      const heads = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]
        .map(
          (d) =>
            `<th scope="col" class="text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]">${d}</th>`,
        )
        .join("");
      let rows = "";
      for (let w = 0; w < weeks; w++) {
        rows += '<tr class="flex w-full mt-2">';
        for (let i = 0; i < 7; i++) {
          const d = new Date(gridStart);
          d.setDate(gridStart.getDate() + w * 7 + i);
          const outside = d.getMonth() !== m.getMonth();
          const disabled = isDisabled(d);
          const selected = sameDay(d, st.date);
          let cls = DAY_BTN;
          if (selected)
            cls +=
              " bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground";
          else if (sameDay(d, today))
            cls += " bg-accent text-accent-foreground";
          else cls += " hover:bg-accent hover:text-accent-foreground";
          if (outside) cls += " text-muted-foreground opacity-50";
          else if (disabled) cls += " text-muted-foreground opacity-50";
          rows += `<td class="h-9 w-9 text-center text-sm p-0 relative" role="presentation"><button type="button" class="${cls}" data-day="${ymd(d)}" ${disabled ? "disabled" : ""} ${selected ? 'aria-selected="true"' : ""}>${d.getDate()}</button></td>`;
        }
        rows += "</tr>";
      }
      const label = m.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
      return `
        <div class="p-3 mx-auto">
          <div class="flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0">
          <div class="space-y-4">
            <div class="flex justify-center pt-1 relative items-center">
              <div class="text-sm font-medium" aria-live="polite">${label}</div>
              <div class="space-x-1 flex items-center">
                <button type="button" class="${NAV_BTN} left-1" data-nav="-1" aria-label="Go to previous month">${CHEV_L}</button>
                <button type="button" class="${NAV_BTN} right-1" data-nav="1" aria-label="Go to next month">${CHEV_R}</button>
              </div>
            </div>
            <table class="w-full border-collapse space-y-1" role="grid">
              <thead><tr class="flex">${heads}</tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          </div>
        </div>`;
    }

    function timesHTML() {
      if (st.loading)
        return '<p class="text-sm text-muted-foreground text-center py-4">Loading times...</p>';
      if (!st.date)
        return '<p class="text-sm text-muted-foreground text-center py-4">Please select a date to view available times.</p>';
      const list = (st.slots[ymd(st.date)] || {}).slots || [];
      if (!list.length)
        return '<p class="text-sm text-muted-foreground text-center py-4">No available times on this date.</p>';
      return list
        .map(
          (s) =>
            `<button type="button" class="${st.slot === s ? BTN.default : BTN.outline} w-full justify-center" data-slot="${esc(s)}">${fmtTime(s)}</button>`,
        )
        .join("");
    }

    function render() {
      if (st.step === "success") {
        root.innerHTML = `
          <div class="flex flex-col items-center justify-center p-8 text-center h-full">
            <div class="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mb-6">
              <svg class="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
            </div>
            <h3 class="text-2xl font-bold mb-2">Booking Confirmed!</h3>
            <p class="text-muted-foreground mb-6">Your demo has been scheduled for ${st.date ? fmtLong(st.date) : ""} at ${st.slot ? fmtTime(st.slot) : ""}.</p>
            <button type="button" class="${BTN.default}" data-action="restart">Book Another Demo</button>
          </div>`;
        return;
      }
      if (st.step === "form") {
        const f = st.form;
        const field = (id, label, type = "text", req = true) =>
          `<div class="space-y-2 text-left"><label for="bk-${id}" class="${LABEL}">${label}</label><input id="bk-${id}" name="${id}" type="${type}" ${req ? "required" : ""} value="${esc(f[id])}" class="${INPUT}"></div>`;
        root.innerHTML = `
          <div class="p-6 h-full flex flex-col w-full max-w-md mx-auto text-left">
            <div class="mb-6">
              <button type="button" class="${BTN.ghost} mb-4 -ml-4" data-action="back">← Back to calendar</button>
              <h3 class="text-xl font-bold">Your Details</h3>
              <p class="text-sm text-muted-foreground">${fmtLong(st.date)} at ${fmtTime(st.slot)}</p>
            </div>
            <form class="space-y-4 flex-1" id="booking-form">
              <div class="grid grid-cols-2 gap-4">${field("firstName", "First Name")}${field("lastName", "Last Name")}</div>
              ${field("email", "Email", "email")}
              ${field("phone", "Phone", "tel")}
              ${field("notes", "Notes (Optional)", "text", false)}
              <button type="submit" class="${BTN.default} w-full mt-6" ${st.submitting ? "disabled" : ""}>${st.submitting ? "Booking..." : "Confirm Booking"}</button>
            </form>
          </div>`;
        return;
      }
      root.innerHTML = `
        <div class="flex flex-col md:flex-row gap-8 p-4">
          <div class="flex-1 border-r pr-8">${calendarHTML()}</div>
          <div class="w-full md:w-64 flex flex-col">
            <h4 class="font-semibold mb-4 text-center md:text-left">${st.date ? fmtDayHead(st.date) : "Select a date"}</h4>
            <div class="flex-1 overflow-y-auto max-h-[300px] pr-2 space-y-2">${timesHTML()}</div>
            ${st.slot ? `<button type="button" class="${BTN.default} w-full mt-6" data-action="continue">Continue</button>` : ""}
          </div>
        </div>`;
    }

    root.addEventListener("click", (e) => {
      const t = e.target.closest("button");
      if (!t || t.disabled) return;
      if (t.dataset.nav) {
        st.month = new Date(
          st.month.getFullYear(),
          st.month.getMonth() + Number(t.dataset.nav),
          1,
        );
        st.date = null;
        st.slot = null;
        loadMonth();
      } else if (t.dataset.day) {
        const [y, mo, d] = t.dataset.day.split("-").map(Number);
        st.date = new Date(y, mo - 1, d);
        st.slot = null;
        render();
      } else if (t.dataset.slot) {
        st.slot = t.dataset.slot;
        render();
      } else if (t.dataset.action === "continue") {
        if (st.date && st.slot) {
          st.step = "form";
          render();
        }
      } else if (t.dataset.action === "back") {
        st.step = "date";
        render();
      } else if (t.dataset.action === "restart") {
        st.step = "date";
        st.date = null;
        st.slot = null;
        st.form = {
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          notes: "",
        };
        render();
      }
    });

    root.addEventListener("input", (e) => {
      if (e.target.name && e.target.name in st.form)
        st.form[e.target.name] = e.target.value;
    });

    root.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!st.slot || st.submitting) return;
      st.submitting = true;
      render();
      try {
        await submitBooking({
          locationId,
          calendarId,
          ...st.form,
          selectedSlot: st.slot,
        });
        st.step = "success";
        toast("Appointment booked successfully!");
      } catch (err) {
        console.error("Booking failed:", err);
        toast("Failed to book appointment. Please try again.", "error");
      } finally {
        st.submitting = false;
        render();
      }
    });

    render();
    loadMonth();
  }

  /* ---------- 4. Footer year ---------- */
  function initYear() {
    const y = $("#year");
    if (y) y.textContent = new Date().getFullYear();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initCalculator();
    initBooking();
    initYear();
  });
})();
