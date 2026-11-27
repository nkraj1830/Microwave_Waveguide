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
| Binary/Linear Search (where implemented) | Searches and filters mode information. |
| Duplicate Detection | Prevents repeated mode entries. |
| Frequency Filtering | Finds modes within specified cutoff-frequency conditions. |
| Mathematical Computation | Calculates cutoff and propagation parameters. |

### Sorting Complexity

The application uses **Merge Sort** to arrange modes in ascending order of cutoff frequency.

- Best Case: O(n log n)
- Average Case: O(n log n)
- Worst Case: O(n log n)
- Auxiliary Space: O(n)

Merge Sort is suitable because it provides consistent O(n log n) performance, even for larger mode datasets.

## 📐 Important Mathematical Concepts

### Cutoff Frequency

For a rectangular waveguide:

\[
f_{c(mn)}=\frac{1}{2\sqrt{\mu\epsilon}}
\sqrt{\left(\frac{m}{a}\right)^2+
\left(\frac{n}{b}\right)^2}
\]

Where:
- a = Broad dimension of the waveguide
- b = Narrow dimension of the waveguide
- m, n = Mode indices
- μ = Permeability of the medium
- ε = Permittivity of the medium

### Phase Constant

\[
\beta = \frac{2\pi f}{v}
\sqrt{1-\left(\frac{f_c}{f}\right)^2}
\]

Where v is the wave velocity in the medium.

### Phase Velocity

\[
V_p=\frac{\omega}{\beta}
\]

### Group Velocity

\[
V_g=v\sqrt{1-\left(\frac{f_c}{f}\right)^2}
\]

### TE and TM Wave Impedance

\[
Z_{TE}=\frac{\omega\mu}{\beta}
\]

\[
Z_{TM}=\frac{\beta}{\omega\epsilon}
\]

**Propagation condition:**
- If f > fc: Mode propagates.
- If f = fc: Mode is at cutoff.
- If f < fc: Mode is evanescent.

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
