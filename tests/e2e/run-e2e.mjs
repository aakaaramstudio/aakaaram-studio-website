import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const E2E_DIR = __dirname;
const ROOT_DIR = path.resolve(E2E_DIR, '..', '..');
const TMP_DIR = path.join(E2E_DIR, '.tmp');

function parseArgs(argv) {
  let smoke = false;
  let tier = '';
  let project = process.env.E2E_PROJECT || '';
  let spec = process.env.E2E_SPEC || '';
  const extraArgs = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--smoke') {
      smoke = true;
    } else if (arg.startsWith('--tier=')) {
      tier = arg.slice('--tier='.length).trim();
    } else if (arg === '--tier' && i + 1 < argv.length) {
      tier = String(argv[++i]).trim();
    } else if (arg.startsWith('--project=')) {
      project = arg.slice('--project='.length).trim();
    } else if (arg === '--project' && i + 1 < argv.length) {
      project = String(argv[++i]).trim();
    } else if (arg.startsWith('--spec=')) {
      spec = arg.slice('--spec='.length).trim();
    } else if (arg === '--spec' && i + 1 < argv.length) {
      spec = String(argv[++i]).trim();
    } else {
      extraArgs.push(arg);
    }
  }

  return { smoke, tier, project, spec, extraArgs };
}

function isPortListening(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;

    const finish = (result) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

async function waitForPort(host, port, timeoutMs, label, shouldAbort = () => false) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (shouldAbort()) {
      throw new Error(`${label} exited before listening on ${host}:${port}`);
    }
    if (await isPortListening(host, port, 500)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${label} on ${host}:${port}`);
}

function tryBindPort(host, port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(null));
    server.listen(port, host, () => {
      const addr = server.address();
      const boundPort = typeof addr === 'object' && addr ? addr.port : port;
      server.close(() => resolve(boundPort));
    });
  });
}

async function resolveBindableDbPort(preferredPort) {
  const direct = await tryBindPort('127.0.0.1', preferredPort);
  if (direct !== null) {
    return direct;
  }
  for (let p = 13306; p <= 13325; p++) {
    if (!(await isPortListening('127.0.0.1', p, 300))) {
      const bound = await tryBindPort('127.0.0.1', p);
      if (bound !== null) {
        return bound;
      }
    }
  }
  const ephemeral = await tryBindPort('127.0.0.1', 0);
  if (ephemeral !== null) {
    return ephemeral;
  }
  throw new Error(`Unable to find a bindable TCP port for isolated MariaDB (preferred ${preferredPort}).`);
}

async function waitForPortClosed(host, port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isPortListening(host, port, 300))) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

async function waitForHttp200(url, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  let lastError = '';
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status === 200) {
        return;
      }
      lastError = `HTTP ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${label} (${url}): ${lastError}`);
}

function waitForChildExit(child, timeoutMs) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.signalCode !== null) {
      resolve(true);
      return;
    }
    const timer = setTimeout(() => {
      child.removeListener('exit', onExit);
      resolve(false);
    }, timeoutMs);
    const onExit = () => {
      clearTimeout(timer);
      resolve(true);
    };
    child.once('exit', onExit);
  });
}

async function terminateProcess(child, name) {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  try {
    child.kill('SIGTERM');
  } catch {
    // ignore
  }
  const exited = await waitForChildExit(child, 2500);
  if (!exited && child.pid) {
    if (process.platform === 'win32') {
      try {
        execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      } catch {
        // ignore if already gone
      }
    } else {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
    await waitForChildExit(child, 2000);
  }
  if (child.exitCode === null && child.signalCode === null) {
    process.stderr.write(`[run-e2e] Warning: ${name} (PID ${child.pid}) may still be exiting.\n`);
  }
}

function findMariaDbBinDir() {
  const candidates = [
    process.env.E2E_MARIADB_BIN_DIR,
    'C:\\Program Files\\MariaDB 13.1\\bin',
    'C:\\Program Files\\MariaDB 11.4\\bin',
    'C:\\Program Files\\MariaDB 10.11\\bin',
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'mariadbd.exe'))) {
      return dir;
    }
  }
  throw new Error('Unable to locate MariaDB bin directory (mariadbd.exe). Set E2E_MARIADB_BIN_DIR.');
}

async function ensureMariaDbRunning({ dbPort, dbUser, dbPass }) {
  if (await isPortListening('127.0.0.1', dbPort)) {
    process.stdout.write(`[run-e2e] Reusing already-running MariaDB on 127.0.0.1:${dbPort}\n`);
    return { spawnedProcess: null, adminExe: null, actualDbPort: dbPort };
  }

  const actualDbPort = await resolveBindableDbPort(dbPort);
  if (actualDbPort !== dbPort) {
    process.stdout.write(
      `[run-e2e] Port ${dbPort} is not bindable on this host; using isolated MariaDB port ${actualDbPort}.\n`
    );
  }

  const binDir = findMariaDbBinDir();
  const mariadbdExe = path.join(binDir, 'mariadbd.exe');
  const installDbExe = path.join(binDir, 'mariadb-install-db.exe');
  const adminExe = path.join(binDir, 'mariadb-admin.exe');
  const dataDir = path.resolve(
    process.env.E2E_MARIADB_DATADIR || path.join(TMP_DIR, 'mariadb-data')
  );

  fs.mkdirSync(TMP_DIR, { recursive: true });

  if (!fs.existsSync(path.join(dataDir, 'mysql'))) {
    if (fs.existsSync(dataDir)) {
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
    process.stdout.write(`[run-e2e] Bootstrapping isolated MariaDB datadir at ${dataDir}...\n`);
    execFileSync(
      installDbExe,
      [`--datadir=${dataDir}`, `--port=${actualDbPort}`, '--silent'],
      {
        cwd: E2E_DIR,
        stdio: 'pipe',
        windowsHide: true,
      }
    );
  }

  const logPath = path.join(TMP_DIR, 'mariadb-e2e.log');
  const logStream = fs.createWriteStream(logPath, { flags: 'w' });

  process.stdout.write(`[run-e2e] Starting isolated mariadbd.exe on 127.0.0.1:${actualDbPort}...\n`);
  const proc = spawn(
    mariadbdExe,
    [
      '--no-defaults',
      `--datadir=${dataDir}`,
      `--port=${actualDbPort}`,
      '--bind-address=127.0.0.1',
      '--console',
    ],
    {
      cwd: E2E_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    }
  );

  proc.stdout?.pipe(logStream);
  proc.stderr?.pipe(logStream);

  let exitedEarly = false;
  proc.once('exit', (code) => {
    exitedEarly = true;
    if (code && code !== 0) {
      process.stderr.write(`[run-e2e] mariadbd.exe exited with code ${code}. See ${logPath}\n`);
    }
  });

  try {
    await waitForPort('127.0.0.1', actualDbPort, 15000, 'MariaDB', () => exitedEarly);
    const pingArgs = ['-h', '127.0.0.1', '-P', String(actualDbPort), '-u', dbUser];
    if (dbPass) {
      pingArgs.push(`-p${dbPass}`);
    }
    pingArgs.push('ping');

    const deadline = Date.now() + 10000;
    let pingOk = false;
    while (Date.now() < deadline && !exitedEarly) {
      try {
        execFileSync(adminExe, pingArgs, { stdio: 'ignore', windowsHide: true });
        pingOk = true;
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    if (!pingOk) {
      throw new Error(
        `MariaDB did not respond to mariadb-admin ping on port ${actualDbPort}. See ${logPath}`
      );
    }
  } catch (err) {
    await terminateProcess(proc, 'mariadbd.exe');
    throw err;
  }

  return { spawnedProcess: proc, adminExe, actualDbPort };
}

async function stopMariaDb({ spawnedProcess, adminExe, actualDbPort, dbUser, dbPass }) {
  if (!spawnedProcess) {
    return;
  }
  if (spawnedProcess.exitCode === null && spawnedProcess.signalCode === null && adminExe) {
    const shutdownArgs = ['-h', '127.0.0.1', '-P', String(actualDbPort), '-u', dbUser];
    if (dbPass) {
      shutdownArgs.push(`-p${dbPass}`);
    }
    shutdownArgs.push('shutdown');
    try {
      execFileSync(adminExe, shutdownArgs, {
        stdio: 'ignore',
        timeout: 8000,
        windowsHide: true,
      });
    } catch {
      // fall through to terminateProcess
    }
    await waitForChildExit(spawnedProcess, 5000);
  }
  await terminateProcess(spawnedProcess, 'mariadbd.exe');
}

function resolveSpecs({ smoke, tier, spec }) {
  if (spec) {
    return [spec.replace(/\\/g, '/')];
  }
  if (smoke) {
    return ['specs/tier0-smoke.spec.ts'];
  }
  if (tier) {
    if (!['1', '2', '3', '4'].includes(tier)) {
      throw new Error(`Invalid --tier=${tier}. Expected 1, 2, 3, or 4.`);
    }
    const specsDir = path.join(E2E_DIR, 'specs');
    const prefix = `tier${tier}-`;
    const matched = fs.existsSync(specsDir)
      ? fs
          .readdirSync(specsDir)
          .filter((f) => f.startsWith(prefix) && f.endsWith('.spec.ts'))
          .sort()
          .map((f) => `specs/${f}`)
      : [];
    if (matched.length === 0) {
      throw new Error(`No spec files found matching specs/${prefix}*.spec.ts`);
    }
    return matched;
  }
  return [];
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const specs = resolveSpecs(opts);

  const webPort = Number(process.env.E2E_WEB_PORT || 14173);
  const phpPort = Number(process.env.E2E_PHP_PORT || 18082);
  const dbPort = Number(process.env.E2E_DB_PORT || 3306);
  const dbName = process.env.E2E_DB_NAME || 'aakaaram_studio_e2e';
  const dbUser = process.env.E2E_DB_USER !== undefined ? process.env.E2E_DB_USER : 'root';
  const dbPass = process.env.E2E_DB_PASS !== undefined ? process.env.E2E_DB_PASS : '';
  const phpBin = process.env.E2E_PHP_BIN || 'php';
  const externalBaseUrl = (process.env.E2E_BASE_URL || '').trim();
  const isExternal = externalBaseUrl !== '';
  const baseUrl = (externalBaseUrl || `http://127.0.0.1:${webPort}`).replace(/\/+$/, '');
  const apiUrl = (process.env.E2E_API_URL || `${baseUrl}/api`).replace(/\/+$/, '');
  const skipDbReset = ['1', 'true'].includes((process.env.E2E_SKIP_DB_RESET || '').toLowerCase());
  const configPath = process.env.AAKAARAM_CONFIG_PATH || path.join(E2E_DIR, 'secrets.e2e.php');
  const uploadsDir = process.env.E2E_UPLOADS_DIR || path.join(TMP_DIR, 'uploads');

  const sharedEnv = {
    ...process.env,
    AAKAARAM_CONFIG_PATH: configPath,
    E2E_WEB_PORT: String(webPort),
    E2E_PHP_PORT: String(phpPort),
    E2E_DB_PORT: String(dbPort),
    E2E_DB_NAME: dbName,
    E2E_DB_USER: dbUser,
    E2E_DB_PASS: dbPass,
    E2E_BASE_URL: baseUrl,
    E2E_API_URL: apiUrl,
    E2E_UPLOADS_DIR: uploadsDir,
    E2E_PHP_BIN: phpBin,
  };

  let mariaHandle = { spawnedProcess: null, adminExe: null, actualDbPort: dbPort };
  let phpProc = null;
  let webProc = null;
  let cleanedUp = false;

  const cleanup = async () => {
    if (cleanedUp) return;
    cleanedUp = true;

    await terminateProcess(webProc, 'e2e-server.mjs');
    await terminateProcess(phpProc, 'php -S');
    await stopMariaDb({
      ...mariaHandle,
      dbUser,
      dbPass,
    });

    if (!isExternal) {
      await waitForPortClosed('127.0.0.1', webPort, 3000);
      await waitForPortClosed('127.0.0.1', phpPort, 3000);
      if (mariaHandle.spawnedProcess) {
        await waitForPortClosed('127.0.0.1', mariaHandle.actualDbPort, 3000);
      }
    }
  };

  const onSignal = (sig) => {
    process.stderr.write(`\n[run-e2e] Received ${sig}, shutting down...\n`);
    cleanup()
      .catch(() => {})
      .finally(() => process.exit(130));
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  try {
    fs.mkdirSync(TMP_DIR, { recursive: true });

    if (!isExternal) {
      if (await isPortListening('127.0.0.1', phpPort)) {
        throw new Error(`E2E PHP port ${phpPort} is already in use on 127.0.0.1.`);
      }
      if (await isPortListening('127.0.0.1', webPort)) {
        throw new Error(`E2E Web port ${webPort} is already in use on 127.0.0.1.`);
      }

      mariaHandle = await ensureMariaDbRunning({ dbPort, dbUser, dbPass });
      sharedEnv.E2E_DB_PORT = String(mariaHandle.actualDbPort);

      if (!skipDbReset) {
        process.stdout.write(`[run-e2e] Resetting isolated database '${dbName}'...\n`);
        execFileSync(phpBin, [path.join(E2E_DIR, 'db-reset.php')], {
          cwd: E2E_DIR,
          env: sharedEnv,
          stdio: 'inherit',
          windowsHide: true,
        });
      }

      process.stdout.write(`[run-e2e] Starting PHP 8.3 API server on 127.0.0.1:${phpPort}...\n`);
      const phpLog = fs.createWriteStream(path.join(TMP_DIR, 'php-e2e.log'), { flags: 'w' });
      phpProc = spawn(
        phpBin,
        [
          '-S',
          `127.0.0.1:${phpPort}`,
          '-t',
          path.join(ROOT_DIR, 'backend', 'public_html_api'),
          path.join(E2E_DIR, 'php-router.php'),
        ],
        {
          cwd: ROOT_DIR,
          env: sharedEnv,
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        }
      );
      phpProc.stdout?.pipe(phpLog);
      phpProc.stderr?.pipe(phpLog);

      await waitForHttp200(`http://127.0.0.1:${phpPort}/api/health`, 10000, 'PHP API server');

      process.stdout.write(`[run-e2e] Starting Node static+proxy server on 127.0.0.1:${webPort}...\n`);
      const webLog = fs.createWriteStream(path.join(TMP_DIR, 'web-e2e.log'), { flags: 'w' });
      webProc = spawn(process.execPath, [path.join(E2E_DIR, 'e2e-server.mjs')], {
        cwd: E2E_DIR,
        env: sharedEnv,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      webProc.stdout?.pipe(webLog);
      webProc.stderr?.pipe(webLog);

      await waitForHttp200(`http://127.0.0.1:${webPort}/api/health`, 10000, 'Node proxy /api/health');
      await waitForHttp200(`http://127.0.0.1:${webPort}/`, 10000, 'Node static /');
    } else {
      process.stdout.write(`[run-e2e] Using external E2E_BASE_URL=${baseUrl} (skipping server launch)\n`);
      if (!skipDbReset && (await isPortListening('127.0.0.1', dbPort))) {
        process.stdout.write(`[run-e2e] Resetting isolated database '${dbName}'...\n`);
        execFileSync(phpBin, [path.join(E2E_DIR, 'db-reset.php')], {
          cwd: E2E_DIR,
          env: sharedEnv,
          stdio: 'inherit',
          windowsHide: true,
        });
      }
    }

    const pwCli = path.join(E2E_DIR, 'node_modules', '@playwright', 'test', 'cli.js');
    if (!fs.existsSync(pwCli)) {
      throw new Error(`Playwright CLI not found at ${pwCli}`);
    }

    const pwArgs = ['test', ...specs];
    if (opts.project) {
      pwArgs.push(`--project=${opts.project}`);
    }
    pwArgs.push(...opts.extraArgs);

    process.stdout.write(`[run-e2e] Executing: node ${path.relative(E2E_DIR, pwCli)} ${pwArgs.join(' ')}\n`);

    const exitCode = await new Promise((resolve, reject) => {
      const pwProc = spawn(process.execPath, [pwCli, ...pwArgs], {
        cwd: E2E_DIR,
        env: sharedEnv,
        stdio: 'inherit',
        windowsHide: true,
      });
      pwProc.once('error', reject);
      pwProc.once('exit', (code, signal) => {
        if (signal) {
          resolve(1);
        } else {
          resolve(code ?? 1);
        }
      });
    });

    process.exitCode = exitCode;
  } finally {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    await cleanup();
  }
}

main().catch((err) => {
  process.stderr.write(`[run-e2e] Fatal error: ${err instanceof Error ? err.stack || err.message : String(err)}\n`);
  process.exit(1);
});
