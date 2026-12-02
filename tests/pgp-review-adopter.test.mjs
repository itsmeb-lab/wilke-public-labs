import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_COMMIT, ENGINE_FILES } from '../scripts/prepare-pgp-comparisons.mjs';
import { buildReviewReceipt, inspectPreparedComparison, loadPinnedReviewGate, ReviewIntegrityError } from '../scripts/review-pgp-comparisons.mjs';

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const put = (path, bytes) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes); };
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

// Invented data exercises the public adapter's integrity checks. These are
// not real opportunity selections, frontier reviews or provider evidence.
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'atlas-pgp-review-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const labsRoot = join(root, 'source'), batch = join(root, 'batch'), slug = 'fixture-guide';
  const definitionsPath = join(labsRoot, 'scripts/definitions.json');
  const adapterSource = join(labsRoot, 'scripts/original-adapter.mjs');
  const sources = { fixture: { label: 'Invented fixture', url: 'https://example.invalid/fixture', checkedOn: '2026-12-01' } };
  const catalog = json({ sources, operators: [{ id: 'fictional' }], tasks: [{ id: 'fictional-question' }] });
  const catalogHash = sha(catalog);
  const opportunityId = 'universal-pgp-opportunity-v1:wilke-public-labs:' + slug + ':source-backed-comparison:_';
  const selection = json({ catalogSourceReferences: sources, result: {
    projectId: 'wilke-public-labs', productionPublicationAuthorized: false,
    decisions: [{ opportunityId, disposition: 'CREATE_CANDIDATE', target: { topicEntityId: slug },
      pageFamilyId: 'source-backed-comparison', publication: { productionPublicationAuthorized: false },
      supportingEvidenceIds: [slug + ':catalog:' + catalogHash] }],
  } });
  const files = { 'catalog.json': catalog, 'index.html': '<!doctype html><title>Invented test</title>', 'comparison.csv': 'question,answer\nfictional,unknown\n', 'selection.json': selection };
  for (const [name, content] of Object.entries(files)) put(join(batch, slug, name), content);
  put(join(labsRoot, slug, 'catalog.json'), catalog);
  put(adapterSource, '// invented adapter input, never executed\n');
  put(definitionsPath, json([{ slug, catalog: '../' + slug + '/catalog.json' }]));
  const sourceIdentity = { engineCommit: ENGINE_COMMIT,
    engineFiles: Object.fromEntries(Object.entries(ENGINE_FILES).map(([name, gitBlob]) => [name, { gitBlob, sha256: '1'.repeat(64), executableSha256: '2'.repeat(64), bytes: 1 }])),
    adapterSha256: sha(readFileSync(adapterSource)), definitionsSha256: sha(readFileSync(definitionsPath)),
  };
  for (const [field, path] of [['rendererSha256', 'scripts/organizer-comparison.mjs'], ['registrySha256', 'scripts/review-comparisons.mjs'], ['policySha256', 'published-policy-lab/engine.mjs']]) {
    put(join(labsRoot, path), '// invented ' + field + '\n');
    sourceIdentity[field] = sha(readFileSync(join(labsRoot, path)));
  }
  const manifest = { schema: 'atlas-pgp-comparison-batch-v1', project: 'wilke-public-labs', sourceIdentity,
    entries: [{ slug, catalogSha256: catalogHash, opportunityId, selection: 'CREATE_CANDIDATE', status: 'prepared', recordCount: 1, unknownCount: 1,
      outputs: Object.fromEntries(Object.entries(files).map(([name, content]) => [slug + '/' + name, sha(content)])), publicationAuthorized: false, deployed: false }],
    publicationAuthorized: false };
  const manifestPath = join(batch, 'batch-manifest.json');
  put(manifestPath, json(manifest));
  const options = { batch, slug, labsRoot, definitionsPath, adapterSource, expectedManifestSha256: sha(readFileSync(manifestPath)) };
  const saveManifest = () => put(manifestPath, json(manifest));
  // Reanchoring below is an explicit unit-test setup action, not a consumer
  // behavior. It permits deeper admission checks after a malformed fixture.
  const reanchorFixture = () => { saveManifest(); options.expectedManifestSha256 = sha(readFileSync(manifestPath)); };
  return { root, options, manifest, manifestPath, saveManifest, reanchorFixture };
}
function refuses(fn, code) {
  assert.throws(fn, (error) => error instanceof ReviewIntegrityError && error.code === code);
}
function fixtureGateResult(inspection, extras = {}) {
  return { candidateId: inspection.candidateId, candidateFingerprint: inspection.candidateFingerprint,
    generationActorId: inspection.subject.generationActorId, disposition: 'READY_FOR_PUBLICATION_DECISION',
    reasonCodes: [], qualifyingReviewIds: ['fixture-a', 'fixture-b', 'fixture-c'], independentReviewCount: 3,
    reconciledDecision: 'PASS_THREE_INDEPENDENT_FRONTIER_REVIEWS', productionPublicationAuthorized: false, ...extras };
}

test('inspection binds four actual files and leaves missing generation identity null', (t) => {
  const f = fixture(t), result = inspectPreparedComparison(f.options);
  assert.equal(result.subject.outputs.length, 4);
  assert.equal(result.subject.generationActorId, null);
  assert.equal(result.subject.generationProvenance, 'missing');
  assert.match(result.candidateFingerprint, /^[a-f0-9]{64}$/);
  assert.ok(result.candidateId.endsWith(':' + result.candidateFingerprint));
  assert.equal(result.manifestSha256, f.options.expectedManifestSha256);
});

test('unchanged replay and relocation preserve the subject without writes', (t) => {
  const f = fixture(t), paths = [f.manifestPath, ...Object.keys(f.manifest.entries[0].outputs).map((path) => join(f.options.batch, path))];
  const snapshot = () => paths.map((path) => [sha(readFileSync(path)), statSync(path).mtimeMs]);
  const before = snapshot(), first = inspectPreparedComparison(f.options);
  assert.deepEqual(inspectPreparedComparison(f.options), first);
  assert.deepEqual(snapshot(), before);
  const moved = join(f.root, 'relocated');
  cpSync(f.options.batch, moved, { recursive: true });
  assert.deepEqual(inspectPreparedComparison({ ...f.options, batch: moved }), first);
});

test('a separately retained manifest anchor is mandatory', (t) => {
  const f = fixture(t);
  for (const expectedManifestSha256 of [undefined, null, '', 'not-a-digest']) refuses(() => inspectPreparedComparison({ ...f.options, expectedManifestSha256 }), 'MANIFEST_ANCHOR_REQUIRED');
  refuses(() => inspectPreparedComparison({ ...f.options, expectedManifestSha256: '0'.repeat(64) }), 'MANIFEST_ANCHOR_MISMATCH');
});

for (const name of ['index.html', 'comparison.csv', 'catalog.json', 'selection.json']) {
  test('changed ' + name + ' is rejected against the anchored output', (t) => {
    const f = fixture(t);
    put(join(f.options.batch, f.options.slug, name), 'altered bytes');
    refuses(() => inspectPreparedComparison(f.options), 'OUTPUT_HASH_MISMATCH');
  });
}

test('editing both HTML and its manifest cannot replace the prior preparation', (t) => {
  const f = fixture(t), path = f.options.slug + '/index.html';
  put(join(f.options.batch, path), 'coordinated alteration');
  f.manifest.entries[0].outputs[path] = sha('coordinated alteration');
  f.saveManifest();
  refuses(() => inspectPreparedComparison(f.options), 'MANIFEST_ANCHOR_MISMATCH');
});

for (const [name, edit, code] of [
  ['schema', (m) => { m.schema = 'future'; }, 'INVALID_MANIFEST'],
  ['project', (m) => { m.project = 'another-project'; }, 'INVALID_MANIFEST'],
  ['authority', (m) => { m.publicationAuthorized = true; }, 'INVALID_MANIFEST'],
  ['duplicate slug', (m) => { m.entries.push({ ...m.entries[0] }); }, 'AMBIGUOUS_MANIFEST_ENTRIES'],
  ['held selection', (m) => { m.entries[0].status = 'held'; m.entries[0].selection = 'CONSOLIDATE_WITH_EXISTING'; }, 'ENTRY_NOT_PREPARED'],
  ['deployment claim', (m) => { m.entries[0].deployed = true; }, 'ENTRY_NOT_PREPARED'],
  ['entry authority', (m) => { m.entries[0].publicationAuthorized = 'false'; }, 'ENTRY_NOT_PREPARED'],
  ['missing output', (m) => { delete m.entries[0].outputs['fixture-guide/comparison.csv']; }, 'INVALID_OUTPUT_SET'],
  ['extra output', (m) => { m.entries[0].outputs['fixture-guide/extra.txt'] = '0'.repeat(64); }, 'INVALID_OUTPUT_SET'],
  ['escaping output', (m) => { m.entries[0].outputs['../outside'] = '0'.repeat(64); }, 'INVALID_OUTPUT_SET'],
  ['catalog binding', (m) => { m.entries[0].catalogSha256 = '0'.repeat(64); }, 'CATALOG_BINDING_MISMATCH'],
  ['unknown engine', (m) => { m.sourceIdentity.engineCommit = '0'.repeat(40); }, 'ENGINE_LINEAGE_MISMATCH'],
  ['wrong engine file', (m) => { m.sourceIdentity.engineFiles['types.ts'].gitBlob = '0'.repeat(40); }, 'ENGINE_LINEAGE_MISMATCH'],
  ['missing engine file', (m) => { delete m.sourceIdentity.engineFiles['types.ts']; }, 'ENGINE_LINEAGE_MISMATCH'],
  ['incorrect count', (m) => { m.entries[0].recordCount = 2; }, 'RECORD_COUNT_MISMATCH'],
]) {
  test('manifest admission rejects ' + name, (t) => {
    const f = fixture(t); edit(f.manifest); f.reanchorFixture();
    refuses(() => inspectPreparedComparison(f.options), code);
  });
}

test('selection cannot switch opportunity, project, source references or topic', (t) => {
  const f = fixture(t), path = join(f.options.batch, f.options.slug, 'selection.json');
  const original = read(path);
  for (const mutate of [
    (s) => { s.result.projectId = 'other'; },
    (s) => { s.result.decisions[0].opportunityId = 'other'; },
    (s) => { s.result.decisions[0].target.topicEntityId = 'other'; },
    (s) => { s.result.decisions[0].publication.productionPublicationAuthorized = true; },
    (s) => { s.result.decisions[0].supportingEvidenceIds = []; },
    (s) => { s.catalogSourceReferences = {}; },
    (s) => { s.result.decisions.push(s.result.decisions[0]); },
  ]) {
    const altered = structuredClone(original); mutate(altered);
    put(path, json(altered)); f.manifest.entries[0].outputs[f.options.slug + '/selection.json'] = sha(readFileSync(path)); f.reanchorFixture();
    refuses(() => inspectPreparedComparison(f.options), 'SELECTION_BINDING_MISMATCH');
  }
});

test('directory aliases cannot redirect retained files', (t) => {
  const f = fixture(t), original = join(f.options.batch, f.options.slug), outside = join(f.root, 'outside');
  cpSync(original, outside, { recursive: true }); rmSync(original, { recursive: true });
  symlinkSync(outside, original, 'junction');
  refuses(() => inspectPreparedComparison(f.options), 'OUTPUT_UNAVAILABLE_OR_ALIASED');
});

for (const relativePath of ['scripts/organizer-comparison.mjs', 'scripts/review-comparisons.mjs', 'published-policy-lab/engine.mjs', 'scripts/definitions.json', 'scripts/original-adapter.mjs']) {
  test('changed original source is refused: ' + relativePath, (t) => {
    const f = fixture(t); put(join(f.options.labsRoot, relativePath), 'changed original source');
    refuses(() => inspectPreparedComparison(f.options), 'ORIGINAL_SOURCE_MISMATCH');
  });
}

test('original catalog remains bound to the copied catalog', (t) => {
  const f = fixture(t); put(join(f.options.labsRoot, f.options.slug, 'catalog.json'), '{}');
  refuses(() => inspectPreparedComparison(f.options), 'ORIGINAL_CATALOG_MISMATCH');
});

test('definitions cannot point outside their source root', (t) => {
  const f = fixture(t); put(f.options.definitionsPath, json([{ slug: f.options.slug, catalog: '../../outside.json' }]));
  f.manifest.sourceIdentity.definitionsSha256 = sha(readFileSync(f.options.definitionsPath)); f.reanchorFixture();
  refuses(() => inspectPreparedComparison(f.options), 'CATALOG_SOURCE_OUTSIDE_ROOT');
});

test('a different retained artifact revision gets a different computed subject', (t) => {
  const f = fixture(t), before = inspectPreparedComparison(f.options);
  const path = f.options.slug + '/index.html'; put(join(f.options.batch, path), '<!doctype html><title>Different fixture revision</title>');
  f.manifest.entries[0].outputs[path] = sha(readFileSync(join(f.options.batch, path))); f.reanchorFixture();
  const after = inspectPreparedComparison(f.options);
  assert.notEqual(after.candidateFingerprint, before.candidateFingerprint);
  assert.notEqual(after.candidateId, before.candidateId);
});

test('a declared actor changes the subject but does not establish provenance', (t) => {
  const f = fixture(t), missing = inspectPreparedComparison(f.options);
  const declared = inspectPreparedComparison({ ...f.options, generationActorId: 'fixture-generator' });
  assert.notEqual(declared.candidateFingerprint, missing.candidateFingerprint);
  assert.equal(declared.subject.generationProvenance, 'caller-declared-unverified');
  for (const generationActorId of ['', ' ', 1, {}]) refuses(() => inspectPreparedComparison({ ...f.options, generationActorId }), 'INVALID_GENERATION_ACTOR');
});

test('structurally passing declarations and verified flags never clear the outer hold', (t) => {
  const f = fixture(t), inspection = inspectPreparedComparison({ ...f.options, generationActorId: 'fixture-generator' });
  const gateResult = fixtureGateResult(inspection, { verified: true, authenticated: true });
  const report = buildReviewReceipt({ inspection, gateResult, gateHashes: {}, suppliedReviewCount: 3, reviewInputSha256: 'a'.repeat(64), verified: true });
  assert.equal(report.reviewGate.result.disposition, 'READY_FOR_PUBLICATION_DECISION');
  assert.equal(report.disposition, 'HOLD');
  assert.equal(report.productionPublicationAuthorized, false);
  assert.equal(report.reviewInput.authenticatedReviewCount, 0);
  assert.ok(report.reasonCodes.includes('AUTHENTICATED_REVIEW_COLLECTION_REQUIRED'));
  assert.ok(report.reasonCodes.includes('GENERATION_PROVENANCE_UNVERIFIED'));
  assert.equal(report.factorySlice6And7, 'NOT_PRODUCED');
});

test('gate result must retain the adapter-computed candidate binding', (t) => {
  const f = fixture(t), inspection = inspectPreparedComparison(f.options);
  for (const alteration of [{ candidateId: 'other' }, { candidateFingerprint: 'other' }, { generationActorId: 'made-up' }, { productionPublicationAuthorized: true }]) {
    refuses(() => buildReviewReceipt({ inspection, gateResult: fixtureGateResult(inspection, alteration), gateHashes: {} }), 'GATE_RESULT_BINDING_MISMATCH');
  }
});

test('extra caller fields cannot replace the outer authenticity and lineage boundaries', (t) => {
  const f = fixture(t), original = inspectPreparedComparison(f.options);
  const inspection = { ...original, schema: 'forged', disposition: 'READY_FOR_PUBLICATION_DECISION', reasonCodes: [],
    factorySlice6And7: 'VALIDATED', subjectKind: 'Factory PublicationCandidate', productionPublicationAuthorized: true };
  const report = buildReviewReceipt({ inspection, gateResult: fixtureGateResult(original), gateHashes: {} });
  assert.equal(report.schema, 'atlas-labs-comparison-review-v1');
  assert.equal(report.disposition, 'HOLD');
  assert.ok(report.reasonCodes.includes('AUTHENTICATED_REVIEW_COLLECTION_REQUIRED'));
  assert.equal(report.factorySlice6And7, 'NOT_PRODUCED');
  assert.equal(report.subjectKind, 'Labs rendered-artifact bundle');
  assert.equal(report.productionPublicationAuthorized, false);
});

test('review input changes stay outside the reviewed subject fingerprint', (t) => {
  const f = fixture(t), inspection = inspectPreparedComparison(f.options), gateResult = fixtureGateResult(inspection);
  const a = buildReviewReceipt({ inspection, gateResult, gateHashes: {}, reviewInputSha256: 'a'.repeat(64), suppliedReviewCount: 1 });
  const b = buildReviewReceipt({ inspection, gateResult, gateHashes: {}, reviewInputSha256: 'b'.repeat(64), suppliedReviewCount: 3 });
  assert.equal(a.candidateFingerprint, b.candidateFingerprint);
  assert.equal(a.manifestSha256, b.manifestSha256);
  assert.notDeepEqual(a.reviewInput, b.reviewInput);
});

test('unrecognized private gate source is refused before execution', async (t) => {
  const f = fixture(t), source = join(f.root, 'untrusted-gate'), sentinel = join(f.root, 'must-not-exist');
  put(join(source, 'publicationReviewGate.ts'), 'import { writeFileSync } from "node:fs"; writeFileSync(' + JSON.stringify(sentinel) + ', "executed");');
  put(join(source, 'publicationReviewGateTypes.ts'), '');
  await assert.rejects(loadPinnedReviewGate(source), (error) => error.code === 'GATE_SOURCE_MISMATCH');
  assert.equal(existsSync(sentinel), false);
});

test('CLI invalid options return nonzero, machine-readable HOLD', () => {
  const script = fileURLToPath(new URL('../scripts/review-pgp-comparisons.mjs', import.meta.url));
  for (const args of [[], ['--allow-unsigned', 'true'], ['--batch', 'one', '--batch', 'two'], ['--batch']]) {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    const report = JSON.parse(result.stdout);
    assert.equal(report.disposition, 'HOLD');
    assert.equal(report.productionPublicationAuthorized, false);
    assert.ok(report.reasonCodes.length > 0);
  }
});
