import type { CatalogSet, SpeedChampionsVariant } from '@brickledger/shared';

const EXCLUDED = new Set([
  '5004550-1', // collection pack
  '5004559-1', // collection pack
  '66647-1', // bundle
  '66802-1', // collector's pack
  '75995-1', // promotional team gift, not a retail set
  'TRUPODIUM-1', // podium accessory
]);

const POLYBAGS = new Set(['30342-1', '30343-1', '30434-1', '30657-1', '30683-1', '30709-1', '30734-1']);

const BRANDS: [aliases: string[], brand: string][] = [
  [['mercedes-amg', 'mercedes amg', 'mercedes pit'], 'Mercedes-AMG'],
  [['aston martin'], 'Aston Martin'],
  [['red bull'], 'Red Bull Racing'],
  [['visa cash app'], 'RB'],
  [['scuderia ferrari', 'laferrari', 'f14 t', '458 italia', 'ferrari'], 'Ferrari'],
  [['mclaren'], 'McLaren'],
  [['lamborghini'], 'Lamborghini'],
  [['koenigsegg'], 'Koenigsegg'],
  [['chevrolet'], 'Chevrolet'],
  [['corvette'], 'Chevrolet'],
  [['mopar', 'dodge'], 'Dodge'],
  [['ford', 'hoonicorn'], 'Ford'],
  [['porsche'], 'Porsche'],
  [['nissan'], 'Nissan'],
  [['toyota'], 'Toyota'],
  [['audi'], 'Audi'],
  [['bmw'], 'BMW'],
  [['jaguar'], 'Jaguar'],
  [['mini'], 'MINI'],
  [['bugatti'], 'Bugatti'],
  [['pagani'], 'Pagani'],
  [['lotus'], 'Lotus'],
  [['alpine'], 'Alpine'],
  [['sauber'], 'Sauber'],
  [['haas'], 'Haas'],
  [['williams'], 'Williams'],
  [['apxgp'], 'APXGP'],
  [['f1 academy'], 'F1 Academy'],
  [['lightning mcqueen'], 'Disney / Pixar'],
  [['time machine'], 'DeLorean'],
];

/** Classify only the car sets this collector counts towards completion. */
export function speedChampionsVariant(record: CatalogSet): SpeedChampionsVariant | null {
  const setNumber = record.set_number.toUpperCase();
  if (record.theme.toLowerCase() !== 'speed champions' || EXCLUDED.has(setNumber)) return null;
  if (POLYBAGS.has(setNumber)) return 'Polybags';
  if (record.year === null || record.parts <= 0) return null;
  if (record.year <= 2019) return '6-stud';
  if (/^(768|769|772)/.test(setNumber)) return '8-stud';
  return null;
}

export function speedChampionsBrand(name: string): string {
  const clean = name.trim();
  const lowered = clean.toLowerCase();
  for (const [aliases, brand] of BRANDS) {
    if (aliases.some((alias) => lowered.includes(alias))) return brand;
  }
  return clean;
}
