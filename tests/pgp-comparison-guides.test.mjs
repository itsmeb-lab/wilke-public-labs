import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparisonRecords } from '../scripts/organizer-comparison.mjs';
import { update as checkHotspots } from '../scripts/update-library-hotspot-lending.mjs';
import { update as checkPetFood } from '../scripts/update-pet-food-donation-rules.mjs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('hotspot guide preserves availability and scope limits in the relevant answers', () => {
  checkHotspots('--check');
  const data = JSON.parse(read('library-hotspot-lending/catalog.json'));
  const rows = comparisonRecords(data);
  assert.equal(rows.length, 25);
  assert.equal(rows.filter((r) => r.fit === 'unknown').length, 3);
  assert.equal(rows.filter((r) => r.fit === 'ask').length, 4);
  const toronto = rows.find((r) => r.operator_id === 'toronto' && r.item_id === 'keep-six-weeks');
  assert.match(toronto.rule, /all units checked out/);
  assert.match(toronto.rule, /Winter 2027/);
  const html = read('library-hotspot-lending/index.html');
  assert.ok(html.indexOf('no units remaining') < html.indexOf('id="items"'));
  assert.match(html, /LAPL&#39;s hotspot listing and linked mobile-device agreement differ in scope/);
});

test('pet food guide keeps the unavailable source unconfirmed and separates aid from donations', () => {
  checkPetFood('--check');
  const rows = comparisonRecords(JSON.parse(read('pet-food-donation-rules/catalog.json')));
  assert.equal(rows.length, 25);
  assert.equal(rows.filter((r) => r.fit === 'unknown').length, 7);
  const city = rows.filter((r) => r.operator_id === 'charlotte-animal-care');
  assert.equal(city.length, 5);
  assert.ok(city.every((r) => r.fit === 'unknown' && r.policy_source === ''));
  const html = read('pet-food-donation-rules/index.html');
  assert.match(html, /compares donating food, not eligibility to receive aid/);
  assert.match(html, /pause on new aid clients/);
  assert.match(html, /past its expiration date/);
});

test('both new guides have discovery, canonical and download paths', () => {
  const index = read('index.html'), sitemap = read('sitemap.xml'), feed = read('guide-updates.xml');
  for (const slug of ['library-hotspot-lending', 'pet-food-donation-rules']) {
    const canonical = 'https://atlasprimelabs.github.io/public-labs/' + slug + '/';
    const html = read(slug + '/index.html');
    assert.ok(index.includes('href="./' + slug + '/"'));
    assert.ok(sitemap.includes('<loc>' + canonical + '</loc>'));
    assert.ok(feed.includes('<link>' + canonical + '</link>'));
    assert.ok(feed.includes('<guid isPermaLink="false">https://itsmeb-lab.github.io/wilke-public-labs/' + slug + '/</guid>'));
    assert.ok(html.includes('rel="canonical" href="' + canonical + '"'));
    assert.ok(html.includes('href="./comparison.csv" download'));
    assert.doesNotMatch(html, /<form\b|<script\b/);
  }
});
