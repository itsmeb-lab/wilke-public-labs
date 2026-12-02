import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localize } from './update-milwaukee-bulky-es.mjs';
import { update as updateComparison } from './organizer-comparison.mjs';

const original = new URL('../pet-food-donation-rules/catalog.json', import.meta.url);
const folder = new URL('../donar-alimentos-mascotas/', import.meta.url);
const dictionary = new URL('translation.json', folder);
const copy = {
  locale: 'es-US',
  prepAnchor: 'before-driving',
  prepHeading: 'Antes de llevar los alimentos',
  prepLead: 'Confirme la entidad exacta, el envase, la fecha de vencimiento y las instrucciones actuales para donar. Solicitar alimentos es un trámite distinto.',
};

export function localizePetFood(source, translation) {
  const normalized = source.replaceAll('\r\n', '\n');
  const bytes = Buffer.from(normalized, 'utf8');
  const blob = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  if (blob !== translation.sourceBlob) throw new Error('The English pet-food catalog changed. Review the Spanish translation.');
  const catalog = JSON.parse(normalized);
  return localize(catalog, { ...translation, sourceHash: createHash('sha256').update(JSON.stringify(catalog)).digest('hex') });
}

export function update(mode) {
  const data = localizePetFood(readFileSync(original, 'utf8'), JSON.parse(readFileSync(dictionary, 'utf8')));
  updateComparison(mode, { folder, marker: 'PET-FOOD-ES', copy, data });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) update(process.argv[2]);
