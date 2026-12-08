# VTCT Skills Practical Lab

A sister app to the Practical Lab, rebuilt for **Hairdressing techniques** and **Beauty treatments**. It keeps the same pattern as the OCR AAQ Human Biology practicals: a Three.js equipment scene, four guided stages, one adjustable variable, a live measurement, a results notebook with CSV export, a practice question and a safety/model-limits panel.

## Run it

```bash
cd vtct-skills-lab
npm start            # http://localhost:4180 (next free port if busy)
npm test             # model checks (no browser needed)
npm run test:browser # Playwright smoke test of all 19 practicals (needs the parent repo's qa_playwright_shim.mjs)
```

The folder is self-contained (its own `vendor/three.module.js`) and is a plain static site, so it can also be deployed on its own, for example with Vercel using `vercel.json`.

## Tabs and qualifications

| Tab | Qualification | Practicals |
| --- | --- | --- |
| Hairdressing techniques | Level 2 Hairdressing Professional (ST0213) | 7 |
| Beauty treatments | Level 2 Beauty Therapy Studies (600/8660/9) | 6 |
| Beauty treatments | Level 3 Beauty Therapy Treatments (500/8964/X) | 6 |

Click **Beauty treatments** in the top bar to open a dropdown and choose Level 2 or Level 3. The app fits one browser window with no page scroll on desktop (the practicals list and controls panel scroll inside their own columns). Progress (readings, notes, answers, stage visits) is stored **separately per qualification** in this browser's `localStorage`. **Reset this course** only clears the active qualification.

A practical is marked complete when you have visited all four stages, recorded at least 3 readings at 2 or more settings, and answered the practice question correctly.

## Practicals

**Level 2 Hairdressing Professional** · consultation & elasticity test · shampoo water temperature · cutting elevation & layers · heated styling · colour developer strength · lightening development time · perming rod size.

**Level 2 Beauty Therapy Studies** · facial skincare & skin pH · wax temperature & burn risk · lash & brow tint timing · manicure file grit · foundation matching (ΔE) · disinfectant contact time (log reduction).

**Level 3 Beauty Therapy Treatments** · body massage pressure · galvanic current density · faradic pulse frequency (twitch summation) · vacuum suction pressure · aromatherapy dilution · heated-stone cooling and working time.

## Models and data

All readings are synthetic and deterministic. Several use real relationships (peroxide ≈ 3 % per 10 volumes, current density = current ÷ area, dilution % from drops × 0.05 mL, perm-rod wrap π × d, Newton cooling, first-order disinfectant kill, summed muscle twitches). Others are simple illustrative curves, and every practical states its limit in the **Safety & model limits** panel.

> **Important:** these are original teaching simulations themed on the occupational areas of each qualification. They are **not** VTCT set assignments, do not cover a full specification and are **not** evidence of practical competence. Safety thresholds are teaching ranges only; always follow manufacturer's instructions, patch/skin tests, salon risk assessments and your tutor.

## Files

| File | Purpose |
| --- | --- |
| `index.html`, `style.css` | Page shell and styling |
| `catalog.js` | Qualifications, tabs and the 19 practical definitions |
| `models.js` | Deterministic calculation for each practical |
| `scene.js`, `scene-kit.js` | Three.js stage, orbit controls, shared geometry helpers |
| `scene-hair.js`, `scene-beauty-a.js`, `scene-beauty-b.js` | The 3D equipment scene for each practical |
| `app.js` | UI, state, persistence, CSV export |
| `server.mjs` | Compressed static server for local use |
| `qa_models.mjs`, `qa_browser.mjs` | Tests |

## Adding a practical

1. Add an entry to `PRACTICALS` in `catalog.js` (`scene` is the key linking model and scene).
2. Add a `case` in `calculate()` in `models.js`.
3. Add a builder in `scene-hair.js` or `scene-beauty.js` and register it in `BUILDERS` in `scene.js`.
4. Run `npm test`.
