import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { project as projectComparison, update as updateComparison } from './organizer-comparison.mjs';

const definition = JSON.parse(readFileSync(new URL('./pgp-comparison-batch.json', import.meta.url), 'utf8')).find(({ slug }) => slug === 'library-sewing-machine-access');
const target = { folder: new URL('../library-sewing-machine-access/', import.meta.url), marker: definition.marker, copy: definition.copy };
export function project(data) { return projectComparison(data, definition.copy); }
export function update(mode) { return updateComparison(mode, target); }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) update(process.argv[2]);
