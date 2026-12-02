import { createHash } from 'node:crypto';
import { lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { contained, ENGINE_COMMIT, ENGINE_FILES, loadPinnedEngine } from './prepare-pgp-comparisons.mjs';

// Import the shared implementation from its authorized private checkout. The
// implementation is not copied into this public repository or fetched by CI.
export const REVIEW_GATE_COMMIT = '106c1bf370a38a02728e143b2455785bb3aea92a';
export const REVIEW_GATE_FILES = Object.freeze({
  'publicationReviewGate.ts': '283d6ea9f9ffac2a49310e17d5985735aae3b1f9',
  'publicationReviewGateTypes.ts': 'aafc01d45ef4dfdb4db4ad65cad20cb594a181e5',
});
const PROJECT = 'wilke-public-labs';
const SUBJECT_SCHEMA = 'atlas-labs-prepared-comparison-v1';
const RECEIPT_SCHEMA = 'atlas-labs-comparison-review-v1';
const HASH = /^[a-f0-9]{64}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const gitBlob = (value) => createHash('sha1').update('blob ' + value.length + '\0').update(value).digest('hex');
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const identity = (value) => typeof value === 'string' && value.trim().length > 0;
const canonical = (value) => Array.isArray(value)
  ? '[' + value.map(canonical).join(',') + ']'
  : record(value)
    ? '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
    : JSON.stringify(value);

export class ReviewIntegrityError extends Error {
  constructor(code) { super(code); this.name = 'ReviewIntegrityError'; this.code = code; }
}
function requireValue(condition, code) { if (!condition) throw new ReviewIntegrityError(code); }
function readBytes(path, code) {
  try {
    requireValue(lstatSync(path).isFile(), code);
    return readFileSync(path);
  } catch { throw new ReviewIntegrityError(code); }
}
function readJson(bytes, code) {
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { throw new ReviewIntegrityError(code); }
}
function resolveRoot(path, code) {
  try { return realpathSync(path); }
  catch { throw new ReviewIntegrityError(code); }
}
function readContained(root, relativePath, code) {
  const file = resolve(root, relativePath);
  requireValue(contained(root, file), code);
  let real;
  try { real = realpathSync(file); }
  catch { throw new ReviewIntegrityError(code); }
  requireValue(real === file && contained(root, real), code);
  return readBytes(file, code);
}

export async function loadPinnedReviewGate(sourceDirectory) {
  const source = resolveRoot(sourceDirectory, 'GATE_SOURCE_UNAVAILABLE');
  const work = mkdtempSync(join(tmpdir(), 'atlas-pgp-review-source-'));
  const hashes = {};
  try {
    // Verify both source files before executing either one.
    const sources = Object.entries(REVIEW_GATE_FILES).map(([name, expected]) => {
      const bytes = readContained(source, name, 'GATE_SOURCE_UNAVAILABLE');
      requireValue(gitBlob(bytes) === expected, 'GATE_SOURCE_MISMATCH');
      hashes[name] = { gitBlob: expected, sha256: sha256(bytes), bytes: bytes.length };
      return [name, bytes];
    });
    for (const [name, bytes] of sources) {
      const executable = stripTypeScriptTypes(bytes.toString('utf8'), { mode: 'strip' });
      writeFileSync(join(work, name.replace(/\.ts$/, '.mjs')), executable);
      hashes[name].executableSha256 = sha256(executable);
    }
    const gate = await import(pathToFileURL(join(work, 'publicationReviewGate.mjs')).href);
    requireValue(typeof gate.evaluatePublicationReviewGate === 'function', 'GATE_EXPORT_MISSING');
    return { gate, hashes, dispose: () => rmSync(work, { recursive: true, force: true }) };
  } catch (error) {
    rmSync(work, { recursive: true, force: true });
    throw error;
  }
}

/** Verify the retained artifacts against a separately retained manifest digest.
 * This is a Labs rendered-artifact subject, not a Factory Slice 7 candidate.
 * The supplied original inputs are read for identity checks, never executed.
 */
export function inspectPreparedComparison({ batch, slug, expectedManifestSha256, labsRoot, definitionsPath, adapterSource, generationActorId = null }) {
  requireValue(typeof slug === 'string' && SLUG.test(slug), 'INVALID_SLUG');
  requireValue(typeof expectedManifestSha256 === 'string' && HASH.test(expectedManifestSha256), 'MANIFEST_ANCHOR_REQUIRED');
  requireValue(generationActorId === null || identity(generationActorId), 'INVALID_GENERATION_ACTOR');
  const out = resolveRoot(batch, 'BATCH_UNAVAILABLE');
  const manifestBytes = readContained(out, 'batch-manifest.json', 'MANIFEST_UNAVAILABLE');
  const manifestSha256 = sha256(manifestBytes);
  requireValue(manifestSha256 === expectedManifestSha256, 'MANIFEST_ANCHOR_MISMATCH');
  const manifest = readJson(manifestBytes, 'INVALID_MANIFEST_JSON');
  requireValue(record(manifest) && manifest.schema === 'atlas-pgp-comparison-batch-v1' &&
    manifest.project === PROJECT && manifest.publicationAuthorized === false &&
    Array.isArray(manifest.entries) && record(manifest.sourceIdentity), 'INVALID_MANIFEST');
  const seen = new Set();
  for (const entry of manifest.entries) {
    requireValue(record(entry) && typeof entry.slug === 'string' && SLUG.test(entry.slug) && !seen.has(entry.slug), 'AMBIGUOUS_MANIFEST_ENTRIES');
    seen.add(entry.slug);
  }
  const entry = manifest.entries.find((item) => item.slug === slug);
  requireValue(entry && entry.status === 'prepared' && entry.selection === 'CREATE_CANDIDATE' &&
    entry.publicationAuthorized === false && entry.deployed === false && identity(entry.opportunityId) &&
    HASH.test(entry.catalogSha256) && record(entry.outputs) &&
    Number.isSafeInteger(entry.recordCount) && entry.recordCount > 0 &&
    Number.isSafeInteger(entry.unknownCount) && entry.unknownCount >= 0 && entry.unknownCount <= entry.recordCount, 'ENTRY_NOT_PREPARED');
  const expectedPaths = ['catalog.json', 'comparison.csv', 'index.html', 'selection.json'].map((name) => slug + '/' + name).sort();
  requireValue(canonical(Object.keys(entry.outputs).sort()) === canonical(expectedPaths), 'INVALID_OUTPUT_SET');
  const outputBytes = new Map();
  const outputs = expectedPaths.map((path) => {
    requireValue(typeof entry.outputs[path] === 'string' && HASH.test(entry.outputs[path]), 'INVALID_OUTPUT_HASH');
    const bytes = readContained(out, path, 'OUTPUT_UNAVAILABLE_OR_ALIASED');
    const digest = sha256(bytes);
    requireValue(digest === entry.outputs[path], 'OUTPUT_HASH_MISMATCH');
    outputBytes.set(path, bytes);
    return { path, bytes: bytes.length, sha256: digest };
  });
  requireValue(entry.catalogSha256 === entry.outputs[slug + '/catalog.json'], 'CATALOG_BINDING_MISMATCH');
  const catalog = readJson(outputBytes.get(slug + '/catalog.json'), 'INVALID_CATALOG_JSON');
  const selection = readJson(outputBytes.get(slug + '/selection.json'), 'INVALID_SELECTION_JSON');
  const decision = selection?.result?.decisions?.[0];
  requireValue(record(catalog) && record(catalog.sources) && Array.isArray(catalog.operators) && Array.isArray(catalog.tasks), 'INVALID_CATALOG');
  requireValue(selection?.result?.projectId === PROJECT && selection.result.productionPublicationAuthorized === false &&
    Array.isArray(selection.result.decisions) && selection.result.decisions.length === 1 &&
    decision?.opportunityId === entry.opportunityId && decision.disposition === 'CREATE_CANDIDATE' &&
    decision.target?.topicEntityId === slug && decision.pageFamilyId === 'source-backed-comparison' &&
    decision.publication?.productionPublicationAuthorized === false &&
    canonical(selection.catalogSourceReferences) === canonical(catalog.sources) &&
    Array.isArray(decision.supportingEvidenceIds) && decision.supportingEvidenceIds.includes(slug + ':catalog:' + entry.catalogSha256), 'SELECTION_BINDING_MISMATCH');
  requireValue(entry.recordCount === catalog.operators.length * catalog.tasks.length, 'RECORD_COUNT_MISMATCH');

  const source = manifest.sourceIdentity;
  requireValue(source.engineCommit === ENGINE_COMMIT && record(source.engineFiles) &&
    canonical(Object.keys(source.engineFiles).sort()) === canonical(Object.keys(ENGINE_FILES).sort()), 'ENGINE_LINEAGE_MISMATCH');
  for (const [name, pin] of Object.entries(ENGINE_FILES)) {
    const file = source.engineFiles[name];
    requireValue(record(file) && file.gitBlob === pin && HASH.test(file.sha256) && HASH.test(file.executableSha256) &&
      Number.isSafeInteger(file.bytes) && file.bytes > 0, 'ENGINE_LINEAGE_MISMATCH');
  }
  const labs = resolveRoot(labsRoot, 'ORIGINAL_SOURCE_UNAVAILABLE');
  for (const [field, path] of [
    ['rendererSha256', 'scripts/organizer-comparison.mjs'],
    ['policySha256', 'published-policy-lab/engine.mjs'],
    ['registrySha256', 'scripts/review-comparisons.mjs'],
  ]) {
    requireValue(typeof source[field] === 'string' && HASH.test(source[field]) &&
      sha256(readContained(labs, path, 'ORIGINAL_SOURCE_UNAVAILABLE')) === source[field], 'ORIGINAL_SOURCE_MISMATCH');
  }
  const originalAdapter = readBytes(adapterSource, 'ORIGINAL_ADAPTER_UNAVAILABLE');
  const definitionsBytes = readBytes(definitionsPath, 'ORIGINAL_DEFINITIONS_UNAVAILABLE');
  requireValue(sha256(originalAdapter) === source.adapterSha256 && sha256(definitionsBytes) === source.definitionsSha256, 'ORIGINAL_SOURCE_MISMATCH');
  const definitions = readJson(definitionsBytes, 'INVALID_DEFINITIONS_JSON');
  requireValue(Array.isArray(definitions) && definitions.every(record), 'INVALID_DEFINITIONS');
  const matches = definitions.filter((item) => item.slug === slug);
  requireValue(matches.length === 1 && identity(matches[0].catalog), 'DEFINITION_BINDING_MISMATCH');
  // The established definitions live in <source-root>/scripts and reference
  // catalogs inside that source root. Do not follow catalog paths outside it.
  const definitionsFile = resolveRoot(definitionsPath, 'ORIGINAL_DEFINITIONS_UNAVAILABLE');
  const definitionsRoot = dirname(dirname(definitionsFile));
  const catalogFile = resolve(dirname(definitionsFile), matches[0].catalog);
  requireValue(contained(definitionsRoot, catalogFile), 'CATALOG_SOURCE_OUTSIDE_ROOT');
  const originalCatalog = readContained(definitionsRoot, catalogFile, 'ORIGINAL_CATALOG_UNAVAILABLE');
  requireValue(sha256(originalCatalog) === entry.catalogSha256, 'ORIGINAL_CATALOG_MISMATCH');

  const subject = {
    schema: SUBJECT_SCHEMA, project: PROJECT, slug, opportunityId: entry.opportunityId,
    generationActorId, generationProvenance: generationActorId === null ? 'missing' : 'caller-declared-unverified',
    sourceIdentity: source, catalogSha256: entry.catalogSha256,
    recordCount: entry.recordCount, unknownCount: entry.unknownCount, outputs,
  };
  const candidateFingerprint = sha256(canonical(subject));
  const candidateId = SUBJECT_SCHEMA + ':' + PROJECT + ':' + slug + ':' + candidateFingerprint;
  return { subject, candidateId, candidateFingerprint, manifestSha256 };
}

/** A JSON file can supply claims, not authenticated model runs. Keep this
 * operational boundary held even if the shared gate finds three structurally
 * consistent receipts. No self-asserted flag or prior result upgrades trust.
 */
export function buildReviewReceipt({ inspection, gateResult, gateHashes, reviewInputSha256 = null, suppliedReviewCount = 0 }) {
  requireValue(gateResult?.productionPublicationAuthorized === false && gateResult.candidateId === inspection.candidateId &&
    gateResult.candidateFingerprint === inspection.candidateFingerprint && gateResult.generationActorId === inspection.subject.generationActorId,
  'GATE_RESULT_BINDING_MISMATCH');
  const reasons = new Set(gateResult.reasonCodes);
  reasons.add('AUTHENTICATED_REVIEW_COLLECTION_REQUIRED');
  reasons.add(inspection.subject.generationActorId === null ? 'GENERATION_ACTOR_NOT_RECORDED' : 'GENERATION_PROVENANCE_UNVERIFIED');
  return {
    schema: RECEIPT_SCHEMA, disposition: 'HOLD', reasonCodes: [...reasons].sort(),
    subjectKind: 'Labs rendered-artifact bundle', factorySlice6And7: 'NOT_PRODUCED',
    subject: inspection.subject,
    candidateId: inspection.candidateId,
    candidateFingerprint: inspection.candidateFingerprint,
    manifestSha256: inspection.manifestSha256,
    reviewGate: { commit: REVIEW_GATE_COMMIT, files: gateHashes, result: gateResult },
    reviewInput: { sha256: reviewInputSha256, suppliedReviewCount, authenticatedReviewCount: 0, provenance: 'UNAUTHENTICATED_INPUT' },
    consumerSha256: sha256(readFileSync(fileURLToPath(import.meta.url))),
    productionPublicationAuthorized: false,
  };
}

export async function reviewPreparedComparison(options) {
  const inspection = inspectPreparedComparison(options);
  let opportunity;
  try { opportunity = await loadPinnedEngine(options.engineSource); }
  catch { throw new ReviewIntegrityError('OPPORTUNITY_ENGINE_SOURCE_UNAVAILABLE_OR_MISMATCH'); }
  try {
    requireValue(canonical(opportunity.hashes) === canonical(inspection.subject.sourceIdentity.engineFiles), 'EXECUTED_ENGINE_LINEAGE_MISMATCH');
  } finally { opportunity.dispose(); }
  const pinned = await loadPinnedReviewGate(options.engineSource);
  try {
    const bytes = options.reviewsPath ? readBytes(options.reviewsPath, 'REVIEW_INPUT_UNAVAILABLE') : null;
    const reviews = bytes ? readJson(bytes, 'INVALID_REVIEW_INPUT_JSON') : [];
    requireValue(Array.isArray(reviews), 'REVIEW_ARRAY_REQUIRED');
    const gateResult = pinned.gate.evaluatePublicationReviewGate({
      candidateId: inspection.candidateId, candidateFingerprint: inspection.candidateFingerprint,
      generationActorId: inspection.subject.generationActorId, reviews,
    });
    return buildReviewReceipt({ inspection, gateResult, gateHashes: pinned.hashes,
      reviewInputSha256: bytes ? sha256(bytes) : null, suppliedReviewCount: reviews.length });
  } finally { pinned.dispose(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const required = new Set(['--engine-source', '--batch', '--slug', '--manifest-sha256', '--labs-root', '--definitions', '--adapter-source']);
    const allowed = new Set([...required, '--reviews', '--generation-actor']);
    const options = {};
    for (let index = 2; index < process.argv.length; index += 2) {
      const key = process.argv[index], value = process.argv[index + 1];
      requireValue(allowed.has(key) && !Object.hasOwn(options, key) && identity(value) && !value.startsWith('--'), 'INVALID_COMMAND_OPTIONS');
      options[key] = value;
    }
    requireValue([...required].every((key) => options[key]), 'MISSING_COMMAND_OPTION');
    const receipt = await reviewPreparedComparison({
      engineSource: options['--engine-source'], batch: options['--batch'], slug: options['--slug'],
      expectedManifestSha256: options['--manifest-sha256'], labsRoot: options['--labs-root'],
      definitionsPath: options['--definitions'], adapterSource: options['--adapter-source'],
      reviewsPath: options['--reviews'], generationActorId: options['--generation-actor'] ?? null,
    });
    console.log(JSON.stringify(receipt, null, 2));
    process.exitCode = 2; // HOLD must stop a chained publication command.
  } catch (error) {
    console.log(JSON.stringify({ schema: RECEIPT_SCHEMA, disposition: 'HOLD',
      reasonCodes: [error instanceof ReviewIntegrityError ? error.code : 'REVIEW_INSPECTION_FAILED'],
      productionPublicationAuthorized: false }, null, 2));
    process.exitCode = 1;
  }
}
