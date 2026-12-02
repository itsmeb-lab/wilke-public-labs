import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { guides, regions } from '../guide-finder/index-data.mjs';
import { buildSearchIndex, searchGuides } from '../guide-finder/search.mjs';
import { update } from '../scripts/update-guide-finder.mjs';

const index = buildSearchIndex(guides);
const search = (query, region = '') => searchGuides(index, { query, region });
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('finder projections stay in sync with the public guide catalogs', () => {
  update('--check');
  assert.equal(guides.length, 19);
  assert.equal(regions.length, 34);
  const html = read('guide-finder/index.html');
  for (const { slug, tasks } of guides) {
    assert.ok(html.includes('href="../' + slug + '/"'), slug);
    for (const { id } of tasks) assert.ok(html.includes('href="../' + slug + '/#' + id + '"'), slug + ':' + id);
  }
});

test('search normalizes common wording and still opens the canonical task', () => {
  assert.equal(search('Can I bring an old microwave to a repair café?')[0].id, 'microwave');
  assert.equal(search('library can I scan 11 × 17?')[0].id, 'tabloid');
  assert.equal(search('can I return unused seeds?')[0].id, 'unused-seeds');
  assert.equal(search('dispose couch Milwaukee')[0].id, 'sofa-or-mattress');
});

test('ordinary Spanish hotspot questions preserve the named task and route evidence', () => {
  const cases = [
    ['¿Dónde puedo reservar un punto Wi-Fi?', '', 'hold-hotspot'],
    ['¿Podría reservar puntos Wi-Fi en Greenfield?', 'us-wi', 'hold-hotspot'],
    ['Quiero reservar un punto wifi en York County', 'us-sc', 'hold-hotspot'],
    ['¿Puedo reservar un punto Wi Fi en Toronto?', 'ca-on', 'hold-hotspot'],
    ['¿PUEDO RESERVAR UN PUNTO WI-FI EN LA BIBLIOTECA DE TORONTO?', 'ca-on', 'hold-hotspot'],
    ['¿Puedo renovar el préstamo del mismo punto Wi-Fi?', '', 'same-item-renewal'],
    ['¿Puedo renovar mi préstamo de wifi en Toronto?', 'ca-on', 'same-item-renewal'],
    ['¿Puede renovar el préstamo actual del punto WI‑FI en Los Ángeles?', 'us-ca', 'same-item-renewal'],
    ['renovación del préstamo de punto wifi', '', 'same-item-renewal'],
    ['¿Puedo pedir prestado un punto Wi-Fi con un tutor en Greenfield?', 'us-wi', 'minor-with-guardian'],
    ['¿Dónde pedir prestado punto wifi para un menor?', '', 'minor-with-guardian'],
    ['¿Puedo conservar un punto Wi-Fi al menos seis semanas en Toronto?', 'ca-on', 'keep-six-weeks'],
    ['¿Puedo conservar el préstamo del punto Wi Fi seis semanas?', '', 'keep-six-weeks'],
    ['¿Puedo devolver el punto Wi-Fi en otra sucursal?', '', 'other-branch'],
    ['¿Puedo devolver un punto Wi Fi en otra biblioteca de York County?', 'us-sc', 'other-branch'],
  ];
  const hotspot = guides.find(({ slug }) => slug === 'library-hotspot-lending');
  for (const [question, region, id] of cases) {
    const results = search(question, region);
    assert.equal(results.length, 1, question);
    const [result] = results;
    assert.equal(result.slug, hotspot.slug, question);
    assert.equal(result.id, id, question);
    const source = hotspot.tasks.find((task) => task.id === id);
    for (const route of result.routes) {
      const { terms, ...record } = route;
      assert.deepEqual(record, source.routes.find(({ id: sourceId }) => sourceId === route.id), question);
      if (region) assert.equal(route.region, region, question);
    }
  }
  assert.deepEqual(search('¿Puedo reservar un punto Wi-Fi en Toronto?')[0].routes.map(({ id, fit }) => [id, fit]), [['toronto', 'excluded']]);
  assert.deepEqual(search('¿Puedo reservar un punto Wi-Fi en York County?')[0].routes.map(({ id, fit }) => [id, fit]), [['york-county', 'listed']]);
  assert.deepEqual(search('¿Puedo renovar el préstamo del mismo punto Wi-Fi?', 'us-sc')[0].routes.map(({ id, fit }) => [id, fit]), [['york-county', 'unknown']]);
});

test('Spanish normalization does not discard negation, qualifiers or unmatched locations', () => {
  const unsupported = [
    'No quiero renovar el préstamo de un punto Wi-Fi',
    'Pedir prestado un punto wifi sin tutor',
    'Ni reservar ni renovar un punto Wi-Fi',
    'Nunca renovar un punto Wi-Fi',
    'Conservar un punto wifi siete semanas',
    'Devolver el punto Wi-Fi en la misma sucursal',
    'Renovar el préstamo de otro punto Wi-Fi',
    '¿Dónde puedo reservar un punto Wi-Fi en Madrid?',
    '¿Puedo reservar un punto Wi-Fi en Toronto York County?',
  ];
  for (const question of unsupported) assert.deepEqual(search(question), [], question);
  assert.deepEqual(search('¿Puedo reservar un punto Wi-Fi en Toronto?', 'us-wi'), []);
  assert.deepEqual(search('¿Dónde puedo?', ''), []);
  assert.deepEqual(search('renew wifi without a card'), []);
  assert.deepEqual(search('do not renew wifi'), []);
  assert.deepEqual(search('Can I reserve a wifi hotspot in LA?'), []);
  for (const abbreviation of ['LA', 'MI', 'DE', 'ES', 'AL', 'IN', 'ME', 'IT', 'AT', 'MY']) {
    assert.deepEqual(search('¿Dónde puedo reservar un punto Wi-Fi en ' + abbreviation + '?'), [], abbreviation);
  }
  assert.deepEqual(search('¿Dónde puedo reservar un punto Wi-Fi en LA y Toronto?'), []);
  assert.deepEqual(search('¿Dónde puedo reservar un punto Wi-Fi en LA, Toronto?'), []);
});

test('Wi-Fi punctuation variants retain English hotspot questions and policy statuses', () => {
  for (const variant of ['wifi', 'Wi-Fi', 'Wi‑Fi', 'Wi Fi']) {
    const [hold] = search('Can I reserve a ' + variant + ' hotspot in Toronto?');
    assert.equal(hold.id, 'hold-hotspot', variant);
    assert.deepEqual(hold.routes.map(({ id, fit }) => [id, fit]), [['toronto', 'excluded']], variant);
    const [renewal] = search('Can I renew the current ' + variant + ' hotspot loan?', 'us-sc');
    assert.equal(renewal.id, 'same-item-renewal', variant);
    assert.deepEqual(renewal.routes.map(({ id, fit }) => [id, fit]), [['york-county', 'unknown']], variant);
  }
});

test('Spanish location abbreviations remain required when the question is reordered', () => {
  for (const abbreviation of ['LA', 'MI', 'DE', 'ES', 'AL', 'IN', 'ME', 'IT', 'AT', 'MY']) {
    const questions = [
      '¿Dónde en ' + abbreviation + ' puedo reservar un punto Wi-Fi?',
      '¿En ' + abbreviation + ' puedo reservar un punto Wi-Fi?',
      '¿PUEDO EN ' + abbreviation + ' RESERVAR UN PUNTO WI-FI?',
      '¿Puedo reservar en ' + abbreviation + ' un punto Wi-Fi?',
    ];
    for (const question of questions) for (const region of ['', 'ca-on']) {
      assert.deepEqual(search(question, region), [], question + ' / ' + region);
    }
  }
  for (const question of [
    '¿EN LA BIBLIOTECA DE TORONTO PUEDO RESERVAR UN PUNTO WI-FI?',
    '¿EN MI BIBLIOTECA DE TORONTO PUEDO RESERVAR UN PUNTO WI-FI?',
  ]) {
    const [result] = search(question);
    assert.equal(result.id, 'hold-hotspot', question);
    assert.deepEqual(result.routes.map(({ id, fit }) => [id, fit]), [['toronto', 'excluded']], question);
  }
});

test('location filtering and status operate on one named route without joining places', () => {
  const [eyes] = search('donate broken glasses', 'us-ga');
  assert.equal(eyes.id, 'broken-frames');
  assert.deepEqual(eyes.routes.map(({ id, fit }) => [id, fit]), [['georgia-lions', 'listed']]);
  const [lenses] = search('donate loose lenses', 'us-ga');
  assert.equal(lenses.routes[0].fit, 'ask');
  assert.deepEqual(search('Toronto Durham quiet room'), []);
  assert.deepEqual(search('quiet room', 'ca-ns'), []);
  assert.ok(search('', 'us-wi').every(({ routes }) => routes.every((r) => r.region === 'us-wi')));
});

test('specific search avoids joining repairing with donating or hiring with borrowing', () => {
  const [bike] = search('donate rusty bike Milwaukee', 'us-wi');
  assert.equal(bike.id, 'heavy-rust');
  assert.deepEqual(bike.routes.map(({ id, fit }) => [id, fit]), [['milwaukee-bicycle-collective', 'listed']]);
  const [sound] = search('borrow ukulele Sydney', 'au-nsw');
  assert.equal(sound.id, 'take-home');
  assert.equal(search('can my child borrow a ukulele', 'au-nsw')[0].id, 'under-thirteen');
  assert.equal(search('how long can I borrow a ukulele', 'au-nsw')[0].id, 'three-week-loan');
  assert.deepEqual(sound.routes.map(({ id, fit }) => [id, fit]), [['sydney-take-home', 'listed'], ['sydney-room', 'excluded']]);
});

test('the finder distinguishes exact tape formats and source-bound shredding rules', () => {
  const [memory] = search('digitize Hi8', 'us-dc');
  assert.equal(memory.id, 'hi8');
  assert.deepEqual(memory.routes.map(({ id, fit }) => [id, fit]), [['dc-memory-lab', 'excluded']]);
  const [records] = search('watch documents shredded', 'us-nc');
  assert.equal(records.id, 'watch-shredding');
  assert.deepEqual(records.routes.map(({ id, fit }) => [id, fit]), [['orange-county-nc', 'excluded']]);
});

test('a York County park pass hold resolves to the South Carolina rule', () => {
  const [park] = search('hold state park pass York County', 'us-sc');
  assert.equal(park.id, 'library-hold');
  assert.deepEqual(park.routes.map(({ id, fit }) => [id, fit]), [['york-county-sc', 'excluded']]);
});

test('ordinary wording opens the named local guide without inferring a location', () => {
  const cases = [
    ["free document shredding near me","us-wi","household-document-shredding#without-appointment"],
    ["borrow a library tool near me","us-sc","tool-library-borrowing#household-borrower"],
    ["do I need a library card to get seeds","ca-on","library-seed-borrowing#without-card"],
    ["community bike donations near me","us-wi","used-bicycle-donations#working-bike"],
    ["where can I donate this rusty bike Milwaukee","us-wi","used-bicycle-donations#heavy-rust"],
    ["can I use this library park pass for camping","us-ca","library-state-park-passes#overnight-camping"],
    ["get into park with library pass","ca-on","library-state-park-passes#day-vehicle-entry"],
    ["digitize vhs at library near me","us-ca","library-memory-labs#vhs"],
    ["convert hi8 tapes to usb","ca-bc","library-memory-labs#hi8"],
    ["is there a quiet room at the library","us-nc","library-sensory-spaces#dedicated-room"],
    ["scan paper to usb at a library","us-wi","library-scanning#usb"],
    ["donate broken glasses near me","us-wi","eyeglass-donation-rules#broken-frames"],
    ["what are the bulk pickup rules for a couch","us-wi","milwaukee-bulky-items#sofa-or-mattress"],
    ["who takes spare bicycle parts","us-mn","used-bicycle-donations#spare-parts"],
  ];
  for (const [question, region, expected] of cases) {
    const [result] = search(question, region);
    assert.equal(result?.slug + '#' + result?.id, expected, question);
    assert.ok(result.routes.every(({ region: routeRegion }) => routeRegion === region), question);
  }
  assert.deepEqual(search('near me'), []);
  assert.deepEqual(search('Toronto Durham quiet room'), []);
});

test('search fields stay in the page, with an ordinary link list as the fallback', () => {
  const html = read('guide-finder/index.html');
  const app = read('guide-finder/app.mjs');
  assert.match(html, /<noscript><style>#finder\s*\{\s*display:\s*none/);
  assert.match(html, /id="lookup"[^>]* disabled/);
  assert.match(html, /id="region"[^>]* disabled/);
  assert.match(html, /role="status">Start with a task or choose a region\.<\/p>/);
  assert.match(app, /query\.disabled = false/);
  assert.match(app, /region\.disabled = false/);
  assert.doesNotMatch(app, /\.hidden\s*=/);
  assert.doesNotMatch(html, /<form\b|<script[^>]*https:/);
  assert.doesNotMatch(app, /\bfetch\(|\bnavigator\.sendBeacon|localStorage|sessionStorage|innerHTML/);
  assert.match(app, /child\.textContent = value/);
  assert.deepEqual(search('', ''), []);
});
