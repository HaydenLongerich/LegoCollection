import { describe, expect, it } from 'vitest';
import {
  compareSpeedChampions,
  money,
  parseAmount,
  plural,
  saleUpdateSchema,
  setInputSchema,
  shortMoney,
  todayIso,
} from '../src/index.js';

describe('format', () => {
  it('formats money like the desktop app', () => {
    expect(money(1234.5)).toBe('$1,234.50');
    expect(shortMoney(9397.48)).toBe('$9.4k');
    expect(shortMoney(-2500)).toBe('-$2.5k');
    expect(shortMoney(999)).toBe('$999.00');
    expect(plural(1, 'set')).toBe('1 set');
    expect(plural(1200, 'set')).toBe('1,200 sets');
  });

  it('parses typed amounts', () => {
    expect(parseAmount('$1,250.00')).toBe(1250);
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('abc')).toBeNaN();
  });

  it('uses the local date', () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('schemas', () => {
  it('requires a set number and name and rejects negative prices', () => {
    expect(setInputSchema.safeParse({ set_number: '1', title: 'x' }).success).toBe(true);
    expect(setInputSchema.safeParse({ set_number: ' ', title: 'x' }).success).toBe(false);
    expect(setInputSchema.safeParse({ set_number: '1', title: 'x', purchase_price: -1 }).success).toBe(false);
    expect(setInputSchema.safeParse({ set_number: '1', title: 'x', purchase_price: 'Infinity' }).success).toBe(false);
  });

  it('rejects impossible dates', () => {
    const sale = { platform: 'eBay', sold_price: 1, item_cost: 1 };
    expect(saleUpdateSchema.safeParse({ ...sale, sold_on: '2026-02-28' }).success).toBe(true);
    expect(saleUpdateSchema.safeParse({ ...sale, sold_on: '2026-02-30' }).success).toBe(false);
    expect(saleUpdateSchema.safeParse({ ...sale, sold_on: '28/02/2026' }).success).toBe(false);
  });
});

describe('compareSpeedChampions', () => {
  const sets = [
    { name: 'Porsche 963', year: 2023, parts: 280, brand: 'Porsche' },
    { name: 'Ferrari F40', year: 2019, parts: 198, brand: 'Ferrari' },
    { name: 'Audi R8', year: 2016, parts: 350, brand: 'Audi' },
  ];
  const names = (sort: Parameters<typeof compareSpeedChampions>[0]) =>
    [...sets].sort(compareSpeedChampions(sort)).map((set) => set.name);

  it('sorts by brand, year, pieces and name', () => {
    expect(names('Brand')).toEqual(['Audi R8', 'Ferrari F40', 'Porsche 963']);
    expect(names('Year released')).toEqual(['Porsche 963', 'Ferrari F40', 'Audi R8']);
    expect(names('Pieces (most–less)')).toEqual(['Audi R8', 'Porsche 963', 'Ferrari F40']);
    expect(names('Alphabetical order')).toEqual(['Audi R8', 'Ferrari F40', 'Porsche 963']);
  });
});
