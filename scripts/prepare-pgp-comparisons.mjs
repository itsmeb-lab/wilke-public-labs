import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The actual shared engine stays in its source repository. This adapter does
// not vendor or imitate it, fetch packages, create a scheduler, or publish.
export const ENGINE_COMMIT = '5520146ec91a22abc5355e0a95fae3261d9ad37d';
export const ENGINE_FILES = Object.freeze({
  'pageOpportunityEngine.ts': 'ebe5e927456a2132f81a5cb9afdf1a91160dac53',
  'demandSignal.ts': 'b91fd507507863aa2fe1410dd79e8a11d9e70e6a',
  'opportunityIdentity.ts': 'cb420cd9d5dbb5bcf20165b15fdaa47cea8d472f',
  'identitySeparation.ts': '8e62baaf062fe1ece2d3874cb5fed00392347681',
  'pageOpportunityTypes.ts': 'ab3c224ad66b438cdf45b06426da1c3954c7ba28',
  'types.ts': 'ade96630bca882dcb5035232bc5273f7918e83d5',
});
// Stable project namespace preserves prior page identities and selection receipts.
const PROJECT = 'wilke-public-labs';
const FAMILY = 'source-backed-comparison';
const SITE = 'https://atlasprimelabs.github.io/public-labs/';
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const gitBlob = (value) => createHash('sha1').update('blob ' + value.length + '\0').update(value).digest('hex');
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function loadPinnedEngine(sourceDirectory) {
  const source = realpathSync(sourceDirectory);
  const work = mkdtempSync(join(tmpdir(), 'atlas-pgp-source-'));
  const hashes = {};
  try {
    for (const [name, expected] of Object.entries(ENGINE_FILES)) {
      const bytes = readFileSync(join(source, name));
      if (gitBlob(bytes) !== expected) throw new Error('Pinned engine source differs: ' + name);
      // Node's built-in syntax erasure plus extension mapping only; original
      // source bytes remain untouched and are verified before execution.
      const stripped = stripTypeScriptTypes(bytes.toString('utf8'), { mode: 'strip' });
      const executable = stripped.replace(/(from\s+["'])(\.\/[A-Za-z0-9]+)(["'])/g, '$1$2.mjs$3');
      writeFileSync(join(work, name.replace(/\.ts$/, '.mjs')), executable);
      hashes[name] = { gitBlob: expected, sha256: sha256(bytes), bytes: bytes.length, executableSha256: sha256(executable) };
    }
    const engine = await import(pathToFileURL(join(work, 'pageOpportunityEngine.mjs')).href);
    const identity = await import(pathToFileURL(join(work, 'identitySeparation.mjs')).href);
    return { engine, identity, hashes, dispose: () => rmSync(work, { recursive: true, force: true }) };
  } catch (error) {
    rmSync(work, { recursive: true, force: true });
    throw error;
  }
}

function validateDefinition(definition) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(definition.slug) ||
      !/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(definition.marker) ||
      !definition.title || !definition.heading || !definition.description ||
      !Array.isArray(definition.intro) || !definition.intro.length ||
      !Array.isArray(definition.notes) || !definition.notes.length ||
      !definition.copy || !definition.followup || typeof definition.uniqueValue !== 'string' || !definition.uniqueValue.trim()) throw new Error('Incomplete comparison definition.');
  for (const note of definition.notes) {
    if (!note.text || !note.source) throw new Error('A visible limitation must cite a source.');
    const u = new URL(note.source);
    if (u.protocol !== 'https:' || u.username || u.password) throw new Error('Invalid note source.');
  }
}

function renderPage(definition, catalog, block, recordCount) {
  const canonical = SITE + definition.slug + '/';
  const noteHtml = definition.notes.map((note) => '        <li>' + escape(note.text) + ' <a href="' + escape(note.source) + '">Source and current instructions</a>.</li>').join('\n');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(definition.title)} | Atlas Prime Labs</title>
  <meta name="description" content="${escape(definition.description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(definition.title)}">
  <meta property="og:description" content="${escape(definition.description)}">
  <meta property="og:url" content="${canonical}">
  <link rel="sitemap" type="application/xml" href="../sitemap.xml">
  <link rel="stylesheet" href="../repair-cafe-planner/style.css?v=20261125-2">
</head>
<body>
  <a class="skip" href="#main">Skip to the comparison</a>
  <header><div class="wrap site-header"><a href="../">Atlas Prime Labs</a></div></header>
  <main id="main" class="wrap" tabindex="-1">
    <div class="intro">
      <h1>${escape(definition.heading)}</h1>
${definition.intro.map((p) => '      <p>' + escape(p) + '</p>').join('\n')}
    </div>
    <section class="comparison" aria-labelledby="notes-title">
      <h2 id="notes-title">Check these limits first</h2>
      <ul>
${noteHtml}
      </ul>
    </section>
    <!-- ${definition.marker}:START -->
${block}    <!-- ${definition.marker}:END -->
    <section class="comparison" aria-labelledby="next-step-title">
      <h2 id="next-step-title">Before you go</h2>
      <p>${escape(definition.followup)}</p>
      <p><a href="./comparison.csv" download>Download the ${recordCount} question and program rows (CSV)</a>.</p>
      <p><a href="../guide-finder/">Find another community resource guide</a>.</p>
    </section>
  </main>
</body>
</html>
`;
}

export function contained(root, child, pathApi = { relative, isAbsolute }) {
  const rel = pathApi.relative(root, child);
  return rel !== '' && rel.split(/[\\/]/)[0] !== '..' && !pathApi.isAbsolute(rel);
}

function canonicalOutput(path) {
  let ancestor = resolve(path);
  const missing = [];
  while (!existsSync(ancestor)) {
    missing.unshift(basename(ancestor));
    const parent = dirname(ancestor);
    if (parent === ancestor) throw new Error('No existing output ancestor.');
    ancestor = parent;
  }
  // Resolve existing aliases before checking containment. A trusted parent
  // and single writer are still required; no concurrent-rename guarantee.
  return resolve(realpathSync(ancestor), ...missing);
}

export async function prepareBatch({ engineSource, labsRoot, definitionsPath, output }) {
  const labs = realpathSync(labsRoot);
  const out = canonicalOutput(output);
  if (out === labs || contained(labs, out)) throw new Error('Keep unreviewed output outside the public source checkout.');
  const definitionsBytes = readFileSync(definitionsPath);
  const definitions = JSON.parse(definitionsBytes);
  if (!Array.isArray(definitions) || !definitions.length) throw new Error('No comparison definitions.');
  const slugs = new Set();
  for (const definition of definitions) {
    validateDefinition(definition);
    if (slugs.has(definition.slug)) throw new Error('Duplicate candidate slug.');
    slugs.add(definition.slug);
  }
  const rendererPath = join(labs, 'scripts/organizer-comparison.mjs');
  const registryPath = join(labs, 'scripts/review-comparisons.mjs');
  const policyPath = join(labs, 'published-policy-lab/engine.mjs');
  const renderer = await import(pathToFileURL(rendererPath).href);
  const registry = await import(pathToFileURL(registryPath).href);
  const pinned = await loadPinnedEngine(engineSource);
  try {
    const priorPath = join(out, 'batch-manifest.json');
    const prior = existsSync(priorPath) ? JSON.parse(readFileSync(priorPath, 'utf8')) : null;
    const sourceIdentity = {
      engineCommit: ENGINE_COMMIT, engineFiles: pinned.hashes,
      adapterSha256: sha256(readFileSync(fileURLToPath(import.meta.url))),
      rendererSha256: sha256(readFileSync(rendererPath)), policySha256: sha256(readFileSync(policyPath)),
      registrySha256: sha256(readFileSync(registryPath)), definitionsSha256: sha256(definitionsBytes),
    };
    if (prior && JSON.stringify(prior.sourceIdentity) !== JSON.stringify(sourceIdentity)) {
      throw new Error('Existing output belongs to a different input/source revision; use a separate reviewed output directory.');
    }
    const pages = registry.comparisonGuides.map(({ slug }) => ({
      publishedPageIdentity: pinned.identity.buildPublishedPageIdentity({ projectId: PROJECT, publishedPageKey: slug }),
      topicEntityId: slug, pageFamilyId: FAMILY,
    }));
    const entries = [];
    const pending = [];
    let reused = 0;
    let selectedCount = 0;
    let heldCount = 0;
    for (const definition of definitions) {
      const catalogPath = resolve(dirname(definitionsPath), definition.catalog);
      const bytes = readFileSync(catalogPath);
      const catalog = JSON.parse(bytes);
      const records = renderer.comparisonRecords(catalog); // existing strict source-scoped validator
      const inputSha256 = sha256(bytes);
      const priorEntry = prior?.entries.find((entry) => entry.slug === definition.slug);
      if (priorEntry) {
        if (priorEntry.catalogSha256 !== inputSha256) throw new Error('Catalog revision changed: ' + definition.slug);
        for (const [path, expected] of Object.entries(priorEntry.outputs)) {
          const file = resolve(out, path);
          if (!contained(out, file) || sha256(readFileSync(file)) !== expected) throw new Error('Retained output differs: ' + path);
        }
        entries.push(priorEntry);
        reused++;
        continue;
      }
      const evidenceId = definition.slug + ':catalog:' + inputSha256;
      const decision = pinned.engine.evaluatePageOpportunities({
        project: { projectId: PROJECT },
        pageFamilies: [{ familyId: FAMILY, label: 'Source-backed community comparison' }],
        demandSignals: [{ demandId: 'owner-editorial:' + definition.slug, topicEntityId: definition.slug,
          intentKind: 'informational', pageFamilyId: FAMILY, expressionKind: 'comparison',
          problemOrQuestion: definition.heading, demandStrength: 'low' }],
        evidence: [{ evidenceId, projectId: PROJECT, topicEntityId: definition.slug,
          freshnessVersion: inputSha256, validity: 'valid', facts: [
            { factId: evidenceId + ':structure', kind: 'project-fact', statement: `${catalog.operators.length} named programs and ${catalog.tasks.length} reader questions are represented with scoped source references; unresolved answers remain unknown.` },
            { factId: evidenceId + ':value', kind: 'unique-value', uniqueValueKind: 'comparison', statement: definition.uniqueValue },
          ] }],
        existingPageGraph: { projectId: PROJECT, pages },
        publicationCapability: { canPrepareForReview: true, canAuthorizeProductionPublication: false },
        routingPolicy: { policyId: 'public-labs-existing-canonical-path-v1' },
        renderingAdapter: { adapterId: 'public-labs-organizer-comparison-v1' },
      });
      const selected = decision.decisions[0];
      if (decision.productionPublicationAuthorized !== false || !selected) {
        throw new Error('Shared engine returned an unexpected authority or result.');
      }
      if (selected.disposition !== 'CREATE_CANDIDATE') {
        entries.push({ slug: definition.slug, catalogSha256: inputSha256, opportunityId: selected.opportunityId,
          selection: selected.disposition, status: 'held', decision, outputs: {}, publicationAuthorized: false, deployed: false });
        heldCount++;
        continue;
      }
      const { block, csv } = renderer.project(catalog, definition.copy);
      const files = {
        [definition.slug + '/catalog.json']: bytes,
        [definition.slug + '/index.html']: renderPage(definition, catalog, block, records.length),
        [definition.slug + '/comparison.csv']: csv,
        [definition.slug + '/selection.json']: json({ evidenceSource: 'owner-directed editorial comparison; no measured traffic or keyword demand', catalogSourceReferences: catalog.sources, result: decision }),
      };
      const outputs = Object.fromEntries(Object.entries(files).map(([path, value]) => [path, sha256(value)]));
      entries.push({ slug: definition.slug, catalogSha256: inputSha256, opportunityId: selected.opportunityId,
        selection: selected.disposition, status: 'prepared', recordCount: records.length, unknownCount: records.filter((r) => r.fit === 'unknown').length,
        outputs, publicationAuthorized: false, deployed: false });
      pending.push(...Object.entries(files));
      selectedCount++;
    }
    if (entries.length === reused) return { status: 'reused', selected: 0, held: 0, writtenFiles: 0, reused, manifestSha256: sha256(readFileSync(priorPath)) };
    // Preflight all writes before creating any candidate output. This is a
    // local batch receipt, not a durable scheduler or a cross-process lock.
    for (const [path] of pending) if (existsSync(join(out, path))) throw new Error('Refusing unrecorded output overwrite: ' + path);
    mkdirSync(out, { recursive: true });
    for (const [path, value] of pending) {
      const file = join(out, path); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, value, { flag: 'wx' });
    }
    const manifest = { schema: 'atlas-pgp-comparison-batch-v1', project: PROJECT, sourceIdentity, entries, publicationAuthorized: false };
    const temporary = join(out, 'batch-manifest.json.tmp');
    writeFileSync(temporary, json(manifest), { flag: 'wx' });
    renameSync(temporary, priorPath);
    return { status: selectedCount ? 'prepared' : 'held', selected: selectedCount, held: heldCount, writtenFiles: pending.length, reused,
      manifestSha256: sha256(readFileSync(priorPath)), selections: entries.map(({ slug, opportunityId, selection, recordCount, unknownCount }) => ({ slug, opportunityId, selection, recordCount, unknownCount })) };
  } finally { pinned.dispose(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const names = new Set(['--engine-source', '--labs-root', '--definitions', '--output']);
  const options = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i];
    if (!names.has(key) || options[key] || !process.argv[i + 1]) throw new Error('Use each required option once: ' + [...names].join(' '));
    options[key] = process.argv[i + 1];
  }
  if ([...names].some((name) => !options[name])) throw new Error('Missing required option.');
  console.log(JSON.stringify(await prepareBatch({ engineSource: options['--engine-source'], labsRoot: options['--labs-root'], definitionsPath: resolve(options['--definitions']), output: options['--output'] }), null, 2));
}
