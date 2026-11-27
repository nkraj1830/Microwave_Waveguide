# Rectangular Waveguide Analyser: Website

A static website (HTML, CSS and JavaScript). It runs entirely in the visitor's browser, so it needs no
server and can be hosted for free.

## Folder structure

```
waveguide-website/
├── index.html    page layout: header, hero, analyser, method, downloads, about, footer
├── style.css     formal navy and white theme, responsive layout, formula styling
├── engine.js     calculations (port of engine.py): modes, cutoff, merge sort, propagation,
│                 fields, loss, two-port S-parameters, mode search, explanations
├── charts.js     interactive Plotly charts: cutoff, 2D and 3D field, dispersion, S-parameters, Smith chart
└── app.js        input form, validation, save/load, tabs, search, extras, Excel and CSV export
```

## Run it on your computer

Browsers block some features when a page is opened straight from disk, so run a tiny local server:

```bash
cd waveguide-website
python3 -m http.server 8000
```

Open http://localhost:8000 in your browser. Stop the server with `Ctrl + C`.

An internet connection is needed the first time, because Plotly, ExcelJS and KaTeX (formula typesetting) load from a CDN.

## Put it online for free

### Option A: GitHub Pages (recommended)

1. Create a free account at github.com and a new repository, for example `waveguide-analyser`.
2. Upload the contents of `waveguide-website` (`index.html`, `style.css`, `engine.js`, `charts.js` and `app.js`) to the repository.
3. Go to **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. After about a minute the site is live at `https://<your-username>.github.io/waveguide-analyser/`.

### Option B: Netlify Drop (fastest)

1. Go to app.netlify.com/drop.
2. Drag the whole `waveguide-website` folder onto the page.
3. Netlify gives you a public link immediately. You can rename it in the site settings.

## Using the site

1. **Analyser** section: choose a waveguide (or Custom), the medium, the frequency or range, and the mode limits.
2. Tick any extras you need (F1 to F6). Each one shows its own settings.
3. Press **Run analysis**. Results appear in tabs: Modes, Cutoff ranking, Propagation, Search, Field and 3D, Frequency range, Extras, Explanations.
4. **Search**: "Modes with cutoff below f" and "in [f1, f2]" search every mode in that range. The mode limits do not restrict these searches. A name search (for example TE40) works for any valid mode.
5. **Field and 3D**: choose *contour and wave*, *contour only* or *wave only*, then press **Play**. Drag the 3D view to rotate it, and use the slider to step through the phase.
6. **Downloads** section: Excel report (formatted, with plots embedded), CSV, and settings file.
7. Each chart has a camera icon in its top-right corner to save it as a PNG.

## Extras

| Code | Extra | What it gives |
|---|---|---|
| F1 | Permittivity sweep | Dominant cutoff against εr |
| F2 | Dispersion | β, vp and vg against frequency for all modes |
| F3 | Field and 3D | 2D field pattern and animated 3D view for one mode |
| F4 | Second guide | Cutoff ladder and dominant mode of two guides |
| F5 | Loss | TE10 conductor and dielectric attenuation |
| F6 | Two-port S-parameters | S11, S12, S21, S22, VSWR at the junction and at the input, Smith chart |

With a single frequency, F5 and F6 are swept from just above the dominant cutoff up to 1.5 f, so the charts show a curve rather than one point.

## Notes for the report

- The 3D field is a teaching visualisation: transverse mode pattern × cos(ωt − βz), with contour planes on cross-sections. It is not a full electromagnetic solver such as CST.
- The two-port step (F6) uses a simplified series-junction model on TE10 wave impedances. The S-parameters are lossless and real-valued (no junction phase). The input reflection with the load uses Γ_in = S11 + S12·S21·Γ_L / (1 − S22·Γ_L), which agrees with the direct formula (ZL − Z1)/(ZL + Z1).
- Settings are stored in the browser (**Save** / **Load**), or as a file (**Download** / **Upload**). Older settings files are converted to the current extras numbering.

## Author

Developed by **Nilesh Kumar**, B.Tech (ECE), IIIT Kota. © 2026.
