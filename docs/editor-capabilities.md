# Editor capability boundary (proposed)

This is a small first step toward backend-independent authoring. The editor
previously duplicated its panel availability policy in the navigation, tab
selection, subtool lists and automation command implementation.

`src/app/engine-capabilities.js` records the editor panels and ordered
subtools currently exposed for each supported engine. It is static, immutable,
and does not import either engine, the DOM or character packages.

| Editor area | Epic | Momentum |
| --- | --- | --- |
| Body | Params, Sculpt, Blend, Measure | Params, Blend |
| Face, Eyes, Hair, Hands, Feet | Present | Not exposed |
| Style | Skin, Makeup, Materials, Textures, Scene | Skin, Scene |
| Clothing | Outfit, Library | Outfit |
| Pose | Preview, Posture, Motion, Skeleton, Rigging | Preview, Skeleton |
| Dynamics, Animation | Present | Not exposed |

Presets is a workspace navigation action, not an engine panel. Visibility of
a panel is not a guarantee of every operation within it (for example, a visible
Outfit panel does not imply support for editable garment fitting).
Availability of local packages, generated rig restrictions and runtime
preconditions are still checked in their existing paths.

The initial integration uses the same lookup for the navigation, restored and
requested tabs, subtool lists, and the existing automation panel gate. Both
known engine IDs preserve their prior panel behavior. Unknown IDs advertise no
supported panels. This does not change saved project normalization, solver
inputs, package bootstrap, or the MCP protocol. A new engine still requires
other integration work; the table alone does not register an engine.

Later work can introduce package-aware capability diagnostics and backend
adapters when concrete use cases demonstrate the necessary contracts. Avoid
a universal schema or public plugin registry until those requirements are
known.
