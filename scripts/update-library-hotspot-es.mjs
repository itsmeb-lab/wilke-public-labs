import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localize } from './update-milwaukee-bulky-es.mjs';
import { update as updateComparison } from './organizer-comparison.mjs';

const original = new URL('../library-hotspot-lending/catalog.json', import.meta.url);
const folder = new URL('../prestamo-wifi-bibliotecas/', import.meta.url);
const dictionary = new URL('translation.json', folder);
const copy = {
  "locale": "es-US",
  "prepAnchor": "before-checkout",
  "prepHeading": "Antes de retirar el equipo",
  "prepLead": "Confirme con la biblioteca que presta el equipo el modelo exacto, los requisitos, la cobertura, la disponibilidad y la fecha de devolución."
};

export function localizeHotspot(source, translation) {
  const normalized = source.replaceAll('\r\n', '\n');
  const bytes = Buffer.from(normalized, 'utf8');
  const blob = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  if (blob !== translation.sourceBlob) throw new Error('The English hotspot catalog changed. Review the Spanish translation.');
  const catalog = JSON.parse(normalized);
  return localize(catalog, { ...translation, sourceHash: createHash('sha256').update(JSON.stringify(catalog)).digest('hex') });
}
export function update(mode) {
  const data = localizeHotspot(readFileSync(original, 'utf8'), JSON.parse(readFileSync(dictionary, 'utf8')));
  updateComparison(mode, { folder, marker: 'LIBRARY-HOTSPOT-ES', copy, data });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) update(process.argv[2]);
