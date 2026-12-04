# DESIGN.md — RaporSync SD

## Stack Choice
- **Frontend:** Next.js 16 (App Router, TypeScript, `output: 'export'`) deployed to **GitHub Pages**, with GSAP (+ SplitText, ScrollTrigger), Lenis, SheetJS (`xlsx`), and plain CSS design tokens (`tokens.css`, `engine.css`, `app.css`). Static export keeps GitHub Pages hosting zero-cost and unlocks full Awwwards motion choreography and Playwright/Jury QA without Google Apps Script iframe restrictions.
- **Backend & Database:** Google Apps Script (`gas/code.gs`, `gas/setup.gs`) connected to Google Sheets via `fetch()` JSON API.

## Phase 1: Concept Generation & Selection

### Candidate Concepts
1. **A. The Living Ledger Folio (Material / Process):** Inspired by the Indonesian *Buku Induk* and printed *Leger Nilai*: every student record, TP checklist, and score sheet behaves like an indexed folio page ruled with 1 px archival grid lines, tabular figures, and physical stamp signals (`T` Emerald seal / `R` Amber mark) that settle onto ivory ledger stock.
   - *Anchor:* Primary school teachers grade into a structured ledger (`NILAI RAPOR` + `TP.211..TP.2110` + `T`/`R` dropdown) before importing to e-Rapor.
   - *Scores:* Originality 4 / Fit 5 / Feasibility 5 / Portability 1.
2. **B. Classroom Chalkboard Register (Place / Culture):** Dark slate ground with chalk-dust type and ruled chalk grids.
   - *Anchor:* Classroom teaching boards; weaker for dense multi-column spreadsheets in bright daytime school offices.
   - *Scores:* Originality 3 / Fit 3 / Feasibility 4 / Portability 3.
3. **C. Cross-Class Signal Matrix (Formal System):** Pure tabular index where PAI & PJOK signals route visually across Classes I–VI in real time.
   - *Anchor:* Mapel teachers feeding class ledgers simultaneously.
   - *Scores:* Originality 4 / Fit 4 / Feasibility 4 / Portability 2.

**Selected:** **Concept A — The Living Ledger Folio**, stealing the live **PAI/PJOK Cross-Class Sync Rail** detail from Concept C for the Dashboard & HASIL header.

### Concept Card
```
Idea:        An archival primary school assessment folio where daily TP scores, STS, SAS, and e-Rapor T/R verdicts settle onto ruled ivory sheets in real time.
Metaphor:    The Indonesian Buku Induk & Leger Nilai — crisp ruled paper, tabular ink, and physical validation seals.
Signature:   Ruled Folio Index & T/R Verdict Matrix — hovering or toggling a TP cell draws its hairline indicator and updates the live Raport & Validasi seal with zero page reload.
Emotion:     Calm authority, scholastic clarity, and instant trust in every number.
Motion verb: settle like archival paper (crisp expo.out entrances, hairline draws, zero bouncy clutter).
Screenshot:  The HASIL e-Rapor matrix frame showing the ruled header, live Nilai Rapor column, emerald T / amber R dropdown seals, and Keterangan TP legend below.
```

## Phase 2: Art Direction System

- **Palette (Editorial Akademik Modern):**
  - `--c-bg`: `#F8F7F4` (Ivory ledger paper)
  - `--c-surface`: `#FFFFFF` (Crisp sheet card)
  - `--c-fg`: `#111613` (Carbon archive ink)
  - `--c-muted`: `#525D56` (Slate pencil — passes WCAG AA > 6.5:1 on `#F8F7F4`)
  - `--c-line`: `rgba(17, 22, 19, 0.13)` (1 px ledger ruling)
  - `--c-accent`: `#14532D` (Scholastic Emerald — primary CTAs, active tabs, `T` Tercapai signal)
  - `--c-warn`: `#B45309` (Warm Amber — `R` Perlu Dioptimalkan signal)
  - `--c-curtain`: `#111613` (Page transition curtain)
- **Typography:**
  - **Display & UI (`--f-display`, `--f-body`):** `Schibsted Grotesk` (Google Fonts, clean editorial grotesk with crisp numerals)
  - **Tabular & Codes (`--f-mono`):** `JetBrains Mono` (NISN, NIPD, `TP.211`, numeric scores, loader counter)
- **Grid & Rhythm:**
  - 12-column desktop grid (`--gutter: clamp(1rem, 0.8rem + 1.5vw, 2.5rem)`), 4-column phone grid (`390px`).
  - Dashboard KPI cards arranged in a compact **3-column desktop / 2-column mobile grid** (never stacked 1-column vertically).
  - Tables use fluid typography (`clamp(0.76rem, 0.7rem + 0.25vw, 0.9rem)`), generous wrapped rows (no truncated student names or TP codes), and sticky `NAMA SISWA` column on narrow screens.
- **Shape:** `--radius: 4px` (subtle cut-paper corners across inputs, buttons, badges, cards).
- **Motion Language:**
  - Easing: `expo.out` (`1.0–1.2s` entrances), `power3.out` (`0.25–0.45s` interactive feedback), `expo.inOut` (`0.75s` curtain wipe).
  - Idle motion: a subtle live ledger pulse (`data-idle-beacon`) on the Hero Folio seal / sync indicator breathing gently while still (pauses off-screen and disabled under `prefers-reduced-motion`).
  - Micro-interactions:
    1. Primary buttons: pointer-origin emerald/ink flood fill (`data-fill`).
    2. Navigation links: hairline underline draw (`draw`) + active page indicator.
    3. Cards & role tiles: crisp 1 px border accentuation + subtle 2 px lift on `@media (hover: hover)` and `:focus-visible`.
- **Genericness Test:**
  - Generic AI output would have produced a purple/blue SaaS dashboard with generic sidebar + emoji icons + fake dummy student tables.
  - Changed to: Ruled archival ivory ledger aesthetic (`#F8F7F4` / `#14532D`), 100% inline crisp SVG icons, Schibsted Grotesk + JetBrains Mono, real e-Rapor `T`/`R` matrix mirror, and zero hardcoded dummy data in the frontend (live Google Apps Script connection + operator setup).

### ASCII Composition Plan
```
+-------------------------------------------------------------------------+
| [Logo] RaporSync SD    [Dashboard] [Input] [HASIL] [Setting]  [Lainnya] |
+-------------------------------------------------------------------------+
| LANDING / PORTAL LOGIN (Public 4-Corner Framed Editorial Hero)          |
|  [01] Buku Induk Digital     |  Pilih Peran & Masuk PIN (Kelas I–VI,    |
|  Judul Besar Editorial       |  Guru PAI, Guru PJOK, Admin Operator)    |
|  Sinkronisasi PAI & PJOK     |  [Grid Role Tiles] + [PIN Input] + [GO]  |
+-------------------------------------------------------------------------+
| WORKSPACE (Authenticated)                                               |
|  [KPI Grid 3-Col: Siswa Aktif | Progres Nilai | Status Sinkron PAI/PJOK]|
|  [Ruled Tabular Workspace: Input Harian/STS/SAS | HASIL e-Rapor | Set]  |
+-------------------------------------------------------------------------+
| FOOTER (Colophon: SDN 2 Cijemit Reference · Link Panduan & API Config)  |
+-------------------------------------------------------------------------+
```
