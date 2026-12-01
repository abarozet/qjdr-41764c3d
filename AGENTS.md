# AGENTS.md — Questionnaire JDR

Guide for AI coding agents. Keep it accurate: update it when you change structure, commands or invariants.

## Purpose
- Browser app (plain HTML/CSS/JS, no build step to run) that scores a Google Forms wargame-player questionnaire exported as CSV/ZIP/XLSX.
- Scoring is driven entirely by YAML config (`QuestionnaireJDR/configuration/`): "attentes" (play expectations), questions, answer weights, level thresholds, report texts.
- Produces self-contained French HTML reports (one per player + a global synthesis) and a scores CSV; includes a GUI config editor.
- Two ways to run the same files: (1) **primary**: web/PWA on an Android tablet in Chrome, served from GitHub Pages at an unlisted sub-path URL (`https://<user>.github.io/<repo>/`), installable, offline after first load via `sw.js`; (2) desktop: double-click `Questionnaire JDR.html` over `file://` (Windows, Edge/Chrome). Both must keep working.

## Hard constraints (never violate)
- All user-facing text is French (UI, reports, warnings, validation messages, YAML header comments, user guide). Code, identifiers' comments, tests, README/DEVELOPER/AGENTS are English. Config keys are French (`niveaux`, `poids`, `a_partir_de`, ...) — do not rename.
- Must run by double-clicking `QuestionnaireJDR/Questionnaire JDR.html` over `file://`: zero install, no network, no server. Must also run from any static https host under a sub-path: **all URLs relative** (no leading `/`), no server-side logic.
  - The service worker is registered only when `location.protocol` is http(s) (`pwa.js`); nothing may depend on it (file:// has none).
  - Responses data never leaves the device: no upload, no analytics, no remote call of any kind (the only network traffic is the browser fetching the app's own files).
  - No ES modules (`import`/`export`, `type="module"`) in `app/` — classic `<script>` tags + IIFEs only.
  - No `fetch`/XHR of local files (blocked on file://). Data enters via user actions (file input, drop, File System Access) or is embedded in a JS file.
  - Only vendored libs in `app/vendor/` (js-yaml, JSZip) and the vendored display font `app/vendor/fonts/fredoka-600.woff2`/`-700.woff2` (Fredoka, SIL OFL 1.1, licence in `OFL-Fredoka.txt` next to it; loaded by relative `@font-face` in `app.css` and `guide.html`, with a system-font fallback). No CDN, no remote web fonts, no remote images. Do not add a dependency or a font without vendoring it (with its licence).
- Nothing about specific attentes (competition, hasard, ...), question counts or texts may be hard-coded in JS. Attentes, levels, colours, weights, texts all come from config. Tools and tests derive from config too (see `dev/tools/generate_example.mjs`). Tests may use `miniConfig()` fixtures.
- End user is a non-developer, mainly on an **Android tablet with Chrome** (touch, no File System Access, no drag-and-drop, no folder picker), secondarily Windows with Edge/Chrome. Feature-detect (`QJ.files.fsSupported`, `QJ.files.folderInputSupported`, `QJ.util.env.{mobile,touchOnly,canDropFiles,web}`, `QJ.util.canShareFiles`): FS-Access/drop/folder UI is hidden where unsupported, the fallback is file inputs + `configuration.zip` download. Firefox/Safari get the same fallbacks. File inputs use the permissive `QJ.files.DATA_ACCEPT` / `CONFIG_ACCEPT` lists (Android greys out unlisted MIME types).
- Touch UI: targets >= 40 px and inputs >= 16 px under `@media (pointer: coarse)`; no hover-only information (tooltips duplicated by visible text). Layout must work at 800×1280, 1280×800 and 412×915 without horizontal page scroll (`dev/e2e/mobile.spec.js` asserts it). ES5-style code is the convention (`var`, `function`, no classes/modules/arrow functions in `app/`).
- Reports (`reports.js`, `charts.js`) must stay self-contained HTML: inline CSS, inline SVG, inline `<script>` only; no external reference of any kind. Individual reports can be opened/emailed alone.
- Dev tooling in `dev/` is never distributed; `QuestionnaireJDR/` is the distributable folder and, as is, the GitHub Pages site.
- Pages are unlisted: keep `<meta name="robots" content="noindex, nofollow">` in `index.html` and `documentation/guide.html`, and `robots.txt` (Disallow all).

## File map (`QuestionnaireJDR/`)
`index.html` — THE page source (web entry point served by Pages): header (inline d20 logo) and tabs (Données, Rapports individuels, Rapport global, Configuration, Aide; each with an inline-SVG icon in `span.ti`), empty `#panel-*` sections, script tags, manifest/theme-color/robots metas. `Questionnaire JDR.html` — GENERATED copy of `index.html` for the desktop double-click (minus the manifest link); never edit it. `app/css/app.css` — all app styles: design tokens on `:root` (lavender base, royal-violet `--brand`, the six Okabe-Ito hues `--c1..--c6` used as decoration, `--confetti` ribbon that `main.js` rewrites from the config colours), `@font-face` Fredoka, responsive/touch rules and `prefers-reduced-motion` at the end. `sw.js` — service worker (precache list GENERATED). `manifest.webmanifest` — PWA manifest (relative `start_url`/`scope` `./`). `app/icons/*.png` — PWA icons (GENERATED by `make_icons.mjs`). `robots.txt`.

Load order in the HTML (each file may only use what is above it):
| # | File | Responsibility |
|---|------|----------------|
| 1 | `app/vendor/js-yaml.min.js`, `jszip.min.js` | globals `jsyaml`, `JSZip` |
| 2 | `app/js/core.js` | PURE logic (UMD: `QJ.core` / `require`): `RAPPORT_FIELDS` (single definition), `looksLikeIdentifier`, `nextLevelThreshold`, text normalisation + matcher, CSV decode/parse/delimiter, timestamps, maxPoints, levelFor, matchTable, scoreRespondent, analyze, stats (mean/median/stdDev/correlation/histogram/globalStats), validateConfig, proposeFromTable, file-name safety, scoresToCSV, placeholders |
| 3 | `charts.js` | PURE (UMD `QJ.charts`): SVG string charts — radar, hbars, scoreBar, histogram, heatmap; `esc`, `fmt`, colour helpers `tint`, `inkOn` (white/ink text by WCAG contrast), `contrast` |
| 4 | `reports.js` | PURE (UMD `QJ.reports`; needs core+charts): `individualHTML`, `individualFragment`, `globalHTML`; CSS (incl. the Fredoka SemiBold woff2 as base64 `FONT_WOFF2`, ~21 KB, must equal `app/vendor/fonts/fredoka-600.woff2`; `sync.test.js` checks it) and sort/anchor script inlined |
| 5 | `config-io.js` | PURE (UMD `QJ.configIO`; needs `jsyaml`): YAML folder -> internal model (`configFromYamlTexts`, `configFromPathMap`) and model -> YAML files with French header comments (`serializeQuestionnaire/Rapport/Attente`, `configToFiles`, `emitText`) |
| 6 | `xlsx.js` | PURE (UMD `QJ.xlsx`): minimal first-sheet .xlsx reader on JSZip |
| 7 | `config-par-defaut.js` | GENERATED: `QJ.DEFAULT_CONFIG` (embedded default config) |
| 8 | `exemple-donnees.js` | GENERATED: `QJ.EXAMPLE_CSV` (embedded example CSV text) |
| 9 | `util.js` | DOM helpers `QJ.util`: `env` (mobile/touch/web detection), `h()` element builder (style keys `--x` = CSS variables), toast (optional sticky + action button), modal, confirmBox, downloads (Blob + a[download]), `canShareFiles`/`shareText` (Web Share API), `printReport` (desktop: print the iframe; mobile: report written into a new tab that auto-prints), debounce, `fillFrame` (srcdoc iframe) |
| 9b | `pwa.js` | `QJ.pwa`: registers `sw.js` over http(s) only, update checks (visibility + hourly), « Nouvelle version disponible — Recharger » toast (posts `SKIP_WAITING`, reloads on `controllerchange` when a previous controller existed) |
| 10 | `store.js` | state (`config`, `meta`, `data`, `analysis`, `validation`), localStorage persistence (`questionnaireJDR.config.v1`, `.donnees.v1`), event bus (`on/emit`: `config`, `meta`, `data`, `analysis`), debounced recompute |
| 11 | `files.js` | I/O: data files (CSV/ZIP/XLSX), config folder via File System Access (handle in IndexedDB), dropped files/folders, config ZIP download |
| 12-16 | `ui-donnees.js`, `ui-individuels.js`, `ui-global.js`, `ui-config.js`, `ui-aide.js` | one module per tab (`QJ.uiXxx` with `init`, `render`/`onShow`); `ui-config.js` is the GUI editor (sections general/attentes/rapport/questions/fichiers) |
| 17 | `main.js` | tab switching (`QJ.main.showTab`), config banner, start-up (last; self-starts on DOMContentLoaded) |

UMD files (core, charts, reports, config-io, xlsx) are also `require`d by Node tests/tools: keep them DOM-free and keep the UMD wrapper. UI files are browser-only IIFEs `(function (QJ) {...})(window.QJ = window.QJ || {})`.

Config: `configuration/questionnaire.yaml` (titre, colonne_identifiant, colonne_horodatage, `attentes` id list = order, `questions[].reponses[].poids{attenteId: n}`), `rapport.yaml` (general report texts), `attentes/<id>.yaml` (nom, couleur, titre, description, `niveaux[{a_partir_de,titre,texte}]`). Also `exemples/reponses_exemple.csv` (generated) and `documentation/guide.html` (French user guide).

Service worker (`sw.js`, classic script, not part of `QJ`): cache `qjdr-<VERSION>`; install precaches `PRECACHE` (every distributable file except `sw.js`, `cache: 'reload'`), no automatic `skipWaiting`; activate deletes other `qjdr-*` caches + `clients.claim()`; fetch = cache-first for in-scope GETs (query string ignored, `…/` → `index.html`), misses go to network and are cached, offline navigations fall back to `index.html`; navigations trigger `registration.update()` in the background. A version is an atomic snapshot (no per-file revalidation, so files of two versions are never mixed).

Global namespace: everything hangs off `window.QJ` (`QJ.core`, `charts`, `reports`, `configIO`, `xlsx`, `DEFAULT_CONFIG`, `EXAMPLE_CSV`, `util`, `pwa`, `store`, `files`, `uiDonnees`, `uiIndividuels`, `uiGlobal`, `uiConfig`, `uiAide`, `main`). Do not add other globals (except vendored `jsyaml`, `JSZip`). New script = new `<script>` tag in the HTML at the right position.

## Core invariants
Internal model: `{titre, colonne_identifiant, colonne_horodatage, attentes:[{id,nom,couleur,titre,description,niveaux}], questions:[{id,texte,reponses:[{texte,poids}]}], rapport:{...}}`.
- **Scoring**: `max[a] = Σ_questions max over answers of poids[a]`; `points[a] = Σ weight of the chosen answer`; `score[a] = 100 * points / max` (0–100). `max == 0` -> score `null` (shown "—", validation error). Unanswered/unrecognised answer = 0 points but max is unchanged (never rescaled). Multiple attentes may get weights from one answer.
- **Level**: last `niveaux[i]` with `a_partir_de <= score` (+1e-9 tolerance), i.e. thresholds inclusive; first level must start at 0, thresholds strictly increasing, 0–100. Number of levels is free per attente. `null` score -> no level.
- **Dominant**: attentes whose score equals the max (1e-9); several -> "profil mixte"; best <= 0 -> none. Ranking: score desc, ties by config order.
- **Normalisation/matching** (`normalize`, `looseKey`, `makeMatcher`): NFKC, lowercase, typographic apostrophes/quotes/ellipsis/dashes unified, spaces collapsed, edge punctuation trimmed. Matching tries exact normalised text first, then a loose key (no accents/punctuation) which is rejected if ambiguous. Used for question columns and answers. Question headers additionally go through `stripNumbering` (the real form numbers its questions: "1. …"; config texts are unnumbered). Timestamp/identifier columns match by `normalize` equality (identifier also number-stripped). A configured question with no answers whose text looks like a pseudo/e-mail is treated as an identifier column candidate (warning + one-click button), and `validateConfig` tells the user to move it to `colonne_identifiant` (the form creator did exactly this mistake). Google Forms quiz-mode columns (`isQuizColumn`: "Score total", "<question> [Score]", "<question> [Commentaires]", EN "[Feedback]") are ignored with a single info message (the real export has them); info-only messages still show the green « Tout est en ordre ». Timestamps accept the 12-hour clock ("9:35:32 PM UTC+1" → 21h35). The example CSV mirrors the real form: pseudo column after the timestamp and numbered question headers. Unmatched column -> warning, unmatched answer -> counted as unanswered + warning with count.
- **CSV**: tolerant input — UTF-8 BOM, UTF-8 else windows-1252 fallback, delimiter auto-detect (`,` `;` tab; consistent field count wins), RFC-4180 quotes/newlines in quotes/CRLF, empty lines skipped, ZIP (first csv/xlsx inside) and .xlsx accepted; .xls/.ods rejected with a French message. Timestamps keep wall-clock (no TZ conversion). Output scores CSV: `;`, decimal comma, UTF-8 BOM, CRLF (Excel FR).
- **YAML serializer** (`config-io.js`): output must (1) keep the French header comments of the three file kinds (`HEADER_QUESTIONNAIRE`, `HEADER_RAPPORT`, `headerAttente`) and the explanatory comments between fields; (2) round-trip exactly: `configFromYamlTexts(configToFiles(cfg))` deep-equals `cfg`. Long texts are emitted as folded `>-` blocks only if `roundTripsBlock` proves exact reload, else double-quoted JSON-style string. Header comments in `config-io.js` are what the GUI writes; the hand-written files in `configuration/` should mirror them. The hand-written files in `configuration/` are kept byte-identical to the serializer output (headers and line wrapping); `dev/tests/sync.test.js` enforces it and the round-trip test compares the whole header. When editing a header or a YAML by hand, re-serialize (`configIO.configToFiles(configFromPathMap(...).config)`) and copy the result, then rebuild.
- Placeholders in report texts: `{joueur}`, `{nombre_attentes}`, `{questionnaire}` (`fillPlaceholders`; unknown ones are left as is). Documented in the `rapport.yaml` header.
- Config source of truth at runtime: `store.state.config`; GUI edits mutate it in place then call `store.configChanged(structural)`. Unmodified default config is re-read from the embedded default on every start (so a newer embedded default wins); modified/loaded configs persist in localStorage. `meta.baseDefault` records the embedded default's version (`store.defaultVersion()`, djb2 hash of the canonical JSON of `QJ.DEFAULT_CONFIG`) current when the config was set/loaded/reset or the offer was declined; `store.newDefaultAvailable()` (base ≠ current version and config ≠ default) makes `main.js` show the « Nouvelle configuration par défaut disponible » notice (`data-testid=new-default-banner`: use / download current / keep). Saved states without `baseDefault` (installs older than this feature) count as based on an old default. Shipping a changed default config is therefore how config updates reach the friend's tablet.

## Generated files — do not hand-edit
| File | Generator | Rerun when |
|------|-----------|-----------|
| `QuestionnaireJDR/app/js/config-par-defaut.js` | `node dev/tools/build_default_config.mjs` | ANY edit of `configuration/**/*.yaml`, or of the loader/model in `config-io.js` |
| `QuestionnaireJDR/app/js/exemple-donnees.js` and `QuestionnaireJDR/exemples/reponses_exemple.csv` | `node dev/tools/generate_example.mjs [N]` (default 30, deterministic seed) | after rebuilding the default config whenever questions/answers/attentes changed (answer texts must match config) |
| `QuestionnaireJDR/documentation/images/*.png` | `node dev/tools/capture_guide_screenshots.mjs` | UI changes, for the user guide (view the PNGs afterwards) |
| `QuestionnaireJDR/Questionnaire JDR.html` and the GENERATED block of `QuestionnaireJDR/sw.js` (`VERSION` = 12-hex content hash of all precached files, `PRECACHE` list) | `node dev/tools/build_pwa.mjs` (`--check` = verify only, exit 1 if stale; logic in `dev/tools/pwa_lib.js`) | after ANY change of ANY file in `QuestionnaireJDR/` (incl. guide images, generated JS). Deterministic: unchanged tree → same version |
| `QuestionnaireJDR/app/icons/*.png` | `node dev/tools/make_icons.mjs` (renders the d20 logo on the violet tile with system Chrome, "20" in the vendored Fredoka) | logo/colour change (keep it in step with the inline logos of `index.html`, `guide.html`, `reports.js` `D20`), then `build_pwa.mjs` |
| `dev/screenshots/*.png`, `dev/screenshots/tablet/*.png` | scratch copies written by the e2e runs and the capture tool | not used by the guide |
| `dist/QuestionnaireJDR.zip` | `node dev/tools/package_release.mjs` (rebuilds the two generated JS files above, then runs `build_pwa.mjs`, then zips `QuestionnaireJDR/` without `.DS_Store`/hidden files; `dist/` is git-ignored) | releasing to the end user |

Order after a config change: edit YAML -> `node dev/tools/build_default_config.mjs` -> `node dev/tools/generate_example.mjs` -> `node dev/tools/build_pwa.mjs` -> tests. `build_default_config.mjs` keeps the previous `Generated on` timestamp when nothing else changed (so the PWA version does not move). Run both from the project root (paths are absolute via `import.meta.url`, so cwd does not matter). `npm run build-config` / `npm run exemple` in `dev/` are aliases. `dev/tests/sync.test.js` fails if `config-par-defaut.js` / `exemple-donnees.js` drift from the YAML / example CSV. The build tool prints validation warnings; fix them rather than ignoring.

## Tests (must all pass before you finish)
Setup once: `cd dev && npm install` (Playwright 1.49.1; e2e uses the system Google Chrome, `channel: 'chrome'`, headless).
```
cd dev && npm test            # node --test tests/   -> 46 unit tests, ~0.2 s
cd dev && npx playwright test # 21 e2e tests, ~15 s (npm run e2e is equivalent)
cd dev && npm run e2e:desktop # only the file:// project (6 tests)
cd dev && npm run e2e:mobile  # only the http/Android projects (3 × 5 tests)
cd dev && npm run serve       # http://localhost:4173/qjdr/ (tools/serve.mjs) to try the web version
node dev/tools/build_pwa.mjs --check   # what CI runs before the unit tests
```
Playwright projects (`dev/playwright.config.js`): `desktop-file` (app.spec.js, dossier.spec.js over file://, 1280×900) and `tablet-portrait` (800×1280), `tablet-landscape` (1280×800), `phone` (412×915) — Android UA, `isMobile`, `hasTouch`, over http via `webServer` (`tools/serve.mjs --port 4173 --base /qjdr/ --test-hooks`, mimics Pages' sub-path) running `mobile.spec.js`: SW install + offline reload (`fromServiceWorker`), update toast (the `qjdr_sw_version` cookie test hook makes the server serve another VERSION to that context only), FS-Access UI hidden (`showDirectoryPicker` deleted by an init script), accept lists, touch targets/font sizes, no horizontal overflow on every tab, share (stubbed `navigator.share`) and print (new tab, stubbed `print`), exported reports on their own. Screenshots go to `dev/screenshots/tablet/<project>-*.png` — look at them after layout changes.
Unit tests (`dev/tests/*.test.js`, `node:test`, helpers in `helpers.js` with `miniConfig()`/`readRealConfig()`) cover csv, matching, scoring, stats, config round-trip, reports, xlsx, and `sync.test.js` (embedded default config/example == sources; hand YAML == serializer output). E2E (`dev/e2e/app.spec.js`, `dossier.spec.js`) drive the whole UI; the File System Access API is simulated with an in-memory directory handle. E2E rewrites scratch `dev/screenshots/*.png` (harmless; guide images come from `capture_guide_screenshots.mjs`). A Node deprecation warning (`module.register`) in output is noise. Add or update tests with every behaviour change; prefer a unit test in `dev/tests` for pure logic, e2e only for UI flows.

## Deploying (GitHub Pages)
`.github/workflows/pages.yml`: on push to `main` (or manual), runs `build_pwa.mjs --check` and the unit tests, then publishes the `QuestionnaireJDR/` folder as is (`upload-pages-artifact` + `deploy-pages`). Repo setting: Pages → Source = GitHub Actions. The workflow never regenerates files: commit the output of `build_pwa.mjs` (CI fails otherwise). Each deployment that changes any file changes `VERSION`, so installed apps show the update toast.

## Task checklists
**Change scoring / levels / matching**: edit `core.js` only (pure) -> update unit tests in `dev/tests/scoring|matching.test.js` -> check `validateConfig` stays consistent -> update formula text in `rapport.yaml`/attente headers, README, docs/DEVELOPER.md, user guide if wording changes -> rebuild default config + example if outputs depend on it -> run all tests.

**Add a config field end-to-end** (e.g. a new per-attente or per-question key): in this order
1. Model: add to the internal model docs comment in `core.js` and, if default-needed, to `stubAttente`/`normalizeAttente`/`configFromYamlTexts` (`config-io.js`; for a new report text add it to `RAPPORT_FIELDS` in `core.js`, the single definition that `config-io.js` reads).
2. Loader: parse in `config-io.js` (`configFromYamlTexts`, `normalizeAttente`) with tolerant defaults so old YAML still loads.
3. Validator: `core.validateConfig` (French message, section, level erreur/attention).
4. Use it: `reports.js` / `core.js` / `charts.js` where it matters.
5. GUI: `ui-config.js` (field in the right section; call `changed(structural)`).
6. Serializer: `serializeQuestionnaire/Rapport/Attente` + header comment text (French) in `config-io.js`; mirror the header in the YAML files in `configuration/`; keep round-trip exact.
7. YAML files: add the field to the real config files; run `build_default_config.mjs` (and `generate_example.mjs` if relevant).
8. Docs: README.md, docs/DEVELOPER.md, French user guide section, this file if invariants change.
9. Tests: round-trip in `config-reports.test.js`, validator in `scoring.test.js`, e2e if GUI.

**Add a chart**: write a pure string-returning function in `charts.js` (inline SVG, colours via `safeColor`, escape text with `esc`, no external refs, readable when printed, add `<title>`/aria text), export it, call it from `reports.js` (individual and/or global; keep `.no-print` conventions), add a unit assertion in `config-reports.test.js` (output contains `<svg`, no `http`), eyeball via the e2e report screenshots, update the guide if the report layout described there changes.

**Change UI / update user guide screenshots**: edit `ui-*.js`/`app.css`/`index.html` (never `Questionnaire JDR.html`) -> check tablet/phone too (`npm run e2e:mobile`, look at `dev/screenshots/tablet/`) -> update `documentation/guide.html` (French) text and any `data-testid` used by e2e -> run `cd dev && npm run e2e` -> `node dev/tools/capture_guide_screenshots.mjs` (refreshes `documentation/images/*.png`, checks guide images/anchors) -> view the changed PNGs to check them -> `node dev/tools/build_pwa.mjs` (images changed → new precache version). The capture tool also takes the tablet/phone images `4x-*.png` with Android emulation over http (it starts `serve.mjs` on port 4174).

**Add a file to the app**: put it under `QuestionnaireJDR/`, reference it with a relative URL, run `build_pwa.mjs` (it is precached automatically; `sync.test.js` fails otherwise).

## Pitfalls
- Forgetting `node dev/tools/build_pwa.mjs` after editing anything in `QuestionnaireJDR/`: `sync.test.js` and CI fail (stale precache version or desktop copy). When trying the web version locally in a real browser, the SW serves the previous version until you rebuild and accept the « Recharger » toast (or use DevTools → Application → "Update on reload").
- Playwright 1.49 / Chromium: a `fullPage` screenshot drops touch emulation (`pointer: coarse` stops matching) and element screenshots taller than the viewport resize it; `mobile.spec.js` re-enables touch through a CDP session kept open (detaching it would undo it) and takes full-page shots last. With `isMobile`, too-wide content widens the layout viewport (`innerWidth` grows): overflow checks compare with the configured device width.
- CSS grid items: use `minmax(0, 1fr)`, not `1fr`, for columns that contain horizontally scrollable children (weight grid), or the whole page widens.
- Android Chrome prints the top document rather than an iframe: `util.printReport` opens the report in a new tab on mobile; keep that path for any new print button.
- `config-par-defaut.js` silently drifts from the YAML if you forget to rebuild; the running app shows the embedded copy, not the YAML files. Its header has a generation timestamp, so every rebuild changes the file.
- Unknown string keys in `rapport.yaml` are preserved by the loader but not by the validator.
- The attente file name (`attentes/<id>.yaml`) wins over its inner `id:`; ids must match `^[a-z0-9_-]+$`. Renaming an id means renaming weights in all questions (`renameAttente` in `ui-config.js` does it; manual YAML edits must too).
- Weights referencing an unknown attente id are a validation error, but are ignored by scoring (only configured attentes are summed).
- Question/answer text is the join key with the CSV; editing wording in config without matching the form makes answers "non reconnues". Normalisation tolerates case/punctuation/apostrophes only, not rewording. Duplicate normalised texts are validation errors.
- localStorage can be full/blocked: `lsSet` returns false and the UI toasts; never assume persistence. Large CSVs are not persisted.
- File System Access (`showDirectoryPicker`) is Chromium-only and needs a user gesture + permission re-check (`verifyPermission`); Firefox/Safari use the file-pick/ZIP path. The Aide tab detects whether `documentation/guide.html` exists via a `<link media="not all">` load/error probe because `fetch` is impossible on file://.
- Reports are rendered in `srcdoc` iframes (`util.fillFrame`); in-report `#anchor` links are handled by the inline script of the global report, not by the browser.
- `store.setData` stores the whole parsed table in localStorage; recompute is debounced (200 ms) for non-structural edits — call `store.flush()` before reading `analysis` right after an edit (`showTab` does).
- Format numbers shown to users with `core.formatNumber` / `charts.fmt` (decimal comma, deterministic); no `Intl`/`toLocale*` is used in the code base.
- Windows file names: use `core.safeFileName` / `uniqueFileNames` for any exported file (reserved names, forbidden chars, case-insensitive duplicates).
- Design: text never wears a light data colour (Okabe-Ito yellow/sky/pink fail AA on white): use ink on a `charts.tint()` background or `charts.inkOn()`; colour marks (dots, borders, bars) carry identity. Guide screenshots are captured with `reducedMotion: 'reduce'` so no half-finished animation lands in an image; do not animate panel content on tab change (e2e/guide shots are taken right after).
- French typography: `wrapWords` in `config-io.js` never splits `« »`/`:;!?` from their word when folding YAML; UI strings use real apostrophes `’` as existing code does.

## Documentation map
- `README.md` — project overview, quick start, web version, deploying to GitHub Pages (root).
- `.github/workflows/pages.yml` — CI + Pages deployment of `QuestionnaireJDR/`.
- `docs/DEVELOPER.md` — architecture, data model, dev workflow; section 15 = PWA/service worker/tablet/Pages details.
- `QuestionnaireJDR/documentation/guide.html` — French end-user guide, shown in the app's Aide tab. MUST be updated whenever the UI, tabs, buttons, report content or config semantics change (and its screenshots refreshed).
- `AGENTS.md` (this file; `CLAUDE.md` imports it).
