# Verify or refresh a public comparison

The public comparisons share a data projection and retain their own operator rules and URLs.

## After a source changes

Run this read-only command with the operator URL:

```sh
node scripts/review-comparisons.mjs --source https://repaircafesf.org/faq
```

The result lists the rules, preparing-for-the-visit instructions, and operator links that cite the source. It flags links in the surrounding guide, where fee differences and alternate routes can also depend on the original page. Reopen the operator pages, update the affected facts and their real review dates, and regenerate the guide with its documented command. The source lookup does not read the operator’s site or apply edits.

To list sources reviewed before a particular date:

```sh
node scripts/review-comparisons.mjs --reviewed-before 2026-11-26
```

Use the result to prioritize rereads. A listed source has an older review date. It may still be current.

## After a Pages deployment

```sh
node scripts/review-comparisons.mjs --served
```

Run this from the exact deployed revision. It checks the canonical public comparison pages, their CSV downloads, the landing pages, the Milwaukee handoff and its print stylesheet, wood-chip assets, the community guide finder and its assets, and the sitemap against the checked-out files. It uses ordinary read-only HTTP requests and returns an error for redirects, unavailable URLs, stale responses, or mismatched content. It also checks canonical HTML and flags page-level indexing exclusions. Run `--robots` for the hosting origin’s robots.txt response. These checks cannot report indexing, sessions or referrals.

## WordPress staging

The [Page Generator Pro exchange](./wordpress-exchange/README.md) preserves one draft row per guide. Regenerate and check its CSV when changing the published HTML. The original site remains the canonical reference.

Answer-card fragments use the stable task and operator IDs. Use the section URL to compare several providers, or the linked provider heading to share a specific card. Keep existing IDs when updating wording or evidence.

Refresh the public finder when a guide, task or named route changes. Update the synonyms and region labels in `scripts/update-guide-finder.mjs` as needed, then run it with `--write`. The command refreshes both the static browse links and the local search data. Run `--check` before release.

The Spanish Milwaukee guide uses the same route, task, source and status records as the English guide. When the English catalog changes, review every affected Spanish entry, replace the catalog hash in the translation file with that reviewed snapshot’s hash, and run `node scripts/update-milwaukee-bulky-es.mjs --write`. The reciprocal language links are checked separately from the canonical links.

Refresh the combined data with `node scripts/update-comparison-data.mjs --write` after any catalog change. The CSV, JSON and published summary derive from the same records as the individual comparisons. The Spanish edition uses the English comparison source records and does not multiply those records.

### Spanish hotspot projection

The existing English hotspot catalog is the sole policy inventory. After a source change, review the Spanish dictionary and update its source blob identity, regenerate with `node scripts/update-library-hotspot-es.mjs --write`, and check both language views, reciprocal language links and finder routes before release. No extra records are counted in the combined dataset.

### Spanish pet-food donation projection

The Spanish pet-food guide uses the existing `pet-food-donation-rules/catalog.json` records. Review every affected dictionary entry, update its source blob identity, and run `node scripts/update-pet-food-es.mjs --write`. Source-change review includes the Spanish page and download without adding another comparison inventory. Check the static notices outside the generated block as well: City of Charlotte source unavailability and the separate Humane Society of Charlotte assistance pause can change independently of donation rules. Preserve each source's actual review date and unresolved answers until the source supports a correction. Recheck reciprocal language links, Spanish finder links and the CSV before release.
