import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

const originalHome = 'https://itsmeb-lab.github.io/wilke-public-labs/';
const retainedGuideSlugs = ["library-hotspot-lending/", "pet-food-donation-rules/", "home-energy-tool-lending/", "hardwood-finish-return/", "estimate-change-calculator/", "milwaukee-junk-removal/", "library-state-park-passes/", "household-document-shredding/", "library-memory-labs/", "used-bicycle-donations/", "library-instrument-borrowing/", "comparison-data/", "milwaukee-articulos-voluminosos/", "guide-finder/", "eyeglass-donation-rules/", "library-sensory-spaces/", "milwaukee-cleanout-floor-handoff/", "tool-library-borrowing/", "library-seed-borrowing/"];
const retainedPublicationDates = ["Tue, 01 Dec 2026 21:21:09 GMT", "Tue, 01 Dec 2026 21:21:09 GMT", "Thu, 26 Nov 2026 15:17:30 GMT", "Thu, 26 Nov 2026 15:03:57 GMT", "Thu, 26 Nov 2026 14:48:28 GMT", "Thu, 26 Nov 2026 07:00:17 GMT", "Thu, 26 Nov 2026 05:34:45 GMT", "Thu, 26 Nov 2026 05:28:39 GMT", "Thu, 26 Nov 2026 05:28:39 GMT", "Thu, 26 Nov 2026 05:17:39 GMT", "Thu, 26 Nov 2026 05:17:39 GMT", "Thu, 26 Nov 2026 04:56:59 GMT", "Thu, 26 Nov 2026 04:47:01 GMT", "Thu, 26 Nov 2026 04:40:23 GMT", "Thu, 26 Nov 2026 04:37:21 GMT", "Thu, 26 Nov 2026 04:37:21 GMT", "Thu, 26 Nov 2026 04:30:52 GMT", "Thu, 26 Nov 2026 04:27:15 GMT", "Thu, 26 Nov 2026 04:27:15 GMT"];

test('the RSS feed preserves published identities while linking the current home', () => {
  const xml = read('guide-updates.xml');
  const home = read('index.html');
  const sitemap = read('sitemap.xml');
  const items = [...xml.matchAll(/<item>([\s\S]+?)<\/item>/g)].map((match) => match[1]);
  const urls = items.map((item) => item.match(/<link>([^<]+)<\/link>/)?.[1]);
  const ids = items.map((item) => item.match(/<guid isPermaLink="false">([^<]+)<\/guid>/)?.[1]);
  assert.deepEqual(ids, retainedGuideSlugs.map((slug) => originalHome + slug));
  assert.deepEqual(items.map((item) => item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1]), retainedPublicationDates);
  const published = items.map((item) => Date.parse(item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1]));
  assert.equal(items.length, 19);
  assert.equal(urls[0], 'https://atlasprimelabs.github.io/public-labs/library-hotspot-lending/');
  assert.equal(new Set(urls).size, items.length);
  assert.match(xml, /<rss version="2\.0"/);
  assert.match(home, /rel="alternate" type="application\/rss\+xml"[^>]*href="\.\/guide-updates\.xml"/);
  assert.ok(home.includes('Guide updates (RSS)'));
  for (const [i, item] of items.entries()) {
    assert.ok(sitemap.includes('<loc>' + urls[i] + '</loc>'));
    assert.ok(item.includes('<guid isPermaLink="false">' + originalHome + retainedGuideSlugs[i] + '</guid>'));
    assert.ok(!Number.isNaN(published[i]) && (!i || published[i] <= published[i - 1]));
    assert.match(item, /<title>[^<]+<\/title>/);
    assert.match(item, /<description>[^<]+<\/description>/);
  }
});

