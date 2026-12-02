# Library sewing-machine access

A source-linked comparison of two take-home sewing-machine kits and two on-site library workstations in the United States and Canada. It answers five practical questions: access away from the library, advance arrangements, duration and returns, materials, and beginner instructions/help. Two machine-specific hold procedures remain unconfirmed.

The guide is not an equipment inventory, reservation service, membership application, sewing course, or promise of availability. Local eligibility and equipment terms apply. Source review dates record when documents were inspected, not when a program began or when equipment was last available.

The initial page was prepared by the existing Universal PGP adopter using the pinned Factory source and Public Labs comparison renderer. The engine selected a review candidate; it did not authorize publication. Private selection and generation receipts stay outside this public folder.

To maintain the guide, review the relevant official source and update `catalog.json`. Then run:

```sh
node scripts/update-library-sewing-machine-access.mjs --write
node scripts/update-guide-finder.mjs --write
node scripts/update-comparison-data.mjs --write
node scripts/export-wordpress-comparison.mjs --write
node --test tests/library-sewing-machine-access.test.mjs
```

Use `--check` on the update scripts to verify retained projections. The WordPress exchange remains a staging draft. The existing hosted browser-policy check includes the new guide; a local source/test result is not a rendered browser result.
