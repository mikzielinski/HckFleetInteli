#!/usr/bin/env node
/**
 * Force deploy coded app: upload (tenant + folder) → publish → PATCH/POST deploy → verify CDN.
 * Usage: node scripts/deploy-force.mjs [version]
 */
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const pkgId = cfg.packageName;
const identityClientId = '36dea5b8-e8bb-423d-8e7b-c808df8f1c00';

function parseAuth() {
  const map = Object.fromEntries(
    fs
      .readFileSync(path.join(os.homedir(), '.uipath', '.auth'), 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.includes('='))
      .map((l) => {
        const i = l.indexOf('=');
        return [l.slice(0, i), l.slice(i + 1)];
      }),
  );
  return { accessToken: map.UIPATH_ACCESS_TOKEN, refreshToken: map.UIPATH_REFRESH_TOKEN };
}

async function refreshTokenIfNeeded(tokens) {
  const payload = tokens.accessToken.split('.')[1];
  const pad = (4 - (payload.length % 4)) % 4;
  const exp = JSON.parse(Buffer.from(payload + '='.repeat(pad), 'base64').toString('utf8')).exp;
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
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`);
  const data = await res.json();
  return data.access_token;
}

function apiHeaders(token, folderKey = cfg.folderKey) {
  return {
    Authorization: `Bearer ${token}`,
    'x-uipath-internal-tenantid': cfg.tenantId,
    'x-uipath-folderkey': folderKey,
    'Content-Type': 'application/json',
  };
}

async function uploadPackage(token, nupkg, useFolderKey) {
  const uploadUrl = `https://staging.uipath.com/${cfg.organizationId}/${cfg.tenantId}/orchestrator_/odata/Processes/UiPath.Server.Configuration.OData.UploadPackage()?origin=uip&command=codedapp`;
  const form = new FormData();
  form.append('uploads[]', new Blob([fs.readFileSync(nupkg)], { type: 'application/octet-stream' }), `${pkgId}.${version}.nupkg`);
  const headers = { Authorization: `Bearer ${token}` };
  if (useFolderKey) headers['x-uipath-folderkey'] = cfg.folderKey;
  const up = await fetch(uploadUrl, { method: 'POST', headers, body: form });
  const text = await up.text();
  return { ok: up.ok, status: up.status, text, label: useFolderKey ? 'folder' : 'tenant' };
}

async function verifyPackageInFeed(token) {
  const url = `https://staging.uipath.com/${cfg.organizationId}/${cfg.tenantId}/orchestrator_/odata/Processes?$filter=Id%20eq%20%27${encodeURIComponent(pkgId)}%27&$select=Id,Version,Key&$orderby=Published%20desc&$top=10`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json();
  const versions = (j.value || []).filter((p) => p.Id === pkgId).map((p) => p.Version);
  return versions;
}

async function tryPublish(token, feedType) {
  const appsBase = `https://staging.uipath.com/${cfg.organizationId}/apps_/default/api/v1/default/models`;
  const searchUrl = `${appsBase}/tenants/${cfg.tenantId}/publish/apps?searchText=${encodeURIComponent(pkgId)}&folderFeedType=${feedType}&origin=uip&command=codedapp`;
  const pub = await fetch(`${appsBase}/apps/codedapp/publish?origin=uip&command=codedapp`, {
    method: 'POST',
    headers: apiHeaders(token),
    body: JSON.stringify({
      tenantName: cfg.tenant,
      packageName: pkgId,
      packageVersion: version,
      title: pkgId,
      schema: {},
      folderFeedType: feedType,
    }),
  });
  if (pub.ok) {
    const j = await pub.json();
    return { deployVersion: j.deployVersion, method: `publish-${feedType}` };
  }
  const err = await pub.text();
  const feed = (await (await fetch(searchUrl, { headers: apiHeaders(token) })).json()).value || [];
  const hit = feed.find(
    (a) => a.title === pkgId && (a.semVersion === version || a.packageVersion === version),
  );
  if (hit?.deployVersion) return { deployVersion: hit.deployVersion, method: `reuse-${feedType}` };
  return { error: `${pub.status} ${err}`, feedType };
}

async function deployHosting(token, deployVersion) {
  const appsBase = `https://staging.uipath.com/${cfg.organizationId}/apps_/default/api/v1/default/models`;
  const searchUrl = `${appsBase}/tenants/${cfg.tenantId}/publish/apps?searchText=${encodeURIComponent(pkgId)}&folderFeedType=tenant&origin=uip&command=codedapp`;
  const published = ((await (await fetch(searchUrl, { headers: apiHeaders(token) })).json()).value || []).find(
    (a) => a.deployVersion === deployVersion,
  );
  if (!published?.systemName) throw new Error(`No published app for deployVersion ${deployVersion}`);

  const listUrl = `${appsBase}/deployed/apps?origin=uip&command=codedapp`;
  const listHeaders = { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': cfg.tenantId };
  let deployed = ((await (await fetch(listUrl, { headers: listHeaders })).json()).value || []).find(
    (a) => a.routingName === cfg.routingName,
  );

  if (deployed) {
    const patch = await fetch(`${appsBase}/deployed/apps/${deployed.id}?origin=uip&command=codedapp`, {
      method: 'PATCH',
      headers: apiHeaders(token),
      body: JSON.stringify({ title: pkgId, version: deployVersion }),
    });
    if (patch.ok) return { method: 'patch', id: deployed.id };
    console.warn('PATCH failed:', await patch.text());
    await fetch(`${appsBase}/deployed/apps/${deployed.id}?origin=uip&command=codedapp`, {
      method: 'DELETE',
      headers: apiHeaders(token),
    });
    await new Promise((r) => setTimeout(r, 2000));
    deployed = null;
  }

  const dep = await fetch(
    `${appsBase}/${published.systemName}/publish/versions/${deployVersion}/deploy?origin=uip&command=codedapp`,
    {
      method: 'POST',
      headers: apiHeaders(token),
      body: JSON.stringify({ title: pkgId, routingName: cfg.routingName }),
    },
  );
  if (!dep.ok) throw new Error(`Deploy POST failed: ${await dep.text()}`);
  return { method: 'post' };
}

async function verifyHosted() {
  const expected = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
  const url = cfg.hostedUrl.endsWith('/') ? cfg.hostedUrl : `${cfg.hostedUrl}/`;
  for (let i = 0; i < 8; i++) {
    const html = await (await fetch(url, { cache: 'no-store' })).text();
    const live = html.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
    const jsUrl = new URL(`assets/index-${live}.js`, url).href;
    const js = live ? await (await fetch(jsUrl, { cache: 'no-store' })).text() : '';
    const maestro = js.includes('startMaestroReanalysis') || js.includes('5266330f');
    console.log(`  attempt ${i + 1}: live=index-${live}.js expected=index-${expected}.js maestro=${maestro}`);
    if (live === expected && maestro) return { ok: true, live, expected, maestro };
    await new Promise((r) => setTimeout(r, 8000));
  }
  return { ok: false, expected };
}

async function main() {
  console.log(`\n=== Driver deploy v${version} → /${cfg.routingName}/ ===`);
  execSync('npm run build', { cwd: root, stdio: 'inherit' });
  execSync(`node scripts/repack-nupkg.mjs ${version}`, { cwd: root, stdio: 'inherit' });
  const nupkg = path.join(root, '.uipath', `${pkgId}.${version}.nupkg`);
  if (!fs.existsSync(nupkg)) throw new Error(`Missing ${nupkg}`);

  console.log('==> Studio push');
  try {
    execSync(
      `npx uip codedapp push --project-id ${cfg.studioProjectId} --build-dir dist --version ${version} --output plain`,
      { cwd: root, stdio: 'inherit' },
    );
  } catch (e) {
    console.warn('Studio push warning:', e.message);
  }

  const token = await refreshTokenIfNeeded(parseAuth());

  for (const useFolder of [false, true]) {
    const up = await uploadPackage(token, nupkg, useFolder);
    console.log(`Upload (${up.label}): HTTP ${up.status}`, up.text.slice(0, 200));
  }

  await new Promise((r) => setTimeout(r, 5000));
  const versions = await verifyPackageInFeed(token);
  console.log('Feed versions for', pkgId + ':', versions.join(', ') || '(none)');

  let deployVersion;
  for (const feedType of ['tenant', 'folder']) {
    const pub = await tryPublish(token, feedType);
    if (pub.deployVersion) {
      deployVersion = pub.deployVersion;
      console.log(`Publish OK via ${pub.method}, deployVersion=${deployVersion}`);
      break;
    }
    console.warn(`Publish ${feedType} failed:`, pub.error);
  }

  if (!deployVersion) {
    // CLI fallback
    try {
      execSync(
        `npx uip codedapp publish --name ${pkgId} --version ${version} --type Web --output plain`,
        { cwd: root, stdio: 'inherit' },
      );
      const feed = await tryPublish(token, 'tenant');
      deployVersion = feed.deployVersion;
    } catch {
      /* continue */
    }
  }

  if (!deployVersion) throw new Error('All publish paths failed');

  console.log('==> Deploy hosting');
  const dep = await deployHosting(token, deployVersion);
  console.log('Deploy:', dep);

  try {
    execSync(
      `npx uip codedapp deploy --name ${pkgId} --path-name ${cfg.routingName} --version ${version} --folder-key ${cfg.folderKey} --output plain`,
      { cwd: root, stdio: 'inherit' },
    );
  } catch (e) {
    console.warn('CLI deploy:', e.message);
  }

  console.log('==> Verify');
  const v = await verifyHosted();
  if (!v.ok) process.exit(1);
  console.log('\nDone:', cfg.hostedUrl);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
