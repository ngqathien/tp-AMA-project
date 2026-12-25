import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const ROOT = join(import.meta.dirname, '../../..');
const ENV_FILE = join(ROOT, '.env');

export const readSettings = () => (existsSync(ENV_FILE) ? parseEnv(readFileSync(ENV_FILE, 'utf8')) : {});
const settings = readSettings();

export const config = {
  port: Number(settings.PORT || 3000),
  databasePath: join(ROOT, 'data/app.db'),
  frontendDir: join(ROOT, 'frontend/dist'),
};
