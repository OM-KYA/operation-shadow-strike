# OPERATION SHADOW STRIKE — High-FPS 3D Tactical FPS

[![Live Cloud Run Demo](https://img.shields.io/badge/Google%20Cloud%20Run-Live%20Demo-brightgreen?logo=googlecloud)](https://operation-shadow-strike-tyuplm7taq-uc.a.run.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Kaggle Hackathon](https://img.shields.io/badge/Kaggle-Gemini%204%20Sprints%20Pune-blue)](https://www.kaggle.com/competitions/gemini-4-sprints-pune-edition)

A browser-based high-performance 3D military tactical shooter engineered with **Three.js (WebGL)**, **React**, **TypeScript**, and **Vite**, deployed on **Google Cloud Run**.

Featuring procedural normal-mapped PBR materials, articulated Task Force 141 and Shadow Company operator rigs, spring-damper weapon kinematics, zero-allocation particle and bullet pools, procedural Web Audio synthesis, and dynamic AI combat squads.

---

## 🎮 Play Live
- **Primary Cloud Run URL:** [https://operation-shadow-strike-tyuplm7taq-uc.a.run.app](https://operation-shadow-strike-tyuplm7taq-uc.a.run.app)
- **Kaggle Writeup:** [Operation Shadow Strike — High-FPS 3D Tactical FPS](https://www.kaggle.com/competitions/gemini-4-sprints-pune-edition/writeups/operation-shadow-strike-high-fps-3d-tactical-fps)

---

## ⚡ Key Realism & Performance Features

### 1. Realistic Operator Models & Movement
- **1st-Person Full-Body Awareness:** Look down in first-person view to see your plate carrier, combat belt, Crye trousers, knee pads, drop-leg holster, and boots dynamically stepping, crouching, or sliding.
- **1st / 3rd-Person Tactical Perspective (`V`):** Seamless real-time toggle between first-person viewmodels and over-the-shoulder third-person camera.
- **Articulated Special Forces Rig:** Ops-Core FAST helmets, panoramic GPNVG-18 quad-tube night vision, Peltor ComTac headsets with boom mics, ballistic eyewear, and JPC 2.0 modular plate carriers with shared GPU geometry instancing.
- **Call-of-Duty Movement Suite:**
  - **Tactical Sprint (`Shift`):** High-port rifle burst acceleration with dynamic camera FOV expansion.
  - **Combat Slide (`Shift + C` / `Ctrl`):** Momentum-conserving Dutch-cant powerslide.
  - **Recoil & Sway Physics:** Second-order damped spring recoil simulation, strafe banking, breathing sway, and wall-proximity weapon tucking.

### 2. Weapons & Ballistics
- `[1]` **M4A1 SOPMOD Block II** (5.56×45mm NATO): Full-auto, windowed brass PMAG, PEQ-15 tactical green laser, EOTech EXPS3 holographic sight, SOCOM fast-attach suppressor, and multi-stage left-hand reload.
- `[2]` **MSR-50 .338 Lapua** (Bolt-Action Precision Rifle): Articulated 4-stage bolt lift/pull/eject/lock cycle, illuminated mil-dot sniper reticle with live rangefinder, and `Shift` Hold-Breath steady aim.
- `[3]` **SIG P226 Mk25** (9×19mm Sidearm): Nitron serrated slide, glowing 3-dot tritium night sights, SureFire X300U underbarrel weapon light.

### 3. High-FPS Engine Architecture
- **Zero-Allocation Memory Pooling:** Pre-allocated pools for 3D bullet tracers, impact sparks, volumetric smoke puffs, fireball explosions, brass shell casings, and bullet hole decals to eliminate garbage collection micro-stutters.
- **Procedural PBR & Normal Texturing:** Real-time Sobel normal filter generation for cordura fabric, anodized weapon metal, carbon fiber weave, and concrete terrain without multi-megabyte texture download latency.
- **Procedural Web Audio Engine:** Zero-asset procedural synthesis for supersonic ballistic cracks, sub-bass gunshot thuds, shell casing drops, bolt clicks, magazine reloads, and distant mortar fire.
- **Performance Telemetry:** Integrated real-time FPS and frame-time (`ms`) telemetry display, offscreen-cached radar minimap, and graphics presets (**High FPS / Balanced / Ultra**).

---

## 🛠️ Controls

| Action | Key / Input |
|---|---|
| **Move** | `W`, `A`, `S`, `D` |
| **Aim / Look** | `Mouse` (Pointer Lock) |
| **Fire** | `Left Mouse Button` |
| **Aim Down Sights (ADS)** | `Right Mouse Button` |
| **Tactical Sprint** | `Left Shift` (Hold while moving forward) |
| **Combat Slide / Crouch** | `C` or `Left Ctrl` (Slide when sprinting) |
| **Jump** | `Space` |
| **Switch Weapon** | `1` (M4A1), `2` (MSR-50 Sniper), `3` (SIG P226) or `Scroll Wheel` |
| **Reload** | `R` |
| **Toggle 1P / 3P View** | `V` |
| **Hold Breath (Sniper ADS)** | `Left Shift` |
| **Pause / Settings** | `Escape` / `P` |

---

## 🏗️ Tech Stack

- **Graphics & Engine:** Three.js (WebGL), Custom Spring-Damper Kinematics, Sobel Normal Generators
- **Frontend & UI:** React 18, TypeScript, Tailwind CSS, Lucide Icons, Vite
- **Audio:** Web Audio API Procedural Synthesizer
- **Cloud & Deployment:** Google Cloud Run, Cloud Build, Google Artifact Registry, Docker, Node.js / Express
- **AI Acceleration:** Developed with Google Antigravity & Gemini 4 developer workflows

---

## 🚀 Local Development

```bash
# Clone the repository
git clone <repo-url>
cd operation-shadow-strike

# Install dependencies
npm install

# Start local development server
npm run dev
```

Open `http://localhost:5173` in any modern WebGL-supported browser (Chrome, Edge, Firefox, Safari).

---

## ☁️ Google Cloud Run Deployment

```bash
# Authenticate with Google Cloud
gcloud auth login
gcloud config set project <PROJECT_ID>

# Build & Deploy directly to Cloud Run
gcloud run deploy operation-shadow-strike \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --labels dev-tutorial=gdp-event-4hlc4f,event=gdp-event-4hlc4f
```

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
