# 📡 Rectangular Waveguide Analyser

<p align="center">
  <b>An Interactive Web-Based Tool for Analysing Rectangular Waveguide Propagation Characteristics</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Project-Microwave%20Engineering-142D4E?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Technology-HTML%20%7C%20CSS%20%7C%20JavaScript-orange?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Type-Static%20Web%20Application-198754?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Status-Completed-success?style=for-the-badge" />
</p>

---

## 📖 About The Project

**Rectangular Waveguide Analyser** is an interactive, browser-based web application developed as part of our **Microwave Engineering Laboratory** project.

The application analyses the propagation characteristics of rectangular waveguides by accepting user-defined waveguide dimensions, operating frequency, medium properties, and mode-index limits.

It generates valid Transverse Electric (TE) and Transverse Magnetic (TM) modes, calculates their cutoff frequencies and propagation parameters, and presents the results through interactive tables, graphs, simulations, and downloadable reports.

The project combines fundamental microwave engineering concepts with **Data Structures and Algorithms (DSA)** to provide an organized and interactive way of understanding waveguide behaviour.

The application is built entirely using HTML, CSS, and JavaScript. It runs directly in the browser without requiring any backend server or database.

## 🎯 Problem Statement

Develop a program to analyse the propagation characteristics of a rectangular waveguide using appropriate data structures and algorithms.

The application accepts the broad dimension (a), narrow dimension (b), operating frequency, and maximum mode indices as inputs. It generates valid TE and TM modes, calculates their cutoff frequencies and propagation characteristics, identifies the dominant mode, and performs sorting and searching operations on the generated mode data.

The application also provides a graphical representation of waveguide behaviour and presents the results in an organized and user-friendly format.

## ✨ Key Features

### 1. Waveguide Geometry & Mode Generation
- Accepts custom waveguide dimensions (a and b).
- Supports predefined waveguide configurations.
- Generates valid TE and TM modes within user-defined mode-index limits.
- Avoids duplicate mode entries.
- Supports different propagation media.

### 2. Cutoff Frequency Analysis
- Calculates cutoff frequencies for generated modes.
- Identifies the dominant mode.
- Displays the first five modes in ascending order of cutoff frequency.
- Identifies modes with identical or nearly identical cutoff frequencies.
- Provides a complete cutoff-frequency ranking.

### 3. Propagation Characteristics

For every generated mode, the application calculates:

- Phase Constant (β)
- Phase Velocity (Vp)
- Group Velocity (Vg)
- TE Wave Impedance
- TM Wave Impedance
- Propagation or Evanescent status

It also identifies:
- Total number of propagating modes.
- Mode with the highest phase velocity.
- Mode with the lowest group velocity among propagating modes.

### 4. Searching & Filtering

The application provides multiple search facilities:

- **Mode Search:** Search for a particular mode, such as TE10 or TM11.
- **Cutoff Search:** Find all modes having cutoff frequency below a specified frequency.
- **Range Search:** Find modes whose cutoff frequencies lie within a specified frequency range.

Search operations work across all valid modes, independently of the mode limits used for the main analysis.

### 5. Interactive Visualisation

The application provides interactive Plotly-based graphs and simulations:

- Cutoff Frequency Graph
- 2D Electric/Magnetic Field Patterns
- Animated 3D Field Visualisation
- Dispersion Characteristics
- S-Parameter Graphs
- Smith Chart

Users can rotate 3D visualisations, change the phase using a slider, and play animated field simulations.

## 🧪 Advanced Analysis (F1–F6)

The application includes six additional analysis modules:

| Module | Feature | Description |
|:---:|---|---|
| F1 | Permittivity Sweep | Analyses dominant cutoff frequency against relative permittivity (εr). |
| F2 | Dispersion Analysis | Plots β, phase velocity and group velocity against frequency for different modes. |
| F3 | Field & 3D Simulation | Displays 2D field patterns and animated 3D waveguide fields. |
| F4 | Second Waveguide | Compares cutoff frequencies and dominant modes of two waveguides. |
| F5 | Loss Analysis | Calculates TE10 conductor and dielectric attenuation. |
| F6 | Two-Port S-Parameters | Analyses S11, S12, S21, S22, VSWR and Smith Chart at a waveguide junction. |

**Note:** When a single operating frequency is provided, F5 and F6 automatically perform a frequency sweep from just above the dominant cutoff frequency up to 1.5 times the operating frequency.

## 🔄 Overall Program Flowchart

The flowchart below shows how the sections of the program (A to E) connect, from input validation to the final output and export.

```mermaid
flowchart TD
    S([Start]) --> I[/"Input a, b, f, m_max, n_max"/]
    I --> V{Inputs valid?}
    V -- No --> E[/"Show error, re-enter"/]
    E --> I
    V -- Yes --> A[["Section A: Generate TE and TM modes<br/>(duplicate guard using a set)"]]
    A --> B[["Section B: Cutoff frequency, merge sort,<br/>dominant mode, first five modes, tie check"]]
    B --> C[["Section C: Propagation analysis at f<br/>(status, β, Vp, Vg, Z_TE, Z_TM)"]]
    C --> R[/"Display results"/]
    R --> D[["Section D: Search and filter<br/>(repeat until user exits)"]]
    D --> O[["Section E: Output and export<br/>(Excel, CSV, JSON, PNG)"]]
    O --> X([End])
```

**Section summary**

| Section | Purpose | Key technique |
|:---:|---|---|
| A | Generate all valid TE and TM modes within the index limits | Nested loops, record per mode, set for duplicate rejection |
| B | Compute cutoff frequencies and rank modes | Merge sort by cutoff, first record is the dominant mode, adjacent-gap tie check |
| C | Propagation status and parameters at the operating frequency | Propagating if $f > f_c$, otherwise Evanescent; highest $V_p$ and lowest $V_g$ among propagating modes |
| D | Search and filter | Dictionary lookup by mode name, binary search on the sorted cutoff list |
| E | Present and export results | Mode list, sorted cutoff table, dominant and first five modes, tie flags, status, parameters |

### Mode Count Check

For index limits $m_{max}$ and $n_{max}$, the generator output is verified against:

```math
N_{TE} = (m_{max}+1)(n_{max}+1) - 1, \qquad N_{TM} = m_{max}\,n_{max}, \qquad N = N_{TE} + N_{TM} = 2\,m_{max}\,n_{max} + m_{max} + n_{max}
```

Validity rules: $\mathrm{TE}_{mn}$ requires $m,n \ge 0$ with $(m,n) \ne (0,0)$; $\mathrm{TM}_{mn}$ requires $m,n \ge 1$.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure and layout |
| CSS3 | Styling, responsive design and visual presentation |
| JavaScript | Calculations, algorithms and application logic |
| Plotly.js | Interactive 2D and 3D graphs |
| SheetJS | Excel report generation |
| CSV | Data export and analysis |

## 🧠 Data Structures & Algorithms Used

An important objective of this project is to apply data structures and algorithms to solve a real engineering problem.

### Data Structures

- **Arrays:** Store generated TE and TM mode records.
- **Objects:** Maintain individual mode properties such as mode type, indices, cutoff frequency and propagation parameters.
- **Lists:** Organise and process mode information.
- **Structured Records:** Store calculated propagation characteristics for each mode.

### Algorithms

| Algorithm | Application |
|---|---|
| Mode Generation | Generates valid TE and TM modes. |
| Merge Sort | Sorts modes according to cutoff frequency. |
| Dictionary Lookup | Finds a particular mode (for example TE10 or TM11) by name. |
| Binary Search | Finds modes below a given frequency and modes within a cutoff range on the sorted list. |
| Duplicate Detection | Uses a set of (type, m, n) keys to reject repeated mode entries. |
| Frequency Filtering | Finds modes within specified cutoff-frequency conditions. |
| Mathematical Computation | Calculates cutoff and propagation parameters. |

### Sorting Complexity

The application uses **Merge Sort** to arrange modes in ascending order of cutoff frequency.

- Best Case: O(n log n)
- Average Case: O(n log n)
- Worst Case: O(n log n)
- Auxiliary Space: O(n)

Merge Sort is suitable because it provides consistent O(n log n) performance, even for larger mode datasets.

## 📐 Important Mathematical Concepts & Propagation Characteristics

This section presents the core electromagnetic propagation equations for rectangular waveguides, their physical meanings, SI units, worked calculations, and governing conditions.

---

### 1. Cutoff Frequency ($f_c$)

The cutoff frequency $f_c$ is the minimum operating frequency below which electromagnetic waves cannot propagate along the waveguide and instead decay exponentially.

**General Medium:**
```math
f_c(m,n) = \frac{1}{2\sqrt{\mu\varepsilon}} \sqrt{\left(\frac{m}{a}\right)^2 + \left(\frac{n}{b}\right)^2} = \frac{c}{2\sqrt{\varepsilon_r\mu_r}}\sqrt{\left(\frac{m}{a}\right)^2 + \left(\frac{n}{b}\right)^2}
```

**For an Air-Filled Waveguide ($\varepsilon_r = 1, \mu_r = 1$):**
```math
f_c(m,n) = \frac{c}{2} \sqrt{\left(\frac{m}{a}\right)^2 + \left(\frac{n}{b}\right)^2}
```

**Meaning of Variables & SI Units:**
- $f_c(m,n)$: Cutoff frequency for mode $(m,n)$ ($\mathrm{Hz}$ or $\mathrm{GHz}$)
- $m, n$: Mode indices denoting the number of half-wavelength field variations along broad dimension $a$ and narrow dimension $b$ [dimensionless integers]
- $a$: Broad internal dimension of the waveguide ($\mathrm{m}$)
- $b$: Narrow internal dimension of the waveguide ($\mathrm{m}$)
- $\mu$: Permeability of the dielectric filling medium ($\mu = \mu_0 \mu_r$) ($\mathrm{H/m}$)
- $\varepsilon$: Permittivity of the dielectric filling medium ($\varepsilon = \varepsilon_0 \varepsilon_r$) ($\mathrm{F/m}$)
- $c$: Speed of light in vacuum ($\approx 3 \times 10^8\,\mathrm{m/s}$) ($\mathrm{m/s}$)

**Explanation:**
A hollow conducting pipe acts as a high-pass filter. For a standard rectangular waveguide with $a > b$, the $\mathrm{TE}_{10}$ mode has $m=1, n=0$, producing the lowest cutoff frequency $f_c = c / (2a)$. This mode is termed the **dominant mode** and offers the widest single-mode bandwidth.

**Example Calculation (WR-90 standard waveguide in air):**
- Given: $a = 22.86\,\mathrm{mm} = 0.02286\,\mathrm{m}$, $b = 10.16\,\mathrm{mm} = 0.01016\,\mathrm{m}$, $c = 3 \times 10^8\,\mathrm{m/s}$, mode $\mathrm{TE}_{10}$ ($m=1, n=0$):
```math
f_c(1,0) = \frac{3 \times 10^8}{2} \sqrt{\left(\frac{1}{0.02286}\right)^2 + 0} = \frac{3 \times 10^8}{2 \times 0.02286} \approx 6.562 \times 10^9\,\mathrm{Hz} = 6.562\,\mathrm{GHz}
```

---

### 2. Phase Constant ($\beta$)

The phase constant $\beta$ quantifies the rate of phase shift per unit length along the longitudinal axis of propagation ($z$).

```math
\beta = \frac{2\pi f}{v} \sqrt{1 - \left(\frac{f_c}{f}\right)^2} = \frac{\omega}{v} \sqrt{1 - \left(\frac{f_c}{f}\right)^2}
```

**Unit:** $\mathrm{rad/m}$

**Meaning of Variables & SI Units:**
- $\beta$: Phase constant ($\mathrm{rad/m}$)
- $f$: Operating frequency ($\mathrm{Hz}$)
- $f_c$: Cutoff frequency of the operating mode ($\mathrm{Hz}$)
- $v$: Unbounded wave velocity in the filling medium ($v = 1/\sqrt{\mu\varepsilon} = c/\sqrt{\varepsilon_r\mu_r}$) ($\mathrm{m/s}$)
- $\omega$: Angular frequency ($\omega = 2\pi f$) ($\mathrm{rad/s}$)

**Explanation:**
When the operating frequency is above cutoff ($f > f_c$), the term under the square root is positive, yielding a real phase constant $\beta > 0$ that allows unattenuated guided wave propagation. When $f < f_c$, the square root becomes imaginary, indicating spatial attenuation without active real power flow.

**Example Calculation (WR-90 at $f = 10\,\mathrm{GHz}$ in air):**
- Given: $f = 10\,\mathrm{GHz}$, $f_c = 6.562\,\mathrm{GHz}$, $v = c = 3 \times 10^8\,\mathrm{m/s}$:
```math
\sqrt{1 - \left(\frac{6.562}{10}\right)^2} = \sqrt{1 - 0.4306} = \sqrt{0.5694} \approx 0.7546
```
```math
\beta = \frac{2\pi \times 10 \times 10^9}{3 \times 10^8} \times 0.7546 = 209.44 \times 0.7546 \approx 158.04\,\mathrm{rad/m}
```

---

### 3. Phase Velocity ($V_p$)

Phase velocity is the velocity with which surfaces of constant phase (wavefronts) advance through the waveguide.

```math
V_p = \frac{\omega}{\beta}
```

**Equivalent Formula:**
```math
V_p = \frac{v}{\sqrt{1 - \left(\frac{f_c}{f}\right)^2}}
```

**Unit:** $\mathrm{m/s}$

**Meaning of Variables & SI Units:**
- $V_p$: Phase velocity in the waveguide ($\mathrm{m/s}$)
- $\omega$: Angular frequency ($2\pi f$) ($\mathrm{rad/s}$)
- $\beta$: Phase constant ($\mathrm{rad/m}$)
- $v$: Unbounded medium wave velocity ($c/\sqrt{\varepsilon_r\mu_r}$) ($\mathrm{m/s}$)

**Explanation:**
Because the guided wave is formed by the oblique reflection and interference of plane waves bouncing between the top, bottom, and side walls, the apparent intersection point of wavefronts travels faster than the speed of light in the dielectric ($V_p > v$). This does not violate special relativity because pure phase carries no energy or information.

**Example Calculation (WR-90 at $f = 10\,\mathrm{GHz}$ in air):**
- Using $v = c = 3 \times 10^8\,\mathrm{m/s}$ and $\sqrt{1 - (f_c/f)^2} \approx 0.7546$:
```math
V_p = \frac{3 \times 10^8}{0.7546} \approx 3.976 \times 10^8\,\mathrm{m/s} \quad (> c)
```
- Consistency check using $V_p = \omega / \beta$:
```math
V_p = \frac{2\pi \times 10^{10}}{158.04} \approx 3.976 \times 10^8\,\mathrm{m/s}
```

---

### 4. Group Velocity ($V_g$)

Group velocity is the speed at which the envelope of a modulated signal, packet, or electromagnetic energy propagates down the waveguide.

```math
V_g = v\sqrt{1 - \left(\frac{f_c}{f}\right)^2}
```

**Unit:** $\mathrm{m/s}$

**Meaning of Variables & SI Units:**
- $V_g$: Group velocity ($\mathrm{m/s}$)
- $v$: Unbounded medium wave velocity ($\mathrm{m/s}$)
- $f, f_c$: Operating and cutoff frequencies ($\mathrm{Hz}$)

**Explanation:**
The physical energy of the wave bounces across the guide at an angle, so its forward projection along the longitudinal axis is slower than in unbounded space ($V_g < v$). As the operating frequency approaches cutoff ($f \to f_c$), the energy bounces purely across the cross section with no forward advance, and $V_g \to 0$.

**Example Calculation (WR-90 at $f = 10\,\mathrm{GHz}$ in air):**
- With $v = c = 3 \times 10^8\,\mathrm{m/s}$ and $\sqrt{1 - (f_c/f)^2} \approx 0.7546$:
```math
V_g = 3 \times 10^8 \times 0.7546 \approx 2.264 \times 10^8\,\mathrm{m/s} \quad (< c)
```
- Velocity Product Verification:
```math
V_p \times V_g = (3.976 \times 10^8) \times (2.264 \times 10^8) \approx 9.00 \times 10^{16}\,\mathrm{m}^2/\mathrm{s}^2 = c^2
```

---

### 5. TE Wave Impedance ($Z_{TE}$)

Wave impedance for Transverse Electric ($\mathrm{TE}$) modes is the ratio of the transverse electric field component to the transverse magnetic field component.

```math
Z_{TE} = \frac{\omega\mu}{\beta}
```

**Equivalent Formula:**
```math
Z_{TE} = \frac{\eta}{\sqrt{1 - \left(\frac{f_c}{f}\right)^2}}
```

**Unit:** $\Omega$

**Meaning of Variables & SI Units:**
- $Z_{TE}$: TE mode wave impedance ($\Omega$)
- $\eta$: Medium intrinsic impedance ($\eta = \sqrt{\mu/\varepsilon}$; for air $\eta \approx 377\,\Omega$) ($\Omega$)
- $\mu$: Medium permeability ($\mathrm{H/m}$)
- $\beta$: Phase constant ($\mathrm{rad/m}$)
- $\omega$: Angular frequency ($\mathrm{rad/s}$)

**Explanation:**
In $\mathrm{TE}$ modes, the electric field is purely transverse ($E_z = 0$) while a longitudinal magnetic field ($H_z \neq 0$) exists. The presence of $H_z$ diminishes the transverse magnetic field, causing $Z_{TE} = E_t / H_t$ to always exceed the intrinsic medium impedance ($Z_{TE} > \eta$). As the frequency drops toward cutoff, $Z_{TE}$ diverges to infinity ($Z_{TE} \to \infty$).

**Example Calculation (WR-90 at $f = 10\,\mathrm{GHz}$ in air):**
- For air with $\eta \approx 377\,\Omega$ and $\sqrt{1 - (f_c/f)^2} \approx 0.7546$:
```math
Z_{TE} = \frac{377}{0.7546} \approx 499.6\,\Omega \quad (> 377\,\Omega)
```
- Consistency check using $\omega\mu_0 / \beta$:
```math
Z_{TE} = \frac{2\pi \times 10^{10} \times (4\pi \times 10^{-7})}{158.04} = \frac{78956.8}{158.04} \approx 499.6\,\Omega
```

---

### 6. TM Wave Impedance ($Z_{TM}$)

Wave impedance for Transverse Magnetic ($\mathrm{TM}$) modes is the ratio of the transverse electric field component to the transverse magnetic field component.

```math
Z_{TM} = \frac{\beta}{\omega\varepsilon}
```

**Equivalent Formula:**
```math
Z_{TM} = \eta\sqrt{1 - \left(\frac{f_c}{f}\right)^2}
```

**Unit:** $\Omega$

**Meaning of Variables & SI Units:**
- $Z_{TM}$: TM mode wave impedance ($\Omega$)
- $\eta$: Medium intrinsic impedance ($\sqrt{\mu/\varepsilon}$) ($\Omega$)
- $\varepsilon$: Medium permittivity ($\mathrm{F/m}$)
- $\beta$: Phase constant ($\mathrm{rad/m}$)
- $\omega$: Angular frequency ($\mathrm{rad/s}$)

**Explanation:**
In $\mathrm{TM}$ modes, the magnetic field is purely transverse ($H_z = 0$) while a longitudinal electric field ($E_z \neq 0$) exists. The longitudinal electric field reduces the transverse electric field relative to the magnetic field, resulting in $Z_{TM} < \eta$. As frequency approaches cutoff, $Z_{TM}$ drops to zero ($Z_{TM} \to 0$).

**Example Calculation (WR-90 at $f = 10\,\mathrm{GHz}$ in air):**
- For a propagating mode with $\sqrt{1 - (f_c/f)^2} \approx 0.7546$:
```math
Z_{TM} = 377 \times 0.7546 \approx 284.5\,\Omega \quad (< 377\,\Omega)
```
- Dual Impedance Product Check:
```math
Z_{TE} \times Z_{TM} = 499.6 \times 284.5 \approx 142136 \approx 377^2 = \eta^2
```

---

### ⚙️ Important Physical Conditions

Propagation behavior in a waveguide depends strictly on the relationship between operating frequency $f$ and mode cutoff frequency $f_c$:

| Condition | Operating Status | Physical Behavior | Mathematical Handling |
|:---:|:---:|---|---|
| $f > f_c$ | **Propagating** | Wave propagates unattenuated along $z$; real active time-averaged power is transported. | $\beta > 0$ is real; real $V_p > v$, $V_g < v$, real $Z_{TE} > \eta$, and real $Z_{TM} < \eta$ are computed and displayed. |
| $f = f_c$ | **At Cutoff** | Standing wave across the guide cross-section; no longitudinal energy transport ($V_g = 0$, $\beta = 0$). | Division by zero is protected: $V_p \to \infty$, $Z_{TE} \to \infty$, and $Z_{TM} = 0$. |
| $f < f_c$ | **Evanescent** | Fields decay exponentially along $z$ ($\sim e^{-\alpha z}$); no active power transmission. | $\beta$ is purely imaginary. Invalid real propagation numbers are suppressed and displayed cleanly as `–`. |

---

### 🔍 Mathematical Verification & Identities

The application validates every calculated parameter against foundational electromagnetic identities:

1. **Phase Velocity Definition:**
```math
V_p = \frac{\omega}{\beta}
```
2. **Velocity Product Identity:**
```math
V_p \times V_g = v^2 = \frac{c^2}{\varepsilon_r \mu_r}
```
   *(For an air-filled waveguide: $V_p \times V_g = c^2$)*
3. **TE Impedance Definition:**
```math
Z_{TE} = \frac{\omega\mu}{\beta}
```
4. **TM Impedance Definition:**
```math
Z_{TM} = \frac{\beta}{\omega\varepsilon}
```
5. **Dual Wave Impedance Geometric Mean:**
```math
Z_{TE} \times Z_{TM} = \eta^2 = \frac{\mu}{\varepsilon}
```

## 📂 Project Structure

```text
waveguide-website/
│
├── index.html       # Main website layout
│
├── style.css        # Styling and responsive design
│
├── engine.js        # Core calculations and algorithms
│
├── charts.js        # Interactive Plotly visualisations
│
├── app.js           # Application logic and user interactions
│
└── README.md        # Project documentation
```

### File Responsibilities

| File | Description |
|---|---|
| `index.html` | Contains the header, hero section, analyser, methodology, downloads, about section and footer. |
| `style.css` | Implements the navy-and-white theme, responsive layout and mathematical formula styling. |
| `engine.js` | Performs mode generation, cutoff calculations, sorting, propagation analysis, field calculations, loss analysis and S-parameter calculations. |
| `charts.js` | Creates interactive cutoff, field, dispersion, S-parameter and Smith Chart visualisations. |
| `app.js` | Handles input validation, analysis execution, tabs, searching, settings, and Excel/CSV exports. |

## 🚀 Getting Started

### Prerequisites

No special software installation is required.

You only need:
- A modern web browser (Google Chrome, Firefox, Edge, etc.).
- The project source files.

### Installation

**Step 1: Clone the Repository**

```bash
git clone https://github.com/your-username/waveguide-website.git
```

**Step 2: Navigate to the Project Directory**

```bash
cd waveguide-website
```

**Step 3: Run the Application**

Open `index.html` directly in your web browser.

Alternatively, open the project folder in VS Code and use the Live Server extension.

That's it! The application is ready to use.

## 📊 How to Use the Application

1. Open the website in your browser.
2. Navigate to the **Analyser** section.
3. Select a predefined waveguide or choose Custom.
4. Enter the waveguide dimensions (a and b), medium properties and operating frequency.
5. Specify the maximum mode indices (m_max and n_max).
6. Select the additional analysis modules (F1–F6) if required.
7. Click **Run Analysis**.
8. Explore the generated results through different tabs:
   - Modes
   - Cutoff Ranking
   - Propagation
   - Search
   - Field and 3D
   - Frequency Range
   - Extras
   - Explanations
9. Use the interactive charts to understand waveguide behaviour.
10. Export the analysis results in Excel or CSV format.

### Additional Options

- Save and load analysis settings.
- Search for specific modes.
- Play and control 3D field simulations.
- Download individual charts as PNG images.
- Generate formatted Excel reports with embedded plots.

## 📥 Output & Reports

The application supports multiple export options:

- **Excel Report:** Formatted analysis report with tables and embedded plots.
- **CSV Export:** Structured numerical data for further analysis.
- **Settings File:** Save and reload user-defined analysis configurations.
- **PNG Export:** Download individual interactive charts as images.

## 🎓 Learning Outcomes

Through this project, we gained practical understanding of:

1. Rectangular waveguide geometry and electromagnetic propagation.
2. TE and TM mode generation and classification.
3. Cutoff frequency calculation and dominant mode identification.
4. Phase constant, phase velocity and group velocity.
5. Wave impedance and propagation conditions.
6. Application of arrays and structured objects to engineering datasets.
7. Implementation of sorting and searching algorithms.
8. Interactive data visualisation using JavaScript and Plotly.
9. Development of a complete client-side web application.

## 👨‍💻 Developed By

**Team Members**

| S. No. | Name |
|:---:|---|
| 1 | **NILESH KUMAR** |
| 2 | **AMAN SINGH** |
| 3 | **NAIN SINGH RATHORE** |
| 4 | **SANJAY DARSHAN** |
| 5 | **GARVIT SUMAN** |

**Course:** Microwave Engineering Laboratory

**Project:** Rectangular Waveguide Analyser

## 🙏 Acknowledgement

We would like to express our sincere gratitude to our faculty members and department for providing us with the opportunity to work on this project as part of our Microwave Engineering Laboratory.

This project helped us connect theoretical concepts of electromagnetic wave propagation with practical implementation using programming, data structures, algorithms and interactive visualisation.

---

<p align="center">
  <b>📡 Rectangular Waveguide Analyser</b>
  <br/>
  <i>Bridging Microwave Engineering with Data Structures, Algorithms and Web Technology.</i>
  <br/><br/>
  ⭐ If you find this project interesting, consider giving it a star!
</p>
