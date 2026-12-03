import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** Set to "production" by the tsup build; undefined when running from source. */
declare const __BUILD_MODE__: 'production' | undefined;
const defaultMode = typeof __BUILD_MODE__ === 'string' ? __BUILD_MODE__ : 'development';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(serverRoot, '..', '..');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default(defaultMode),
  /** Loopback by default: BrickLedger has no login, so it must not be reachable from the network. */
  HOST: z.string().default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(5174),
  DATA_DIR: z.string().default(path.join(serverRoot, 'data')),
  CATALOG_DIR: z.string().default(path.join(repoRoot, 'Sets')),
  ASSETS_DIR: z.string().default(path.join(repoRoot, 'assets')),
  CLIENT_DIST: z.string().default(path.resolve(serverRoot, '..', 'client', 'dist')),
});

export type Config = z.infer<typeof envSchema> & { databasePath: string; imageCachePath: string };

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.parse(env);
  const dataDir = path.resolve(parsed.DATA_DIR);
  return {
    ...parsed,
    DATA_DIR: dataDir,
    databasePath: path.join(dataDir, 'brickledger.db'),
    imageCachePath: path.join(dataDir, 'image-cache'),
  };
}
