/*
 * app.js - user interface for the ECT307 Rectangular Waveguide Analyser (website).
 * Connects the input form, engine.js (WG), charts.js (CHARTS, drawChart, chartPng) and the exports.
 */
(() => {
  "use strict";

  // ------------------------------------------------------------ constants
  const $ = (id) => document.getElementById(id);
  const NEPER_TO_DB = 8.685889638;
  const STORE_KEY = "waveguide-analyser-settings";
  const BANDS = {
    L: [1.0, 2.0], S: [2.0, 4.0], C: [4.0, 8.0], X: [8.2, 12.4],
    Ku: [12.4, 18.0], K: [18.0, 26.5], Ka: [26.5, 40.0],
  };
  const GUIDE_LIST = [...Object.keys(WG.STANDARD), "Custom"];
  const MATH_OPTS = {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "$", right: "$", display: false },
      { left: "\\(", right: "\\)", display: false }
    ],
    ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"],
    throwOnError: false,
  };

  const DEFAULTS = {
    guide: "WR-90", a: 22.86, b: 10.16, er: 1, mur: 1,
    freqMode: "single", f: 10, fmin: 8, fmax: 12, step: 0.1, fRange: 8,
    band: "X", mMax: 3, nMax: 3, extras: {}, view3d: "both",
  };

  // Each extra: code, label, purpose, and the inputs it needs
  const EXTRA_DEFS = [
    { code: "F1", label: "Permittivity (εr) sweep",
      purpose: "Shows how the dominant cutoff falls as the fill permittivity rises.",
      fields: [
        { k: "start", label: "εr start", def: 1, min: 1, help: "First relative permittivity in the sweep (>= 1)." },
        { k: "stop", label: "εr stop", def: 4, min: 1, help: "Last relative permittivity in the sweep." },
        { k: "step", label: "εr step", def: 0.5, min: 0.001, help: "Spacing between sweep points." },
      ] },
    { code: "F2", label: "Dispersion diagram",
      purpose: "Plots β, phase velocity and group velocity of all modes against frequency.",
      fields: [
        { k: "fmin", label: "f min (GHz)", def: 8, min: 0.001 },
        { k: "fmax", label: "f max (GHz)", def: 12, min: 0.001 },
      ] },
    { code: "F3", label: "Field plots and 3D animation",
      purpose: "Shows the E-field of one mode in 2D and as an animated 3D view (contour, wave, or both).",
      fields: [{ k: "mode", label: "Mode name", def: "TE10", type: "text", help: "For example TE10, TE20, TM11. Any valid mode works." }] },
    { code: "F4", label: "Compare with a second guide",
      purpose: "Compares the dominant mode, cutoffs and mode count of two guides.",
      fields: [
        { k: "a", label: "Second guide a (mm)", def: 19.05, min: 0.001 },
        { k: "b", label: "Second guide b (mm)", def: 9.525, min: 0.001 },
      ] },
    { code: "F5", label: "Conductor and dielectric loss",
      purpose: "Estimates TE10 attenuation from wall resistance and fill loss.",
      fields: [
        { k: "sigma", label: "Conductivity σ (S/m)", def: 5.8e7, min: 0.001, help: "Copper = 5.8e7 S/m." },
        { k: "tan", label: "Loss tangent tan δ", def: 0.0002, min: 0, help: "0 for air. About 2e-4 for a low-loss solid dielectric." },
        { k: "len", label: "Guide length (m)", def: 1, min: 0.001 },
      ] },
    { code: "F6", label: "Two-port S-parameters, VSWR and Smith chart",
      purpose: "A step between guide 1 and a second guide, with a complex load R + jX at port 2. Gives S11, S12, S21, S22, VSWR and Γ.",
      fields: [
        { k: "a", label: "Second guide a (mm)", def: 19.05, min: 0.001 },
        { k: "b", label: "Second guide b (mm)", def: 9.525, min: 0.001 },
        { k: "R", label: "Load R_L (Ω)", def: 100, min: 0, help: "Real part of the load impedance at port 2." },
        { k: "X", label: "Load X_L (Ω)", def: 50, help: "Imaginary part of the load impedance at port 2." },
      ] },
  ];

  // Plain-language reasons for the Excel "Inputs" sheet
  const INPUT_INFO = [
    ["Waveguide", "guide", "-", "WR-62 ... WR-137 or Custom", "Selects the broad and narrow dimensions. Every cutoff depends on them."],
    ["Broad side a", "a", "mm", "> 0", "TE10 cutoff = c/(2a). A larger a gives a lower cutoff."],
    ["Narrow side b", "b", "mm", "> 0", "Sets the cutoffs of modes with n > 0 and limits the single-mode band."],
    ["Relative permittivity εr", "er", "-", ">= 1", "A dielectric fill lowers all cutoffs by 1/sqrt(er) and changes β, vp, vg and impedance."],
    ["Relative permeability μr", "mur", "-", "> 0", "Magnetic fill. Changes cutoffs and impedances like εr."],
    ["Frequency input", "freqMode", "-", "Single / Range / Preset band", "Chooses how the operating frequency is given."],
    ["Operating frequency f", "f", "GHz", "> 0", "Decides which modes propagate (f > fc) and sets β, vp, vg and Z."],
    ["Sweep start f min", "fmin", "GHz", "range or band mode", "Start of the frequency sweep for range analysis."],
    ["Sweep end f max", "fmax", "GHz", "range or band mode", "End of the frequency sweep."],
    ["Sweep step", "step", "GHz", "range or band mode", "Spacing of the sweep points."],
    ["Preset band", "band", "-", "L, S, C, X, Ku, K, Ka", "Standard band. Its centre frequency is used for propagation tables."],
    ["Mode limit m max", "mMax", "-", "integer >= 0", "Largest m index. More modes, more computation."],
    ["Mode limit n max", "nMax", "-", "integer >= 0", "Largest n index."],
  ];

  let state = null;
  let lastSearch = null;

  // ------------------------------------------------------------ small helpers
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const round4 = (v) => (Number.isFinite(v) ? +v.toFixed(4) : "–");
  const fmt = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : "–");
  const numOrDash = (v) => (typeof v === "number" && Number.isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: 4 }) : "–");

  // Typeset LaTeX (KaTeX auto-render) inside an element. Safe to call when KaTeX has not loaded.
  function typeset(el) {
    if (!el) return;
    if (window.renderMathInElement) {
      try {
        window.renderMathInElement(el, MATH_OPTS);
      } catch (e) {
        console.warn("KaTeX render error:", e);
      }
    } else {
      window.addEventListener("load", () => {
        if (window.renderMathInElement) {
          try { window.renderMathInElement(el, MATH_OPTS); } catch (e) {}
        }
      }, { once: true });
    }
  }

  function cellHTML(col, v) {
    if (v === "Propagating" || v === "Yes") return `<span class="tag ok">${esc(v)}</span>`;
    if (v === "Evanescent" || v === "No") return `<span class="tag no">${esc(v)}</span>`;
    if (v === "At Cutoff") return `<span class="tag tie">${esc(v)}</span>`;
    if (col === "Tie" && v && v !== "–") return `<span class="tag tie">${esc(v)}</span>`;
    if (typeof v === "number") return numOrDash(v);
    return esc(v ?? "–");
  }

  function tableHTML(cols, rows) {
    if (!rows.length) return '<p class="muted">No rows to show.</p>';
    return `<div class="table-wrap"><table class="data"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>` +
      `<tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${cellHTML(c, r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function ctx() {
    const md = state && state.mode ? WG.lookupMode(state.cfg, state.mode) : null;
    return {
      an: state.an, md, f: state.cfg.f,
      rangeRows: state.range ? state.range.rows : null,
      extras: state.extras, dispersion: state.dispersion,
      view3d: $("view3d").value,
    };
  }

  // Old settings files used F5 (WR-90), F6 (loss), F7 (S-params) and F8 (band finder).
  // Map them to the new numbering and drop the removed extras.
  function migrateExtras(ex) {
    const src = ex || {};
    const legacy = "F7" in src || "F8" in src || (src.F6 && "sigma" in src.F6);
    if (!legacy) {
      const keep = {};
      for (const code of ["F1", "F2", "F3", "F4", "F5", "F6"]) if (src[code]) keep[code] = src[code];
      return keep;
    }
    const out = {};
    for (const [from, to] of [["F1", "F1"], ["F2", "F2"], ["F3", "F3"], ["F4", "F4"], ["F6", "F5"], ["F7", "F6"]]) {
      if (src[from]) out[to] = src[from];
    }
    return out;
  }

  // ------------------------------------------------------------ building the form
  function buildStatic() {
    const g = $("guide");
    GUIDE_LIST.forEach((n) => g.add(new Option(n, n)));
    const b = $("band");
    Object.keys(BANDS).forEach((k) => b.add(new Option(`${k}  (${BANDS[k][0]} to ${BANDS[k][1]} GHz)`, k)));

    const box = $("extrasForm");
    for (const def of EXTRA_DEFS) {
      const wrap = document.createElement("div");
      wrap.className = "extra";
      wrap.id = `box-${def.code}`;
      const fields = def.fields.map((fd) => `
        <label class="field" title="${esc(fd.help || fd.label)}">
          <span>${esc(fd.label)}</span>
          <input type="${fd.type || "number"}" id="x-${def.code}-${fd.k}" ${fd.type ? "" : 'step="any"'}
            value="${esc(fd.def)}" ${fd.min !== undefined ? `min="${fd.min}"` : ""}>
        </label>`).join("");
      wrap.innerHTML = `
        <label>
          <input type="checkbox" id="on-${def.code}">
          <span><strong>${def.code} · ${esc(def.label)}</strong><small>${esc(def.purpose)}</small></span>
        </label>
        <div class="extra-fields" id="fields-${def.code}" hidden>${fields || '<p class="muted small" style="grid-column:1/-1;margin:0">No settings needed.</p>'}</div>`;
      box.appendChild(wrap);
    }
    $("formulaRows").innerHTML = WG.FORMULAS.map(([name, , tex]) =>
      `<tr><td>${esc(name)}</td><td class="math-cell">\\[${tex}\\]</td></tr>`).join("");
    typeset($("formulaRows"));
  }

  function syncGuide() {
    const g = $("guide").value;
    const custom = g === "Custom";
    $("a").disabled = !custom;
    $("b").disabled = !custom;
    if (!custom) {
      const [a, b] = WG.STANDARD[g];
      $("a").value = a;
      $("b").value = b;
    }
  }

  function currentFreqMode() {
    return document.querySelector('input[name="freqMode"]:checked').value;
  }

  function syncFreq() {
    const m = currentFreqMode();
    document.querySelectorAll("[data-show]").forEach((el) => { el.hidden = el.dataset.show !== m; });
  }

  function syncExtras() {
    for (const def of EXTRA_DEFS) {
      const on = $(`on-${def.code}`).checked;
      $(`fields-${def.code}`).hidden = !on;
      $(`box-${def.code}`).classList.toggle("on", on);
    }
  }

  // ------------------------------------------------------------ reading and writing settings
  function readSettings() {
    const n = (id) => { const v = $(id).value; return v === "" ? NaN : Number(v); };
    const s = {
      guide: $("guide").value, a: n("a"), b: n("b"), er: n("er"), mur: n("mur"),
      freqMode: currentFreqMode(), f: n("f"), fmin: n("fmin"), fmax: n("fmax"),
      step: n("step"), fRange: n("fRange"), band: $("band").value,
      mMax: n("mMax"), nMax: n("nMax"), view3d: $("view3d").value, extras: {},
    };
    for (const def of EXTRA_DEFS) {
      if (!$(`on-${def.code}`).checked) continue;
      const o = {};
      for (const fd of def.fields) {
        const el = $(`x-${def.code}-${fd.k}`);
        const v = el.value === "" ? NaN : el.value;
        o[fd.k] = fd.type === "text" ? String(v).trim() : Number(v);
      }
      s.extras[def.code] = o;
    }
    return s;
  }

  function writeSettings(s) {
    const d = { ...DEFAULTS, ...s, extras: migrateExtras(s.extras) };
    $("guide").value = d.guide;
    $("a").value = d.a; $("b").value = d.b;
    $("er").value = d.er; $("mur").value = d.mur;
    document.querySelector(`input[name="freqMode"][value="${d.freqMode}"]`).checked = true;
    $("f").value = d.f; $("fmin").value = d.fmin; $("fmax").value = d.fmax;
    $("step").value = d.step; $("fRange").value = d.fRange; $("band").value = d.band;
    $("mMax").value = d.mMax; $("nMax").value = d.nMax;
    $("view3d").value = d.view3d || "both";
    for (const def of EXTRA_DEFS) {
      const saved = d.extras[def.code];
      $(`on-${def.code}`).checked = !!saved;
      for (const fd of def.fields) {
        const v = saved && saved[fd.k] !== undefined ? saved[fd.k] : fd.def;
        $(`x-${def.code}-${fd.k}`).value = v;
      }
    }
    syncGuide();
    syncFreq();
    syncExtras();
  }

  function validateSettings(s) {
    const e = [];
    const need = (ok, msg) => { if (!ok) e.push(msg); };
    need(s.a > 0, "Broad side a must be greater than 0.");
    need(s.b > 0, "Narrow side b must be greater than 0.");
    need(s.er >= 1, "Relative permittivity εr must be 1 or more.");
    need(s.mur > 0, "Relative permeability μr must be greater than 0.");
    if (s.freqMode === "single") need(s.f > 0, "Frequency f must be greater than 0.");
    if (s.freqMode === "range") {
      need(s.fRange > 0, "Frequency for the propagation table must be greater than 0.");
      need(s.fmin > 0, "f min must be greater than 0.");
      need(s.fmax > s.fmin, "f max must be larger than f min.");
      need(s.step > 0, "Sweep step must be greater than 0.");
    }
    need(Number.isInteger(s.mMax) && s.mMax >= 0, "m max must be a whole number, 0 or more.");
    need(Number.isInteger(s.nMax) && s.nMax >= 0, "n max must be a whole number, 0 or more.");
    need(!(s.mMax === 0 && s.nMax === 0), "Set m max or n max to at least 1.");
    for (const [code, o] of Object.entries(s.extras)) {
      const def = EXTRA_DEFS.find((d) => d.code === code);
      for (const fd of def.fields) {
        if (fd.type === "text") need(o[fd.k].length > 0, `${code}: enter a mode name.`);
        else {
          need(Number.isFinite(o[fd.k]), `${code}: ${fd.label} must be a number.`);
          if (fd.min !== undefined) need(o[fd.k] >= fd.min, `${code}: ${fd.label} must be at least ${fd.min}.`);
        }
      }
      if (code === "F1") need(o.stop >= o.start, "F1: εr stop must be at least εr start.");
      if (code === "F2") need(o.fmax > o.fmin, "F2: f max must be larger than f min.");
      if (code === "F3") need(WG.parseMode(o.mode), "F3: enter a valid mode name such as TE10 or TM11.");
      if (code === "F6") need(Number.isFinite(o.R) && Number.isFinite(o.X), "F6: load R and X must be numbers.");
    }
    return e;
  }

  function freqPlan(s) {
    if (s.freqMode === "single") return { f: s.f, fmin: s.f, fmax: s.f, step: 0.1 };
    if (s.freqMode === "range") return { f: s.fRange, fmin: s.fmin, fmax: s.fmax, step: s.step };
    const [lo, hi] = BANDS[s.band];
    return { f: +((lo + hi) / 2).toFixed(3), fmin: lo, fmax: hi, step: 0.1 };
  }

  // Sweep used by the extras that need a frequency list (F5 loss, F6 S-parameters).
  // For a single frequency: from just above the dominant cutoff up to 1.5 f, in 40 steps.
  function extrasSweep(s, p, an) {
    if (s.freqMode !== "single") return WG.freqRange(p.fmin, p.fmax, p.step);
    const fc = an.dominant ? an.dominant.fc : p.f * 0.5;
    const lo = Math.max(fc * 1.02, 1e-3);
    const hi = Math.max(p.f * 1.5, lo * 1.05);
    return WG.freqRange(lo, hi, (hi - lo) / 40);
  }

  // ------------------------------------------------------------ errors and status
  function showError(msg) {
    const box = $("formError");
    box.textContent = msg;
    box.hidden = false;
  }
  function hideError() { $("formError").hidden = true; }

  // ------------------------------------------------------------ run pipeline
  function run() {
    hideError();
    const s = readSettings();
    const errors = validateSettings(s);
    if (errors.length) { showError(errors.join(" ")); return false; }

    const p = freqPlan(s);
    const cfg = { a: s.a, b: s.b, f: p.f, er: s.er, mur: s.mur, mMax: s.mMax, nMax: s.nMax };
    let an;
    try { an = WG.analyse(cfg); } catch (e) { showError(e.message); return false; }

    const range = s.freqMode !== "single" ? WG.rangeAnalysis(an.sorted, p.fmin, p.fmax, p.step) : null;

    state = { s, cfg, an, p, fl: extrasSweep(s, p, an), range, extras: {}, dispersion: null,
              mode: an.dominant ? an.dominant.name : null };
    computeExtras();

    $("searchF1").value = cfg.f;
    $("emptyState").hidden = true;
    $("resultsBody").hidden = false;
    renderSummary();
    renderTables();
    renderExplain();
    renderRange();
    renderModeSelect();
    showTab("modes");
    $("results").scrollIntoView({ behavior: "smooth", block: "start" });
    return true;
  }

  function computeExtras() {
    const { s, cfg, an, fl } = state;
    const x = {};

    if (s.extras.F1) {
      const o = s.extras.F1;
      const ers = [];
      for (let v = o.start; v <= o.stop + 1e-9; v += o.step) ers.push(+v.toFixed(6));
      x.F1 = WG.epsSweep(cfg, ers);
    }

    if (s.extras.F2) {
      const o = s.extras.F2;
      const f2 = WG.freqRange(o.fmin, o.fmax, 0.05);
      if (f2.length > 1) {
        state.dispersion = { disp: WG.dispersion(cfg, f2), fl: f2 };
        const mid = f2[Math.floor(f2.length / 2)];
        x.F2 = { mid, rows: an.sorted.map((md) => {
          const pm = WG.propagation(md, mid, cfg.er, cfg.mur);
          return {
            "Mode": md.name, "fc (GHz)": round4(md.fc),
            [`vp at ${mid} GHz (×10⁸ m/s)`]: pm.status === "Propagating" ? +(pm.vp / 1e8).toFixed(4) : "–",
            [`vg at ${mid} GHz (×10⁸ m/s)`]: pm.status === "Propagating" ? +(pm.vg / 1e8).toFixed(4) : "–",
          };
        }) };
      }
    }

    if (s.extras.F3) {
      const md = WG.lookupMode(cfg, s.extras.F3.mode);
      x.F3 = { mode: s.extras.F3.mode.trim().toUpperCase(), md };
      if (md) state.mode = md.name;
    }

    if (s.extras.F4) {
      const o = s.extras.F4;
      const an2 = WG.analyse({ ...cfg, a: o.a, b: o.b });
      x.F4 = { an1: an, an2 };
    }

    if (s.extras.F5) {
      const o = s.extras.F5;
      const { ac, ad } = WG.lossTE10(cfg, fl, o.sigma, o.tan);
      x.F5 = { fl, ac: ac.map((v) => v * NEPER_TO_DB), ad: ad.map((v) => v * NEPER_TO_DB), length: o.len };
    }

    if (s.extras.F6) {
      const o = s.extras.F6;
      const res = WG.stepDiscontinuity(cfg, o.a, o.b, fl, { re: o.R, im: o.X });
      x.F6 = res.f.length ? res : { error: "Neither guide propagates at the chosen frequencies, so no S-parameters can be computed." };
    }

    state.extras = x;
  }

  // ------------------------------------------------------------ rendering: summary and tables
  function renderSummary() {
    const { an, cfg, s } = state;
    const band = WG.singleModeBand(an);
    $("sumGuide").textContent = `${s.guide === "Custom" ? "Custom guide" : s.guide}  ·  a = ${cfg.a} mm, b = ${cfg.b} mm`;
    $("sumTitle").textContent = `Results at ${cfg.f} GHz`;
    const kpis = [
      { label: "Dominant mode", value: an.dominant.name, sub: `fc = ${fmt(an.dominant.fc)} GHz` },
      { label: "Propagating", value: `${an.nProp} of ${an.modes.length}`, sub: "modes at this frequency" },
      { label: "Highest phase velocity", value: an.fastest ? an.fastest.mode.name : "–",
        sub: an.fastest ? `${fmt(an.fastest.vp / 1e8)} × 10⁸ m/s` : "no propagating mode" },
      { label: "Lowest group velocity", value: an.slowest ? an.slowest.mode.name : "–",
        sub: an.slowest ? `${fmt(an.slowest.vg / 1e8)} × 10⁸ m/s` : "no propagating mode" },
      { label: "Single-mode band (TE10)", value: band ? `${fmt(band[0], 3)} to ${band[1] ? fmt(band[1], 3) : "…"} GHz` : "–",
        sub: band && !band[1] ? "no higher cutoff within limits" : "only TE10 propagates" },
      { label: "Tie groups", value: an.ties.length, sub: an.ties.length ? an.ties.map((g) => g.map((m) => m.name).join(" = ")).join(" · ") : "none" },
    ];
    $("kpis").innerHTML = kpis.map((k) => `<div class="kpi"><div class="label">${esc(k.label)}</div>` +
      `<div class="value">${esc(String(k.value))}</div><div class="sub">${esc(k.sub)}</div></div>`).join("");
    $("warnings").innerHTML = an.warnings.map((w) => `<div class="warning">${esc(w)}</div>`).join("");
  }

  function modeRows(an) {
    return an.modes.map((m) => ({ "Mode": m.name, "Type": m.kind, "m": m.m, "n": m.n, "fc (GHz)": round4(m.fc) }));
  }

  function cutoffRows(an) {
    const tieOf = {};
    an.ties.forEach((g, i) => g.forEach((m) => { tieOf[m.name] = `group ${i + 1}`; }));
    return an.sorted.map((m, i) => ({
      "Rank": i + 1, "Mode": m.name, "fc (GHz)": round4(m.fc),
      "Role": i === 0 ? "Dominant" : i < 5 ? "First five" : "–",
      "Tie": tieOf[m.name] || "–",
    }));
  }

  function propRows(an) {
    return an.props.map((p) => {
      const ok = p.status === "Propagating";
      const isCutoff = p.status === "At Cutoff";
      return {
        "Mode": p.mode.name, "fc (GHz)": round4(p.mode.fc), "Status": p.status,
        "β (rad/m)": ok ? round4(p.beta) : (isCutoff ? 0 : "–"),
        "vp (×10⁸ m/s)": ok ? +(p.vp / 1e8).toFixed(4) : (isCutoff ? "∞" : "–"),
        "vg (×10⁸ m/s)": ok ? +(p.vg / 1e8).toFixed(4) : (isCutoff ? 0 : "–"),
        "Z_TE (Ω)": ok ? round4(p.zte) : (isCutoff ? "∞" : "–"),
        "Z_TM (Ω)": ok ? round4(p.ztm) : (isCutoff ? 0 : "–"),
      };
    });
  }

  function renderTables() {
    const an = state.an;
    $("tblModes").innerHTML = tableHTML(["Mode", "Type", "m", "n", "fc (GHz)"], modeRows(an));
    $("tblCutoff").innerHTML = tableHTML(["Rank", "Mode", "fc (GHz)", "Role", "Tie"], cutoffRows(an));
    $("tblProp").innerHTML = tableHTML(["Mode", "fc (GHz)", "Status", "β (rad/m)", "vp (×10⁸ m/s)", "vg (×10⁸ m/s)", "Z_TE (Ω)", "Z_TM (Ω)"], propRows(an));
  }

  function renderExplain() {
    $("explainOut").innerHTML = WG.explain(state.an).map(([t, x, tex]) =>
      `<div class="explain-item"><h4>${esc(t)}</h4><p>${esc(x)}</p>` +
      (tex ? `<div class="math-block">\\[${tex}\\]</div>` : "") + "</div>").join("");
    typeset($("explainOut"));
  }

  function renderRange() {
    const { p, range } = state;
    if (!range) {
      $("rangeNote").textContent = "Choose Range or Preset band in the input panel to sweep the frequency.";
      $("tblRange").innerHTML = "";
      $("tblInterval").innerHTML = "";
      return;
    }
    $("rangeNote").textContent = `Sweep from ${p.fmin} to ${p.fmax} GHz in steps of ${p.step} GHz.`;
    $("tblRange").innerHTML = tableHTML(["f (GHz)", "Propagating modes"], range.rows);
    $("tblInterval").innerHTML = tableHTML(["Mode", "fc (GHz)", "Propagates from (GHz)", "Up to (GHz)"], range.intervals);
  }

  function renderModeSelect() {
    const sel = $("modeSelect");
    sel.innerHTML = state.an.sorted.map((m) => `<option value="${esc(m.name)}">${esc(m.name)}  (fc = ${fmt(m.fc, 3)} GHz)</option>`).join("");
    sel.value = state.mode || "";
  }

  function renderModeInfo() {
    const md = ctx().md;
    if (!md) { $("modeInfo").innerHTML = ""; return; }
    const cfg = state.cfg;
    const p = WG.propagation(md, cfg.f, cfg.er, cfg.mur);
    const cards = [
      { label: "Mode", value: md.name, sub: `${md.kind} with m = ${md.m}, n = ${md.n}` },
      { label: "Cutoff fc", value: `${fmt(md.fc)} GHz`, sub: "" },
      { label: "Status at f", value: p.status, sub: `f = ${cfg.f} GHz` },
    ];
    if (p.status === "Propagating") {
      cards.push({ label: "β", value: `${fmt(p.beta, 2)} rad/m`, sub: "phase constant" });
      cards.push({ label: "vp", value: `${fmt(p.vp / 1e8)} × 10⁸`, sub: "phase velocity (m/s)" });
      cards.push({ label: "vg", value: `${fmt(p.vg / 1e8)} × 10⁸`, sub: "group velocity (m/s)" });
      cards.push({ label: "Z_TE / Z_TM", value: `${fmt(p.zte, 1)} / ${fmt(p.ztm, 1)}`, sub: "wave impedances (Ω)" });
    }
    $("modeInfo").innerHTML = `<div class="kpis">` + cards.map((k) =>
      `<div class="kpi"><div class="label">${esc(k.label)}</div><div class="value">${esc(k.value)}</div><div class="sub">${esc(k.sub)}</div></div>`).join("") + "</div>";
  }

  function drawModeCharts() {
    const c = ctx();
    if (!c.md) return;
    drawChart("field2d", $("chartField2d"), c);
    drawChart("field3d", $("chartField3d"), c);
  }

  // ------------------------------------------------------------ tabs
  function showTab(name) {
    document.querySelectorAll("#tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
    document.querySelectorAll("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== name; });
    const active = document.querySelector(`[data-pane="${name}"]`);
    if (active) typeset(active);
    drawTab(name);
  }

  function drawTab(name) {
    if (!state) return;
    if (name === "cutoff") drawChart("cutoff", $("chartCutoff"), ctx());
    if (name === "mode") { renderModeInfo(); drawModeCharts(); }
    if (name === "range") {
      if (state.range) drawChart("range", $("chartRange"), ctx());
      else $("chartRange").innerHTML = '<p class="muted">Choose Range or Preset band in the input panel to see a frequency sweep.</p>';
    }
    if (name === "extras") renderExtrasOutput();
  }

  // ------------------------------------------------------------ extras output
  function extraTable(code) {
    const x = state.extras;
    if (code === "F1") return { title: "F1 εr sweep", note: "Dominant cutoff falls as εr rises because fc scales with 1/√εr.",
      cols: ["er", "Dominant", "fc dominant (GHz)", "Propagating at f"], rows: x.F1 };
    if (code === "F2") return { title: "F2 dispersion summary (middle of sweep)", note: "vp and vg at the middle frequency. – = evanescent there.",
      cols: x.F2 && x.F2.rows.length ? Object.keys(x.F2.rows[0]) : [], rows: x.F2 ? x.F2.rows : [] };
    if (code === "F4") {
      const g = (label, an) => ({ "Guide": label, "a (mm)": an.cfg.a, "b (mm)": an.cfg.b, "Dominant": an.dominant.name,
        "fc dominant (GHz)": round4(an.dominant.fc), "Propagating at f": an.nProp, "First five": an.first5.map((m) => m.name).join(", ") });
      return { title: "F4 guide comparison", note: "Larger a or b lowers the cutoffs, so more modes propagate at the same frequency.",
        cols: ["Guide", "a (mm)", "b (mm)", "Dominant", "fc dominant (GHz)", "Propagating at f", "First five"],
        rows: [g("Guide 1", x.F4.an1), g("Guide 2", x.F4.an2)] };
    }
    if (code === "F5") {
      const { fl, ac, ad, length } = x.F5;
      return { title: "F5 TE10 loss", note: "Conductor loss uses wall resistance; dielectric loss uses tan δ. – = below cutoff.",
        cols: ["f (GHz)", "Conductor (dB/m)", "Dielectric (dB/m)", `Total over ${length} m (dB)`],
        rows: fl.map((f, i) => ({ "f (GHz)": f, "Conductor (dB/m)": round4(ac[i]), "Dielectric (dB/m)": round4(ad[i]),
          [`Total over ${length} m (dB)`]: round4((ac[i] + ad[i]) * length) })) };
    }
    if (code === "F6") {
      const r = x.F6;
      if (r.error) return { title: "F6 two-port S-parameters", note: r.error, cols: [], rows: [] };
      return { title: "F6 two-port S-parameters, VSWR and input reflection",
        note: "Ideal lossless step between guide 1 and guide 2 (TE10 only). Real-valued: S11 = (Z2 − Z1)/(Z2 + Z1), S21 = S12 = 2√(Z1Z2)/(Z1 + Z2), S22 = −S11. The load Z_L = R_L + jX_L at port 2 gives Γ_in at port 1.",
        cols: ["f (GHz)", "S11", "S12", "S21", "S22", "Z1 (Ω)", "Z2 (Ω)", "VSWR (junction)", "VSWR (input)", "|Γ_in|"],
        rows: r.f.map((f, i) => ({
          "f (GHz)": round4(f), "S11": round4(r.s11[i]), "S12": round4(r.s12[i]), "S21": round4(r.s21[i]), "S22": round4(r.s22[i]),
          "Z1 (Ω)": round4(r.z1[i]), "Z2 (Ω)": round4(r.z2[i]),
          "VSWR (junction)": round4(r.vswrStep[i]), "VSWR (input)": round4(r.vswrIn[i]),
          "|Γ_in|": round4(Math.hypot(r.gInRe[i], r.gInIm[i])),
        })) };
    }
    return null;
  }

  // Charts that belong to each extra (names in charts.js)
  function extraCharts(code) {
    const map = { F1: ["eps"], F2: ["disp_beta", "disp_vp", "disp_vg"], F4: ["compare"], F5: ["loss"], F6: ["sparams", "vswr", "smith"] };
    if (code === "F6" && state.extras.F6 && state.extras.F6.error) return [];
    return map[code] || [];
  }

  function renderExtrasOutput() {
    const out = $("extrasOut");
    out.innerHTML = "";
    const codes = Object.keys(state.s.extras);
    const single = state.s.freqMode === "single";
    $("extrasNote").textContent = codes.length
      ? "Results for the extras you switched on. Each chart can be zoomed, and the camera icon saves it as a PNG." +
        (single && (codes.includes("F5") || codes.includes("F6"))
          ? " With a single frequency, F5 and F6 are swept from just above the dominant cutoff to 1.5 f."
          : "")
      : "No extras are switched on. Enable them in the input panel (section 5) and run the analysis again.";
    const toDraw = [];
    for (const code of codes) {
      const sec = document.createElement("div");
      sec.className = "extra-section";
      if (code === "F3") {
        const md = state.extras.F3.md;
        sec.innerHTML = `<h4>F3 · Field plots and 3D animation</h4>` + (md
          ? `<div class="info-box">Field and 3D view for <strong>${esc(md.name)}</strong> is in the <em>Field &amp; 3D</em> tab.</div>
             <button class="btn btn-primary btn-small" data-goto="mode">Open Field &amp; 3D</button>`
          : `<div class="warning">Mode ${esc(state.extras.F3.mode)} is not a valid TE or TM mode.</div>`);
        out.appendChild(sec);
        continue;
      }
      const t = extraTable(code);
      sec.innerHTML = `<h4>${esc(code)} · ${esc(t.title)}</h4><p class="muted small">${esc(t.note)}</p>` + tableHTML(t.cols, t.rows);
      extraCharts(code).forEach((name, i) => {
        const id = `ch-${code}-${i}`;
        sec.insertAdjacentHTML("beforeend", `<div class="chart" id="${id}"></div>`);
        toDraw.push([name, id]);
      });
      out.appendChild(sec);
    }
    out.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => { showTab("mode"); }));
    for (const [name, id] of toDraw) drawChart(name, $(id), ctx());
  }

  // ------------------------------------------------------------ search
  function searchRow(md, f) {
    const p = WG.propagation(md, f, state.cfg.er, state.cfg.mur);
    return { "Mode": md.name, "fc (GHz)": round4(md.fc), "Status": p.status };
  }

  const inLimits = (md) => md.m <= state.cfg.mMax && md.n <= state.cfg.nMax;

  function doSearch() {
    if (!state) { showError("Run the analysis first."); return; }
    const type = $("searchType").value;
    const box = $("searchResult");
    const cfg = state.cfg;
    const cols = ["Mode", "fc (GHz)", "Status"];
    const warn = (msg) => { box.innerHTML = `<div class="warning">${esc(msg)}</div>`; };
    let title, rows, note = "";

    if (type === "name") {
      const md = WG.lookupMode(cfg, $("searchName").value);
      if (!md) { warn("Enter a valid mode name such as TE10, TE21 or TM11."); return; }
      title = `Find ${md.name}`;
      rows = [searchRow(md, cfg.f)];
      if (!inLimits(md)) note = `${md.name} is outside the mode limits in the inputs. It is computed directly from its indices.`;
    } else if (type === "below") {
      const f = Number($("searchF1").value);
      if (!(f > 0)) { warn("Enter a frequency greater than 0."); return; }
      const all = WG.modesUpTo(cfg, f);
      title = `Modes with cutoff below ${f} GHz (status at operating f = ${cfg.f} GHz)`;
      rows = WG.searchBelow(all, f).map((m) => searchRow(m, cfg.f));
      note = `Searched every mode with cutoff below ${f} GHz. The mode limits (m max = ${cfg.mMax}, n max = ${cfg.nMax}) do not restrict this search.`;
    } else {
      const f1 = Number($("searchF1").value), f2 = Number($("searchF2").value);
      if (!(f1 > 0) || !(f2 > f1)) { warn("Enter f1 greater than 0 and f2 greater than f1."); return; }
      const all = WG.modesUpTo(cfg, f2);
      title = `Modes with cutoff in [${f1}, ${f2}] GHz (status at operating f = ${cfg.f} GHz)`;
      rows = WG.searchBetween(all, f1, f2).map((m) => searchRow(m, cfg.f));
      note = `Searched every mode with cutoff up to ${f2} GHz. The mode limits do not restrict this search.`;
    }
    lastSearch = { title, cols, rows, note };
    box.innerHTML = `<h4>${esc(title)}</h4>${tableHTML(cols, rows)}` +
      `<p class="muted small">${rows.length} mode(s) found. ${esc(note)}</p>`;
    typeset(box);
  }

  function syncSearchInputs() {
    const t = $("searchType").value;
    $("searchF2").hidden = t !== "between";
    $("searchName").hidden = t !== "name";
    $("searchF1").hidden = t === "name";
    $("searchF1").placeholder = t === "between" ? "f1 (GHz)" : "f (GHz)";
    if (state && t !== "name" && $("searchF1").value === "") $("searchF1").value = state.cfg.f;
  }

  // ------------------------------------------------------------ Excel export (ExcelJS, formatted, plots embedded)
  const XL_HDR = "FF1F4E78";
  const XL_BORDER = { top: { style: "thin", color: { argb: "FFB7C9D9" } }, left: { style: "thin", color: { argb: "FFB7C9D9" } },
    bottom: { style: "thin", color: { argb: "FFB7C9D9" } }, right: { style: "thin", color: { argb: "FFB7C9D9" } } };
  const XL_GREEN = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2F0D9" } };
  const XL_RED = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFBE5D6" } };
  const XL_ZEBRA = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F6FA" } };

  function xlTitle(ws, row, text, size = 14) {
    const c = ws.getCell(row, 1);
    c.value = text;
    c.font = { bold: true, size, color: { argb: XL_HDR } };
    return row + 1;
  }

  function xlBlock(ws, row, title, cols, rows, note = "") {
    ws.getCell(row, 1).value = title;
    ws.getCell(row, 1).font = { bold: true, size: 12, color: { argb: XL_HDR } };
    row++;
    if (note) {
      ws.getCell(row, 1).value = note;
      ws.getCell(row, 1).font = { italic: true, color: { argb: "FF595959" } };
      row++;
    }
    cols.forEach((col, j) => {
      const c = ws.getCell(row, j + 1);
      c.value = col;
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XL_HDR } };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      c.border = XL_BORDER;
    });
    row++;
    rows.forEach((r, i) => {
      cols.forEach((col, j) => {
        let v = r[col];
        if (typeof v === "number" && !Number.isFinite(v)) v = "–";
        const c = ws.getCell(row, j + 1);
        c.value = v === undefined ? "–" : v;
        c.border = XL_BORDER;
        c.alignment = { horizontal: "center" };
        if (typeof v === "number" && !Number.isInteger(v)) c.numFmt = Math.abs(v) < 1e4 ? "0.0000" : "0.000E+00";
        if (i % 2 === 1) c.fill = XL_ZEBRA;
        if (v === "Propagating" || v === "Yes") c.fill = XL_GREEN;
        if (v === "Evanescent" || v === "No") c.fill = XL_RED;
      });
      row++;
    });
    return row + 1;
  }

  function xlAutosize(ws, min = 12, max = 60) {
    const widths = {};
    ws.eachRow((row) => row.eachCell({ includeEmpty: false }, (cell, col) => {
      const len = String(cell.value ?? "").length;
      widths[col] = Math.max(widths[col] || 0, len);
    }));
    for (const [col, w] of Object.entries(widths)) ws.getColumn(Number(col)).width = Math.max(min, Math.min(max, w + 3));
  }

  function sheetSummary(wb) {
    const ws = wb.addWorksheet("Summary", { views: [{ showGridLines: false }] });
    const { an, cfg, s } = state;
    let r = xlTitle(ws, 1, "ECT307 Rectangular Waveguide Analysis: Summary");
    ws.getCell(r, 1).value = `Generated: ${new Date().toLocaleString("en-GB")}  ·  Developed by Nilesh Kumar`;
    ws.getCell(r, 1).font = { italic: true, color: { argb: "FF595959" } };
    const band = WG.singleModeBand(an);
    const rows = [
      { Item: "Waveguide", Result: `${s.guide}: a = ${cfg.a} mm, b = ${cfg.b} mm` },
      { Item: "Medium", Result: `εr = ${cfg.er}, μr = ${cfg.mur}` },
      { Item: "Operating frequency", Result: `${cfg.f} GHz` },
      { Item: "Mode limits", Result: `m max = ${cfg.mMax}, n max = ${cfg.nMax}` },
      { Item: "Total modes generated", Result: an.modes.length },
      { Item: "Dominant mode", Result: `${an.dominant.name}, fc = ${fmt(an.dominant.fc)} GHz` },
      { Item: "Propagating modes at f", Result: `${an.nProp} of ${an.modes.length}` },
      { Item: "Highest phase velocity", Result: an.fastest ? `${an.fastest.mode.name}, vp = ${fmt(an.fastest.vp / 1e8)} × 10^8 m/s` : "none" },
      { Item: "Lowest group velocity", Result: an.slowest ? `${an.slowest.mode.name}, vg = ${fmt(an.slowest.vg / 1e8)} × 10^8 m/s` : "none" },
      { Item: "Tie groups", Result: an.ties.map((g) => "{" + g.map((m) => m.name).join(", ") + "}").join("; ") || "none" },
      { Item: "Single-mode band (TE10)", Result: band ? `${fmt(band[0])} GHz to ${band[1] ? fmt(band[1]) + " GHz" : "no higher cutoff"}` : "not applicable" },
      { Item: "Warnings", Result: an.warnings.join("; ") || "none" },
    ];
    r = xlBlock(ws, r + 1, "Key results", ["Item", "Result"], rows, "All values are computed by engine.js from the inputs on the Inputs sheet.");
    xlAutosize(ws);
    ws.getColumn(1).width = 30;
    ws.getColumn(2).width = 70;
  }

  function sheetInputs(wb) {
    const ws = wb.addWorksheet("Inputs", { views: [{ showGridLines: false }] });
    const s = state.s;
    const val = (key) => {
      if (["fmin", "fmax", "step"].includes(key)) return s.freqMode === "range" ? s[key] : "–";
      if (key === "band") return s.freqMode === "band" ? s.band : "–";
      if (key === "f") return s.freqMode === "range" ? `${s.fRange} (table point)` : s.freqMode === "band" ? `${state.p.f} (band centre)` : s.f;
      if (key === "freqMode") return { single: "Single", range: "Range", band: "Preset band" }[s.freqMode];
      return s[key];
    };
    const rows = INPUT_INFO.map(([label, key, unit, allowed, why]) => ({
      "Parameter": label, "Value used": val(key), "Unit": unit, "Allowed": allowed, "Why it matters": why,
    }));
    const r = xlTitle(ws, 1, "Inputs used and why they matter");
    xlBlock(ws, r + 1, "Core inputs", ["Parameter", "Value used", "Unit", "Allowed", "Why it matters"], rows,
      "Use the ? help in the website input panel for more detail on each field.");
    xlAutosize(ws);
    ws.getColumn(5).width = 90;
  }

  function sheetOptions(wb) {
    const ws = wb.addWorksheet("Options", { views: [{ showGridLines: false }] });
    const rows = EXTRA_DEFS.map((def) => {
      const on = !!state.s.extras[def.code];
      const settings = on ? Object.entries(state.s.extras[def.code]).map(([k, v]) => `${k} = ${v}`).join(", ") : "–";
      return { "Extra": `${def.code} ${def.label}`, "Enabled": on ? "Yes" : "No", "Settings used": settings, "Purpose": def.purpose };
    });
    const r = xlTitle(ws, 1, "Optional extras: switched on or off and the settings used");
    xlBlock(ws, r + 1, "Extras", ["Extra", "Enabled", "Settings used", "Purpose"], rows,
      "Only enabled extras produce results in the Extras sheet and the Plots sheet.");
    xlAutosize(ws);
    ws.getColumn(3).width = 45;
    ws.getColumn(4).width = 70;
  }

  function sheetExplain(wb) {
    const ws = wb.addWorksheet("Explanations", { views: [{ showGridLines: false }] });
    let r = xlTitle(ws, 1, "Why the outputs look the way they do");
    r++;
    ws.getCell(r, 1).value = "Topic";
    ws.getCell(r, 2).value = "Explanation";
    [1, 2].forEach((c) => { ws.getCell(r, c).font = { bold: true, color: { argb: "FFFFFFFF" } };
      ws.getCell(r, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: XL_HDR } }; });
    r++;
    for (const [topic, text] of WG.explain(state.an)) {
      ws.getCell(r, 1).value = topic;
      ws.getCell(r, 1).font = { bold: true };
      ws.getCell(r, 1).alignment = { vertical: "top" };
      ws.getCell(r, 2).value = text;
      ws.getCell(r, 2).alignment = { wrapText: true, vertical: "top" };
      ws.getRow(r).height = 15 * Math.max(1, Math.ceil(text.length / 105));
      r++;
    }
    r++;
    r = xlTitle(ws, r, "Formulas used", 12);
    for (const [topic, text] of WG.FORMULAS) {
      ws.getCell(r, 1).value = topic;
      ws.getCell(r, 2).value = text;
      r++;
    }
    ws.getColumn(1).width = 28;
    ws.getColumn(2).width = 110;
  }

  function sheetCore(wb) {
    const { an } = state;
    const cfg = state.cfg;
    const addTable = (name, blocks) => {
      const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }] });
      let r = xlTitle(ws, 1, `${name} results`);
      r++;
      for (const b of blocks) r = xlBlock(ws, r, b.title, b.cols, b.rows, b.note);
      xlAutosize(ws);
      return ws;
    };
    addTable("Modes", [{ title: "All TE and TM modes", cols: ["Mode", "Type", "m", "n", "fc (GHz)"], rows: modeRows(an),
      note: "Every TE(m,n) with (m,n) ≠ (0,0) and TM(m,n) with m, n ≥ 1, without duplicates." }]);
    addTable("Cutoff", [
      { title: "Modes sorted by cutoff (ascending)", cols: ["Rank", "Mode", "fc (GHz)", "Role", "Tie"], rows: cutoffRows(an),
        note: "Sorted with a hand-written merge sort, O(n log n). Ties = cutoffs within 0.1 %." },
    ]);
    addTable("Propagation", [{ title: `Propagation parameters at f = ${cfg.f} GHz`,
      cols: ["Mode", "fc (GHz)", "Status", "β (rad/m)", "vp (×10⁸ m/s)", "vg (×10⁸ m/s)", "Z_TE (Ω)", "Z_TM (Ω)"],
      rows: propRows(an), note: "Status is Propagating when f > fc, otherwise Evanescent (parameters left empty)." }]);
    if (lastSearch) addTable("Search", [{ title: lastSearch.title, cols: ["Mode", "fc (GHz)", "Status"], rows: lastSearch.rows,
      note: lastSearch.note }]);
    if (state.range) addTable("Freq_Range", [
      { title: "Propagating modes across the range", cols: ["f (GHz)", "Propagating modes"], rows: state.range.rows },
      { title: "Propagation interval of each mode", cols: ["Mode", "fc (GHz)", "Propagates from (GHz)", "Up to (GHz)"], rows: state.range.intervals },
    ]);
    const extrasBlocks = Object.keys(state.s.extras).map((code) => extraTable(code)).filter(Boolean)
      .map((t) => ({ title: t.title, cols: t.cols, rows: t.rows, note: t.note }));
    if (extrasBlocks.length) addTable("Extras", extrasBlocks);
  }

  async function sheetPlots(wb) {
    const ws = wb.addWorksheet("Plots", { views: [{ showGridLines: false }] });
    let r = xlTitle(ws, 1, "Plots (images from the analysis)");
    r++;
    const names = ["cutoff", "field2d", "field3d"];
    if (state.range) names.push("range");
    for (const code of Object.keys(state.s.extras)) names.push(...extraCharts(code));

    for (const name of names) {
      const def = CHARTS[name];
      const c = ctx();
      ws.getCell(r, 1).value = def.title;
      ws.getCell(r, 1).font = { bold: true, size: 12, color: { argb: XL_HDR } };
      r++;
      ws.getCell(r, 1).value = def.caption;
      ws.getCell(r, 1).font = { italic: true, color: { argb: "FF595959" } };
      r++;
      try {
        const url = await chartPng(name, c, 900, 500);
        const id = wb.addImage({ base64: url.split(",")[1], extension: "png" });
        ws.addImage(id, { tl: { col: 0, row: r - 1 }, ext: { width: 720, height: 400 } });
        r += 23;
      } catch (e) {
        ws.getCell(r, 1).value = "Image could not be rendered: " + e.message;
        r += 2;
      }
    }
    ws.getColumn(1).width = 100;
  }

  async function exportExcel() {
    if (!state) { showError("Run the analysis first, then export."); return; }
    if (!window.ExcelJS) { showError("The Excel library did not load. Check your internet connection and reload."); return; }
    const btns = [$("btnExcel"), $("btnExcelQuick")];
    btns.forEach((b) => { b.disabled = true; });
    $("btnExcel").textContent = "Preparing report…";
    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = "Nilesh Kumar";
      wb.created = new Date();
      sheetSummary(wb);
      sheetInputs(wb);
      sheetOptions(wb);
      sheetExplain(wb);
      sheetCore(wb);
      await sheetPlots(wb);
      const buf = await wb.xlsx.writeBuffer();
      downloadBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        "waveguide_report.xlsx");
    } catch (e) {
      showError("Excel export failed: " + e.message);
    } finally {
      btns.forEach((b) => { b.disabled = false; });
      $("btnExcel").textContent = "Download Excel";
    }
  }

  function exportCsv() {
    if (!state) { showError("Run the analysis first, then export."); return; }
    const rows = propRows(state.an);
    const cols = Object.keys(rows[0]);
    const q = (v) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "propagation_table.csv");
  }

  // ------------------------------------------------------------ wiring
  function wire() {
    $("menuToggle").addEventListener("click", () => $("nav").classList.toggle("open"));
    document.querySelectorAll("#nav a").forEach((a) => a.addEventListener("click", () => $("nav").classList.remove("open")));

    $("guide").addEventListener("change", syncGuide);
    document.querySelectorAll('input[name="freqMode"]').forEach((r) => r.addEventListener("change", syncFreq));
    EXTRA_DEFS.forEach((def) => $(`on-${def.code}`).addEventListener("change", syncExtras));

    $("inputForm").addEventListener("submit", (e) => { e.preventDefault(); run(); });
    $("btnReset").addEventListener("click", () => { writeSettings(DEFAULTS); hideError(); });
    $("btnSave").addEventListener("click", () => {
      const s = readSettings();
      const errs = validateSettings(s);
      if (errs.length) { showError(errs.join(" ")); return; }
      localStorage.setItem(STORE_KEY, JSON.stringify(s));
      $("btnSave").textContent = "Saved ✓";
      setTimeout(() => { $("btnSave").textContent = "Save"; }, 1500);
    });
    $("btnLoad").addEventListener("click", () => {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) { showError("No saved settings found in this browser. Use Save first, or upload a settings file."); return; }
      writeSettings(JSON.parse(raw));
      hideError();
    });
    $("btnJsonDown").addEventListener("click", () => {
      const s = readSettings();
      const errs = validateSettings(s);
      if (errs.length) { showError(errs.join(" ")); return; }
      downloadBlob(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }), "waveguide_settings.json");
    });
    $("fileJson").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try { writeSettings(JSON.parse(reader.result)); hideError(); }
        catch (err) { showError("That file is not a valid settings file."); }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    $("tabs").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-tab]");
      if (b) showTab(b.dataset.tab);
    });
    $("btnMode").addEventListener("click", () => {
      if (!state) return;
      state.mode = $("modeSelect").value;
      renderModeInfo();
      drawModeCharts();
    });
    $("modeSelect").addEventListener("change", () => {
      if (!state) return;
      state.mode = $("modeSelect").value;
      renderModeInfo();
      drawModeCharts();
    });
    $("view3d").addEventListener("change", () => { if (state && state.mode) drawModeCharts(); });
    $("searchType").addEventListener("change", syncSearchInputs);
    $("btnSearch").addEventListener("click", doSearch);
    $("btnExcel").addEventListener("click", exportExcel);
    $("btnExcelQuick").addEventListener("click", exportExcel);
    $("btnCsv").addEventListener("click", exportCsv);
    $("btnCsvQuick").addEventListener("click", exportCsv);

    window.addEventListener("resize", () => { if (state) drawTab(document.querySelector("#tabs [aria-selected='true']").dataset.tab); });
  }

  // ------------------------------------------------------------ start
  document.addEventListener("DOMContentLoaded", () => {
    buildStatic();
    wire();
    writeSettings(DEFAULTS);
    syncSearchInputs();
    typeset(document.body);     // typeset the formulas written in the page text
    run();                      // show a default analysis straight away
  });

  window.addEventListener("load", () => {
    typeset(document.body);
  });
})();
