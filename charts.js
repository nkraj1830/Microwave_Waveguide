/*
 * charts.js - interactive Plotly charts for the website.
 * Each chart is registered in CHARTS with a title, a caption and a build(div, ctx) function,
 * so the same chart can be drawn on screen or rendered off-screen for the Excel export.
 * Depends on: Plotly (global), WG (engine.js).
 */
const CHARTS = (() => {
  "use strict";

  const COLORS = { navy: "#2A6BA8", red: "#C43B3B", blue: "#3B82C4", grey: "#8A94A6", green: "#2D8C3A" };

  // Classic CST Studio Suite Rainbow colormap (deep blue -> cyan -> green -> yellow -> red)
  const CST_SCALE = [
    [0.0, "#00008F"],
    [0.2, "#0055FF"],
    [0.4, "#00D8FF"],
    [0.6, "#55FF55"],
    [0.8, "#FFBF00"],
    [1.0, "#D80000"],
  ];

  function layout(title, extra = {}) {
    return Object.assign({
      title: { text: title, font: { size: 15, color: "#0e2239" } },
      paper_bgcolor: "#FFFFFF",
      plot_bgcolor: "#FFFFFF",
      font: { family: "Inter, system-ui, sans-serif", size: 12, color: "#163456" },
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

  // 2D transverse pattern (CST Studio Suite style): colour = |E| with CST rainbow & contour lines, arrows = transverse E
  function field2d(div, ctx) {
    const { md, an } = ctx;
    const cfg = an.cfg;
    const NX = 35, NY = 25;
    const pat = WG.fieldPattern(md.kind, md.m, md.n, cfg.a, cfg.b, NX, NY);
    const { xs, ys } = pat;
    let norm = 1e-12;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++)
      norm = Math.max(norm, Math.hypot(pat.Ex[j][i], pat.Ey[j][i]));
    const emag = pat.Ex.map((row, j) => row.map((ex, i) => Math.hypot(ex, pat.Ey[j][i]) / norm));
    const arrowLen = 0.048 * Math.max(cfg.a, cfg.b);
    const ax = [], ay = [];
    const step = 3;
    for (let j = 0; j < NY; j += step) for (let i = 0; i < NX; i += step) {
      const ux = pat.Ex[j][i] / norm * arrowLen, uy = pat.Ey[j][i] / norm * arrowLen;
      ax.push(xs[i], xs[i] + ux, null);
      ay.push(ys[j], ys[j] + uy, null);
    }
    Plotly.newPlot(div, [
      { type: "contour", x: xs, y: ys, z: emag, colorscale: CST_SCALE, zmin: 0, zmax: 1,
        contours: { coloring: "heatmap", showlines: true, start: 0, end: 1, size: 0.1 },
        line: { color: "rgba(15, 23, 42, 0.25)", width: 0.7 },
        colorbar: { title: { text: "|E| (norm.)" }, thickness: 14 },
        hovertemplate: "x = %{x:.2f} mm<br>y = %{y:.2f} mm<br>|E| = %{z:.3f}<extra></extra>" },
      { type: "scatter", mode: "lines", x: ax, y: ay, line: { color: "#FFFFFF", width: 1.5 },
        hoverinfo: "skip", name: "E transverse" },
    ], layout(`${md.name}: CST-style |E| contour & transverse E`, {
      xaxis: { title: "x (mm)", range: [0, cfg.a], scaleanchor: "y" },
      yaxis: { title: "y (mm)", range: [0, cfg.b] },
      showlegend: false,
    }), CONFIG);
  }

  // 3D view (CST Studio Suite style): solid 6-face rectangular waveguide painted with |E| CST Rainbow contours + optional E-field arrows.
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
    const lz = g.lzMM;
    const scale = 0.9 * g.spacing;
    const showWave = view === "wave";
    const showContour = view !== "wave";

    // ---- 6 outer waveguide faces with CST |E| contour (lean grid for smooth animation)
    const NX = 15, NY = 9, NZ = 25;
    const xs = WG.linspace(0, a, NX), ys = WG.linspace(0, b, NY), zs = WG.linspace(0, lz, NZ);
    const pat = WG.fieldPattern(md.kind, md.m, md.n, a, b, NX, NY);
    let ePeak = 1e-12, sMax = 1e-12;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      ePeak = Math.max(ePeak, Math.hypot(pat.Ex[j][i], pat.Ey[j][i]));
      sMax = Math.max(sMax, Math.abs(pat.S[j][i]));
    }
    const crossMag = pat.Ex.map((row, j) => row.map((ex, i) =>
      md.kind === "TE" ? Math.hypot(ex, pat.Ey[j][i]) / ePeak : Math.abs(pat.S[j][i]) / sMax));

    // Top (y=b) & Bottom (y=0) grids (NZ x NX)
    const topX = zs.map(() => xs.slice());
    const topY = zs.map(() => Array(NX).fill(b));
    const botY = zs.map(() => Array(NX).fill(0));
    const topZ = zs.map((z) => Array(NX).fill(z));
    const topRow = crossMag[NY - 1], botRow = crossMag[0];

    // Left (x=0) & Right (x=a) grids (NZ x NY)
    const leftX = zs.map(() => Array(NY).fill(0));
    const rightX = zs.map(() => Array(NY).fill(a));
    const sideY = zs.map(() => ys.slice());
    const sideZ = zs.map((z) => Array(NY).fill(z));
    const leftCol = crossMag.map((r) => r[0]), rightCol = crossMag.map((r) => r[NX - 1]);

    // Front (z=0) & Back (z=lz) port grids (NY x NX)
    const zFront = Array.from({ length: NY }, () => Array(NX).fill(0));
    const zBack  = Array.from({ length: NY }, () => Array(NX).fill(lz));

    const faceColors = (t) => {
      const cosZ = zs.map((z) => Math.abs(Math.cos(omega * t - g.beta * z * 1e-3)));
      const cTop = cosZ.map((c) => topRow.map((v) => v * c));
      const cBot = cosZ.map((c) => botRow.map((v) => v * c));
      const cLeft = cosZ.map((c) => leftCol.map((v) => v * c));
      const cRight = cosZ.map((c) => rightCol.map((v) => v * c));
      const c0 = Math.abs(Math.cos(omega * t));
      const cL = Math.abs(Math.cos(omega * t - g.beta * lz * 1e-3));
      const cFront = crossMag.map((row) => row.map((v) => v * c0));
      const cBack  = crossMag.map((row) => row.map((v) => v * cL));
      return [cTop, cBot, cLeft, cRight, cFront, cBack];
    };

    const colourTitle = "|E| (norm.)";
    const cstLight = { ambient: 0.92, diffuse: 0.15, specular: 0.05 };

    // ---- wave arrows (used when view3d === "wave")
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
        { type: "scatter3d", mode: "lines", x: L.pX, y: L.pY, z: L.pZ, line: { color: "#D80000", width: 5 }, name: "positive", hoverinfo: "skip" },
        { type: "scatter3d", mode: "markers", x: T.pX, y: T.pY, z: T.pZ, marker: { color: "#D80000", size: 3 }, name: "+ tip", hoverinfo: "skip", showlegend: false },
        { type: "scatter3d", mode: "lines", x: L.nX, y: L.nY, z: L.nZ, line: { color: "#0055FF", width: 5 }, name: "negative", hoverinfo: "skip" },
        { type: "scatter3d", mode: "markers", x: T.nX, y: T.nY, z: T.nZ, marker: { color: "#0055FF", size: 3 }, name: "- tip", hoverinfo: "skip", showlegend: false },
      ];
    }

    // ---- assemble traces
    const traces = [];
    const waveIdx = [];
    if (showWave) { for (const t of dynamicTraces(0)) { waveIdx.push(traces.length); traces.push(t); } }

    const surfIdx = [];
    if (showContour) {
      const c0 = faceColors(0);
      const faceDefs = [
        { x: topX, y: topY, z: topZ, sc: c0[0], showscale: true },
        { x: topX, y: botY, z: topZ, sc: c0[1] },
        { x: leftX, y: sideY, z: sideZ, sc: c0[2] },
        { x: rightX, y: sideY, z: sideZ, sc: c0[3] },
        { x: xs, y: ys, z: zFront, sc: c0[4] },
        { x: xs, y: ys, z: zBack, sc: c0[5] },
      ];
      for (const fd of faceDefs) {
        surfIdx.push(traces.length);
        traces.push({
          type: "surface", x: fd.x, y: fd.y, z: fd.z, surfacecolor: fd.sc,
          colorscale: CST_SCALE, cmin: 0, cmax: 1, opacity: 1.0, lighting: cstLight,
          showscale: !!fd.showscale, hoverinfo: "skip", showlegend: false,
          colorbar: fd.showscale ? { title: { text: colourTitle }, len: 0.65, thickness: 14, x: 1.02 } : undefined,
        });
      }
    }

    // Crisp CST-style port outlines (red) and longitudinal waveguide edges
    const wx = [0, a, a, 0, 0], wy = [0, 0, b, b, 0];
    const portX = [], portY = [], portZ = [];
    for (const z0 of [0, lz]) { portX.push(...wx, null); portY.push(...wy, null); portZ.push(...wx.map(() => z0), null); }
    const railX = [], railY = [], railZ = [];
    for (const [cx, cy] of [[0, 0], [a, 0], [a, b], [0, b]]) { railX.push(cx, cx, null); railY.push(cy, cy, null); railZ.push(0, lz, null); }
    traces.push(
      { type: "scatter3d", mode: "lines", x: portX, y: portY, z: portZ, line: { color: "#DC2626", width: 4 }, hoverinfo: "skip", showlegend: false },
      { type: "scatter3d", mode: "lines", x: railX, y: railY, z: railZ, line: { color: "#1E293B", width: 2.5 }, hoverinfo: "skip", showlegend: false }
    );

    // ---- animation frames
    const frames = [];
    const N = 16;
    for (let i = 0; i < N; i++) {
      const t = i * period * 1e-9 / N;
      const data = [], ids = [];
      if (showWave) { data.push(...dynamicTraces(t)); ids.push(...waveIdx); }
      if (showContour) {
        const fc = faceColors(t);
        for (let kk = 0; kk < surfIdx.length; kk++) { data.push({ surfacecolor: fc[kk] }); ids.push(surfIdx[kk]); }
      }
      frames.push({ name: String(i), data, traces: ids });
    }

    const note = view === "wave"
      ? "Arrows: transverse E. Drag to rotate 360°."
      : "CST-style 3D |E| contour on waveguide surfaces. Drag to rotate 360°.";

    const axisClean = { showgrid: false, zeroline: false, showbackground: false, showspikes: false, title: "" };
    const sceneCfg = {
      bgcolor: "#E5EAF1",
      xaxis: { ...axisClean, range: [0, a] },
      yaxis: { ...axisClean, range: [0, b] },
      zaxis: { ...axisClean, range: [0, lz] },
      aspectmode: "data",
      camera: { eye: { x: 1.7, y: 1.35, z: 1.1 } },
    };
    const lay = layout(`${md.name} 3D Waveguide Contour  |  f = ${f} GHz`, {
      scene: sceneCfg,
      dragmode: "orbit",
      margin: { l: 10, r: 10, t: 56, b: 48 },
      legend: { orientation: "h", x: 0.32, y: 1.08, xanchor: "left" },
      updatemenus: [{
        type: "buttons", direction: "left", x: 0.0, y: 1.08, xanchor: "left",
        buttons: [
          { label: "Play", method: "animate", args: [null, { frame: { duration: 75, redraw: true }, fromcurrent: true, transition: { duration: 0 }, mode: "immediate" }] },
          { label: "Pause", method: "animate", args: [[null], { frame: { duration: 0, redraw: false }, mode: "immediate", transition: { duration: 0 } }] },
        ],
      }],
      sliders: [{
        active: 0, x: 0.06, len: 0.88, y: 0, pad: { t: 8, b: 6 },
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
