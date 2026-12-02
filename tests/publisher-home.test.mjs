import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { POLICY_PAGE_URL } from '../published-policy-lab/view-link.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const home = 'https://atlasprimelabs.github.io/public-labs/';
const repo = 'https://github.com/AtlasPrimeLabs/public-labs';
const previousHome = 'https://itsmeb-lab.github.io/wilke-public-labs/';

test('every listed public page uses the Atlas Prime Labs home and current publisher', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(urls.length, 33);
  for (const url of urls) {
    assert.ok(url.startsWith(home), url);
    const page = read(url.slice(home.length) + 'index.html');
    assert.ok(page.includes('rel="canonical" href="' + url + '"'), url);
    assert.ok(page.includes('Atlas Prime Labs') || page.includes('ATLAS <span>PRIME LABS</span>'), url);
    assert.ok(!page.includes(previousHome), url);
    assert.ok(!page.includes('github.com/itsmeb-lab/wilke-public-labs'), url);
    assert.doesNotMatch(page, /Wilke Public Labs|WILKE <span>PUBLIC LABS<\/span>/);
  }
  assert.ok(read('index.html').includes(repo));
  assert.equal(POLICY_PAGE_URL, home + 'published-policy-lab/');
});

test('current publisher migration preserves provider, license and project protocol identity', () => {
  assert.match(read('LICENSE'), /Copyright \(c\) 2026 Wilke Labs/);
  assert.match(read('diagnostic-case-lab/service-order/index.html'), /WILKE <span>SERVICE CO\.<\/span>/);
  assert.match(read('diagnostic-case-lab/index.html'), /wilkeservices\.com\/software-diagnostic/);
  assert.match(read('diagnostic-case-lab/index.html'), /utm_source=wilke_public_labs/);
  assert.match(read('scripts/prepare-pgp-comparisons.mjs'), /const PROJECT = 'wilke-public-labs';/);
  assert.ok(read('scripts/prepare-pgp-comparisons.mjs').includes("const SITE = '" + home + "';"));
  assert.match(read('published-policy-lab/index.html'), /Original educational prototype by <a href="https:\/\/wilkeservices\.com\/">Wilke Services<\/a>/);
});

test('historical IndexNow workflows retain their old repository gate after the move', () => {
  const workflows = readdirSync(new URL('../.github/workflows/', import.meta.url)).filter((name) => name.startsWith('indexnow-'));
  assert.equal(workflows.length, 4);
  for (const file of workflows) {
    const body = read('.github/workflows/' + file);
    assert.match(body, /github\.repository == 'itsmeb-lab\/wilke-public-labs'/);
    assert.ok(!body.includes('AtlasPrimeLabs/public-labs'));
  }
});
