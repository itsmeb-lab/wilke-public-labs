# Public Labs consumer of Universal PGP

`scripts/prepare-pgp-comparisons.mjs` invokes the existing SaaS Factory opportunity engine and passes eligible comparison catalogs to Public Labs' existing `organizer-comparison.mjs` renderer. It is an offline batch command, with no model calls, network access, CMS connection or scheduler.

## Required source and runtime

The executed integration uses Node **24.22.3** and the six runtime source files from SaaS Factory commit `5520146ec91a22abc5355e0a95fae3261d9ad37d`, under `packages/universal-pgp/src`. The command verifies their exact Git blob identities before executing them. It uses Node's built-in TypeScript syntax erasure, which is currently experimental, then maps local module extensions. It does not install a compiler or change the original engine source. The Factory source stays in its original repository; it is not redistributed in Public Labs.

The shared engine identifies an eligible candidate. Its `productionPublicationAuthorized` value remains false. A separate release owner must review the catalog, page and applicable checks before publication.

## Prepare a reviewed catalog batch

Read the current guide registry and check for an existing resource before adding a definition. Each entry in `scripts/pgp-comparison-batch.json` supplies reader-facing copy, source-linked limitations and the catalog location. Keep existing topic/guide IDs stable. The initial hotspot and pet-food entries represent owner-directed editorial work, not measured keyword demand or observed customer traffic.

```sh
node scripts/prepare-pgp-comparisons.mjs \
  --engine-source /path/to/saas-factory/packages/universal-pgp/src \
  --labs-root /path/to/wilke-public-labs \
  --definitions /path/to/wilke-public-labs/scripts/pgp-comparison-batch.json \
  --output /path/to/private-review/comparison-batch
```

Use a trusted parent and one writer. The output must be outside the public checkout; existing aliases are resolved before the check. The two topics already present in a published registry are held for consolidation rather than recreated. Other eligible entries continue. This command only renders `CREATE_CANDIDATE`; refresh work uses the existing per-guide update commands and normal review.

An unchanged replay verifies all retained output hashes and writes nothing. Changed inputs require a separate reviewed output revision. Altered engine bytes or retained outputs are refused. A process interruption before the manifest is saved leaves unrecorded files that are refused on replay; automatic crash recovery and concurrent-writer safety are not claimed.

The output manifest binds the exact engine, adapter, registry, renderer, policy module, definitions, catalogs and generated files. Keep it with the existing work receipt. Do not copy its selection receipts into reader-facing pages or interpret a retained hash as proof of current availability, source truth or publication.

## Maintain the published guides

The hotspot and pet-food update scripts reuse the existing comparison projection:

```sh
node scripts/update-library-hotspot-lending.mjs --check
node scripts/update-pet-food-donation-rules.mjs --check
node scripts/update-guide-finder.mjs --check
node scripts/update-comparison-data.mjs --check
node scripts/export-wordpress-comparison.mjs --check
```

After a relevant source change, review the affected catalog and use the corresponding `--write` commands. The Page Generator Pro CSV exchange remains `STAGING_DRAFT_ONLY`; generating it is not proof of WordPress import, original Page Generator Pro compatibility or a public WordPress release.

Public-source facts and limitations remain in the catalog and guide. Missing answers render as Unconfirmed. Source review dates are observations of the retrieved documents, not promises of live inventory or policy-effective dates.
