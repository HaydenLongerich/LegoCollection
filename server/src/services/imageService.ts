import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { Catalog } from '../catalog/catalog.js';

export const ALLOWED_IMAGE_HOSTS = new Set(['cdn.rebrickable.com']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 12_000;
const MAX_CONCURRENT_DOWNLOADS = 4;
export const THUMBNAIL = { width: 250, height: 155, artWidth: 238, artHeight: 143 } as const;

export function safeImageName(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 100) || 'unknown';
}

type Fetch = typeof globalThis.fetch;

/**
 * Serves set thumbnails with the light backdrop removed. Images come from the
 * bundled assets, then the local cache, then (once) Rebrickable's CDN. Only the
 * processed thumbnail is kept on disk (~50 KB each).
 */
export class ImageService {
  private readonly inFlight = new Map<string, Promise<Buffer | null>>();
  private active = 0;
  private readonly queue: (() => void)[] = [];

  constructor(
    private readonly catalog: Catalog,
    private readonly cacheDir: string,
    private readonly bundledDir: string,
    private readonly fetchImpl: Fetch = globalThis.fetch,
  ) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  hasImage(setNumber: string): boolean {
    const record = this.catalog.lookup(setNumber);
    return Boolean(record?.image_url) || this.bundledFile(record?.set_number ?? setNumber) !== null;
  }

  /** PNG thumbnail bytes, or null when the set has no usable image. */
  thumbnail(setNumber: string): Promise<Buffer | null> {
    const record = this.catalog.lookup(setNumber);
    const key = safeImageName(record?.set_number ?? setNumber.trim());
    const pending = this.inFlight.get(key);
    if (pending) return pending;
    const work = this.load(key, record?.image_url ?? '').finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, work);
    return work;
  }

  private async load(key: string, imageUrl: string): Promise<Buffer | null> {
    const processedFile = path.join(this.cacheDir, `${key}.png`);
    const bundled = this.bundledFile(key);
    if (bundled) return this.processAndCache(await fsp.readFile(bundled), processedFile);

    const cached = await fsp.readFile(processedFile).catch(() => null);
    if (cached) return cached;

    const downloaded = await this.withDownloadSlot(() => this.download(imageUrl));
    return downloaded ? this.processAndCache(downloaded, processedFile) : null;
  }

  private bundledFile(key: string): string | null {
    for (const suffix of ['.png', '.webp', '.jpg', '.jpeg']) {
      const candidate = path.join(this.bundledDir, `${safeImageName(key)}${suffix}`);
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  }

  private async processAndCache(source: Buffer, destination: string): Promise<Buffer | null> {
    try {
      const thumbnail = await transparentThumbnail(source);
      const temporary = `${destination}.${process.pid}.tmp`;
      await fsp.writeFile(temporary, thumbnail);
      await fsp.rename(temporary, destination);
      return thumbnail;
    } catch {
      return null;
    }
  }

  private async download(imageUrl: string): Promise<Buffer | null> {
    let url: URL;
    try {
      url = new URL(imageUrl);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(url.hostname)) return null;
    try {
      const response = await this.fetchImpl(url, {
        headers: { 'User-Agent': 'BrickLedger/2.0' },
        redirect: 'error',
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
      if (!response.ok || !response.body) return null;
      if (!(response.headers.get('content-type') ?? '').startsWith('image/')) return null;
      const declared = Number(response.headers.get('content-length') ?? 0);
      if (declared > MAX_IMAGE_BYTES) return null;
      const chunks: Uint8Array[] = [];
      let received = 0;
      for await (const chunk of response.body) {
        received += chunk.byteLength;
        if (received > MAX_IMAGE_BYTES) return null;
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    } catch {
      return null;
    }
  }

  private async withDownloadSlot<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= MAX_CONCURRENT_DOWNLOADS) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active += 1;
    try {
      return await task();
    } finally {
      this.active -= 1;
      this.queue.shift()?.();
    }
  }
}

/**
 * Remove only the light backdrop connected to the image border (the product
 * shots sit on white), crop to the artwork and centre it on a 250×155 canvas.
 */
export async function transparentThumbnail(source: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(source, { limitInputPixels: 40_000_000 })
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const background = floodFillBackground(data, width, height);

  const cutout = Buffer.alloc(width * height);
  for (let index = 0; index < cutout.length; index += 1) cutout[index] = background[index] ? 0 : 255;
  const softened = await sharp(cutout, { raw: { width, height, channels: 1 } })
    .blur(0.65)
    .extractChannel(0) // sharp widens single-channel output to sRGB otherwise
    .raw()
    .toBuffer();

  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      const alpha = Math.round(((data[pixel * 4 + 3] ?? 255) * (softened[pixel] ?? 0)) / 255);
      data[pixel * 4 + 3] = alpha;
      if (alpha > 0) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }

  let artwork = sharp(data, { raw: { width, height, channels: 4 } });
  if (right >= left && bottom >= top) {
    artwork = artwork.extract({ left, top, width: right - left + 1, height: bottom - top + 1 });
  }
  const art = await artwork
    .resize(THUMBNAIL.artWidth, THUMBNAIL.artHeight, { fit: 'inside', kernel: 'lanczos3' })
    .png()
    .toBuffer({ resolveWithObject: true });

  return sharp({
    create: {
      width: THUMBNAIL.width,
      height: THUMBNAIL.height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: art.data,
        left: Math.floor((THUMBNAIL.width - art.info.width) / 2),
        top: Math.floor((THUMBNAIL.height - art.info.height) / 2),
      },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Marks light pixels reachable from light border seeds (sum of channel differences ≤ 42). */
function floodFillBackground(rgba: Buffer, width: number, height: number): Uint8Array {
  const filled = new Uint8Array(width * height);
  const step = Math.max(Math.floor(Math.min(width, height) / 24), 1);
  const seeds: [number, number][] = [];
  for (let x = 0; x < width; x += step) seeds.push([x, 0], [x, height - 1]);
  for (let y = 0; y < height; y += step) seeds.push([0, y], [width - 1, y]);

  const channel = (pixel: number, offset: number) => rgba[pixel * 4 + offset] ?? 0;
  const stack = new Int32Array(width * height);
  for (const [seedX, seedY] of seeds) {
    const seed = seedY * width + seedX;
    if (filled[seed]) continue;
    const r = channel(seed, 0);
    const g = channel(seed, 1);
    const b = channel(seed, 2);
    if (Math.min(r, g, b) < 210 || Math.max(r, g, b) - Math.min(r, g, b) > 45) continue;
    let size = 0;
    stack[size++] = seed;
    filled[seed] = 1;
    while (size > 0) {
      const pixel = stack[--size] ?? 0;
      const x = pixel % width;
      const neighbours = [
        x > 0 ? pixel - 1 : -1,
        x < width - 1 ? pixel + 1 : -1,
        pixel >= width ? pixel - width : -1,
        pixel < width * (height - 1) ? pixel + width : -1,
      ];
      for (const next of neighbours) {
        if (next < 0 || filled[next]) continue;
        const difference =
          Math.abs(channel(next, 0) - r) + Math.abs(channel(next, 1) - g) + Math.abs(channel(next, 2) - b);
        if (difference <= 42) {
          filled[next] = 1;
          stack[size++] = next;
        }
      }
    }
  }
  return filled;
}
