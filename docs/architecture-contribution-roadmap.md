# Humanoit — Architectural audit and contribution roadmap

**Working proposal | 16 December 2026**  
**Upstream:** [azakhary/humanoit](https://github.com/azakhary/humanoit)  
**Audit baseline:** [0ec53f417dad2e0de5ce61cf150afcceb9954339](https://github.com/azakhary/humanoit/tree/0ec53f417dad2e0de5ce61cf150afcceb9954339)

## Executive judgment

Humanoit has the beginnings of a credible open humanoid-authoring platform. It already has unusually promising domain-specific foundations: procedural garment patterns, body evaluation, a hair pipeline, rig identity tracking, package isolation, project integrity, and a narrowly designed automation boundary. The highest-impact opportunity is to separate the character editor's common authoring capabilities from the specific body engines, data packages and conventions that currently implement them.

The strategic goal is to make **a second independently implementable, testable character backend a normal extension rather than a special case**. This is not a recommendation to replace the Epic implementation, scrap the UI, or invent another universal avatar standard.

### Scope and verification

Static review of a pinned upstream tree: 1,755 tracked files, 848 JS/TS-family files under src, 368 files named *.test.mjs, and 57 selected source, test, documentation and build files read in full. Counts describe the tree, not the number of passed tests. No full checkout, dependency installation, runtime profiling, CI execution or licensed package tests were completed. No source modifications, PRs or upstream issues were submitted. This roadmap is a proposal; it is not a maintainer-approved design.

## 1. Current architecture and evidence

File links below refer to upstream, with the audit baseline above identifying the exact version.

| Area | Assessment | Evidence and consequence |
| --- | --- | --- |
| Domain decomposition | Promising, uneven | Clothing, rig, face, hair, motion, dynamics, platform and automation have distinct directories. However, editor orchestration still reaches across most domains. |
| Character engines | Highest leverage | [models.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/app/models.js#L16-L83) constructs a common project, but loads and evaluates Epic and Momentum differently. A new backend would require more than one new module. |
| Runtime boot | High priority | [start.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/start.js#L44-L82) loads the Epic tables before dispatching the editor. Even a backend that does not use them has no independent editor boot in that path. This was an intentional licensed-data check; preserve its protective behavior for Epic. |
| Editor orchestration | High coupling | [editor.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/app/editor.js#L50) gates major tools by engine name. [runtime.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/app/runtime.js#L25-L49) builds engine state, native presets and runtime behavior. The problem is scattered policy and implicit context contracts, not simply file length. |
| State and persistence | Valuable, with boundary debt | [storage.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/app/storage.js#L103-L141) normalizes projects and imposes engine-specific restrictions, including wardrobe and face-library rules. Project version 3 must remain readable and round-trippable. |
| Rig and identity | Strong principles, backend-specific | [rig/schema.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/rig/schema.js#L10-L35) validates the generated rig only for Epic. Its neutral-state and identity-signature logic is excellent: pose, clothing and materials need not invalidate a rig, but identity edits can. Preserve this invariant across future backends. |
| Garments | Strong abstraction | [clothing/pattern.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/clothing/pattern.js#L18-L124) treats panels, edges and seams as editable geometric data. The pattern is a garment-level representation, rather than being intrinsically tied to a character mesh. Fitting is still a separate hard problem. |
| Face authoring | Strong pattern worth generalizing | [face-recipe.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/app/face-recipe.js#L24-L46) distinguishes captured face identity and separately retained expression. The current implementation is Creator-specific. Preserve field ownership; do not pretend all rigs have equivalent controls. |
| Hair | Good interface precedent | [hair-studio/types.ts](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/hair-studio/types.ts) defines explicit solver/groom payload types and GPU-facing buffers. This is a useful precedent for typed body, rig and deformation interfaces. |
| Archive robustness | Strong engineering | [platform/project-file.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/platform/project-file.js#L20-L44) enforces archive entry allowlists, expansion budgets, attachment hashes and separate face/lip/wardrobe integrity. The comment indicates matching validation in browser storage: investigate parity rather than replacing the format. |
| Automation | Good security, tiny surface | [automation/protocol.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/automation/protocol.js#L12-L43) has four strict commands (inspect, open panel, hair color, garment color). [automation/editor.js](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/src/automation/editor.js) reuses editor edits and control checks. [mcp/bridge.mjs](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/mcp/bridge.mjs) is locally scoped and implements paired challenges. Expand deliberately; never give a bot unrestricted state patches or arbitrary paths. |
| CI and licensing | Good foundation; important blind spot | [CI](https://github.com/azakhary/humanoit/blob/0ec53f417dad2e0de5ce61cf150afcceb9954339/.github/workflows/ci.yml) installs Node 24 dependencies, checks licenses and packages, runs test:public and builds the web version. Full tests and certain workflows require optional local packs. Synthetic core fixtures would make more architectural changes reproducible on public CI. |

## 2. Architecture target (proposed, not implemented)

Keep one editor and the existing project codec. Introduce the smallest seams demonstrated by real use cases.

    editor UI / automation commands
               |
        application services
       (transactions, undo, save)
               |
      capability query + engine registry
               |
       +-------+-------+
       |               |
    Epic adapter    Momentum adapter
       |               |
       +--- synthetic test adapter (CI only)

Cross-cutting domains—wardrobe, materials, motion, facial recipes, export—consume explicit engine outputs or domain one-way services. They should not read undocumented engine internals by default.

An initial engine descriptor should expose a stable ID, required package IDs, availability diagnostics, declared capabilities, and existing load/evaluate functionality. Begin without changing on-disk schema. A capability must promise a concrete behavior (e.g., can evaluate articulated pose; supports editable face identity), not merely a generic boolean asserting quality. Distinguish unsupported, temporarily unavailable and package missing states, and distinguish semantic features from engine-specific data formats.

A neutral mesh and topology identifier, joint hierarchy and bind transforms, units/axes, and supported controls are plausible exchange contracts. Do NOT assume all engines share vertex ordering, topology, morph targets, names, skeleton, coordinate system, expression basis, or license. Do not flatten vendor-specific identity data into a lossy set of universal sliders. Keep backend-owned payloads opaque to the common application wherever feasible, and introduce extended representation only once a second real backend demonstrates the need.

Future choices should consider established interchange such as glTF/GLB for posed/rigged deliverables and Blender import/export; the character authoring source needs richer semantics than a mesh export alone. No new proprietary interchange format is proposed here.

## 3. Contribution sequence

Each work package should be discussed with the maintainer when it changes public contracts. Split into small pull requests. Estimate scope by one reviewable concern, not an arbitrary line limit.

### P0 — Public, pack-free characterization tests (first PR)
**Risk: low | Dependency: none.**

- Inventory current engine capabilities, startup prerequisites and existing state/undo behavior. Record what actually works, not what should theoretically work.
- Build a tiny original synthetic articulated mesh fixture with known positions, joint hierarchy, skin weights and neutral pose; no licensed data.
- Write a focused public test for architecture-independent invariants in a real existing code path: project archive integrity, pose vs identity invalidation, or editor command behavior, choosing whichever reveals an uncovered case after reviewing existing tests. Do not force Epic-specific APIs to accept an invented engine just to satisfy a test.
- Add the specific test to test:public if not covered by its existing glob.
- Acceptance: clean Node 24 public test run and web build; fixtures demonstrably original; documented reproduction; no production behavior change unless fixing an identified defect. Run full tests with authorized packs when available.
- First PR deliverable: one real regression/characterization test with a succinct explanation of why it enables safe later refactoring. This establishes a baseline for safe refactoring.

### P1 — Document and centralize capabilities
**Risk: low–moderate | Dependency: P0.**

- Draft an ADR with actual Epic/Momentum capabilities, including what each backend cannot do today.
- Introduce descriptor/query functions near the existing model entry point; migrate one clear feature gate, then additional equivalent gates in follow-up PRs.
- Retain existing messages, fallback behavior, UI availability and saved state. Unsupported capabilities should fail explicitly.
- Acceptance: all prior UI availability behavior preserved; tests prove the two descriptor results; no capability is inferred merely from the engine-name string outside backend boundaries for the migrated feature.

### P2 — Backend-aware package startup
**Risk: moderate | Dependency: P1.**

- Trace project/preset selection and native/browser route bootstrap. Move mandatory backend prerequisites behind the relevant adapter, retaining safe package verification before module evaluation.
- Demonstrate loading the synthetic backend independently in a test or private dev harness, with Epic packages absent. Avoid exposing unfinished Momentum functionality to the public UI.
- Acceptance: non-Epic harness can initialize without Epic tables; Epic with missing data receives the same actionable setup guidance; installed Epic launches normally; no licensed data enters CI/build artifacts. Test both development and hosted Companion paths.

### P3 — Extract body-engine evaluation adapters
**Risk: moderate–high | Dependency: P1–P2.**

- Separate existing Epic and Momentum loading/evaluation functions from app/models.js without changing solver mathematics or output. Use explicit inputs and record coordinate conventions; retain caching and retry behavior.
- Add conformance tests for the minimal tested adapter interface: load, neutral evaluation, posed evaluation, valid finite outputs, cancellation/retry where applicable.
- Acceptance: same existing measurements, joint transforms and mesh arrays within meaningful numeric tolerances; preserve pose-ground behavior; no default or project migration changes; synthetic third implementation passes supported capabilities without editing UI code.
- Use authorized fixtures for parity tests; publish only synthetic fixtures. Do not claim production equivalence from the synthetic test.

### P4 — Command layer and reversible authoring automation
**Risk: moderate | Dependency: P0–P1; P3 helpful.**

- First add a read-only capability/available-control inspection endpoint, with names and limits derived from real descriptors, without exposing private content.
- Add one bounded authoring command, such as setting a single available body control, with schema, validation, ownership and undo integration. Follow with select/set facial-expression controls only if supported; use the same UX command service as human editing.
- Acceptance: unauthorized, busy, unsupported, out-of-range and unknown-input requests reject without mutation; valid commands produce one undoable transaction; no arbitrary key paths, files, URLs, script strings or hidden permissions. Exact-origin and pairing checks preserved; protocol compatibility assessed before changing response shapes.

### P5 — Engine-appropriate rig, fitting and export contracts
**Risk: high | Dependency: P3 and concrete second-backend use case.**

- Preserve current neutral identity/pose distinction and hash validation. Extract only common rig invariants that are meaningful across backends; retain Epic DNA validation in the Epic adapter.
- Define a garment-fitting input from actual supported backends: body surface, units, landmarks where available and topology signature. A pattern must survive independently of fit/cache; automatic cross-body fit is not guaranteed.
- Make export validation topology/skeleton-aware instead of assuming every exported character has the same joint count. Test correct bind transforms, weights and round-trip in Blender using existing QA as a starting point.
- Acceptance: existing Epic projects, generated rigs and garments remain unchanged; second-backend or test-fixture contract has positive/negative tests; no claims of generic facial retargeting or clothing interoperability until evidenced.

### P6 — Optional open character backend and production workflow
**Risk: high | Dependency: P3/P5 and maintainer agreement.**

- Evaluate legally redistributable or user-imported humanoid sources, their topology, rigs, morph coverage and terms. Pick a candidate based on verifiable compatibility and user value.
- Begin with a static or basic articulated body; add identity controls, rigging, retargeting and garments separately.
- Acceptance: a clean checkout can author an original synthetic or appropriately licensed humanoid without dependence on Epic data; substantial character authoring quality must be measured in later milestones.
- Support reusable character recipes (proportions, expression baseline, motion profiles, wardrobe, materials) while keeping character-specific artwork and private project data outside the upstream repository.

## 4. Quality gates and collaboration

Before code work: keep upstream as a separate remote; start each feature branch from a known upstream commit; establish baseline public CI. Propose the small first test PR before large architecture discussions. Read upstream CONTRIBUTING.md and AGENTS.md, including restrictions and clothing guidance when applicable. Review the maintainer's active issues and PRs before duplicating work—this step remains outstanding.

Suggested process for Codex: understand existing code → propose one design → write/extend tests → implement smallest change → run targeted and public checks → review diff for asset leakage → prepare a concise PR with actual test results and untested cases. Use independent design/review passes for larger work.

All public PRs:
- Must preserve license/package separation. Original code is MIT; separately sourced models, weights, rigs, derivatives, textures and test data may have distinct restrictions. Do not commit licensed Epic files or other restricted assets.
- Run npm run test:public, npm run licenses:check, npm run packages:audit -- --source-only, and npm run build:web; run artifact audit as required. Full test suite and export verification when authorized packs are available.
- Preserve old project compatibility, undo/redo and correct shape/pose identity. Avoid performance regressions: measure cold/warm load, edit time, memory and export on representative machines before performance-sensitive changes.
- Require typed, documented boundaries, useful diagnostics and tests at new seams. Avoid blanket rewrites, speculative plugin APIs, all-engine compatibility promises or replacing working solvers merely to unify naming.

## 5. Proposed maintainer discussion (draft, not posted)

> I'm interested in contributing toward making Humanoit's character-authoring core easier to extend while preserving its current Epic workflows. The existing domain modules, project archive checks and automation protocol look like good foundations. I would like to begin with a small synthetic-fixture characterization test that can run in public CI, then explore centralizing engine capabilities and eventually separating backend initialization from the editor. Would this direction fit the roadmap? Are there boundary changes already underway I should avoid duplicating?

## Closing assessment

The architecture is already worth contributing to. Its strongest characteristics—real working authoring domains, disciplined project packaging, test culture and cautious automation—are precious and should not be disturbed by a greenfield rewrite. The long-term test is whether a contributor can add a new body backend and its limited capabilities without learning the entire editor or acquiring restricted packages.

The contribution sequence above deliberately begins with evidence and a tiny useful upstream change, then establishes boundaries and earns the right to propose more ambitious work. There is no guarantee the maintainer will accept the roadmap; their priorities and feedback should decide its order.
