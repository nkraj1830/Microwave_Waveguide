/*
 * engine.js - calculation engine for the ECT307 Rectangular Waveguide Analyser (website).
 * Port of engine.py. Pure functions only: no DOM access, no charts.
 * Exposed as the global object WG.
 */
const WG = (() => {
  "use strict";

  // ------------------------------------------------------------ constants
  const C = 299792458.0;                 // speed of light (m/s)
  const MU0 = 4e-7 * Math.PI;            // permeability of free space (H/m)
  const EPS0 = 8.854187817e-12;          // permittivity of free space (F/m)
  const ETA0 = Math.sqrt(MU0 / EPS0);    // free-space wave impedance (ohm)
  const SIGMA_CU = 5.8e7;                // copper conductivity (S/m)

  const STANDARD = {
    "WR-62": [15.80, 7.90],
    "WR-75": [19.05, 9.525],
    "WR-90": [22.86, 10.16],
    "WR-112": [28.50, 12.62],
    "WR-137": [34.85, 15.80],
  };

  // [topic, plain text for the Excel sheet, LaTeX for the website]
  const FORMULAS = [
    ["1. Cutoff frequency",
      "fc(m,n) = 1/(2*sqrt(mu*eps))*sqrt((m/a)^2 + (n/b)^2). For air: fc(m,n) = (c/2)*sqrt((m/a)^2 + (n/b)^2)",
      String.raw`f_c(m,n) = \frac{1}{2\sqrt{\mu\varepsilon}}\sqrt{\left(\frac{m}{a}\right)^2+\left(\frac{n}{b}\right)^2} = \frac{c}{2\sqrt{\varepsilon_r\mu_r}}\sqrt{\left(\frac{m}{a}\right)^2+\left(\frac{n}{b}\right)^2}`],
    ["2. Phase constant",
      "beta = (2*pi*f/v) * sqrt(1 - (fc/f)^2) [rad/m]",
      String.raw`\beta = \frac{2\pi f}{v}\sqrt{1-\left(\frac{f_c}{f}\right)^2} = \frac{\omega}{v}\sqrt{1-\left(\frac{f_c}{f}\right)^2}\quad [\text{rad/m}]`],
    ["3. Phase velocity",
      "Vp = omega / beta = v / sqrt(1 - (fc/f)^2) [m/s]",
      String.raw`V_p = \frac{\omega}{\beta} = \frac{v}{\sqrt{1-\left(\frac{f_c}{f}\right)^2}}\quad [\text{m/s}]`],
    ["4. Group velocity",
      "Vg = v * sqrt(1 - (fc/f)^2) [m/s]",
      String.raw`V_g = v\sqrt{1-\left(\frac{f_c}{f}\right)^2}\quad [\text{m/s}]`],
    ["5. TE wave impedance",
      "Z_TE = (omega*mu)/beta = eta / sqrt(1 - (fc/f)^2) [ohm]",
      String.raw`Z_{TE} = \frac{\omega\mu}{\beta} = \frac{\eta}{\sqrt{1-\left(\frac{f_c}{f}\right)^2}}\quad [\Omega]`],
    ["6. TM wave impedance",
      "Z_TM = beta / (omega*eps) = eta * sqrt(1 - (fc/f)^2) [ohm]",
      String.raw`Z_{TM} = \frac{\beta}{\omega\varepsilon} = \eta\sqrt{1-\left(\frac{f_c}{f}\right)^2}\quad [\Omega]`],
    ["Velocity product identity",
      "Vp * Vg = v^2 (for air: Vp * Vg = c^2)",
      String.raw`V_p \times V_g = v^2 = \frac{c^2}{\varepsilon_r\mu_r}`],
    ["Dual impedance identity",
      "Z_TE * Z_TM = eta^2",
      String.raw`Z_{TE} \times Z_{TM} = \eta^2 = \frac{\mu}{\varepsilon}`],
    ["Medium parameters",
      "omega = 2*pi*f, eta = sqrt(mu/eps), for air: c = 3e8 m/s, eta = 377 ohm",
      String.raw`\omega = 2\pi f,\quad \eta = \sqrt{\frac{\mu}{\varepsilon}} \approx 377\,\Omega\ \text{(air)},\quad c \approx 3\times 10^8\ \text{m/s}`],
    ["Attenuation, conductor",
      "alpha_c = Rs / (b eta r) * (1 + (2b/a)(fc/f)^2), Rs = sqrt(pi f mu0 / sigma), r = sqrt(1 - (fc/f)^2)",
      String.raw`\alpha_c = \frac{R_s}{b\,\eta\,\sqrt{1-\left(\frac{f_c}{f}\right)^2}}\left(1+\frac{2b}{a}\left(\frac{f_c}{f}\right)^2\right),\quad R_s=\sqrt{\frac{\pi f\mu_0}{\sigma}}`],
    ["Attenuation, dielectric",
      "alpha_d = k tan(delta) / (2 r), k = 2 pi f sqrt(er mur) / c",
      String.raw`\alpha_d = \frac{k\tan\delta}{2\sqrt{1-\left(\frac{f_c}{f}\right)^2}},\quad k=\frac{2\pi f\sqrt{\varepsilon_r\mu_r}}{c}`],
    ["Reflection coefficient",
      "Gamma = (Z - Z0) / (Z + Z0)",
      String.raw`\Gamma = \frac{Z-Z_0}{Z+Z_0}`],
    ["VSWR",
      "VSWR = (1 + |Gamma|) / (1 - |Gamma|)",
      String.raw`\mathrm{VSWR} = \frac{1+|\Gamma|}{1-|\Gamma|}`],
    ["Step: S11 and S22",
      "S11 = (Z2 - Z1) / (Z2 + Z1),  S22 = -S11",
      String.raw`S_{11} = \frac{Z_2-Z_1}{Z_2+Z_1},\qquad S_{22} = -S_{11}`],
    ["Step: S21 and S12",
      "S21 = S12 = 2 sqrt(Z1 Z2) / (Z1 + Z2)",
      String.raw`S_{21} = S_{12} = \frac{2\sqrt{Z_1 Z_2}}{Z_1+Z_2}`],
    ["Load reflection",
      "GammaL = (ZL - Z2) / (ZL + Z2)",
      String.raw`\Gamma_L = \frac{Z_L-Z_2}{Z_L+Z_2},\qquad Z_L = R_L + jX_L`],
    ["Input reflection",
      "Gamma_in = S11 + S12 S21 GammaL / (1 - S22 GammaL)",
      String.raw`\Gamma_{in} = S_{11} + \frac{S_{12}\,S_{21}\,\Gamma_L}{1-S_{22}\,\Gamma_L}`],
    ["Lossless check",
      "|S11|^2 + |S21|^2 = 1",
      String.raw`|S_{11}|^2 + |S_{21}|^2 = 1`],
  ];

  // ------------------------------------------------------------ complex helpers
  const cx = {
    add: (a, b) => ({ re: a.re + b.re, im: a.im + b.im }),
    sub: (a, b) => ({ re: a.re - b.re, im: a.im - b.im }),
    mul: (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }),
    div: (a, b) => {
      const d = b.re * b.re + b.im * b.im;
      return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
    },
    abs: (a) => Math.hypot(a.re, a.im),
  };

  // ------------------------------------------------------------ helpers
  function linspace(a, b, n) {
    if (n === 1) return [a];
    const out = [];
    for (let i = 0; i < n; i++) out.push(a + (b - a) * i / (n - 1));
    return out;
  }

  function modeName(kind, m, n) {
    return (m < 10 && n < 10) ? `${kind}${m}${n}` : `${kind}${m},${n}`;
  }

  // ------------------------------------------------------------ validation
  function validate(cfg) {
    const e = [];
    if (!(cfg.a > 0) || !(cfg.b > 0)) e.push("a and b must be positive");
    if (!(cfg.f > 0)) e.push("frequency must be positive");
    if (cfg.mMax < 0 || cfg.nMax < 0) e.push("mode limits must be 0 or more");
    if (cfg.mMax === 0 && cfg.nMax === 0) e.push("at least one of m_max, n_max must be 1 or more");
    if (!(cfg.er >= 1)) e.push("er must be 1 or more");
    if (!(cfg.mur > 0)) e.push("mur must be greater than 0");
    return e;
  }

  // ------------------------------------------------------------ A: mode generation
  function cutoffGHz(m, n, a, b, er = 1, mur = 1) {
    const A = a * 1e-3, B = b * 1e-3;
    return C / (2 * Math.sqrt(er * mur)) * Math.sqrt((m / A) ** 2 + (n / B) ** 2) / 1e9;
  }

  function generateModes(cfg) {
    const seen = new Set();
    const modes = [];
    for (let m = 0; m <= cfg.mMax; m++) {
      for (let n = 0; n <= cfg.nMax; n++) {
        for (const kind of ["TE", "TM"]) {
          if (kind === "TE" && m === 0 && n === 0) continue;   // TE00 does not exist
          if (kind === "TM" && (m === 0 || n === 0)) continue; // TM needs m >= 1 and n >= 1
          const key = `${kind}${m}${n}`;
          if (seen.has(key)) continue;                         // duplicate guard
          seen.add(key);
          modes.push({ kind, m, n, name: modeName(kind, m, n), fc: cutoffGHz(m, n, cfg.a, cfg.b, cfg.er, cfg.mur) });
        }
      }
    }
    return modes;
  }

  // Parse a mode name such as TE10, TM11 or TE10,12. Returns null if the name is not a valid mode.
  function parseMode(name) {
    const s = String(name || "").trim().toUpperCase();
    const mt = /^(TE|TM)(\d+),(\d+)$/.exec(s) || /^(TE|TM)(\d)(\d)$/.exec(s);
    if (!mt) return null;
    const kind = mt[1], m = Number(mt[2]), n = Number(mt[3]);
    if (kind === "TE" && m === 0 && n === 0) return null;
    if (kind === "TM" && (m === 0 || n === 0)) return null;
    return { kind, m, n, name: modeName(kind, m, n) };
  }

  // Any valid mode, computed directly. Mode limits do not apply, so names beyond the limits still work.
  function lookupMode(cfg, name) {
    const p = parseMode(name);
    if (!p) return null;
    return { ...p, fc: cutoffGHz(p.m, p.n, cfg.a, cfg.b, cfg.er, cfg.mur) };
  }

  // Every mode with cutoff up to and including fMax, sorted by cutoff.
  // The mode limits are raised as far as needed, so no mode below fMax is missed.
  function modesUpTo(cfg, fMax) {
    const nref = Math.sqrt(cfg.er * cfg.mur);
    const mNeed = Math.min(300, Math.max(1, Math.ceil(2 * cfg.a * 1e-3 * fMax * 1e9 * nref / C)));
    const nNeed = Math.min(300, Math.max(1, Math.ceil(2 * cfg.b * 1e-3 * fMax * 1e9 * nref / C)));
    const all = generateModes({ ...cfg, mMax: mNeed, nMax: nNeed }).filter((md) => md.fc <= fMax);
    return mergeSort(all, (md) => md.fc);
  }

  // ------------------------------------------------------------ B: sorting and ties
  function mergeSort(items, key) {
    if (items.length <= 1) return items.slice();
    const mid = Math.floor(items.length / 2);
    const left = mergeSort(items.slice(0, mid), key);
    const right = mergeSort(items.slice(mid), key);
    const out = [];
    let i = 0, j = 0;
    while (i < left.length && j < right.length) {
      if (key(left[i]) <= key(right[j])) out.push(left[i++]);
      else out.push(right[j++]);
    }
    return out.concat(left.slice(i), right.slice(j));
  }

  function findTies(sorted, tol) {
    const groups = [];
    let cur = [];
    for (const md of sorted) {
      if (cur.length && Math.abs(md.fc - cur[0].fc) / cur[0].fc < tol) {
        cur.push(md);
      } else {
        if (cur.length > 1) groups.push(cur);
        cur = [md];
      }
    }
    if (cur.length > 1) groups.push(cur);
    return groups;
  }

  // Binary search helpers (the O(log n) range queries of stage D)
  function lowerBound(arr, x) {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] < x) lo = mid + 1; else hi = mid; }
    return lo;
  }
  function upperBound(arr, x) {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] <= x) lo = mid + 1; else hi = mid; }
    return lo;
  }

  // ------------------------------------------------------------ C: propagation
  function propagation(md, fGHz, er = 1, mur = 1) {
    const f = fGHz * 1e9, fc = md.fc * 1e9;
    // Exactly at cutoff: f == fc (within 1 Hz floating point tolerance)
    if (Math.abs(f - fc) < 1.0) {
      return {
        mode: md,
        status: "At Cutoff",
        beta: 0,
        vp: Infinity,
        vg: 0,
        zte: Infinity,
        ztm: 0,
      };
    }
    // Below cutoff: evanescent mode (no real propagating parameters)
    if (f < fc) return { mode: md, status: "Evanescent" };
    // Above cutoff: propagating mode
    const nref = Math.sqrt(er * mur);
    const r = Math.sqrt(1 - (fc / f) ** 2);
    const w = 2 * Math.PI * f;
    const v = C / nref;
    const beta = (w / v) * r;
    const eta = ETA0 * Math.sqrt(mur / er);
    return {
      mode: md,
      status: "Propagating",
      beta,
      vp: w / beta,
      vg: v * r,
      zte: eta / r,
      ztm: eta * r,
    };
  }

  // ------------------------------------------------------------ top-level analysis
  function analyse(input) {
    const cfg = { tieTol: 1e-3, ...input };          // default tie tolerance (0.1 %)
    const errors = validate(cfg);
    if (errors.length) throw new Error(errors.join("; "));
    const modes = generateModes(cfg);
    const sorted = mergeSort(modes, (md) => md.fc);
    const props = sorted.map((md) => propagation(md, cfg.f, cfg.er, cfg.mur));
    const ok = props.filter((p) => p.status === "Propagating");
    const warnings = [];
    if (cfg.a < cfg.b) warnings.push("a < b: TE01 is the dominant mode, not TE10.");
    if (cfg.mMax < 1 || cfg.nMax < 1) warnings.push("Mode limits below 1 may leave out some modes.");
    if (cfg.a === cfg.b) warnings.push("a = b (square guide): TE10 and TE01 are tied.");
    const fastest = ok.reduce((best, p) => (!best || p.vp > best.vp ? p : best), null);
    const slowest = ok.reduce((best, p) => (!best || p.vg < best.vg ? p : best), null);
    return {
      cfg, modes, sorted,
      dominant: sorted[0] || null,
      first5: sorted.slice(0, 5),
      ties: findTies(sorted, cfg.tieTol),
      props, nProp: ok.length, fastest, slowest, warnings,
    };
  }

  function singleModeBand(an) {
    const s = an.sorted;
    if (!s.length || s[0].name !== "TE10") return null;
    const low = s[0].fc;
    for (const md of s.slice(1)) if (md.fc > low * (1 + 1e-3)) return [low, md.fc];
    return [low, null];
  }

  function freqRange(fmin, fmax, step) {
    const n = Math.floor((fmax - fmin) / step + 1e-9);
    const out = [];
    for (let i = 0; i <= n; i++) out.push(Math.round((fmin + i * step) * 1e6) / 1e6);
    return out;
  }

  function rangeAnalysis(sorted, fmin, fmax, step) {
    const fcs = sorted.map((m) => m.fc);
    const rows = freqRange(fmin, fmax, step).map((f) => ({
      "f (GHz)": f,
      "Propagating modes": lowerBound(fcs, f),        // modes with fc < f
    }));
    const intervals = sorted.filter((md) => md.fc < fmax).map((md) => ({
      "Mode": md.name, "fc (GHz)": +md.fc.toFixed(4),
      "Propagates from (GHz)": +md.fc.toFixed(4), "Up to (GHz)": fmax,
    }));
    return { rows, intervals };
  }

  // Modes with fc strictly below f (sorted input required)
  function searchBelow(sorted, f) {
    const fcs = sorted.map((m) => m.fc);
    return sorted.slice(0, lowerBound(fcs, f));
  }

  // Modes with f1 <= fc <= f2 (sorted input required)
  function searchBetween(sorted, f1, f2) {
    const fcs = sorted.map((m) => m.fc);
    return sorted.slice(lowerBound(fcs, f1), upperBound(fcs, f2));
  }

  function findMode(sorted, name) {
    const key = (name || "").trim().toUpperCase();
    return sorted.find((m) => m.name === key) || null;
  }

  // ------------------------------------------------------------ explanations
  // Each entry: [topic, plain text (also used in Excel), LaTeX for display, or null]
  function explain(an) {
    const cfg = an.cfg;
    const nref = Math.sqrt(cfg.er * cfg.mur);
    const prefactor = C / (2 * nref) / 1e9;
    const out = [];
    out.push(["Cutoff prefactor",
      `With εr = ${cfg.er} and μr = ${cfg.mur}, the prefactor c / (2√(εr μr)) is ${prefactor.toFixed(4)} GHz·m. ` +
      "Each cutoff equals this value times √((m/a)² + (n/b)²), with a and b in metres.",
      String.raw`f_c = \frac{c}{2\sqrt{\varepsilon_r\mu_r}}\sqrt{\left(\frac{m}{a}\right)^2+\left(\frac{n}{b}\right)^2}`]);
    if (an.dominant) {
      const d = an.dominant;
      let why;
      if (cfg.a > cfg.b) why = "Because a > b, TE10 (cutoff c / 2a) is the lowest, so TE10 is dominant.";
      else if (cfg.a < cfg.b) why = "Because a < b, TE01 (cutoff c / 2b) is the lowest, so TE01 is dominant.";
      else why = "Because a = b, TE10 and TE01 tie for the lowest cutoff.";
      out.push(["Dominant mode", `${d.name} has the lowest cutoff, ${d.fc.toFixed(4)} GHz. ${why}`,
        String.raw`f_c(\mathrm{${d.name}}) = ${d.fc.toFixed(4)}\ \text{GHz}`]);
    }
    out.push(["Propagation test",
      `A mode propagates only when f > fc. At f = ${cfg.f} GHz, ${an.nProp} of ${an.modes.length} modes propagate. ` +
      "The others are evanescent: their fields decay along z instead of carrying power.",
      String.raw`\text{propagates if } f > f_c`]);
    if (an.fastest) {
      const p = an.fastest;
      out.push(["Highest phase velocity",
        `${p.mode.name} has vp = ${(p.vp / 1e8).toFixed(4)} × 10⁸ m/s. vp grows as fc approaches f, ` +
        "so the propagating mode closest to cutoff is fastest in phase.",
        String.raw`v_p = \frac{c}{\sqrt{\varepsilon_r\mu_r}\sqrt{1-(f_c/f)^2}}`]);
    }
    if (an.slowest) {
      const p = an.slowest;
      out.push(["Lowest group velocity",
        `${p.mode.name} has vg = ${(p.vg / 1e8).toFixed(4)} × 10⁸ m/s. vg falls to zero at cutoff, so the ` +
        "propagating mode closest to cutoff carries energy most slowly.",
        String.raw`v_g = \frac{c}{\sqrt{\varepsilon_r\mu_r}}\sqrt{1-(f_c/f)^2}`]);
    }
    out.push(["Velocity check", "vp × vg = c² / (εr μr) for every propagating mode. This identity checks the formulas.",
      String.raw`v_p\,v_g = \frac{c^2}{\varepsilon_r\mu_r}`]);
    if (an.ties.length) {
      const groups = an.ties.map((g) => "{" + g.map((m) => m.name).join(", ") + "}").join("; ");
      out.push(["Tie groups",
        `Cutoffs agree within ${(cfg.tieTol * 100).toFixed(2)} %: ${groups}. TE(m,n) and TM(m,n) always share ` +
        "a cutoff because both use the same formula. Equal a and b also tie TE10 with TE01.", null]);
    } else {
      out.push(["Tie groups", `No cutoffs agree within ${(cfg.tieTol * 100).toFixed(2)} %.`, null]);
    }
    const band = singleModeBand(an);
    if (band) {
      const [low, high] = band;
      out.push(["Single-mode band", high === null
        ? `TE10 is the only mode above ${low.toFixed(4)} GHz within the mode limits.`
        : `Only TE10 propagates from ${low.toFixed(4)} GHz to ${high.toFixed(4)} GHz, the next cutoff.`,
        high === null ? null : String.raw`f_c(\mathrm{TE}_{10}) < f < f_c(\text{next mode})`]);
    }
    out.push(["Sorting", `The ${an.modes.length} modes were sorted by cutoff with a hand-written merge sort, ` +
      "which takes O(n log n) time in the best, average and worst cases.", null]);
    return out;
  }

  // ------------------------------------------------------------ F1 er sweep
  function epsSweep(cfg, ers) {
    return ers.map((er) => {
      const an = analyse({ ...cfg, er });
      return {
        "er": +er.toFixed(3), "Dominant": an.dominant.name,
        "fc dominant (GHz)": +an.dominant.fc.toFixed(4), "Propagating at f": an.nProp,
      };
    });
  }

  // ------------------------------------------------------------ F2 dispersion
  function dispersion(cfg, fl) {
    const out = [];
    for (const md of mergeSort(generateModes(cfg), (m) => m.fc)) {
      const beta = [], vp = [], vg = [];
      for (const f of fl) {
        const p = propagation(md, f, cfg.er, cfg.mur);
        if (p.status === "Propagating") { beta.push(p.beta); vp.push(p.vp); vg.push(p.vg); }
        else { beta.push(NaN); vp.push(NaN); vg.push(NaN); }
      }
      out.push({ name: md.name, fc: md.fc, beta, vp, vg });
    }
    return out;
  }

  // ------------------------------------------------------------ F3 field patterns and 3D geometry
  // Hz for TE (cos cos), Ez for TM (sin sin); transverse E from the gradient of the longitudinal field.
  function fieldPattern(kind, m, n, a, b, nx, ny) {
    const xs = linspace(0, a, nx), ys = linspace(0, b, ny);
    const kx = m * Math.PI / a, ky = n * Math.PI / b;
    const S = [], Ex = [], Ey = [];
    for (let j = 0; j < ny; j++) {
      const rs = [], rx = [], ry = [];
      for (let i = 0; i < nx; i++) {
        const x = xs[i], y = ys[j];
        if (kind === "TE") {
          rs.push(Math.cos(kx * x) * Math.cos(ky * y));
          rx.push(ky * Math.cos(kx * x) * Math.sin(ky * y));
          ry.push(-kx * Math.sin(kx * x) * Math.cos(ky * y));
        } else {
          rs.push(Math.sin(kx * x) * Math.sin(ky * y));
          rx.push(kx * Math.cos(kx * x) * Math.sin(ky * y));
          ry.push(ky * Math.sin(kx * x) * Math.cos(ky * y));
        }
      }
      S.push(rs); Ex.push(rx); Ey.push(ry);
    }
    return { xs, ys, S, Ex, Ey, sName: kind === "TE" ? "Hz" : "Ez" };
  }

  // Points of the 3D arrow grid with normalised base vectors. Length = cycles guide wavelengths.
  function field3d(kind, m, n, a, b, beta, nx = 5, ny = 3, nz = 28, cycles = 2) {
    const pat = fieldPattern(kind, m, n, a, b, nx, ny);
    let peak = 1e-12, sMax = 1e-12;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      peak = Math.max(peak, Math.abs(pat.Ex[j][i]), Math.abs(pat.Ey[j][i]));
      sMax = Math.max(sMax, Math.abs(pat.S[j][i]));
    }
    const lamMM = 2 * Math.PI / beta * 1e3;
    const lzMM = cycles * lamMM;
    const zmm = linspace(0, lzMM, nz);
    const pts = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      pts.push({
        x: pat.xs[i], y: pat.ys[j], z: zmm[k],
        bx: pat.Ex[j][i] / peak,
        by: pat.Ey[j][i] / peak,
        bz: kind === "TM" ? pat.S[j][i] / sMax : 0,
      });
    }
    const amp = { x: 0, y: 0 };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      amp.x = Math.max(amp.x, Math.abs(pat.Ex[j][i]) / peak);
      amp.y = Math.max(amp.y, Math.abs(pat.Ey[j][i]) / peak);
    }
    const dominant = amp.x >= amp.y ? "x" : "y";
    return { pts, zmm, beta, lamMM, lzMM, a, b, dominant, spacing: zmm[1] - zmm[0], kind, nx, ny, nz };
  }

  // Instantaneous field at time t: E = base * cos(omega t - beta z)
  function snapshot(g, omega, t) {
    return g.pts.map((p) => {
      const ph = Math.cos(omega * t - g.beta * p.z * 1e-3);
      return { x: p.x, y: p.y, z: p.z, vx: p.bx * ph, vy: p.by * ph, vz: p.bz * ph,
               sgn: (g.dominant === "x" ? p.bx : p.by) * ph };
    });
  }

  // ------------------------------------------------------------ F5 loss
  function lossTE10(cfg, fl, sigma = SIGMA_CU, tanD = 0) {
    const a = cfg.a * 1e-3, b = cfg.b * 1e-3;
    const fc = cutoffGHz(1, 0, cfg.a, cfg.b, cfg.er, cfg.mur) * 1e9;
    const eta = ETA0 * Math.sqrt(cfg.mur / cfg.er);
    const ac = [], ad = [];
    for (const fG of fl) {
      const f = fG * 1e9;
      if (f <= fc) { ac.push(NaN); ad.push(NaN); continue; }
      const r = Math.sqrt(1 - (fc / f) ** 2);
      const rs = Math.sqrt(Math.PI * f * MU0 / sigma);
      ac.push(rs / (b * eta * r) * (1 + (2 * b / a) * (fc / f) ** 2));
      const k = 2 * Math.PI * f * Math.sqrt(cfg.er * cfg.mur) / C;
      ad.push(k * tanD / (2 * r));
    }
    return { ac, ad };
  }

  // ------------------------------------------------------------ F6 two-port step with load
  // Ideal step between TE10 of guide 1 (Z1) and TE10 of guide 2 (Z2), lossless and real-valued:
  //   S11 = (Z2-Z1)/(Z2+Z1), S22 = -S11, S21 = S12 = 2 sqrt(Z1 Z2)/(Z1+Z2)
  // A load ZL = R + jX at port 2 gives the input reflection Gamma_in seen from port 1.
  function stepDiscontinuity(cfg, a2, b2, fl, zl) {
    const te10 = (a, b) => ({ kind: "TE", m: 1, n: 0, name: "TE10", fc: cutoffGHz(1, 0, a, b, cfg.er, cfg.mur) });
    const g1 = te10(cfg.a, cfg.b), g2 = te10(a2, b2);
    const out = { f: [], s11: [], s12: [], s21: [], s22: [], z1: [], z2: [],
                  vswrStep: [], vswrIn: [], gInRe: [], gInIm: [], gLRe: [], gLIm: [] };
    const ZL = { re: zl.re, im: zl.im };
    const vswr = (g) => (g < 1 ? (1 + g) / (1 - g) : Infinity);
    for (const f of fl) {
      const p1 = propagation(g1, f, cfg.er, cfg.mur);
      const p2 = propagation(g2, f, cfg.er, cfg.mur);
      if (p1.status !== "Propagating" || p2.status !== "Propagating") continue;
      const z1 = p1.zte, z2 = p2.zte;
      const s11 = (z2 - z1) / (z2 + z1);
      const s21 = 2 * Math.sqrt(z1 * z2) / (z1 + z2);
      const s22 = -s11;
      const Z2c = { re: z2, im: 0 };
      const GL = cx.div(cx.sub(ZL, Z2c), cx.add(ZL, Z2c));
      // Gamma_in = S11 + S12 S21 GL / (1 - S22 GL)
      const GIN = cx.add({ re: s11, im: 0 },
        cx.div(cx.mul({ re: s21 * s21, im: 0 }, GL), cx.sub({ re: 1, im: 0 }, cx.mul({ re: s22, im: 0 }, GL))));
      out.f.push(f);
      out.s11.push(s11); out.s12.push(s21); out.s21.push(s21); out.s22.push(s22);
      out.z1.push(z1); out.z2.push(z2);
      out.vswrStep.push(vswr(Math.abs(s11)));
      out.vswrIn.push(vswr(cx.abs(GIN)));
      out.gInRe.push(GIN.re); out.gInIm.push(GIN.im);
      out.gLRe.push(GL.re); out.gLIm.push(GL.im);
    }
    return out;
  }

  return {
    C, ETA0, SIGMA_CU, STANDARD, FORMULAS, cx,
    linspace, cutoffGHz, generateModes, mergeSort, analyse, propagation, singleModeBand,
    freqRange, rangeAnalysis, searchBelow, searchBetween, findMode, parseMode, lookupMode, modesUpTo,
    explain, epsSweep, dispersion, fieldPattern, field3d, snapshot,
    lossTE10, stepDiscontinuity,
  };
})();
