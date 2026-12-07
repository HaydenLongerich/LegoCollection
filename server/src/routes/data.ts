import express, { Router, type Response } from 'express';
import {
  MAX_IMPORT_BYTES,
  accessoryQuerySchema,
  brickEconomyCommitSchema,
  collectionExportQuerySchema,
  spreadsheetCommitSchema,
  todayIso,
  type BrickEconomyPreview,
  type DashboardData,
  type SpreadsheetPreview,
  type SystemInfo,
} from '@brickledger/shared';
import { z } from 'zod';
import { accessoriesCsv, collectionCsv, salesCsv } from '../exports/csv.js';
import { readBrickEconomyCsv } from '../imports/brickEconomy.js';
import { readSalesSpreadsheet } from '../imports/salesSpreadsheet.js';
import { BadRequestError } from '../http/errors.js';
import type { Services } from '../services/container.js';

const upload = express.raw({ type: 'application/octet-stream', limit: MAX_IMPORT_BYTES });
const largeJson = express.json({ limit: '60mb' });
const fileNameSchema = z.string().trim().max(255).catch('upload');

function sendCsv(response: Response, fileName: string, csv: string): void {
  response.setHeader('Content-Type', 'text/csv; charset=utf-8');
  response.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  response.setHeader('Cache-Control', 'no-store');
  response.send(csv);
}

function uploadedFile(body: unknown): Buffer {
  if (!Buffer.isBuffer(body) || body.byteLength === 0) throw new BadRequestError('Choose a file to import.');
  return body;
}

export function dataRouter(services: Services): Router {
  const { collection, sales, accessories, dashboard, catalog, databasePath } = services;
  const router = Router();

  router.get('/dashboard', (_request, response) => {
    const body: DashboardData = {
      metrics: dashboard.metrics(),
      recentSales: sales.list().slice(0, 10),
      activity: dashboard.activity(),
    };
    response.json(body);
  });

  router.get('/my-collection', (_request, response) => {
    response.json(collection.myCollection());
  });

  router.get('/system', (_request, response) => {
    const body: SystemInfo = { databasePath, catalogAvailable: catalog.available, catalogSize: catalog.size };
    response.json(body);
  });

  router.get('/exports/collection.csv', (request, response) => {
    const { columns, ...filters } = collectionExportQuerySchema.parse(request.query);
    sendCsv(response, `brickledger-collection-${todayIso()}.csv`, collectionCsv(collection.list(filters), columns));
  });

  router.get('/exports/sales.csv', (_request, response) => {
    sendCsv(response, `brickledger-sales-${todayIso()}.csv`, salesCsv(sales.list()));
  });

  router.get('/exports/accessories.csv', (request, response) => {
    const query = accessoryQuerySchema.parse(request.query);
    const label = query.kind === 'Box' ? 'boxes' : 'instructions';
    sendCsv(response, `brickledger-${label}-${todayIso()}.csv`, accessoriesCsv(accessories.list(query)));
  });

  router.post('/imports/brickeconomy/preview', upload, (request, response) => {
    const batch = readBrickEconomyCsv(uploadedFile(request.body));
    const body: BrickEconomyPreview = {
      fileName: fileNameSchema.parse(request.query.fileName),
      records: batch.records,
      skippedRows: batch.skippedRows,
    };
    response.json(body);
  });

  router.post('/imports/brickeconomy', largeJson, (request, response) => {
    const { status, records } = brickEconomyCommitSchema.parse(request.body);
    const imported = collection.createMany(
      records.map((record) => ({
        ...record,
        status,
        built: false,
        disassembled: false,
        has_box: false,
        has_instructions: false,
      })),
    );
    response.status(201).json({ imported });
  });

  router.post('/imports/spreadsheet/preview', upload, (request, response) => {
    const batch = readSalesSpreadsheet(uploadedFile(request.body));
    const body: SpreadsheetPreview = {
      fileName: fileNameSchema.parse(request.query.fileName),
      records: batch.records,
      skippedRows: batch.skippedRows,
    };
    response.json(body);
  });

  router.post('/imports/spreadsheet', largeJson, (request, response) => {
    const { records } = spreadsheetCommitSchema.parse(request.body);
    response.status(201).json({ imported: sales.importSpreadsheet(records, todayIso()) });
  });

  return router;
}
