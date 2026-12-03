import type { SpeedChampionsSort } from './constants.js';

export interface SortableSet {
  name: string;
  year: number | null;
  parts: number;
  brand: string;
}

export const compareText = (a: string, b: string): number => a.localeCompare(b, 'en', { sensitivity: 'base' });

/** Comparator for Speed Champions cards under the chosen sort. */
export function compareSpeedChampions(sort: SpeedChampionsSort): (a: SortableSet, b: SortableSet) => number {
  switch (sort) {
    case 'Year released':
      return (a, b) => (b.year ?? 0) - (a.year ?? 0) || compareText(a.name, b.name);
    case 'Pieces (most–less)':
      return (a, b) => b.parts - a.parts || compareText(a.name, b.name);
    case 'Alphabetical order':
      return (a, b) => compareText(a.name, b.name);
    case 'Brand':
      return (a, b) => compareText(a.brand, b.brand) || compareText(a.name, b.name);
  }
}
