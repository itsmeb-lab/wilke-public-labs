import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { localizePetFood, update } from '../scripts/update-pet-food-es.mjs';
import { comparisonRecords } from '../scripts/organizer-comparison.mjs';
import { comparisonGuides, sourceImpact } from '../scripts/review-comparisons.mjs';
import { compileDataset } from '../scripts/update-comparison-data.mjs';
import { guideRow } from '../scripts/export-wordpress-comparison.mjs';
import { guides } from '../guide-finder/index-data.mjs';
import { buildSearchIndex, searchGuides } from '../guide-finder/search.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const original = read('pet-food-donation-rules/catalog.json');
const source = JSON.parse(original);
const translation = JSON.parse(read('donar-alimentos-mascotas/translation.json'));
const localized = localizePetFood(original, translation);
const rows = comparisonRecords(localized);
const base = 'https://atlasprimelabs.github.io/public-labs/';
const spanish = read('donar-alimentos-mascotas/index.html');
const identity = ({ record_id, operator_id, country, jurisdiction, item_id, fit, policy_source, source_checked_on, organizer_route, snapshot_reviewed_on }) =>
  ({ record_id, operator_id, country, jurisdiction, item_id, fit, policy_source, source_checked_on, organizer_route, snapshot_reviewed_on });

test('Spanish pet-food output preserves all 25 source identities and seven unknown answers', () => {
  update('--check');
  assert.equal(rows.length, 25);
  assert.deepEqual(rows.map(identity), comparisonRecords(source).map(identity));
  assert.deepEqual(Object.fromEntries(['listed', 'excluded', 'unknown'].map(fit => [fit, rows.filter(row => row.fit === fit).length])),
    { listed: 9, excluded: 9, unknown: 7 });
  const city = rows.filter(row => row.operator_id === 'charlotte-animal-care');
  assert.equal(city.length, 5);
  assert.ok(city.every(row => row.fit === 'unknown' && row.rule === '' && row.policy_source === '' && row.source_checked_on === ''));
  for (const [id, originalSource] of Object.entries(source.sources)) {
    const { label, ...unchanged } = localized.sources[id];
    const { label: originalLabel, ...expected } = originalSource;
    assert.deepEqual(unchanged, expected, id);
  }
  assert.equal(localized.sources['charlotte-animal-care-guide'].checkedOn, '2026-11-26');
  assert.deepEqual(rows.filter(row => row.fit === 'unknown').map(row => row.record_id).sort(),
    ['charlotte-animal-care:open-dry', 'charlotte-animal-care:sealed-dry', 'charlotte-animal-care:sealed-canned',
      'charlotte-animal-care:past-date', 'charlotte-animal-care:repackaged', 'humane-charlotte:past-date', 'toronto-humane:past-date'].sort());
});

test('changed English evidence or incomplete Spanish coverage requires editorial review', () => {
  const changed = structuredClone(source);
  changed.sources['charlotte-animal-care-guide'].checkedOn = '2026-12-01';
  assert.throws(() => localizePetFood(JSON.stringify(changed), translation), /catalog changed/);
  assert.throws(() => localizePetFood(original + ' ', translation), /catalog changed/);
  assert.deepEqual(localizePetFood(original.replaceAll('\r\n', '\n').replaceAll('\n', '\r\n'), translation), localized);
  const missing = structuredClone(translation);
  delete missing.rules['humane-charlotte:open-dry'];
  assert.throws(() => localizePetFood(original, missing), /source rules/);
  const invented = structuredClone(translation);
  invented.rules['charlotte-animal-care:open-dry'] = 'Se acepta';
  assert.throws(() => localizePetFood(original, invented), /source rules/);
  const missingPreparation = structuredClone(translation);
  missingPreparation.operators['humane-charlotte'].prep.pop();
  assert.throws(() => localizePetFood(original, missingPreparation), /preparation steps/);
});

test('donation restrictions and separate assistance limits stay visible in Spanish', () => {
  const rule = id => rows.find(row => row.record_id === id).rule;
  assert.match(rule('humane-charlotte:open-dry'), /bolsas abiertas.*envase original/);
  assert.match(rule('montgomery-humane:sealed-dry'), /sin abrir, sin vencer y que no requiera receta veterinaria/);
  assert.match(rule('toronto-humane:open-dry'), /excluye los envases abiertos/);
  assert.equal(rows.find(row => row.record_id === 'wisconsin-humane:repackaged').fit, 'excluded');
  assert.match(rule('wisconsin-humane:repackaged'), /retirado de su bolsa original.*sin abrir/);
  const beforeChoices = spanish.slice(0, spanish.indexOf('id="items"'));
  assert.match(beforeChoices, /donar alimentos, no sobre los requisitos para recibir ayuda/);
  assert.match(beforeChoices, /No fue posible volver a consultar.*Charlotte Animal Care/);
  assert.match(beforeChoices, /entidad municipal es distinta de Humane Society of Charlotte/);
  assert.match(beforeChoices, /1 de diciembre indica una pausa para nuevas solicitudes/);
  assert.match(beforeChoices, /no establece una cita ni demuestra que se cumplan los requisitos/);
  assert.match(spanish, /mascotas cuyos dueños residen en el condado de Mecklenburg y exige citas/);
  assert.match(spanish, /time datetime="2026-11-26"/);
  assert.match(spanish, /sus cinco respuestas siguen sin confirmar/);
});

test('reader discovery has reciprocal language links, stable answer anchors and a local CSV', () => {
  const english = read('pet-food-donation-rules/index.html');
  const finder = read('guide-finder/index.html');
  for (const [slug, html] of [['pet-food-donation-rules', english], ['donar-alimentos-mascotas', spanish]]) {
    assert.ok(html.includes('rel="canonical" href="' + base + slug + '/"'));
    assert.ok(html.includes('hreflang="en-US" href="' + base + 'pet-food-donation-rules/"'));
    assert.ok(html.includes('hreflang="es-US" href="' + base + 'donar-alimentos-mascotas/"'));
  }
  assert.match(spanish, /<html lang="es-US">/);
  assert.match(spanish, /href="\.\/comparison\.csv" download/);
  assert.doesNotMatch(spanish, /<form\b|<script\b/);
  for (const task of source.tasks) {
    assert.ok(finder.includes('href="../donar-alimentos-mascotas/#' + task.id + '"'));
    assert.ok(spanish.includes('id="' + task.id + '"'));
    for (const operator of source.operators) assert.ok(spanish.includes('id="answer--' + task.id + '--' + operator.id + '"'));
  }
  assert.equal((spanish.match(/data-fit="unknown"/g) || []).length, 7);
  assert.ok(read('index.html').includes('href="./donar-alimentos-mascotas/"'));
  assert.ok(read('sitemap.xml').includes('<loc>' + base + 'donar-alimentos-mascotas/</loc>'));
  assert.ok(read('README.md').includes(base + 'donar-alimentos-mascotas/'));
  const csv = read('donar-alimentos-mascotas/comparison.csv');
  assert.ok(csv.startsWith('"record_id","operator_id","operator_name","area","country","jurisdiction","item_id","item","fit","rule","policy_source","source_checked_on","organizer_route","snapshot_reviewed_on"'));
  assert.equal([...csv.matchAll(/(?:^|\r?\n)"((?:wisconsin-humane|humane-charlotte|charlotte-animal-care|montgomery-humane|toronto-humane):[^"]+)"/g)].length, 25);
  assert.match(spanish, /unknown = sin confirmar/);
});

test('source maintenance reaches both language views without duplicating the original inventory', () => {
  const city = sourceImpact(source.sources['charlotte-animal-care-guide'].url).matches;
  assert.deepEqual(city.map(item => item.page).sort(), [base + 'pet-food-donation-rules/', base + 'donar-alimentos-mascotas/'].sort());
  for (const view of city) {
    assert.equal(view.citedRules.length, 0);
    assert.deepEqual(view.routeLinks, [{ operator: 'charlotte-animal-care', unresolvedItems: source.tasks.map(task => task.id) }]);
    assert.ok(view.staticCitations > 0);
  }
  const assistance = sourceImpact(source.sources['humane-charlotte-assistance'].url).matches;
  for (const page of [base + 'pet-food-donation-rules/', base + 'donar-alimentos-mascotas/']) {
    const view = assistance.find(item => item.page === page);
    assert.ok(view && view.staticCitations > 0 && view.preparation.some(step => step.operator === 'humane-charlotte'));
  }
  assert.equal(comparisonGuides.some(({ slug }) => slug === 'donar-alimentos-mascotas'), false);
  const dataset = compileDataset();
  assert.equal(dataset.records.filter(row => row.guide === 'pet-food-donation-rules').length, 25);
  assert.equal(dataset.records.some(row => row.guide === 'donar-alimentos-mascotas'), false);
  assert.equal(guides.filter(({ slug }) => slug === 'pet-food-donation-rules').length, 1);
  assert.equal(guides.some(({ slug }) => slug === 'donar-alimentos-mascotas'), false);
  const englishDraft = guideRow('pet-food-donation-rules');
  assert.equal(englishDraft[5], 'STAGING_DRAFT_ONLY');
  assert.ok(englishDraft[6].includes('href="' + base + 'donar-alimentos-mascotas/"'));
});

test('Spanish donation questions preserve task scope and each named organization status', () => {
  const index = buildSearchIndex(guides);
  const sourceGuide = guides.find(({ slug }) => slug === 'pet-food-donation-rules');
  const cases = [
    ['¿Dónde puedo donar una bolsa abierta de comida para mascotas?', 'us-nc', 'open-dry', [['humane-charlotte', 'listed'], ['charlotte-animal-care', 'unknown']]],
    ['Donar una bolsa abierta en su envase original', 'us-wi', 'open-dry', [['wisconsin-humane', 'excluded']]],
    ['donar alimento seco sin abrir', 'us-md', 'sealed-dry', [['montgomery-humane', 'listed']]],
    ['¿Dónde puedo donar latas sin abrir?', 'ca-on', 'sealed-canned', [['toronto-humane', 'listed']]],
    ['¿Puedo donar comida vencida en Toronto?', '', 'past-date', [['toronto-humane', 'unknown']]],
    ['¿Puedo donar comida caducada en Charlotte?', '', 'past-date', [['humane-charlotte', 'unknown'], ['charlotte-animal-care', 'unknown']]],
    ['donar comida reenvasada', 'us-wi', 'repackaged', [['wisconsin-humane', 'excluded']]],
  ];
  for (const [query, region, task, expectedRoutes] of cases) {
    const results = searchGuides(index, { query, region });
    assert.equal(results.length, 1, query);
    const [result] = results;
    assert.equal(result.slug, 'pet-food-donation-rules', query);
    assert.equal(result.id, task, query);
    assert.deepEqual(result.routes.map(route => [route.id, route.fit]), expectedRoutes, query);
    for (const { terms, ...route } of result.routes) {
      assert.deepEqual(route, sourceGuide.tasks.find(item => item.id === task).routes.find(item => item.id === route.id), query);
    }
  }
});

test('donation aliases do not promise aid, discard negation or invent geographic coverage', () => {
  const index = buildSearchIndex(guides);
  const unsupported = [
    '¿Dónde puedo recibir comida para mascotas?',
    '¿Dónde puedo donar comida en Madrid?',
    '¿Dónde puedo donar comida en Toronto Charlotte?',
    'No quiero donar una bolsa abierta',
    'donar comida sin fecha de vencimiento',
    '¿En IN puedo donar una bolsa abierta?',
    '¿Dónde en LA puedo donar comida?',
  ];
  for (const query of unsupported) assert.deepEqual(searchGuides(index, { query }), [], query);
  assert.deepEqual(searchGuides(index, { query: '¿Puedo donar comida vencida en Toronto?', region: 'us-nc' }), []);
});

