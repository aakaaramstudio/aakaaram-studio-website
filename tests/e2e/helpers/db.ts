import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const E2E_DIR = path.resolve(__dirname, '..');

export const ADMIN_EMAIL = process.env.AAKAARAM_ADMIN_EMAIL || 'admin@aakaaramstudio.in';
export const ADMIN_PASSWORD = process.env.AAKAARAM_ADMIN_PASSWORD || 'AakaaramAdmin@2026!';

export function resetDatabase(): void {
  const phpBin = process.env.E2E_PHP_BIN || 'php';
  const resetScript = path.join(E2E_DIR, 'db-reset.php');
  const configPath = process.env.AAKAARAM_CONFIG_PATH || path.join(E2E_DIR, 'secrets.e2e.php');

  execFileSync(phpBin, [resetScript], {
    cwd: E2E_DIR,
    env: {
      ...process.env,
      AAKAARAM_CONFIG_PATH: configPath,
    },
    stdio: 'pipe',
  });
}
