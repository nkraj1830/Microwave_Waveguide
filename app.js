/*
 * app.js - user interface for the ECT307 Rectangular Waveguide Analyser (website).
 * Connects the input form, engine.js (WG), charts.js (CHARTS, drawChart, chartPng) and the exports.
 */
(() => {
  "use strict";

  // ------------------------------------------------------------ constants
  const $ = (id) => document.getElementById(id);
  const NEPER_TO_DB = 8.685889638;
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
    if ($("formulaRows")) {
      $("formulaRows").innerHTML = WG.FORMULAS.map(([name, , tex]) =>
        `<tr><td>${esc(name)}</td><td class="math-cell">\\[${tex}\\]</td></tr>`).join("");
      typeset($("formulaRows"));
    }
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
  function run(silent = false) {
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
    syncUrl(s);
    syncPresets(s);

    $("searchF1").value = cfg.f;
    $("emptyState").hidden = true;
    $("resultsBody").hidden = false;
    renderSummary();
    renderTables();
    renderExplain();
    renderRange();
    renderModeSelect();
    const activeTab = document.querySelector("#tabs [aria-selected='true']");
    showTab(silent && activeTab ? activeTab.dataset.tab : "modes");
    if (!silent) $("results").scrollIntoView({ behavior: "smooth", block: "start" });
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
      { label: "Tie groups", value: an.ties.length, cls: "kpi-ties",
        subHTML: an.ties.length
          ? `<div class="tie-groups">${an.ties.map((g) => `<span class="tie-pill">${esc(g.map((m) => m.name).join(" = "))}</span>`).join("")}</div>`
          : '<div class="sub">none</div>' },
    ];
    $("kpis").innerHTML = kpis.map((k) => `<div class="kpi${k.cls ? ` ${k.cls}` : ""}"><div class="label">${esc(k.label)}</div>` +
      `<div class="value">${esc(String(k.value))}</div>${k.subHTML || `<div class="sub">${esc(k.sub)}</div>`}</div>`).join("");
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

  function syncPaneHeight() {
    const panel = document.querySelector(".panel");
    const panes = document.querySelectorAll(".tab-pane");
    if (!panel || window.innerWidth <= 1040) {
      panes.forEach((p) => { p.style.height = ""; p.style.overflowY = ""; });
      return;
    }
    const pane = document.querySelector(".tab-pane:not([hidden])");
    if (!pane) return;
    const avail = Math.floor(panel.getBoundingClientRect().bottom - pane.getBoundingClientRect().top);
    pane.style.height = `${Math.max(360, avail)}px`;
    pane.style.overflowY = "auto";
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
    if (!$("modeInfo")) return;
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
    requestAnimationFrame(syncPaneHeight);
    if (name === "cutoff") drawChart("cutoff", $("chartCutoff"), ctx());
    if (name === "mode") {
      renderModeInfo();
      drawModeCharts();
      requestAnimationFrame(() => {
        if (window.Plotly) {
          if ($("chartField2d")) Plotly.Plots.resize($("chartField2d"));
          if ($("chartField3d")) Plotly.Plots.resize($("chartField3d"));
        }
      });
    }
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

  function loadLogoPng(src = "logo_iiit.webp") {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = img.naturalWidth || 128;
          c.height = img.naturalHeight || 128;
          c.getContext("2d").drawImage(img, 0, 0);
          resolve(c.toDataURL("image/png"));
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  // ------------------------------------------------------------ PDF export (jsPDF + autoTable, strict IIIT Kota academic format)
  async function exportPdf() {
    if (!state) { showError("Run the analysis first, then export."); return; }
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showError("The PDF library did not load. Check your internet connection and reload.");
      return;
    }
    const btn = $("btnPdfQuick");
    if (btn) { btn.disabled = true; btn.textContent = "Generating PDF..."; }
    try {
      const logoPng = await loadLogoPng("logo_iiit.webp");
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const { an, cfg, s } = state;
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 20;
      const band = WG.singleModeBand(an);

      // Formal IIIT Kota Header (Times, logo on right, date/time on left, subtle navy/blue rule)
      const now = new Date();
      const dateStr = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      const timeStr = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

      doc.setFont("times", "bold");
      doc.setTextColor(14, 34, 57);
      doc.setFontSize(12.5);
      doc.text("INDIAN INSTITUTE OF INFORMATION TECHNOLOGY KOTA", margin, 17);

      doc.setTextColor(29, 78, 216);
      doc.setFontSize(11);
      doc.text("Rectangular Waveguide Analyser Report", margin, 23);

      doc.setFont("times", "normal");
      doc.setTextColor(51, 65, 85);
      doc.setFontSize(10);
      doc.text(`Date of Generation: ${dateStr}`, margin, 30);
      doc.text(`Time of Generation: ${timeStr}`, margin, 35);

      if (logoPng) {
        doc.addImage(logoPng, "PNG", pageW - margin - 20, 13, 20, 20);
      }

      doc.setDrawColor(14, 34, 57);
      doc.setLineWidth(0.6);
      doc.line(margin, 38.5, pageW - margin, 38.5);
      doc.setDrawColor(59, 130, 246);
      doc.setLineWidth(0.25);
      doc.line(margin, 39.4, pageW - margin, 39.4);

      let y = 47.5;
      const sectionTitle = (title, sub = "") => {
        if (y > pageH - 46) { doc.addPage(); y = 20; }
        doc.setFont("times", "bold");
        doc.setFontSize(11.5);
        doc.setTextColor(14, 34, 57);
        doc.text(title, margin, y);
        if (sub) {
          doc.setFont("times", "normal");
          doc.setFontSize(9.5);
          doc.setTextColor(71, 85, 105);
          doc.text(sub, margin, y + 4.8);
          y += 7.5;
        } else {
          y += 3.5;
        }
      };

      const tblDefaults = {
        margin: { left: margin, right: margin, top: 18, bottom: 22 },
        theme: "grid",
        styles: {
          font: "times", fontSize: 9, cellPadding: 2.2,
          textColor: [15, 23, 42], lineColor: [180, 192, 208], lineWidth: 0.22,
        },
        headStyles: {
          fillColor: [226, 234, 244], textColor: [14, 34, 57],
          fontStyle: "bold", halign: "center", lineColor: [148, 163, 184], lineWidth: 0.25,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      };

      // A. Input Parameters & Summary
      sectionTitle("A. Waveguide Parameters & Analysis Summary");
      const summaryRows = [
        ["Waveguide", `${s.guide} (a = ${cfg.a} mm, b = ${cfg.b} mm)`, "Dominant Mode", `${an.dominant.name} (fc = ${fmt(an.dominant.fc)} GHz)`],
        ["Medium", `er = ${cfg.er}, mur = ${cfg.mur}`, "Propagating Modes", `${an.nProp} of ${an.modes.length}`],
        ["Operating Frequency (f)", `${cfg.f} GHz`, "Single-Mode Band", band ? `${fmt(band[0], 3)} to ${band[1] ? fmt(band[1], 3) : "..."} GHz` : "N/A"],
        ["Mode Index Limits", `m_max = ${cfg.mMax}, n_max = ${cfg.nMax}`, "Highest Phase Velocity", an.fastest ? `${an.fastest.mode.name} (${fmt(an.fastest.vp / 1e8)} x 10^8 m/s)` : "-"],
        ["Total Valid Modes", `${an.modes.length} (no duplicates)`, "Lowest Group Velocity", an.slowest ? `${an.slowest.mode.name} (${fmt(an.slowest.vg / 1e8)} x 10^8 m/s)` : "-"],
        ["Degenerate Tie Groups", an.ties.length ? an.ties.map((g) => g.map((m) => m.name).join(" = ")).join("; ") : "None", "Sorting Complexity", "Merge Sort, O(n log n)"],
      ];
      doc.autoTable({
        ...tblDefaults,
        startY: y,
        head: [["Input Parameter", "Value", "Output Metric", "Result"]],
        body: summaryRows,
        columnStyles: {
          0: { fontStyle: "bold", fillColor: [241, 245, 249], cellWidth: 36 },
          1: { cellWidth: 49 },
          2: { fontStyle: "bold", fillColor: [241, 245, 249], cellWidth: 36 },
          3: { cellWidth: 49 },
        },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 3 && (data.row.index === 0 || data.row.index === 2)) {
            data.cell.styles.fillColor = [239, 246, 255];
            data.cell.styles.textColor = [29, 78, 216];
            data.cell.styles.fontStyle = "bold";
          }
        },
      });
      y = doc.lastAutoTable.finalY + 9;

      // B. Dominant & First Five Modes
      sectionTitle("B. Dominant and First Five Modes", "First five modes arranged in ascending order of cutoff frequency.");
      const propMap = new Map(an.props.map((p) => [p.mode.name, p]));
      const first5Body = an.first5.map((m, i) => {
        const pr = propMap.get(m.name);
        return [i + 1, m.name, m.kind, `(${m.m}, ${m.n})`, fmt(m.fc), i === 0 ? "Dominant" : "Higher-order", pr ? pr.status : "-"];
      });
      doc.autoTable({
        ...tblDefaults,
        startY: y,
        head: [["Rank", "Mode", "Type", "(m, n)", "fc (GHz)", "Role", "Status at f"]],
        body: first5Body,
        columnStyles: {
          0: { halign: "center", cellWidth: 14 },
          1: { halign: "center", fontStyle: "bold" },
          2: { halign: "center" },
          3: { halign: "center" },
          4: { halign: "right" },
          5: { halign: "center" },
          6: { halign: "center" },
        },
        didParseCell: (data) => {
          if (data.section === "body" && data.row.index === 0) {
            data.cell.styles.fillColor = [239, 246, 255];
            data.cell.styles.fontStyle = "bold";
          }
          if (data.section === "body" && data.column.index === 6) {
            if (data.cell.raw === "Propagating") {
              data.cell.styles.fillColor = [240, 253, 244];
              data.cell.styles.textColor = [21, 128, 61];
              data.cell.styles.fontStyle = "bold";
            } else if (data.cell.raw === "Evanescent") {
              data.cell.styles.fillColor = [254, 242, 242];
              data.cell.styles.textColor = [185, 28, 28];
            }
          }
        },
      });
      y = doc.lastAutoTable.finalY + 9;

      // C. List of Valid TE and TM Modes
      sectionTitle("C. List of Valid TE and TM Modes", "Generated within the specified mode-index limits with duplicate prevention.");
      doc.autoTable({
        ...tblDefaults,
        startY: y,
        head: [["S.No.", "Mode", "Type", "m", "n", "Cutoff fc (GHz)"]],
        body: an.modes.map((m, i) => [i + 1, m.name, m.kind, m.m, m.n, fmt(m.fc)]),
        columnStyles: {
          0: { halign: "center", cellWidth: 14 },
          1: { halign: "center", fontStyle: "bold" },
          2: { halign: "center" },
          3: { halign: "center" },
          4: { halign: "center" },
          5: { halign: "right" },
        },
      });
      y = doc.lastAutoTable.finalY + 9;

      // D. Cutoff Frequencies Sorted in Ascending Order
      sectionTitle("D. Cutoff Frequencies Sorted in Ascending Order", "Ranked using Merge Sort; identical or nearly identical cutoffs (<= 0.1%) flagged.");
      doc.autoTable({
        ...tblDefaults,
        startY: y,
        head: [["Rank", "Mode", "Cutoff fc (GHz)", "Role", "Tie Group"]],
        body: cutoffRows(an).map((r) => [r["Rank"], r["Mode"], fmt(r["fc (GHz)"]), r["Role"], r["Tie"]]),
        columnStyles: {
          0: { halign: "center", cellWidth: 15 },
          1: { halign: "center", fontStyle: "bold" },
          2: { halign: "right" },
          3: { halign: "center" },
          4: { halign: "center" },
        },
        didParseCell: (data) => {
          if (data.section === "body" && data.row.index === 0) {
            data.cell.styles.fillColor = [239, 246, 255];
          }
          if (data.section === "body" && data.column.index === 4 && data.cell.raw && data.cell.raw !== "–" && data.cell.raw !== "-") {
            data.cell.styles.fillColor = [254, 249, 195];
            data.cell.styles.textColor = [146, 64, 14];
            data.cell.styles.fontStyle = "bold";
          }
        },
      });
      y = doc.lastAutoTable.finalY + 9;

      // E. Propagation Status & Parameters
      sectionTitle(`E. Propagation Status and Parameters at f = ${cfg.f} GHz`, "Parameters computed for propagating modes (f > fc); modes below cutoff marked Evanescent.");
      doc.autoTable({
        ...tblDefaults,
        startY: y,
        head: [["Mode", "fc (GHz)", "Status", "beta (rad/m)", "vp (x10^8 m/s)", "vg (x10^8 m/s)", "Z_TE (Ohm)", "Z_TM (Ohm)"]],
        body: an.props.map((p) => {
          const ok = p.status === "Propagating";
          return [
            p.mode.name, fmt(p.mode.fc), p.status,
            ok ? fmt(p.beta) : "-",
            ok ? fmt(p.vp / 1e8) : "-",
            ok ? fmt(p.vg / 1e8) : "-",
            ok ? fmt(p.zte) : "-",
            ok ? fmt(p.ztm) : "-",
          ];
        }),
        columnStyles: {
          0: { halign: "center", fontStyle: "bold" },
          1: { halign: "right" },
          2: { halign: "center" },
          3: { halign: "right" },
          4: { halign: "right" },
          5: { halign: "right" },
          6: { halign: "right" },
          7: { halign: "right" },
        },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 2) {
            if (data.cell.raw === "Propagating") {
              data.cell.styles.fillColor = [240, 253, 244];
              data.cell.styles.textColor = [21, 128, 61];
              data.cell.styles.fontStyle = "bold";
            } else if (data.cell.raw === "Evanescent") {
              data.cell.styles.fillColor = [254, 242, 242];
              data.cell.styles.textColor = [185, 28, 28];
            }
          }
        },
      });

      // Running page footer matching reference ("Page X of Y" bottom-right)
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont("times", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(0, 0, 0);
        doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 12, { align: "right" });
      }

      doc.save("waveguide_report.pdf");
    } catch (e) {
      showError("PDF export failed: " + e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "PDF report"; }
    }
  }

  function exportCsv() {
    if (!state) { showError("Run the analysis first, then export."); return; }
    const { cfg, s } = state;
    const rows = propRows(state.an);
    const cols = Object.keys(rows[0]);
    const q = (v) => { const str = String(v); return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str; };
    const meta = [
      `# Rectangular Waveguide Analyser — Propagation Report`,
      `# Waveguide: ${s.guide}, a = ${cfg.a} mm, b = ${cfg.b} mm`,
      `# Medium: er = ${cfg.er}, mur = ${cfg.mur}`,
      `# Operating frequency: f = ${cfg.f} GHz, Mode limits: mMax = ${cfg.mMax}, nMax = ${cfg.nMax}`,
      `# Generated: ${new Date().toISOString()}`,
    ];
    const csv = [...meta, cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "propagation_table.csv");
  }

  // ------------------------------------------------------------ URL state & presets
  const URL_NUM_KEYS = ["a", "b", "er", "mur", "f", "fmin", "fmax", "step", "fRange", "mMax", "nMax"];
  const URL_STR_KEYS = ["guide", "freqMode", "band"];

  function readUrlSettings() {
    const sp = new URLSearchParams(window.location.search);
    if (![...sp.keys()].length) return null;
    const out = {};
    for (const k of URL_STR_KEYS) if (sp.has(k)) out[k] = sp.get(k);
    for (const k of URL_NUM_KEYS) if (sp.has(k)) { const v = Number(sp.get(k)); if (Number.isFinite(v)) out[k] = v; }
    return out;
  }

  function syncUrl(s) {
    if (!window.history || !window.history.replaceState) return;
    const sp = new URLSearchParams();
    for (const k of URL_STR_KEYS) sp.set(k, s[k]);
    for (const k of URL_NUM_KEYS) if (Number.isFinite(s[k])) sp.set(k, String(s[k]));
    const hash = window.location.hash || "#analyser";
    window.history.replaceState(null, "", `${window.location.pathname}?${sp.toString()}${hash}`);
  }

  function syncPresets(s) {
    document.querySelectorAll(".preset-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.preset === s.guide);
    });
  }

  // ------------------------------------------------------------ wiring
  function wire() {
    $("menuToggle").addEventListener("click", () => $("nav").classList.toggle("open"));
    const navLinks = [...document.querySelectorAll("#nav a")];
    const setActiveNav = (hash) => {
      navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === hash));
    };
    navLinks.forEach((a) => a.addEventListener("click", () => {
      $("nav").classList.remove("open");
      setActiveNav(a.getAttribute("href"));
    }));
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (en.isIntersecting) setActiveNav(`#${en.target.id}`);
        }
      }, { rootMargin: "-35% 0px -55% 0px" });
      ["home", "analyser", "about"].forEach((id) => { const el = $(id); if (el) obs.observe(el); });
    }

    $("guide").addEventListener("change", syncGuide);
    document.querySelectorAll('input[name="freqMode"]').forEach((r) => r.addEventListener("change", syncFreq));
    EXTRA_DEFS.forEach((def) => $(`on-${def.code}`).addEventListener("change", syncExtras));

    $("inputForm").addEventListener("submit", (e) => { e.preventDefault(); run(false); });
    let autoTimer = null;
    const scheduleAutoRun = () => {
      if (!$("liveUpdate") || !$("liveUpdate").checked) return;
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => run(true), 180);
    };
    $("inputForm").addEventListener("input", scheduleAutoRun);
    $("inputForm").addEventListener("change", scheduleAutoRun);

    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const g = btn.dataset.preset;
        $("guide").value = g;
        syncGuide();
        if (btn.dataset.f) {
          document.querySelector('input[name="freqMode"][value="single"]').checked = true;
          syncFreq();
          $("f").value = btn.dataset.f;
        }
        if (g === "Custom") {
          syncPresets({ guide: "Custom" });
          $("a").focus();
        } else {
          run(true);
        }
      });
    });

    $("btnReset").addEventListener("click", () => { writeSettings(DEFAULTS); hideError(); run(true); });
    if ($("btnJsonDown")) $("btnJsonDown").addEventListener("click", () => {
      const s = readSettings();
      const errs = validateSettings(s);
      if (errs.length) { showError(errs.join(" ")); return; }
      downloadBlob(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }), "waveguide_settings.json");
    });
    if ($("fileJson")) $("fileJson").addEventListener("change", (e) => {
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
    if ($("btnPdfQuick")) $("btnPdfQuick").addEventListener("click", exportPdf);
    if ($("btnCsv")) $("btnCsv").addEventListener("click", exportCsv);
    $("btnCsvQuick").addEventListener("click", exportCsv);

    const panelEl = document.querySelector(".panel");
    if (panelEl && "ResizeObserver" in window) {
      new ResizeObserver(() => requestAnimationFrame(syncPaneHeight)).observe(panelEl);
    }
    window.addEventListener("resize", () => {
      if (state) {
        syncPaneHeight();
        drawTab(document.querySelector("#tabs [aria-selected='true']").dataset.tab);
      }
    });
  }

  // ------------------------------------------------------------ hero borderless 3D propagating waveguide wave
  function initHeroWaveSphere() {
    const canvas = $("heroWaveCanvas");
    if (!canvas) return null;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return null;

    // Rectangular waveguide normalized dimensions (a x b x L)
    const W = 2.05, H = 0.96, L = 4.7;
    const hw = W * 0.5, hh = H * 0.5, hl = L * 0.5;
    const KZ = (2 * Math.PI) / (L / 1.5);

    // Crisp stratified 3D volume inside the waveguide bore (32 x 9 x 12 = 3,456 dots)
    const NZ = 32, NY = 9, NX = 12;
    const COUNT = NZ * NY * NX;
    const particles = [];
    for (let kz = 0; kz < NZ; kz++) {
      for (let iy = 0; iy < NY; iy++) {
        for (let ix = 0; ix < NX; ix++) {
          const u = (ix + 0.5) / NX;
          const v = (iy + 0.5) / NY;
          const w = (kz + 0.5) / NZ;
          particles.push({ u, v, w, px: 0, py: 0, zCam: 0, scale: 1, field: 0 });
        }
      }
    }

    // More slanted 3/4 view showing more of the front-left aperture face, full 360° drag/inertia orbit
    let yaw = 0.78, pitch = -0.24;
    let vYaw = 0, vPitch = 0;
    let dragging = false, lastPx = 0, lastPy = 0;

    let width = 0, height = 0, dpr = 1;
    let rafId = 0, visible = true;
    const startTime = performance.now();
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function project(x, y, z, cosY, sinY, cosX, sinX, fov, cx, cy) {
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const zCam = z2 + 5.0;
      if (zCam < 0.8) return null;
      const scale = fov / zCam;
      return { x: cx + x1 * scale, y: cy - y2 * scale, zCam, scale };
    }

    function drawLine3D(a, b, color, lineWidth = 1, dash = null) {
      if (!a || !b) return;
      ctx2d.save();
      ctx2d.strokeStyle = color;
      ctx2d.lineWidth = lineWidth;
      if (dash) ctx2d.setLineDash(dash);
      ctx2d.beginPath();
      ctx2d.moveTo(a.x, a.y);
      ctx2d.lineTo(b.x, b.y);
      ctx2d.stroke();
      ctx2d.restore();
    }

    function drawFrame(now) {
      if (!width || !height) return;
      const t = reducedMotion ? 0.4 : (now - startTime) * 0.001;

      if (!dragging) {
        yaw += vYaw;
        pitch += vPitch;
        vYaw *= 0.93;
        vPitch *= 0.93;
      }

      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosX = Math.cos(pitch), sinX = Math.sin(pitch);
      const fov = Math.min(width, height) * 1.48;
      const cx = width * 0.54;
      const cy = height * 0.43;

      ctx2d.globalCompositeOperation = "source-over";
      ctx2d.clearRect(0, 0, width, height);

      const P = (x, y, z) => project(x, y, z, cosY, sinY, cosX, sinX, fov, cx, cy);
      const c000 = P(-hw, -hh, -hl), c100 = P(hw, -hh, -hl), c110 = P(hw, hh, -hl), c010 = P(-hw, hh, -hl);
      const c001 = P(-hw, -hh, hl),  c101 = P(hw, -hh, hl),  c111 = P(hw, hh, hl),  c011 = P(-hw, hh, hl);

      // ---- PASS 1: Transverse framing rings ----
      for (const frac of [-0.33, 0, 0.33]) {
        const zRing = frac * hl;
        const r0 = P(-hw, -hh, zRing), r1 = P(hw, -hh, zRing), r2 = P(hw, hh, zRing), r3 = P(-hw, hh, zRing);
        const ringCol = "rgba(148, 197, 255, 0.16)";
        drawLine3D(r0, r1, ringCol, 1, [4, 4]);
        drawLine3D(r1, r2, ringCol, 1, [4, 4]);
        drawLine3D(r2, r3, ringCol, 1, [4, 4]);
        drawLine3D(r3, r0, ringCol, 1, [4, 4]);
      }

      // ---- PASS 2: Crisp depth-sorted TE10 propagating wave particles ----
      const omega = 3.0;
      for (let i = 0; i < COUNT; i++) {
        const p = particles[i];
        const wDrift = (p.w + t * 0.05) % 1;
        const x = (p.u - 0.5) * W;
        const z = (wDrift - 0.5) * L;

        const E = Math.sin(Math.PI * p.u) * Math.cos(KZ * z - omega * t);
        const yBase = (p.v - 0.5) * H * 0.66;
        const y = Math.max(-hh * 0.90, Math.min(hh * 0.90, yBase + E * hh * 0.48));

        const pr = P(x, y, z);
        if (!pr) { p.zCam = -1; continue; }
        p.px = pr.x;
        p.py = pr.y;
        p.zCam = pr.zCam;
        p.scale = pr.scale;
        p.field = E;
      }

      particles.sort((a, b) => b.zCam - a.zCam);

      for (let i = 0; i < COUNT; i++) {
        const p = particles[i];
        if (p.zCam <= 0) continue;

        const mag = Math.min(1, Math.abs(p.field));
        const depthFade = Math.max(0.22, Math.min(1, 1.38 - (p.zCam - 2.6) / 5.4));
        const alpha = (0.16 + mag * 0.84) * depthFade;
        const dotR = (0.75 + mag * 0.95) * Math.min(1.2, p.scale / 82);

        let rC, gC, bC;
        if (mag < 0.16) {
          rC = 148; gC = 163; bC = 184;
        } else if (p.field >= 0) {
          rC = Math.round(56 + mag * 180);
          gC = Math.round(189 + mag * 62);
          bC = 255;
        } else {
          rC = 252;
          gC = Math.round(113 + mag * 75);
          bC = Math.round(113 + mag * 75);
        }

        ctx2d.fillStyle = `rgba(${rC},${gC},${bC},${alpha.toFixed(3)})`;
        ctx2d.beginPath();
        ctx2d.arc(p.px, p.py, Math.max(0.65, dotR), 0, Math.PI * 2);
        ctx2d.fill();
      }

      // ---- PASS 3: Full 360°-readable rectangular waveguide frame ----
      const railCol = "rgba(148, 197, 255, 0.36)";
      const apertureCol = "rgba(224, 242, 254, 0.65)";
      const farCol = "rgba(148, 197, 255, 0.36)";
      // 4 longitudinal rails
      drawLine3D(c000, c001, railCol, 1.2);
      drawLine3D(c100, c101, railCol, 1.2);
      drawLine3D(c110, c111, railCol, 1.2);
      drawLine3D(c010, c011, railCol, 1.2);
      // Input aperture
      drawLine3D(c000, c100, apertureCol, 1.45);
      drawLine3D(c100, c110, apertureCol, 1.45);
      drawLine3D(c110, c010, apertureCol, 1.45);
      drawLine3D(c010, c000, apertureCol, 1.45);
      // Output aperture
      drawLine3D(c001, c101, farCol, 1.2);
      drawLine3D(c101, c111, farCol, 1.2);
      drawLine3D(c111, c011, farCol, 1.2);
      drawLine3D(c011, c001, farCol, 1.2);
    }

    function loop(now) {
      rafId = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      drawFrame(now);
    }

    function onPointerDown(e) {
      dragging = true;
      vYaw = 0;
      vPitch = 0;
      lastPx = e.clientX;
      lastPy = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    }
    function onPointerMove(e) {
      if (!dragging) return;
      const dx = e.clientX - lastPx;
      const dy = e.clientY - lastPy;
      lastPx = e.clientX;
      lastPy = e.clientY;
      vYaw = dx * 0.008;
      vPitch = dy * 0.008;
      yaw += vYaw;
      pitch += vPitch;
    }
    function onPointerUp(e) {
      if (dragging) {
        dragging = false;
        try { canvas.releasePointerCapture(e.pointerId); } catch {}
      }
    }
    function onPointerLeave() {
      dragging = false;
    }

    resize();
    const ro = "ResizeObserver" in window ? new ResizeObserver(() => { resize(); if (reducedMotion) drawFrame(performance.now()); }) : null;
    if (ro) ro.observe(canvas);
    else window.addEventListener("resize", resize);

    let io = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((entries) => {
        visible = entries[0] ? entries[0].isIntersecting : true;
      }, { threshold: 0.05 });
      io.observe(canvas);
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    if (reducedMotion) drawFrame(performance.now());
    else rafId = requestAnimationFrame(loop);

    function destroy() {
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", resize);
      if (io) io.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    }
    window.addEventListener("pagehide", destroy, { once: true });
    return destroy;
  }

  // ------------------------------------------------------------ start
  document.addEventListener("DOMContentLoaded", () => {
    buildStatic();
    wire();
    initHeroWaveSphere();
    const fromUrl = readUrlSettings();
    writeSettings(fromUrl ? { ...DEFAULTS, ...fromUrl } : DEFAULTS);
    syncSearchInputs();
    typeset(document.body);     // typeset the formulas written in the page text
    run(true);                  // show a default analysis straight away without hijacking scroll
  });

  window.addEventListener("load", () => {
    typeset(document.body);
  });
})();
