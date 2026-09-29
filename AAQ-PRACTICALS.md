# OCR AAQ Human Biology practicals

Choose **OCR AAQ Human Biology** in the qualification dropdown. The original GCSE Chemistry, Biology and Physics workspace stays available under **OCR GCSE Combined Science**. Switching courses preserves the current GCSE setup and the Human Biology results for the open page.

Each activity has a Three.js equipment scene, four guided stages, an adjustable condition, a live measurement, a results notebook, CSV export and a practice question. Use **New trial** to repeat or compare conditions. **Reset** clears only the selected Human Biology practical. Method cards preview the corresponding setup; previews do not automatically record a reading.

## Topic mapping

Mapped against the [OCR Human Biology specification, version 7, June 2026](https://www.ocr.org.uk/Images/697578-specification-cambridge-advanced-national-in-human-biology.pdf). These are original learning activities; topic links are included in the app.

| Activity | Main unit |
| --- | --- |
| Calibrated microscopy | F173 |
| DNA sample preparation | F172 |
| Meselson–Stahl DNA replication | F172 1.1, linked to F173 separation |
| DNA electrophoresis | F173, linked to F172 |
| Protein colorimetry | F173 |
| Cell fractionation | F170 |
| Respiration and metabolism | F174 |
| Lipase and digestion | F174 |
| Biochemical food tests | F173 |
| Spirometry | F170 |
| Cardiovascular response | F170 |
| Visual response time | F176 |
| Antimicrobial screening | F177 |

This is a selected suite of practical learning activities, not complete qualification coverage or an OCR prescribed list. F175 is not represented. Several activities use supporting models to explore specification concepts rather than reproduce a specified laboratory protocol. Simulation outputs do not replace practical competence or authentic hands-on NEA evidence.

## Models and data

All readings are synthetic and deterministic. Identical conditions give identical readings; a zero repeat range is not a claim of zero uncertainty in real experiments. Biological response curves and DNA recovery are illustrative. Dimensional calculations include magnification, centrifugal force, ventilation, cardiac output and free-fall time. Antimicrobial zones are not clinical efficacy rankings, and the ruler activity is a conscious visual response rather than a spinal reflex.

Protein colorimetry uses a linear teaching calibration and allows estimation of a model unknown only after recorded standards bracket its concentration. Food-test colours are displayed as observations rather than plotted as continuous numeric measurements. CSV files identify their synthetic origin. Notes and results remain in memory for the open page and are not stored remotely.

Meselson–Stahl models whole generations 0–4 after transfer from ¹⁵N to ¹⁴N, with equal DNA loading. Compare fixed-position heavy, hybrid and light bands against conservative and dispersive predictions. Generation 1 rules out conservative replication; generation 2 distinguishes semi-conservative from dispersive replication. These are idealised predictions, not original measurements. The coloured bands represent UV absorption in a CsCl density gradient. The sequence animates a balanced vial pair loading, a sealed spin, unloading and a pour into the enlarged results vessel. This pour is an illustrative transition: real bands are read in the original centrifuge tube, because pouring disturbs the gradient. The historical investigation supports F172 DNA replication (page 60); OCR does not name it as a required practical. [Original 1958 paper](https://authors.library.caltech.edu/records/pggy5-n0t48).

## Development

- `aaq-catalog.js`: content, course mapping, conditions and questions.
- `aaq-models.js`: calculations and repeat summaries.
- `aaq-scene.js`: apparatus, lighting and animations.
- `aaq-meselson-scene.js` / `aaq-meselson-results.js`: historical DNA experiment and band comparisons.
- `qa_meselson.mjs`: DNA model invariants and focused browser regression (`--models-only` for Node-only checks).
- `aaq.js` / `aaq.css`: qualification switch and Human Biology interface.
- `qa_aaq.mjs`: browser and model regression checks. Requires Playwright; this workspace also provides `qa_playwright_loader.mjs` for its installed Chrome runtime.

Run `npm start`, then open the local server. `?course=aaq` opens Human Biology directly.

### Direct Hyperlinking & Subdomain Support for Meselson–Stahl DNA Replication
- **Direct Clean Links:** `/meselson-stahl`, `/meselson`, `/dna-replication` (e.g. `https://yourdomain.com/meselson-stahl` or `http://localhost:4173/meselson-stahl`)
- **Direct HTML Links:** `/meselson.html`, `/meselson-stahl.html`
- **Query Parameter Links:** `?practical=aaq-meselson-stahl`, `?practical=meselson-stahl`, `?practical=meselson`, `?meselson`
- **Hash Links:** `#meselson-stahl`, `#meselson`
- **Subdomain Support:** Any hostname starting with `meselson.` or `meselson-stahl.` (e.g. `meselson.yourdomain.com`, `meselson.codexvirtualchemlab.vercel.app`, or `http://meselson.localhost:4173/`) automatically switches to OCR AAQ Human Biology and opens the Meselson–Stahl practical immediately.
- **Copy Link Button:** A "⎘ DIRECT LINK" button is available in the practical eyebrow header next to the OCR specification link to copy the shareable URL in one click.

Run `npm run vercel-build` to package all assets in `public/`. The existing deployment workflow is unchanged.
