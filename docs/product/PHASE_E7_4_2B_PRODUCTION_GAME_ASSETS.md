# Game City • E7.4.2B production art review

The owner approved the E7.4.2A direction. Baseline was 1e8807244a06a8c51cd3f85514cf74c8f6037292 on feat/phase11-shared-experience. The new artwork awaits owner review. This is an external production candidate and a standalone art player. There is no student-facing release, account, request to a hosted service, content publication, migration or economy change.

## How to review

Extract the preview ZIP first. Open index.html beside runtime. If local files are blocked, serve only the extracted preview directory on loopback with `python3 -m http.server 8765 --bind 127.0.0.1` and open http://127.0.0.1:8765/index.html. Do not serve a repository, credential directory or private assets. Use the selector or the region markers. Choose Adventurers, toggle the brooch and try Walk, Fly and Land. Choose Maze or Racing, reach the blue stop, simulate its unlock and reach the arch. Layout changes the board. Treasure Hunt uses the key, harbor and chest. No reward is attached. The controls select visual states only.

The external package includes the original generator PNGs, prompts, reference IDs, production inventory, audio master, six optional preview cuts, review GIFs, captured layouts, measured results and comparison boards. Geography comparison reads top to bottom as approved map, new map, optimized delivery. Compare original files at native size. The older proof with the curled corner is superseded. No claim of exclusivity, commercial clearance, linguistic accuracy or curriculum approval follows from generation.

## Architecture and reproducibility

From scripts/game-art with the pinned repository installation and an absolute external package directory in ART, run the following. Keep masters and runtime WAVs in place. Use a work copy. Packaging writes derived assets in that directory.

```sh
node pack.mjs "$ART"
node validate.mjs "$ART"
node build.mjs "$ART"
node verify.mjs "$ART"
node measure.mjs "$ART"
```

The packer separates cells at low-alpha seams, trims margins, clears low-alpha noise, aligns body sprites to a common canvas and generates WebP derivatives without enlarging the artwork. Review the puff hair at the sheet boundary before rigging. Full PNGs remain intact. The manifest records IDs, type, crops where applicable, SHA-256, sizes, anchors, draft state and usage. Clip entries give milliseconds and ordered suffixes. A frame name such as girl-stride1 identifies a derivative, never an owned item. Validation checks unique names, format and metadata, sizes, alpha, padding, foot alignment, WAV headers and hashes. Visual inspection supplements these tests for unwanted writing and shape consistency. This does not constitute exhaustive pixel certification.

The builder bundles existing move, initial, boardSchema and validateBoard from spatial.ts and explore from scenes.ts. It extracts only httpError from the server access module to keep database, credentials and LiveKit out of the browser. The package imports isolated tests/engine-content.ts examples for Arabic typography, with a pre-existing sun illustration. Classic pages are card and feedback studies. They do not check academic answers. Story shows location changes. Hunt uses gated object discovery. A local checkpoint switch simulates a verified response and is never consumed by the API. Real progression, entitlement, consent, narration, assigned versions and assessment remain server responsibilities.

Map pins are local examples. A future authorized adapter should bind published region IDs and derived stage states, with geography fixed independently of RTL. Never infer a server unlock from a displayed badge. Keep the current guide distinct from PetDefinition and StudentPet. No additions to StudentCosmeticKind or equipment ownership. The preview pins the brooch on the front only and hides it during body animation. Loose garment studies require per-frame masks and anchors. Current backgrounds are raster paintings plus independent scene objects, without editable depth planes. The assets include regional and household landmarks for exploration, without a personal-space feature.

## Playback and access

A finite timer changes actual frame sources. Both children have a four-frame walk and turnaround. The guide supports look, blink, steps, flight and landing. Gate and chest use two discrete frames. Vehicle sail positions alternate. Motion ends on a still under reduced motion. RUN, jump, thought, reading, discovery, sitting, correct and retry figures are pose studies. Celebration sequences combine poses. The walk is stylized with similar extended leg positions. Refine alternating foot contact, bag side, flight center and intermediate poses before final animation lock. The GIFs are separate review loops. They do not inherit browser motion preferences.

The isolated player reads browser language on entry and retains the manual choice across its own views. It does not read academy account preferences or write browser storage. The application LanguageProvider, account menus and session boundaries are untouched. Use that provider for any later approved integration. Visible controls include keyboard direction, tap buttons, named navigation and equivalent region choices. Selected view and scene coordinates remain independent. No physical devices or full assistive technology audit were used.

Sound generated one dry nonmusical reel. It contained long quiet sections. Six short transients were trimmed, peak-limited and faded into mono 24 kHz PCM16 WAVs. They provide subtle reused taps and clicks across nine proposed event intents. They are not nine different bespoke sounds. Muted initially, playback follows user gestures, replaces prior effects and has separate gain. Existing educational audio is untouched. No speech or music was added. Approve audibility and diversity before rollout.

## Delivery, performance and storage

Only selected images and the current clip sequence are requested. There is no app entry point, persistent asset cache or offline private-media mirror. The complete preview catalog contains 159 files totaling 5,540,592 bytes before manifest and shell. The 3,081,040-byte coast master produces 391,386-byte desktop and 117,086-byte phone derivatives. Region sheets yield 768-class backgrounds. These are below the proposed 2000×1200 scene and 2560×1440 map production targets. Preserve source dimensions until higher-resolution originals are available.

The following local Chromium medians compare three fresh contexts per encoding using the same preview with intercepted local resources. PNG inputs are unoptimized master crops. Bytes count unique visible image bodies, excluding HTML, scripts, audio and transport. Timing includes local interception and decode. Map time is from navigation. Maze time starts at view selection. These are art delivery checks, not academy startup benchmarks.

| View | PNG bytes | WebP bytes | PNG ms | WebP ms | PNG / WebP estimated RGBA bytes |
|---|---:|---:|---:|---:|---:|
| Map | 5,866,058 | 616,954 | 535.1 | 334.8 | 8,878,116 / 7,637,552 |
| Maze | 3,054,467 | 482,820 | 110.5 | 74.0 | 5,028,220 / 5,193,720 |

RGBA is width × height × four per unique visible image. Aligned transparent canvases increase estimated maze texture memory slightly. No process or GPU memory measurement was made. In a separate loopback run the cold maze transition took 505 ms, evidence that host load and transport matter. Across 1.25-second playback probes the browser delivered 62–76 animation callbacks per sample, with p95 intervals of 17–64.1 ms. These measure scheduling rather than distinct sprite changes. Keep a proposed review ceiling of 700 KiB of visible map images, 550 KiB of maze images, 8 MiB and 6 MiB estimated visible RGBA respectively, and check for intervals exceeding the shortest 120 ms frame dwell. Recheck on lower-powered devices. No performance SLA was established.

Keep stable public art under immutable versioned URLs after clearance. Restrict educational media to the existing Studio approval and authenticated Cloudinary workflow. Keep signed URLs short-lived. Validate each ID, alternative text, educational use, rights evidence and approved version before binding. The external manifest is a handoff inventory, not a bulk publication request. No private records are in the package.

## Verification and release decision

- API suite passed 118/118 in an isolated loopback database. The harness used the same test source and a separate local port.
- Browser suite completed uninterrupted in 34 groups with 140/140 passing executions, 139 different tests. The runner includes game-homework twice. All ten engine journeys, Studio, real local LiveKit, MFA recovery, parent and student journeys passed.
- ESLint and TypeScript passed in all workspace tasks. The separate preview scripts passed ESLint at zero warnings. Prisma generation and schema validation, uncached API and web builds passed.
- The independent art harness passed 150 view-width-language combinations and captured 103 PNGs including a boy option. It verified key controls, reduced motion, distinct frame changes, two layouts per spatial game and treasure discovery. Early iterations exposed an interrupted sound masking a blocked-path message, focus remaining in the view selector and an erroneous test route. The final run passed end to end after corrections. No existing tests were changed.

Await owner decisions on map composition, regional backgrounds, both characters, hoopoe alignment, directional gestures, wardrobe fit, card readability, board contrast, effect volume and illustrative vocabulary. Retain manual academic and rights review. No permission to roll out or begin another phase is inferred.
