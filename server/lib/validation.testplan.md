# Phase 1 Validation/Normalization Notes

This file is informational only.

- API error shape is `{ error: string }` for all 4xx/5xx.
- `priority` is normalized to lowercase: `low|medium|high`.
- `completed` accepts boolean `true/false` and numeric `0/1`.
- `reorder` requires `orderedIds` to include the full set of todo IDs.
