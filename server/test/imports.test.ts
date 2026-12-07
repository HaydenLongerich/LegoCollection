import { strToU8, zipSync } from 'fflate';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { mapCondition, parseAmount, readBrickEconomyCsv } from '../src/imports/brickEconomy.js';
import { WORKBOOK_LIMITS, parseWorkbookXml, readSalesSpreadsheet } from '../src/imports/salesSpreadsheet.js';
import { createTestContext, type TestContext } from './helpers.js';

const BRICKECONOMY_CSV = [
  'Number,Theme,Subtheme,Year,SetName,Retail,Paid,Value,Condition,Date,Notes',
  '10316-1,Icons,,2023,Rivendell,499.99,"$1,250.50",650,Used Complete,2024-01-01,Imported from BrickEconomy',
  ',City,,2020,No number,1,1,1,New,,',
  '75192-1,Star Wars,,2017,Millennium Falcon,849.99,NaN,Infinity,Sealed,,Gift',
].join('\n');

function workbook(rows: string[][], sheetName = 'MAIN'): Buffer {
  const cell = (value: string, column: number, row: number) =>
    `<c r="${String.fromCharCode(65 + column)}${row}" t="inlineStr"><is><t>${value}</t></is></c>`;
  const sheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 1}">${row.map((value, column) => cell(value, column, rowIndex + 1)).join('')}</row>`,
    )
    .join('')}</sheetData></worksheet>`;
  return Buffer.from(
    zipSync({
      'xl/workbook.xml': strToU8(
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
      'xl/_rels/workbook.xml.rels': strToU8(
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
      'xl/worksheets/sheet1.xml': strToU8(sheet),
    }),
  );
}

const HEADER = [
  'Set Name',
  'Set Number',
  'Retired',
  'Purchase Price (CAD)',
  'Condition (New/Used)',
  'Selling Price (CAD)',
  'Net Profit (CAD)',
  'Notes',
];

describe('BrickEconomy CSV', () => {
  it('maps rows, skips incomplete ones and neutralises bad amounts', () => {
    const batch = readBrickEconomyCsv(Buffer.from(`\uFEFF${BRICKECONOMY_CSV}`));
    expect(batch.skippedRows).toBe(1);
    expect(batch.records).toEqual([
      {
        set_number: '10316-1',
        title: 'Rivendell',
        theme: 'Icons',
        condition: 'Collection',
        purchase_price: 1250.5,
        estimated_value: 650,
        notes: '',
      },
      {
        set_number: '75192-1',
        title: 'Millennium Falcon',
        theme: 'Star Wars',
        condition: 'Sealed',
        purchase_price: 0,
        estimated_value: 0,
        notes: 'Gift',
      },
    ]);
  });

  it('rejects files that are not BrickEconomy exports', () => {
    expect(() => readBrickEconomyCsv(Buffer.from('a,b\n1,2'))).toThrow(/does not look like/);
    expect(() => readBrickEconomyCsv(Buffer.from('Number,Theme,Year,Paid,Value,Condition,SetName\n'))).not.toThrow();
  });

  it('parses amounts and conditions like the desktop app', () => {
    expect(parseAmount('NaN')).toBe(0);
    expect(parseAmount('Infinity')).toBe(0);
    expect(parseAmount('$12.50')).toBe(12.5);
    expect(mapCondition('Used (as new)'.replace(/[()]/g, ''))).toBe('Used');
    expect(mapCondition('weird')).toBe('Used');
  });
});

describe('sales spreadsheet', () => {
  it('reads the MAIN sheet', () => {
    const batch = readSalesSpreadsheet(
      workbook([
        HEADER,
        ['Rivendell', '10316-1', '2025', '$400', 'Used', '600', '150', 'Sold fast'],
        ['', '', '', '', '', '', '', ''],
      ]),
    );
    expect(batch.skippedRows).toBe(1);
    expect(batch.records[0]).toEqual({
      title: 'Rivendell',
      set_number: '10316-1',
      retired: '2025',
      purchase_price: 400,
      condition: 'Used',
      sold_price: 600,
      net_profit: 150,
      notes: 'Sold fast',
    });
  });

  it('requires a MAIN sheet with the expected columns', () => {
    expect(() => readSalesSpreadsheet(workbook([HEADER], 'Other'))).toThrow(/No sheet named MAIN/);
    expect(() => readSalesSpreadsheet(workbook([['Set Name']]))).toThrow(/missing columns/);
    expect(() => readSalesSpreadsheet(Buffer.from('not a zip'))).toThrow(/not a valid .xlsx/);
  });

  it('rejects XML entity declarations', () => {
    expect(() => parseWorkbookXml(strToU8('<!DOCTYPE x [<!ENTITY y "value">]><x>&y;</x>'))).toThrow(/entities/);
  });

  it('rejects zip bombs', () => {
    const bomb = Buffer.from(zipSync({ 'xl/worksheets/sheet1.xml': strToU8('A'.repeat(1_100_000)) }, { level: 9 }));
    const previous = WORKBOOK_LIMITS.maxCompressionRatio;
    WORKBOOK_LIMITS.maxCompressionRatio = 10;
    try {
      expect(() => readSalesSpreadsheet(bomb)).toThrow(/compression ratio/);
    } finally {
      WORKBOOK_LIMITS.maxCompressionRatio = previous;
    }
  });
});

describe('import endpoints', () => {
  let context: TestContext;
  afterEach(() => context.cleanup());

  it('previews then imports a BrickEconomy file with the chosen status', async () => {
    context = createTestContext();
    const preview = await request(context.app)
      .post('/api/imports/brickeconomy/preview')
      .query({ fileName: 'BrickEconomy-Sets.csv' })
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from(BRICKECONOMY_CSV))
      .expect(200);
    expect(preview.body).toMatchObject({ fileName: 'BrickEconomy-Sets.csv', skippedRows: 1 });
    const commit = await request(context.app)
      .post('/api/imports/brickeconomy')
      .send({ status: 'For sale', records: preview.body.records })
      .expect(201);
    expect(commit.body).toEqual({ imported: 2 });
    const sets = (await request(context.app).get('/api/sets').query({ status: 'For sale' })).body;
    expect(sets).toHaveLength(2);
  });

  it('imports spreadsheet sales as sold sets with linked sales', async () => {
    context = createTestContext();
    const preview = await request(context.app)
      .post('/api/imports/spreadsheet/preview')
      .set('Content-Type', 'application/octet-stream')
      .send(workbook([HEADER, ['Rivendell', '10316-1', '', '400', 'New', '600', '150', '']]))
      .expect(200);
    await request(context.app).post('/api/imports/spreadsheet').send({ records: preview.body.records }).expect(201);
    const sales = (await request(context.app).get('/api/sales')).body;
    expect(sales[0]).toMatchObject({ platform: 'Spreadsheet import', sold_price: 600, fees: 450, net: 150 });
  });

  it('asks for a file when the upload is empty', async () => {
    context = createTestContext();
    const response = await request(context.app)
      .post('/api/imports/brickeconomy/preview')
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.alloc(0))
      .expect(400);
    expect(response.body.error).toMatch(/choose a file/i);
  });
});
