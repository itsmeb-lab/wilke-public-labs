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

## Inspect a prepared comparison through the shared review gate

`scripts/review-pgp-comparisons.mjs` consumes an existing prepared comparison without rerendering it. It verifies the four retained files, original source inputs and opportunity selection, derives a versioned review subject from their exact identities, and invokes SaaS Factory's real publication-review gate. The gate is pinned to merged Factory commit `106c1bf370a38a02728e143b2455785bb3aea92a`, with both source blobs checked before execution. Keep those two private source files beside the six existing opportunity-engine files in the authorized Factory source directory; neither implementation is vendored into this public repository.

Use the manifest SHA-256 from the **separately retained preparation result**, not a value freshly calculated from a potentially changed batch. The command rejects a changed artifact even if its manifest was also edited to match. Original source paths may point to the retained checkout used for preparation; they need not point to today's working tree.

```sh
node scripts/review-pgp-comparisons.mjs \
  --engine-source /path/to/saas-factory/packages/universal-pgp/src \
  --batch /path/to/private-review/comparison-batch \
  --slug library-hotspot-lending \
  --manifest-sha256 SHA256_FROM_RETAINED_PREPARATION_RESULT \
  --labs-root /path/to/original-labs-source \
  --definitions /path/to/original-inputs/scripts/pgp-comparison-batch.json \
  --adapter-source /path/to/original-adapter/scripts/prepare-pgp-comparisons.mjs
```

The JSON result goes to standard output. It includes the computed subject identity/fingerprint, original manifest digest, four actual file hashes, source lineage, exact gate source identities and gate result. It writes no batch, source or review files. Keep its output private with the existing work receipt. Copying an unchanged batch to another directory preserves the subject identity; adding review evidence does not alter the immutable preparation manifest.

This subject is a **Labs rendered-artifact bundle**. It is not a Factory Slice 7 `PublicationCandidate`; the upstream Factory draft-validation and packaging stages have not run. Hash matches also do not establish source truth or current program availability.

### Authenticity remains a required boundary

Existing preparation manifests do not record the authoring/generation actor. Omission remains `null` and produces a hold. An optional `--generation-actor` accepts an identity from a real authoring record for consistency checks, but records it as **caller-declared and unverified**. It does not silently substitute the renderer, the owner or a model name.

An optional `--reviews /path/to/private/receipts.json` accepts an array of the shared gate's review receipts. Candidate IDs and fingerprints in those receipts must match the values computed by this command. The file cannot select the subject or supply a prior approval instead. The gate rejects missing evidence, duplicate runs/reviewers/model lineages, wrong bindings, self-review and material disagreements.

**The command's overall disposition remains `HOLD`.** JSON fields such as `verified: true` cannot authenticate a model run or its independence. Until an authenticated collection path is connected, the outer result records zero authenticated reviews—even if the nested gate finds three structurally consistent declarations. Synthetic passing receipts qualify code only. This is a consumer of the review mechanism, not a completed publication pipeline or a grant of publication authority.

Exit status **2** means a completed inspection with review/authenticity holds; **1** means refused or invalid input. Both stop a chained publication command. Every result retains `productionPublicationAuthorized: false`. The command does not control every manual repository merge or the existing branch-based Pages deployment; release enforcement and the other publication checks remain separate work.

Public CI checks artifact binding, refusal cases and the outer authenticity boundary using invented fixtures. Cross-repository integration with the actual private gate is qualified separately in an authorized workspace. No credentials or private Factory source are added to public CI.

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
