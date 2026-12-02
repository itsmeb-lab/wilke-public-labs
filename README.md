# Atlas Prime Labs

[![Public Labs Verification](https://github.com/AtlasPrimeLabs/public-labs/actions/workflows/verify.yml/badge.svg)](https://github.com/AtlasPrimeLabs/public-labs/actions/workflows/verify.yml)

Free, source-linked community resources and inspectable software demonstrations published by Atlas Prime Labs.

**Optional service from Wilke Service Co. — one API, webhook or lead-form problem?** [See the $150 USD diagnostic scope](https://wilkeservices.com/software-diagnostic?utm_source=wilke_public_labs&utm_medium=referral&utm_campaign=software_diagnostic&utm_content=repository_readme). The one-time package covers one agreed JavaScript/Node.js issue: safe reproduction, focused tests, repair notes and one clarification. Implementation is separate. Inquiry first; there is no checkout in this repository.

## Why this repository exists

This repository makes practical resources available without an account and publishes the sources and tests behind them. Dated source observations, explicit unknowns and inspectable software help readers judge what each tool can establish.

## Find a free community resource

Start with the [community guide finder](https://atlasprimelabs.github.io/public-labs/guide-finder/) to browse tasks and named programs, or the [comparison data](https://atlasprimelabs.github.io/public-labs/comparison-data/) to inspect the source-linked records. The comparisons cover selected programs in the United States, Canada, the United Kingdom, Australia and New Zealand, not every location in those countries. Most guides are in English; the Spanish [Milwaukee bulky-item](https://atlasprimelabs.github.io/public-labs/milwaukee-articulos-voluminosos/), [library Wi-Fi hotspot](https://atlasprimelabs.github.io/public-labs/prestamo-wifi-bibliotecas/), and [pet-food donation](https://atlasprimelabs.github.io/public-labs/donar-alimentos-mascotas/) guides share their English guides' underlying policy records. Check the operator's current instructions before making a trip. Published rules are not live availability, and unconfirmed details are not approvals.

### Library sewing-machine access

The [sewing-machine access comparison](https://atlasprimelabs.github.io/public-labs/library-sewing-machine-access/) distinguishes two take-home kits from two on-site workstations in the United States and Canada. It records time limits, materials, beginner help and unresolved booking details. Source review is a dated observation, not live availability.

Run `node scripts/update-library-sewing-machine-access.mjs --check` after a catalog change. The initial page was prepared through the existing pinned Universal PGP adopter and comparison renderer; publication remains a separate release step.

## Live labs

### 01 — Automation Reliability Lab

Interactive browser sandbox demonstrating:

- deterministic workflow state transitions
- bounded retry and fallback recovery
- idempotency / duplicate suppression
- explicit human approval before consequential dispatch
- timestamped, downloadable event receipts
- safe no-side-effect sandbox behavior

**Live demo:** https://atlasprimelabs.github.io/public-labs/automation-reliability-lab/

![Automation Reliability Lab](./automation-reliability-lab/real-demo.png)

### 02 — Windows Process Recovery Watchdog

Real PowerShell watchdog plus an interactive browser mirror demonstrating:

- start when absent
- avoid duplicate starts while healthy
- restart after crash with a fresh PID
- timestamped watchdog receipts
- fixture tests covering all three states

**Live demo:** https://atlasprimelabs.github.io/public-labs/windows-process-recovery-watchdog/

**Public lab index:** https://atlasprimelabs.github.io/public-labs/

### One-Issue Diagnostic Case

Reproduce a synthetic form-to-storage failure, compare a truthful success condition, and inspect downloadable evidence. The case distinguishes HTTP 200 from application acceptance, a saved record and recipient delivery.

**Case demo:** https://atlasprimelabs.github.io/public-labs/diagnostic-case-lab/

The [diagnostic delivery kit](./diagnostic-case-lab/README.md) includes intake, written scope, a printable service-order template, acceptance checks and an offline report builder. Generated reports stay outside the public checkout. The kit does not contact customers, confirm source observations, record payment or approve work automatically.

### 03 — Published Policy Lab

A source-linked checker for selected recycling, notary, printing, borrowing, room-use and mulch tasks at selected sample places and programs across three states. It preserves exclusions, unknown details and the difference between published schedules and live availability. No upload, account, payment or added analytics.

**Live page:** https://atlasprimelabs.github.io/public-labs/published-policy-lab/

See [scope, sources and update procedure](./published-policy-lab/README.md).

### 04 - Repair Café Visit Planner

Compare item rules and check-in instructions at seven repair café programs in the United States, Canada, the United Kingdom and Australia. The [visit planner](https://atlasprimelabs.github.io/public-labs/repair-cafe-planner/) works without JavaScript. See the [source catalog and update procedure](./repair-cafe-planner/README.md).

### 05 - Animal Shelter Linen Donation Guide

Compare what seven shelters publish about linen donations and find their drop-off instructions. The [guide](https://atlasprimelabs.github.io/public-labs/shelter-linen-guide/) groups rules by item and keeps animal-care drop-off separate from resale. See the [source catalog and update procedure](./shelter-linen-guide/README.md).

### 06 - Bulky Pickup and Drop-Off

Compare municipal routes for common items and cleanout loads in the City of Milwaukee and the City of Wauwatosa. See the [bulky item guide](https://atlasprimelabs.github.io/public-labs/milwaukee-bulky-items/) and its [reviewed sources](./milwaukee-bulky-items/README.md).

### 07 - Food-Scrap Drop-Off

Compare five materials across six named public drop-off programs, including raw meat, brown paper bags and certified compostable liners. Open the [food-scrap guide](https://atlasprimelabs.github.io/public-labs/food-scrap-drop-off/) or the [source catalog](./food-scrap-drop-off/README.md).

### 08 - Library Document Scanning

Compare scanning methods, library card requirements and scanner sizes at seven libraries. Open the [guide](https://atlasprimelabs.github.io/public-labs/library-scanning/) or its [source data](./library-scanning/README.md).

### Library museum passes and timed tickets

Check when the library pass and venue ticket are separate, where to redeem the pass and whether a physical pass needs to be returned. Open the [museum pass guide](https://atlasprimelabs.github.io/public-labs/library-museum-passes/) or its [source data](./library-museum-passes/README.md).

## Run locally

```bash
npm test
python -m http.server 8080
```

Then open a lab:

- `http://localhost:8080/automation-reliability-lab/`
- `http://localhost:8080/windows-process-recovery-watchdog/`
- `http://localhost:8080/diagnostic-case-lab/`
- `http://localhost:8080/published-policy-lab/`
- `http://localhost:8080/repair-cafe-planner/`
- `http://localhost:8080/shelter-linen-guide/`
- `http://localhost:8080/milwaukee-bulky-items/`
- `http://localhost:8080/milwaukee-articulos-voluminosos/`
- `http://localhost:8080/milwaukee-cleanout-floor-handoff/`
- `http://localhost:8080/food-scrap-drop-off/`
- `http://localhost:8080/library-scanning/`
- `http://localhost:8080/library-museum-passes/`
- `http://localhost:8080/library-seed-borrowing/`
- `http://localhost:8080/tool-library-borrowing/`
- `http://localhost:8080/library-sensory-spaces/`
- `http://localhost:8080/eyeglass-donation-rules/`
- `http://localhost:8080/library-hotspot-lending/`
- `http://localhost:8080/prestamo-wifi-bibliotecas/`
- `http://localhost:8080/pet-food-donation-rules/`
- `http://localhost:8080/donar-alimentos-mascotas/`
- `http://localhost:8080/guide-finder/`
- `http://localhost:8080/comparison-data/`
- `http://localhost:8080/library-instrument-borrowing/`
- `http://localhost:8080/used-bicycle-donations/`
- `http://localhost:8080/library-memory-labs/`
- `http://localhost:8080/household-document-shredding/`
- `http://localhost:8080/library-state-park-passes/`
- `http://localhost:8080/home-energy-tool-lending/`
- `http://localhost:8080/milwaukee-junk-removal/`
- `http://localhost:8080/estimate-change-calculator/`
- `http://localhost:8080/hardwood-finish-return/`

See [how to verify the public comparisons and trace a source change](./COMPARISON-MAINTENANCE.md).

## Windows watchdog fixture

On Windows PowerShell:

```powershell
.\windows-process-recovery-watchdog\powershell\Test-ProcessWatchdog.ps1
```

## Truth boundary

These are public capability demonstrations, not paid-client production deployments, customer data, or claims of external ROI. External side effects in browser labs are deliberately simulated.

## Public-safety boundary

This repository is intentionally separate from private Wilke ecosystem repositories. It must not contain:

- credentials, tokens, cookies, or secrets
- customer or prospect private data
- private architecture or internal controller state
- absolute workstation paths
- private email addresses
- proprietary source copied from private repositories without review

## Work with me

Start with the [diagnostic scope and free handoff checklist](https://wilkeservices.com/software-diagnostic). Review the explicitly [fictional sample handoff](https://wilkeservices.com/downloads/api-webhook-diagnostic-sample.txt) before discussing a project. Written scope, permitted access, timing and payment arrangements are agreed before work begins. This diagnostic does not include Windows administration or production implementation.

Found these labs through Upwork? Keep pre-contract discussion and payment in the existing Upwork conversation. Do not use the direct-site contact route to move a marketplace relationship off-platform.

The [public sitemap](https://atlasprimelabs.github.io/public-labs/sitemap.xml) lists the current published site URLs; consult the sitemap itself for the current inventory rather than relying on a count in this README. Its presence and the pages' metadata do not prove search indexing, visitors or conversions.

Subscribe to the [community guide updates feed](https://atlasprimelabs.github.io/public-labs/guide-updates.xml) in an RSS reader. Existing items retain their original unique IDs and publication dates when the site moves; their links point to the current home. Retained URL-shaped IDs are marked `isPermaLink="false"` because the old Pages URLs do not redirect. New items use their new-home URL as an ID. Deployment verification is recorded separately.

## License

MIT. See [LICENSE](./LICENSE).
