/**
 * Deploy Driver coded app via Orchestrator upload + Apps API (avoids uip codedapp publish name mismatch).
 * Usage: node scripts/deploy-apps-api.mjs [semver]
 */
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const version = process.argv[2] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));

const authFile = path.join(os.homedir(), '.uipath', '.auth');
const identityClientId = '36dea5b8-e8bb-423d-8e7b-c808df8f1c00';

function parseAuth(file) {
  const map = Object.fromEntries(
    fs
      .readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.includes('='))
      .map((l) => {
        const i = l.indexOf('=');
        return [l.slice(0, i), l.slice(i + 1)];
      }),
  );
  return { accessToken: map.UIPATH_ACCESS_TOKEN, refreshToken: map.UIPATH_REFRESH_TOKEN };
}

function jwtExp(token) {
  const payload = token.split('.')[1];
  const pad = (4 - (payload.length % 4)) % 4;
  return JSON.parse(Buffer.from(payload + '='.repeat(pad), 'base64').toString('utf8')).exp;
}

async function refreshTokenIfNeeded(tokens) {
  const exp = jwtExp(tokens.accessToken);
  if (Date.now() / 1000 < exp - 60) return tokens.accessToken;
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: tokens.refreshToken,
    client_id: identityClientId,
  });
  const res = await fetch('https://staging.uipath.com/identity_/connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.access_token;
}

function apiHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    'x-uipath-internal-tenantid': cfg.tenantId,
    'x-uipath-folderkey': cfg.folderKey,
    'Content-Type': 'application/json',
  };
}

async function main() {
  const pkgId = cfg.packageName;
  console.log(`==> Driver App deploy v${version} (${pkgId})`);

  execSync('npm run build', { cwd: root, stdio: 'inherit' });
  execSync(`node scripts/repack-nupkg.mjs ${version}`, { cwd: root, stdio: 'inherit' });

  const nupkg = path.join(root, '.uipath', `${pkgId}.${version}.nupkg`);
  if (!fs.existsSync(nupkg)) throw new Error(`Missing ${nupkg}`);

  if (!fs.existsSync(authFile)) throw new Error(`Brak sesji: ${authFile}`);
  const token = await refreshTokenIfNeeded(parseAuth(authFile));

  const portalBase = `https://staging.uipath.com/${cfg.organizationId}`;
  const appsBase = `${portalBase}/apps_/default/api/v1/default/models`;

  console.log('==> Upload package to Orchestrator feed');
  const uploadUrl = `${portalBase}/${cfg.tenantId}/orchestrator_/odata/Processes/UiPath.Server.Configuration.OData.UploadPackage()?origin=uip&command=codedapp`;
  const form = new FormData();
  form.append(
    'uploads[]',
    new Blob([fs.readFileSync(nupkg)], { type: 'application/octet-stream' }),
    `${pkgId}.${version}.nupkg`,
  );
  const up = await fetch(uploadUrl, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
  if (!up.ok && !/already exists/i.test(await up.text())) {
    throw new Error(`Upload failed: ${up.status}`);
  }
  console.log('Upload OK (or already exists)');

  console.log('==> Register coded app in Apps feed');
  const pub = await fetch(`${appsBase}/apps/codedapp/publish?origin=uip&command=codedapp`, {
    method: 'POST',
    headers: apiHeaders(token),
    body: JSON.stringify({
      tenantName: cfg.tenant,
      packageName: pkgId,
      packageVersion: version,
      title: pkgId,
      schema: {},
    }),
  });

  let deployVersion;
  if (pub.ok) {
    deployVersion = (await pub.json()).deployVersion;
  } else {
    const errText = await pub.text();
    const searchUrl = `${appsBase}/tenants/${cfg.tenantId}/publish/apps?searchText=${encodeURIComponent(pkgId)}&folderFeedType=tenant&origin=uip&command=codedapp`;
    const feed = (await (await fetch(searchUrl, { headers: apiHeaders(token) })).json()).value || [];
    const existing = feed.find(
      (a) => a.title === pkgId && (a.semVersion === version || a.packageVersion === version),
    );
    if (!existing?.deployVersion) throw new Error(`Publish failed: ${pub.status} ${errText}`);
    deployVersion = existing.deployVersion;
    console.warn(`Reusing existing deployVersion=${deployVersion}`);
  }

  console.log(`==> Upgrade hosted /${cfg.routingName}/ deployVersion=${deployVersion}`);
  const listUrl = `${appsBase}/deployed/apps?origin=uip&command=codedapp`;
  let deployed = ((await (await fetch(listUrl, { headers: apiHeaders(token) })).json()).value || []).find(
    (a) => a.routingName === cfg.routingName,
  );

  if (deployed) {
    const patch = await fetch(`${appsBase}/deployed/apps/${deployed.id}?origin=uip&command=codedapp`, {
      method: 'PATCH',
      headers: apiHeaders(token),
      body: JSON.stringify({ title: pkgId, version: deployVersion }),
    });
    if (!patch.ok) throw new Error(`Upgrade failed: ${await patch.text()}`);
  } else {
    const searchUrl = `${appsBase}/tenants/${cfg.tenantId}/publish/apps?searchText=${encodeURIComponent(pkgId)}&folderFeedType=tenant&origin=uip&command=codedapp`;
    const published = ((await (await fetch(searchUrl, { headers: apiHeaders(token) })).json()).value || []).find(
      (a) => a.deployVersion === deployVersion,
    );
    const dep = await fetch(
      `${appsBase}/${published.systemName}/publish/versions/${deployVersion}/deploy?origin=uip&command=codedapp`,
      {
        method: 'POST',
        headers: apiHeaders(token),
        body: JSON.stringify({ title: pkgId, routingName: cfg.routingName }),
      },
    );
    if (!dep.ok) throw new Error(`Deploy failed: ${await dep.text()}`);
  }

  await new Promise((r) => setTimeout(r, 8000));
  const verifyUrl = cfg.hostedUrl.endsWith('/') ? cfg.hostedUrl : `${cfg.hostedUrl}/`;
  const html = await (await fetch(verifyUrl, { cache: 'no-store' })).text();
  const live = html.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
  const expected = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
  console.log(`Live bundle: index-${live}.js (expected index-${expected}.js)`);
  console.log(`Done: ${verifyUrl}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
