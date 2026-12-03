import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { THUMBNAIL, safeImageName, transparentThumbnail } from '../src/services/imageService.js';
import { createTestContext, type TestContext } from './helpers.js';

/** A red brick on a white backdrop. */
async function productShot(): Promise<Buffer> {
  const brick = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#cc2020' } })
    .png()
    .toBuffer();
  return sharp({ create: { width: 600, height: 400, channels: 3, background: '#ffffff' } })
    .composite([{ input: brick, left: 200, top: 150 }])
    .jpeg()
    .toBuffer();
}

describe('transparentThumbnail', () => {
  it('removes the white backdrop and centres the artwork on a 250×155 canvas', async () => {
    const png = await transparentThumbnail(await productShot());
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height, info.channels]).toEqual([THUMBNAIL.width, THUMBNAIL.height, 4]);
    const alphaAt = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    expect(alphaAt(2, 2)).toBe(0);
    expect(alphaAt(125, 77)).toBe(255);
  });
});

describe('image service', () => {
  let context: TestContext;
  afterEach(() => context.cleanup());

  it('downloads once from the allowlisted CDN and then serves the cache', async () => {
    const shot = await productShot();
    let downloads = 0;
    context = createTestContext(async () => {
      downloads += 1;
      return new Response(shot, { headers: { 'content-type': 'image/jpeg' } });
    });
    const first = await context.services.images.thumbnail('10316');
    const second = await context.services.images.thumbnail('10316-1');
    expect(first).not.toBeNull();
    expect(second?.equals(first!)).toBe(true);
    expect(downloads).toBe(1);
    expect(fs.existsSync(path.join(context.cacheDir, '10316-1.png'))).toBe(true);
  });

  it('refuses non-image responses', async () => {
    context = createTestContext(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }));
    expect(await context.services.images.thumbnail('10316-1')).toBeNull();
  });
});

describe('safeImageName', () => {
  it('makes cache file names safe', () => {
    expect(safeImageName('../../etc/passwd')).toBe('.._.._etc_passwd');
    expect(safeImageName('')).toBe('unknown');
  });
});
