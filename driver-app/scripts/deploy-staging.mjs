#!/usr/bin/env node
/**
 * Staging deploy: build → repack .nupkg → publish → deploy (upgrade) → verify CDN.
 * Requires an active `uip login` session (see README).
 *
 * Usage: node scripts/deploy-staging.mjs [semver]
 *        npm run deploy:staging -- 1.0.1
 */
import { existsSync, readFileSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const configPath = path.join(root, '.uipath/deploy-config.staging.json');

function loadJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

const cfg = loadJson(configPath);
const pkg = loadJson(path.join(root, 'package.json'));
const version = process.argv[2] || pkg.version;

const required = [
  'organization',
  'tenant',
  'folderKey',
  'studioProjectId',
  'packageName',
  'routingName',
  'hostedUrl',
];
for (const key of required) {
  if (!cfg[key]) {
    console.error(`Brak "${key}" w ${configPath}`);
    process.exit(1);
  }
}

function resolveAuthPath() {
  const local = path.join(root, '.uipath', '.auth');
  const global = path.join(os.homedir(), '.uipath', '.auth');
  if (existsSync(local)) return local;
  if (existsSync(global)) return global;
  return local;
}

function readAuthEnv() {
  const authPath = resolveAuthPath();
  const env = {};
  for (const line of readFileSync(authPath, 'utf8').split('\n')) {
    const m = line.match(/^([^=]+)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return env;
}

function appsHeaders(auth) {
  return {
    Authorization: `Bearer ${auth.UIPATH_ACCESS_TOKEN}`,
    'Content-Type': 'application/json',
    'x-uipath-internal-tenantid': auth.UIPATH_TENANT_ID || cfg.tenantId,
    'x-uipath-folderkey': cfg.folderKey,
  };
}

async function deployToHosting(auth) {
  const orgId = auth.UIPATH_ORGANIZATION_ID || cfg.organizationId;
  const tenantId = auth.UIPATH_TENANT_ID || cfg.tenantId;
  const base = `${cfg.authority?.replace(/\/identity_$/, '') ?? 'https://staging.uipath.com'}/${orgId}`;
  const q = 'origin=uip&command=codedapp';

  const pubRes = await fetch(
    `${base}/apps_/default/api/v1/default/models/tenants/${tenantId}/publish/apps?searchText=${encodeURIComponent(cfg.packageName)}&folderFeedType=tenant&${q}`,
    { headers: appsHeaders(auth) },
  );
  if (!pubRes.ok) throw new Error(`Publish lookup HTTP ${pubRes.status}`);
  const published = (await pubRes.json()).value?.find((a) => a.title === cfg.packageName);
  if (!published?.systemName || !published?.deployVersion) {
    throw new Error(`Brak opublikowanej aplikacji "${cfg.packageName}" — poczekaj i spróbuj ponownie.`);
  }

  const depRes = await fetch(
    `${base}/apps_/default/api/v1/default/models/deployed/apps?searchText=${encodeURIComponent(cfg.routingName)}&${q}`,
    { headers: appsHeaders(auth) },
  );
  const deployedApps = depRes.ok ? ((await depRes.json()).value ?? []) : [];
  for (const app of deployedApps) {
    if (app.routingName === cfg.routingName && app.systemName !== published.systemName) {
      await fetch(`${base}/apps_/default/api/v1/default/models/deployed/apps/${app.id}?${q}`, {
        method: 'DELETE',
        headers: appsHeaders(auth),
      });
    }
  }

  const existing = deployedApps.find((a) => a.routingName === cfg.routingName);

  if (existing) {
    const upgradeRes = await fetch(
      `${base}/apps_/default/api/v1/default/models/deployed/apps/${existing.id}?${q}`,
      {
        method: 'PATCH',
        headers: appsHeaders(auth),
        body: JSON.stringify({
          title: cfg.packageName,
          description: null,
          version: published.deployVersion,
        }),
      },
    );
    if (!upgradeRes.ok) {
      const body = await upgradeRes.text();
      throw new Error(`Upgrade HTTP ${upgradeRes.status}: ${body}`);
    }
    console.log(
      `✅ Upgrade: ${published.systemName} deploy v${published.deployVersion} → /${cfg.routingName}/`,
    );
    return;
  }

  const deployRes = await fetch(
    `${base}/apps_/default/api/v1/default/models/${published.systemName}/publish/versions/${published.deployVersion}/deploy?${q}`,
    {
      method: 'POST',
      headers: appsHeaders(auth),
      body: JSON.stringify({ title: cfg.packageName, routingName: cfg.routingName }),
    },
  );
  if (!deployRes.ok) {
    const body = await deployRes.text();
    throw new Error(`Deploy HTTP ${deployRes.status}: ${body}`);
  }
  console.log(`✅ Deploy: ${published.systemName} v${published.deployVersion} → /${cfg.routingName}/`);
}

function runStep(title, command, args, options = {}) {
  console.log(`\n==> ${title}`);
  console.log(`    ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...options.env },
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    console.error(`\n❌ Krok nie powiódł się: ${title}`);
    process.exit(result.status ?? 1);
  }
}

function runCapture(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });
  return {
    ok: result.status === 0,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    status: result.status ?? 1,
  };
}

console.log('Xelto Express · Driver Expense Manager — deploy staging');
console.log(`- Version (semver): ${version}`);
console.log(`- Organization: ${cfg.organization}`);
console.log(`- Tenant: ${cfg.tenant}`);
console.log(`- Folder: ${cfg.folderName ?? cfg.folderKey}`);
console.log(`- Package: ${cfg.packageName}`);
console.log(`- Routing: /${cfg.routingName}/`);
console.log(`- Hosted URL: ${cfg.hostedUrl}`);

const loginStatus = runCapture('npx', ['uip', 'login', 'status', '--output', 'json']);
const authPath = resolveAuthPath();
if (!loginStatus.ok && !existsSync(authPath)) {
  console.error('\n❌ Brak sesji UiPath CLI. Zaloguj się:');
  console.error(
    `   uip login --organization ${cfg.organization} --tenant ${cfg.tenant} --authority ${cfg.authority ?? 'https://staging.uipath.com/identity_'}`,
  );
  process.exit(1);
}

let loginData;
try {
  loginData = loginStatus.ok ? JSON.parse(loginStatus.stdout) : null;
} catch {
  loginData = null;
}

const status = loginData?.Data?.Status ?? loginData?.Status;
if (loginData && status && status !== 'Logged in') {
  console.error(`\n❌ Sesja UiPath: ${status}. Uruchom ponownie uip login.`);
  process.exit(1);
}
if (!loginData && !existsSync(authPath)) {
  console.error('Nie udało się odczytać `uip login status`. Uruchom `uip login` ponownie.');
  process.exit(1);
}

if (pkg.version !== version) {
  console.warn(
    `\n⚠️  Wersja argumentu (${version}) ≠ package.json (${pkg.version}). Używam ${version}.`,
  );
}

runStep('Build (npm run build)', 'npm', ['run', 'build']);

runStep('Repack (.nupkg)', 'node', ['scripts/repack-nupkg.mjs', version], {
  env: { STUDIO_PROJECT_ID: cfg.studioProjectId },
});

runStep('Publish (Orchestrator + rejestracja coded app)', 'npx', [
  'uip',
  'codedapp',
  'publish',
  '--name',
  cfg.packageName,
  '--version',
  version,
  '--type',
  'Web',
]);

console.log('\n==> Deploy / upgrade na hostingu (Apps API, pełna nazwa pakietu)');
try {
  await deployToHosting(readAuthEnv());
} catch (err) {
  console.error(`\n❌ Deploy nie powiódł się: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}

console.log('\n==> Verify (hosted URL + assety JS)');
const hostedUrl = cfg.hostedUrl.replace(/\/?$/, '/');
const indexRes = await fetch(hostedUrl);
const indexHtml = await indexRes.text();
const assetMatch = indexHtml.match(/assets\/index-[^"']+\.js/);

if (!indexRes.ok) {
  console.error(`❌ Hosted URL HTTP ${indexRes.status}: ${hostedUrl}`);
  process.exit(1);
}

if (!assetMatch) {
  console.error('❌ Brak odwołania do bundle JS w index.html — deploy mógł się nie propagować.');
  process.exit(1);
}

const assetUrl = new URL(assetMatch[0], hostedUrl).href;
const assetRes = await fetch(assetUrl);
if (!assetRes.ok) {
  console.error(`❌ Asset HTTP ${assetRes.status}: ${assetUrl}`);
  process.exit(1);
}

console.log(`✅ Deploy zakończony. Aplikacja: ${hostedUrl}`);
console.log(`✅ Bundle: ${assetUrl}`);
