import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

const retainedGuideSlugs = ["library-hotspot-lending/", "pet-food-donation-rules/", "home-energy-tool-lending/", "hardwood-finish-return/", "estimate-change-calculator/", "milwaukee-junk-removal/", "library-state-park-passes/", "household-document-shredding/", "library-memory-labs/", "used-bicycle-donations/", "library-instrument-borrowing/", "comparison-data/", "milwaukee-articulos-voluminosos/", "guide-finder/", "eyeglass-donation-rules/", "library-sensory-spaces/", "milwaukee-cleanout-floor-handoff/", "tool-library-borrowing/", "library-seed-borrowing/"];
const originalHome = 'https://itsmeb-lab.github.io/wilke-public-labs/';

test('the RSS feed advertises each newly published canonical URL once', () => {
  const xml = read('guide-updates.xml');
  const home = read('index.html');
  const sitemap = read('sitemap.xml');
  const items = [...xml.matchAll(/<item>([\s\S]+?)<\/item>/g)].map((match) => match[1]);
  const urls = items.map((item) => item.match(/<link>([^<]+)<\/link>/)?.[1]);
  const published = items.map((item) => Date.parse(item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1]));
  assert.equal(items.length, 20);
  assert.equal(urls[0], 'https://atlasprimelabs.github.io/public-labs/library-sewing-machine-access/');
  assert.equal(new Set(urls).size, items.length);
  const retainedIds = items.slice(1).map((item) => item.match(/<guid isPermaLink="false">([^<]+)<\/guid>/)?.[1]);
  assert.deepEqual(retainedIds, retainedGuideSlugs.map((slug) => originalHome + slug));
  assert.match(xml, /<rss version="2\.0"/);
  assert.match(home, /rel="alternate" type="application\/rss\+xml"[^>]*href="\.\/guide-updates\.xml"/);
  assert.ok(home.includes('Guide updates (RSS)'));
  for (const [i, item] of items.entries()) {
    assert.ok(sitemap.includes('<loc>' + urls[i] + '</loc>'));
    if (i === 0) assert.ok(item.includes('<guid isPermaLink="true">' + urls[i] + '</guid>'));
    else assert.ok(item.includes('<guid isPermaLink="false">' + originalHome + retainedGuideSlugs[i - 1] + '</guid>'));
    assert.ok(!Number.isNaN(published[i]) && (!i || published[i] <= published[i - 1]));
    assert.match(item, /<title>[^<]+<\/title>/);
    assert.match(item, /<description>[^<]+<\/description>/);
  }
});

