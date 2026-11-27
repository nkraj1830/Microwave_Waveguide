/*
 * charts.js - interactive Plotly charts for the website.
 * Each chart is registered in CHARTS with a title, a caption and a build(div, ctx) function,
 * so the same chart can be drawn on screen or rendered off-screen for the Excel export.
 * Depends on: Plotly (global), WG (engine.js).
 */
const CHARTS = (() => {
  "use strict";

  const COLORS = { navy: "#1F4E78", red: "#C0392B", blue: "#1F77B4", grey: "#8A94A6", green: "#2E7D32" };

  function layout(title, extra = {}) {
    return Object.assign({
      title: { text: title, font: { size: 15, color: "#1B2A41" } },
      paper_bgcolor: "#FFFFFF",
      plot_bgcolor: "#FFFFFF",
      font: { family: "Inter, system-ui, sans-serif", size: 12, color: "#33415C" },
      margin: { l: 60, r: 30, t: 60, b: 55 },
      hovermode: "closest",
      legend: { orientation: "h", y: -0.2 },
    }, extra);
  }

  const CONFIG = { responsive: true, displaylogo: false,
    modeBarButtonsToRemove: ["lasso2d", "select2d"] };

  // ------------------------------------------------------------ core charts
  function cutoff(div, ctx) {
    const an = ctx.an;
    const names = an.sorted.map((m) => m.name);
    const fcs = an.sorted.map((m) => +m.fc.toFixed(4));
    const colors = an.sorted.map((_, i) => (i < 5 ? COLORS.red : COLORS.grey));
    Plotly.newPlot(div, [{ type: "bar", x: names, y: fcs, marker: { color: colors },
      hovertemplate: "%{x}<br>fc = %{y:.4f} GHz<extra></extra>" }],
      layout("Cutoff frequencies, sorted (red = first five)", {
        yaxis: { title: "Cutoff (GHz)" },
        shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: an.cfg.f, y1: an.cfg.f,
                   line: { color: "#111", dash: "dash", width: 1.5 } }],
        annotations: [{ xref: "paper", x: 1, y: an.cfg.f, text: `f = ${an.cfg.f} GHz`,
                        showarrow: false, xanchor: "right", yshift: 10 }],
      }), CONFIG);
  }

  // 2D transverse pattern: colour = longitudinal field, arrows = transverse E drawn with equal x and y scale
  function field2d(div, ctx) {
    const { md, an } = ctx;
    const cfg = an.cfg;
    const NX = 31, NY = 21;
    const pat = WG.fieldPattern(md.kind, md.m, md.n, cfg.a, cfg.b, NX, NY);
    const { xs, ys } = pat;
    let norm = 1e-12;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++)
      norm = Math.max(norm, Math.hypot(pat.Ex[j][i], pat.Ey[j][i]));
    const arrowLen = 0.045 * Math.max(cfg.a, cfg.b);   // longest arrow, same length in x and y
    const ax = [], ay = [];
    const step = 3;
    for (let j = 0; j < NY; j += step) for (let i = 0; i < NX; i += step) {
      const ux = pat.Ex[j][i] / norm * arrowLen, uy = pat.Ey[j][i] / norm * arrowLen;
      ax.push(xs[i], xs[i] + ux, null);
      ay.push(ys[j], ys[j] + uy, null);
    }
    Plotly.newPlot(div, [
      { type: "contour", x: xs, y: ys, z: pat.S, colorscale: "RdBu", reversescale: true,
        colorbar: { title: { text: `${pat.sName} (norm.)` } },
        hovertemplate: "x = %{x:.2f} mm<br>y = %{y:.2f} mm<extra></extra>" },
      { type: "scatter", mode: "lines", x: ax, y: ay, line: { color: "#111", width: 1.4 },
        hoverinfo: "skip", name: "E transverse" },
    ], layout(`${md.name}: contour of ${pat.sName} and transverse E (arrows)`, {
      xaxis: { title: "x (mm)", range: [0, cfg.a], scaleanchor: "y" },
      yaxis: { title: "y (mm)", range: [0, cfg.b] },
      showlegend: false,
    }), CONFIG);
  }

  // 3D view. view = "both" (contour planes and wave arrows), "contour" or "wave".
  // Contour planes: the field on cross-sections every quarter guide wavelength, coloured red (+) and blue (-).
  // Wave: transverse E arrows with half-wave planes. Both are animated through one period.
  function field3d(div, ctx) {
    const { md, an, f } = ctx;
    const cfg = an.cfg;
    const view = ctx.view3d || "both";
    const p = WG.propagation(md, f, cfg.er, cfg.mur);
    if (p.status !== "Propagating") {
      div.innerHTML = `<p class="muted">${md.name} is evanescent at ${f} GHz, so there is no travelling field to animate.</p>`;
      return;
    }
    const a = cfg.a, b = cfg.b;
    const g = WG.field3d(md.kind, md.m, md.n, a, b, p.beta, 5, 3, 28, 2);
    const omega = 2 * Math.PI * f * 1e9;
    const period = 1 / f;                       // ns
    const lz = g.lzMM, lam = g.lamMM;
    const scale = 0.9 * g.spacing;              // arrow length in mm for a unit vector
    const showWave = view !== "contour";
    const showContour = view !== "wave";

    // ---- contour planes
    const NX = 31, NY = 21, NP = 9;
    const xs = WG.linspace(0, a, NX), ys = WG.linspace(0, b, NY);
    const pat = WG.fieldPattern(md.kind, md.m, md.n, a, b, NX, NY);
    let base;                                    // normalised field on the cross-section (-1..1)
    if (md.kind === "TE") {
      let ex = 1e-12, ey = 1e-12;
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        ex = Math.max(ex, Math.abs(pat.Ex[j][i])); ey = Math.max(ey, Math.abs(pat.Ey[j][i]));
      }
      const useX = ex >= ey;
      const src = useX ? pat.Ex : pat.Ey, peak = useX ? ex : ey;
      base = src.map((row) => row.map((v) => v / peak));
    } else {
      let sMax = 1e-12;
      for (const row of pat.S) for (const v of row) sMax = Math.max(sMax, Math.abs(v));
      base = pat.S.map((row) => row.map((v) => v / sMax));
    }
    const zk = WG.linspace(0, lz, NP);
    const zGrid = zk.map((z) => Array.from({ length: NY }, () => Array(NX).fill(z)));
    const planeColour = (t, k) => base.map((row) => row.map((v) =>
      v * Math.cos(omega * t - g.beta * zk[k] * 1e-3)));
    const colourTitle = md.kind === "TE" ? "E transverse (norm.)" : "Ez (norm.)";

    // ---- wave arrows (same construction as before)
    function dynamicTraces(t) {
      const snap = WG.snapshot(g, omega, t);
      const L = { pX: [], pY: [], pZ: [], nX: [], nY: [], nZ: [] };
      const T = { pX: [], pY: [], pZ: [], nX: [], nY: [], nZ: [] };
      for (const q of snap) {
        const mag = Math.hypot(q.vx, q.vy, q.vz);
        if (mag < 0.04) continue;
        const side = q.sgn >= 0 ? "p" : "n";
        const tx = q.x + q.vx * scale, ty = q.y + q.vy * scale, tz = q.z + q.vz * scale;
        L[side + "X"].push(q.x, tx, null);
        L[side + "Y"].push(q.y, ty, null);
        L[side + "Z"].push(q.z, tz, null);
        T[side + "X"].push(tx); T[side + "Y"].push(ty); T[side + "Z"].push(tz);
      }
      return [
        { type: "scatter3d", mode: "lines", x: L.pX, y: L.pY, z: L.pZ, line: { color: "#D62728", width: 6 }, name: "positive", hoverinfo: "skip" },
        { type: "scatter3d", mode: "markers", x: T.pX, y: T.pY, z: T.pZ, marker: { color: "#D62728", size: 3.5 }, name: "+ tip", hoverinfo: "skip", showlegend: false },
        { type: "scatter3d", mode: "lines", x: L.nX, y: L.nY, z: L.nZ, line: { color: "#1F77B4", width: 6 }, name: "negative", hoverinfo: "skip" },
        { type: "scatter3d", mode: "markers", x: T.nX, y: T.nY, z: T.nZ, marker: { color: "#1F77B4", size: 3.5 }, name: "- tip", hoverinfo: "skip", showlegend: false },
      ];
    }

    // ---- assemble traces with known indices
    const traces = [];
    const waveIdx = [];
    if (showWave) { for (const t of dynamicTraces(0)) { waveIdx.push(traces.length); traces.push(t); } }
    const surfIdx = [];
    if (showContour) {
      for (let k = 0; k < NP; k++) {
        surfIdx.push(traces.length);
        traces.push({ type: "surface", x: xs, y: ys, z: zGrid[k], surfacecolor: planeColour(0, k),
          colorscale: "RdBu", reversescale: true, cmin: -1, cmax: 1, opacity: 0.8,
          showscale: k === 0, hoverinfo: "skip", showlegend: false,
          colorbar: k === 0 ? { title: { text: colourTitle }, len: 0.6, thickness: 14, x: 1.02 } : undefined });
      }
    }

    // static guide walls, half-wave planes and labels
    const wx = [0, a, a, 0, 0], wy = [0, 0, b, b, 0];
    const wallX = [], wallY = [], wallZ = [];
    for (const z0 of [0, lz]) { wallX.push(...wx, null); wallY.push(...wy, null); wallZ.push(...wx.map(() => z0), null); }
    const corners = [[0, 0], [a, 0], [a, b], [0, b]];
    for (const [cx, cy] of corners) { wallX.push(cx, cx, null); wallY.push(cy, cy, null); wallZ.push(0, lz, null); }
    const hwX = [], hwY = [], hwZ = [], lblX = [], lblY = [], lblZ = [], lblT = [];
    let k = 0;
    while (k * lam / 2 <= lz + 1e-9) {
      const zh = k * lam / 2;
      hwX.push(...wx, null); hwY.push(...wy, null); hwZ.push(...wx.map(() => zh), null);
      lblX.push(a); lblY.push(b); lblZ.push(zh); lblT.push(`${k / 2} λg`);
      k++;
    }
    for (const t of [
      { type: "scatter3d", mode: "lines", x: wallX, y: wallY, z: wallZ, line: { color: "#7F8C9B", width: 3 }, hoverinfo: "skip", name: "guide walls", showlegend: false },
      { type: "scatter3d", mode: "lines", x: hwX, y: hwY, z: hwZ, line: { color: "#111", width: 2, dash: "dash" }, hoverinfo: "skip", name: "half-wave planes", showlegend: false },
      { type: "scatter3d", mode: "text", x: lblX, y: lblY, z: lblZ, text: lblT, textposition: "top center", hoverinfo: "skip", showlegend: false },
    ]) traces.push(t);

    // ---- animation frames: each frame updates the arrows and/or the plane colours
    const frames = [];
    const N = 24;
    for (let i = 0; i < N; i++) {
      const t = i * period * 1e-9 / N;
      const data = [], ids = [];
      if (showWave) { data.push(...dynamicTraces(t)); ids.push(...waveIdx); }
      if (showContour) for (let kk = 0; kk < NP; kk++) { data.push({ surfacecolor: planeColour(t, kk) }); ids.push(surfIdx[kk]); }
      frames.push({ name: String(i), data, traces: ids });
    }

    const note = view === "contour"
      ? "Coloured planes: field on cross-sections every λg/4. Red = positive, blue = negative."
      : view === "wave"
        ? "Arrows: transverse E. Red = positive, blue = negative. Dashed planes every half guide wavelength (λg/2)."
        : "Coloured planes: field on cross-sections every λg/4. Arrows: transverse E. Dashed planes every λg/2.";

    const sceneCfg = {
      xaxis: { title: "x (mm)", range: [0, a] },
      yaxis: { title: "y (mm)", range: [0, b] },
      zaxis: { title: "z (mm)", range: [0, lz] },
      aspectmode: "data",
      camera: { eye: { x: 1.6, y: -1.7, z: 0.9 } },
    };
    const lay = layout(`${md.name} electric field in 3D  |  f = ${f} GHz`, {
      scene: sceneCfg,
      margin: { l: 0, r: 0, t: 50, b: 0 },
      legend: { orientation: "h", y: 0 },
      annotations: [{ text: note, showarrow: false, xref: "paper", yref: "paper", x: 0, y: -0.02, font: { size: 11 } }],
      updatemenus: [{
        type: "buttons", direction: "left", x: 0.0, y: 1.08, xanchor: "left",
        buttons: [
          { label: "Play", method: "animate", args: [null, { frame: { duration: 90, redraw: true }, fromcurrent: true, transition: { duration: 0 }, mode: "immediate" }] },
          { label: "Pause", method: "animate", args: [[null], { frame: { duration: 0, redraw: false }, mode: "immediate", transition: { duration: 0 } }] },
        ],
      }],
      sliders: [{
        active: 0, x: 0.1, len: 0.9, y: 0,
        currentvalue: { prefix: "Phase step: ", font: { size: 12 } },
        steps: frames.map((fr, i) => ({ label: String(i), method: "animate",
          args: [[fr.name], { mode: "immediate", frame: { duration: 0, redraw: true }, transition: { duration: 0 } }] })),
      }],
    });

    Plotly.newPlot(div, traces, lay, CONFIG).then(() => {
      Plotly.addFrames(div, frames);
    });
  }

  function range(div, ctx) {
    const rows = ctx.rangeRows;
    Plotly.newPlot(div, [{ type: "scatter", mode: "lines", line: { shape: "hv", color: COLORS.navy, width: 2.5 },
      x: rows.map((r) => r["f (GHz)"]), y: rows.map((r) => r["Propagating modes"]), name: "propagating modes" }],
      layout("Propagating-mode count across the frequency range", {
        xaxis: { title: "Frequency (GHz)" }, yaxis: { title: "Propagating modes", dtick: 1 },
      }), CONFIG);
  }

  function dispersion(div, ctx, key) {
    const { disp, fl } = ctx.dispersion;
    const scale = key === "beta" ? 1 : 1e-8;
    const titles = { beta: "beta (rad/m)", vp: "vp (×10⁸ m/s)", vg: "vg (×10⁸ m/s)" };
    const traces = disp.map((d) => ({
      type: "scatter", mode: "lines", name: `${d.name} (fc ${d.fc.toFixed(2)})`,
      x: fl, y: d[key].map((v) => (Number.isFinite(v) ? v * scale : null)),
    }));
    Plotly.newPlot(div, traces, layout(titles[key], {
      xaxis: { title: "Frequency (GHz)" }, yaxis: { title: titles[key] },
      legend: { font: { size: 10 } },
    }), CONFIG);
  }

  function eps(div, ctx) {
    const rows = ctx.extras.F1;
    Plotly.newPlot(div, [{ type: "scatter", mode: "lines+markers", x: rows.map((r) => r.er),
      y: rows.map((r) => r["fc dominant (GHz)"]), name: "dominant cutoff" }],
      layout("F1: dominant cutoff vs relative permittivity", {
        xaxis: { title: "εr" }, yaxis: { title: "Dominant cutoff (GHz)" } }), CONFIG);
  }

  function compare(div, ctx) {
    const { an1, an2 } = ctx.extras.F4;
    const traces = [an1, an2].map((an, i) => ({
      type: "scatter", mode: "lines+markers", name: i === 0 ? "Guide 1" : "Guide 2",
      x: an.sorted.map((_, k) => k + 1), y: an.sorted.map((m) => m.fc),
      line: { shape: "hv" },
    }));
    Plotly.newPlot(div, traces, layout("F4: cutoff ladder of the two guides", {
      xaxis: { title: "Mode rank (ascending cutoff)" }, yaxis: { title: "Cutoff (GHz)" } }), CONFIG);
  }

  function loss(div, ctx) {
    const { fl, ac, ad } = ctx.extras.F5;
    const total = ac.map((v, i) => v + ad[i]);
    Plotly.newPlot(div, [
      { type: "scatter", mode: "lines", name: "Conductor (dB/m)", x: fl, y: ac },
      { type: "scatter", mode: "lines", name: "Dielectric (dB/m)", x: fl, y: ad },
      { type: "scatter", mode: "lines", name: "Total (dB/m)", x: fl, y: total, line: { color: "#111" } },
    ], layout("F5: TE10 attenuation", {
      xaxis: { title: "Frequency (GHz)" }, yaxis: { title: "Attenuation (dB/m)" } }), CONFIG);
  }

  // F6: magnitudes of all four S-parameters of the two-port step
  function sparams(div, ctx) {
    const r = ctx.extras.F6;
    const defs = [
      ["S11", r.s11, COLORS.navy, "solid"],
      ["S21", r.s21, COLORS.red, "solid"],
      ["S12", r.s12, COLORS.grey, "dot"],
      ["S22", r.s22, COLORS.green, "dash"],
    ];
    const traces = defs.map(([n, v, color, dash]) => ({
      type: "scatter", mode: "lines", name: `|${n}|`, x: r.f, y: v.map(Math.abs),
      line: { color, dash, width: 2.2 },
    }));
    Plotly.newPlot(div, traces, layout("F6: two-port S-parameter magnitudes (lossless step)", {
      xaxis: { title: "Frequency (GHz)" },
      yaxis: { title: "|Sij|", range: [0, 1.05] },
    }), CONFIG);
  }

  // F6: VSWR at the junction (no load) and at the input with the load attached
  function vswr(div, ctx) {
    const r = ctx.extras.F6;
    const cap = (v) => (Number.isFinite(v) ? Math.min(v, 20) : null);
    Plotly.newPlot(div, [
      { type: "scatter", mode: "lines", name: "VSWR at junction", x: r.f, y: r.vswrStep.map(cap) },
      { type: "scatter", mode: "lines", name: "VSWR at input (with load)", x: r.f, y: r.vswrIn.map(cap), line: { dash: "dot", width: 2.2 } },
    ], layout("F6: VSWR at port 1 (capped at 20 for display)", {
      xaxis: { title: "Frequency (GHz)" }, yaxis: { title: "VSWR", rangemode: "tozero" },
    }), CONFIG);
  }

  // F6: input reflection coefficient on a Smith chart (points inside the unit circle are passive)
  function smith(div, ctx) {
    const r = ctx.extras.F6;
    const th = Array.from({ length: 200 }, (_, i) => (2 * Math.PI * i) / 199);
    const traces = [
      { type: "scatter", mode: "lines", x: th.map(Math.cos), y: th.map(Math.sin), line: { color: "#111" }, hoverinfo: "skip", showlegend: false },
    ];
    // constant-resistance circles for r = 0.2, 0.5, 1
    for (const rv of [0.2, 0.5, 1]) {
      const cxr = rv / (1 + rv), R = 1 / (1 + rv);
      traces.push({ type: "scatter", mode: "lines", x: th.map((t) => cxr + R * Math.cos(t)),
        y: th.map((t) => R * Math.sin(t)), line: { color: "#B0B8C4", width: 1 }, hoverinfo: "skip", showlegend: false });
    }
    traces.push({ type: "scatter", mode: "lines+markers", x: r.gInRe, y: r.gInIm, name: "Γ input (port 1)",
      marker: { size: 5, color: COLORS.navy }, line: { color: COLORS.navy } });
    Plotly.newPlot(div, traces, layout("F6: Smith chart, input reflection vs frequency", {
      xaxis: { range: [-1.1, 1.1], zeroline: false, showgrid: false },
      yaxis: { range: [-1.1, 1.1], zeroline: false, showgrid: false, scaleanchor: "x" },
    }), CONFIG);
  }

  // ------------------------------------------------------------ registry
  return {
    cutoff:    { title: "Cutoff frequencies (sorted)", caption: "Red = first five modes. Dashed line = operating frequency.", build: cutoff },
    field2d:   { title: "2D transverse field pattern", caption: "Colour = longitudinal field; arrows = transverse E, equal x and y scale.", build: field2d },
    field3d:   { title: "3D animated E-field", caption: "Contour planes and/or transverse E arrows, animated through one period.", build: field3d, animated: true },
    range:     { title: "Propagating modes vs frequency", caption: "Count rises each time the frequency passes a cutoff.", build: range },
    disp_beta: { title: "F2 dispersion: beta", caption: "Gap below each cutoff.", build: (d, c) => dispersion(d, c, "beta") },
    disp_vp:   { title: "F2 dispersion: phase velocity", caption: "vp falls toward c/√(εr μr) far above cutoff.", build: (d, c) => dispersion(d, c, "vp") },
    disp_vg:   { title: "F2 dispersion: group velocity", caption: "vg falls to zero at cutoff.", build: (d, c) => dispersion(d, c, "vg") },
    eps:       { title: "F1 εr sweep", caption: "Cutoff falls as εr rises.", build: eps },
    compare:   { title: "F4 guide comparison", caption: "One step per mode in ascending cutoff order.", build: compare },
    loss:      { title: "F5 TE10 attenuation", caption: "Conductor and dielectric loss.", build: loss },
    sparams:   { title: "F6 S-parameter magnitudes", caption: "Lossless step: |S11|² + |S21|² = 1. S12 = S21, S22 = −S11.", build: sparams },
    vswr:      { title: "F6 VSWR", caption: "VSWR at the junction and at the input with the load attached.", build: vswr },
    smith:     { title: "F6 Smith chart", caption: "Input reflection coefficient. Points inside the unit circle are passive.", build: smith },
  };
})();

/* Draw a registered chart into a div (on screen). */
function drawChart(name, div, ctx) {
  const c = CHARTS[name];
  if (!c || !div) return;
  if (window.Plotly) Plotly.purge(div);
  div.innerHTML = "";
  c.build(div, ctx);
}

/* Render a chart off-screen and return a PNG data URL (used for the Excel export and downloads). */
async function chartPng(name, ctx, w = 900, h = 520) {
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;height:${h}px;`;
  document.body.appendChild(host);
  try {
    drawChart(name, host, ctx);
    await new Promise((r) => setTimeout(r, 400));   // let Plotly finish (3D needs a little longer)
    return await Plotly.toImage(host, { format: "png", width: w, height: h });
  } finally {
    Plotly.purge(host);
    host.remove();
  }
}
