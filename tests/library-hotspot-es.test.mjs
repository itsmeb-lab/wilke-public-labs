import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { localizeHotspot, update } from '../scripts/update-library-hotspot-es.mjs';
import { comparisonRecords } from '../scripts/organizer-comparison.mjs';
import { sourceImpact } from '../scripts/review-comparisons.mjs';
import { guides } from '../guide-finder/index-data.mjs';
import { buildSearchIndex, searchGuides } from '../guide-finder/search.mjs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const original = read('library-hotspot-lending/catalog.json');
const translation = JSON.parse(read('prestamo-wifi-bibliotecas/translation.json'));
const base = 'https://itsmeb-lab.github.io/wilke-public-labs/';
test('Spanish hotspot is a projection of the same 25 source records and refuses changed source', () => {
  update('--check');
  const source = JSON.parse(original), localized = localizeHotspot(original, translation);
  const rows = comparisonRecords(localized);
  assert.equal(rows.length, 25);
  assert.equal(rows.filter(r=>r.fit==='unknown').length, 3);
  assert.equal(rows.filter(r=>r.fit==='ask').length, 4);
  const identity = ({record_id, fit, policy_source, source_checked_on, organizer_route, snapshot_reviewed_on}) => ({record_id, fit, policy_source, source_checked_on, organizer_route, snapshot_reviewed_on});
  assert.deepEqual(rows.map(identity), comparisonRecords(source).map(identity));
  assert.match(rows.find(r=>r.record_id==='toronto:keep-six-weeks').rule, /todas las unidades están prestadas.*invierno de 2027/);
  assert.throws(()=>localizeHotspot(original.replace('seven days','eight days'),translation), /catalog changed/);
  const missing = structuredClone(translation); delete missing.rules['greenfield:hold-hotspot'];
  assert.throws(()=>localizeHotspot(original,missing), /source rules/);
  const affected = sourceImpact(source.sources['toronto-program'].url).matches.map(m=>m.page);
  assert.ok(affected.includes(base+'library-hotspot-lending/') && affected.includes(base+'prestamo-wifi-bibliotecas/'));
});
test('Spanish reader can discover every question and use the same answer anchors and CSV', () => {
  const spanish = read('prestamo-wifi-bibliotecas/index.html'), english=read('library-hotspot-lending/index.html'), finder=read('guide-finder/index.html');
  assert.match(spanish, /<html lang="es-US">/);
  for (const [path,html] of [['library-hotspot-lending',english],['prestamo-wifi-bibliotecas',spanish]]) {
    assert.ok(html.includes('rel="canonical" href="'+base+path+'/"'));
    assert.ok(html.includes('hreflang="en-US" href="'+base+'library-hotspot-lending/"'));
    assert.ok(html.includes('hreflang="es-US" href="'+base+'prestamo-wifi-bibliotecas/"'));
  }
  assert.match(spanish, /href="\.\/comparison\.csv" download/);
  assert.doesNotMatch(spanish, /<form\b|<script\b/);
  for (const id of Object.keys(translation.tasks)) {
    assert.ok(finder.includes('href="../prestamo-wifi-bibliotecas/#'+id+'"'));
    for (const o of Object.keys(translation.operators)) assert.ok(spanish.includes('id="answer--'+id+'--'+o+'"'));
  }
  const [match] = searchGuides(buildSearchIndex(guides),{query:'reservar punto wifi biblioteca',region:'us-sc'});
  assert.equal(match.slug,'library-hotspot-lending'); assert.equal(match.id,'hold-hotspot');
  assert.deepEqual(match.routes.map(r=>[r.id,r.fit]),[['york-county','listed']]);
});
