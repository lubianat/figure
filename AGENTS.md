# AGENTS.md

Prototype fork of ome/figure. Work on `biad-integration`; don't target upstream.

- Dev server: `npm run dev`. Check changes with `npm run build` (there are no tests; `npm test` fails).
- Self-checks: `for f in src/js/models/*.check.mjs; do node $f; done`.
- Code: Backbone models in `src/js/models`, views in `src/js/views`, underscore templates in `src/templates`.
- Add user-facing changes to `CHANGELOG.md`.
- Don't add `ponytail:` to comments.
