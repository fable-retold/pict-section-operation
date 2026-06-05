# pict-section-operation

Embeddable Pict view for managing data-mapper Operations — the typed cached-view operations (Extraction / Aggregation / Histogram / Intersection) that compile to Ultravisor task graphs and run through the mesh.

The section provides:
- a list view (with per-OperationType tabs + counts),
- a per-row Run / Edit / Delete strip,
- an editor with form fields + a JSON `OperationConfiguration` textarea (per-type scaffolds seeded from a dropdown),
- inline run-result panels with `RowsRead` / `RowsWritten` / `ElapsedMs` metrics.

Talks to the data-mapper's REST surface (`/mapper/operations*`) — same `/uv/run-operation/:id` route the data-mapper itself dispatches through, so the section runs operations exactly the way the mapper UI does.

## Install

```
npm install pict-section-operation
```

Peer requires the host application to bring `pict-view`, `pict`, and (for confirms / toasts) `pict-section-modal`.

## Mount

```js
const libPictSectionOperation = require('pict-section-operation');
const libPictSectionModal     = require('pict-section-modal');

// Modal first — confirms / toasts / show calls degrade to a console
// log + auto-confirm fallback if no modal is present, never to native
// window.confirm / alert / prompt.
pict.addView('Modal', {}, libPictSectionModal);

pict.addView(
    'Pict-Section-Operation',
    Object.assign({}, libPictSectionOperation.default_configuration,
    {
        ContentDestinationAddress: '#my-destination',
        APIBaseUrl:                '/mapper',          // your data-mapper's prefix
        Mode:                      'manage',           // 'manage' | 'list-only'
        ShowToolbar:               true,               // false if your host owns the scope picker
        WriteToken:                process.env.DATA_MAPPER_WRITE_TOKEN || null
    }),
    libPictSectionOperation);

// Then, when your DOM destination exists:
pict.views['Pict-Section-Operation'].render();
```

## Configuration

| Option                       | Default                       | Purpose |
|------------------------------|-------------------------------|---------|
| `ContentDestinationAddress`  | `#Pict-Section-Operation`     | CSS selector for the section's destination div. |
| `APIBaseUrl`                 | `/mapper`                     | Prefix for `/operations`, `/operation/:id`, `/uv/run-operation/:id`. |
| `Mode`                       | `'manage'`                    | `'manage'` = full CRUD + Run; `'list-only'` = read-only list. |
| `ShowToolbar`                | `true`                        | Section's own toolbar (title + scope picker + "+ New" button). Set `false` when the host has its own. |
| `Scope`                      | `null`                        | `null` reads from `localStorage` (key `retold.dataMapper.activeScope`); `''` is global; any other string pins to that scope. |
| `WriteToken`                 | `null`                        | Bearer token for POST/PUT/DELETE — must match the data-mapper's `DATA_MAPPER_WRITE_TOKEN` env. GET stays open. |

## Public API

```js
const view = pict.views['Pict-Section-Operation'];

view.openList();                       // switch back to list view
view.openEditor(idOrRecordOrNull);     // null = new
view.refresh();                        // reload list
view.runOperation(idOperationConfig);  // POST /uv/run-operation/:id
view.deleteOperation(idOperationConfig);
```

## Conventions followed

Built per [modules/pict/CLAUDE.md](../CLAUDE.md):

- Templates + Renderables, no `document.createElement`
- Single-element-array slot pattern for view switching (`ListSlot` / `EditSlot`)
- Inline `_Pict.views['Pict-Section-Operation'].method()` handlers — no `addEventListener`
- `pict-section-modal` for confirms/toasts/show; never native `confirm` / `alert` / `prompt`
- All state in `pict.AppData.Operation.*`; no `Record.XxxxHTML` keys
- CSS injected through `pict.CSSMap.addCSS` + `injectCSS()` in `onAfterRender`

## Tests

```
npm install
npm test
```

32 mocha TDD tests cover module surface, slot population, public-API behavior, and the API provider (REST shapes, scope round-trip, bearer-token injection on writes, error-response surfacing).
