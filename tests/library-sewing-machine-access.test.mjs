import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparisonRecords } from '../scripts/organizer-comparison.mjs';
import { update } from '../scripts/update-library-sewing-machine-access.mjs';
import { guides } from '../guide-finder/index-data.mjs';
import { buildSearchIndex, searchGuides } from '../guide-finder/search.mjs';

const slug = 'library-sewing-machine-access';
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const catalog = JSON.parse(read(slug + '/catalog.json'));
const rows = comparisonRecords(catalog);
const row = (operator, task) => rows.find((item) => item.operator_id === operator && item.item_id === task);

test('sewing comparison and CSV retain four named programs, five questions and scoped source links', () => {
  update('--check');
  assert.equal(rows.length, 20);
  assert.equal(new Set(rows.map(({ record_id }) => record_id)).size, 20);
  assert.deepEqual([...new Set(catalog.operators.map(({ country }) => country))].sort(), ['CA', 'US']);
  assert.equal(rows.filter(({ policy_source }) => policy_source).length, 18);
  for (const item of rows) {
    assert.ok(read(slug + '/index.html').includes('id="answer--' + item.item_id + '--' + item.operator_id + '"'));
  }
});

test('home loans, return desks and weekly versus per-reservation limits stay distinct', () => {
  assert.equal(row('memorial-hall', 'take-home').fit, 'listed');
  assert.equal(row('clarington', 'take-home').fit, 'listed');
  assert.equal(row('johnson-county', 'take-home').fit, 'excluded');
  assert.equal(row('south-san-francisco', 'take-home').fit, 'excluded');
  assert.match(row('memorial-hall', 'duration-and-return').rule, /three weeks.*two renewals.*no one is waiting.*Memorial Hall's Circulation Desk/);
  assert.match(row('clarington', 'duration-and-return').rule, /seven days.*any CLMA library location/);
  assert.match(row('johnson-county', 'duration-and-return').rule, /four hours per week/);
  assert.doesNotMatch(row('johnson-county', 'duration-and-return').rule, /four hours per reservation/);
  assert.match(row('south-san-francisco', 'duration-and-return').rule, /Each reservation is at most four hours.*confirm repeat-booking limits/);
});

test('unverified hold procedures stay unknown and physical-card/class boundaries remain visible', () => {
  const unknown = rows.filter(({ fit }) => fit === 'unknown');
  assert.deepEqual(unknown.map(({ operator_id, item_id }) => [operator_id, item_id]), [
    ['memorial-hall', 'reserve-ahead'], ['clarington', 'reserve-ahead'],
  ]);
  for (const item of unknown) {
    assert.equal(item.rule, '');
    assert.equal(item.policy_source, '');
    assert.equal(item.source_checked_on, '');
    assert.match(item.organizer_route, /^https:\/\//);
  }
  const html = read(slug + '/index.html');
  assert.match(html, /agreement could not be retrieved/);
  assert.match(html, /eCard alone is insufficient/);
  assert.match(html, /non-residents may need paid membership/);
  assert.match(html, /separate Mending Hour or another class/);
  assert.match(html, /January 31, 2025/);
});

test('ordinary sewing questions reach the right task and retain regional program scope', () => {
  const index = buildSearchIndex(guides);
  const cases = [
    ['Can I borrow a sewing machine to take home?', '', 'take-home', null],
    ['Book a sewing machine in Kansas', 'us-ks', 'reserve-ahead', 'johnson-county'],
    ['How long can I use a sewing machine?', 'us-ca', 'duration-and-return', 'south-san-francisco'],
    ['What supplies should I bring for sewing?', 'ca-on', 'project-materials', 'clarington'],
    ['I need sewing machine beginner help', '', 'beginner-help', null],
  ];
  for (const [query, region, expectedTask, expectedOperator] of cases) {
    const first = searchGuides(index, { query, region })[0];
    assert.equal(first.slug, slug, query);
    assert.equal(first.id, expectedTask, query);
    if (expectedOperator) assert.deepEqual(first.routes.map(({ id }) => id), [expectedOperator], query);
  }
});

test('sewing guide is discoverable and downloadable without forms, scripts or private selection receipts', () => {
  const canonical = 'https://atlasprimelabs.github.io/public-labs/' + slug + '/';
  const html = read(slug + '/index.html');
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'));
  assert.ok(html.includes('href="./comparison.csv" download'));
  assert.ok(read('index.html').includes('href="./' + slug + '/"'));
  assert.ok(read('sitemap.xml').includes('<loc>' + canonical + '</loc>'));
  assert.ok(read('guide-updates.xml').includes('<guid isPermaLink="true">' + canonical + '</guid>'));
  assert.doesNotMatch(html, /<form\b|<script\b|selection\.json|batch-manifest\.json/);
  const dataset = JSON.parse(read('comparison-data/community-comparisons.json'));
  assert.equal(dataset.records.filter(({ guide }) => guide === slug).length, 20);
});
