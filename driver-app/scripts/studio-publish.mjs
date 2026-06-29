#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const projectId = cfg.studioProjectId;
const ver = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const org = cfg.organization || 'mzpocevylrxu';

const auth = Object.fromEntries(
  fs.readFileSync(path.join(os.homedir(), '.uipath', '.auth'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);
const token = auth.UIPATH_ACCESS_TOKEN;
const base = `https://staging.uipath.com/${org}/studio_/backend/api`;
const headers = {
  Authorization: `Bearer ${token}`,
  'x-uipath-tenantid': cfg.tenantId,
  'x-uipath-folderkey': cfg.folderKey,
  'Content-Type': 'application/json',
};

const swagger = await (await fetch(`https://staging.uipath.com/${org}/studio_/backend/swagger/v1/swagger.json`, {
  headers: { Authorization: `Bearer ${token}` },
})).json();

const post = swagger.paths['/api/Publish/{projectId}']?.post;
console.log('parameters:', JSON.stringify(post?.parameters, null, 2));
const schemaRef = post?.requestBody?.content?.['application/json']?.schema?.$ref;
if (schemaRef) {
  const name = schemaRef.split('/').pop();
  console.log('request schema', name, JSON.stringify(swagger.components?.schemas?.[name], null, 2));
}

// Try publish with required fields
const bodies = [
  { Feed: 'Tenant', Version: ver, TenantId: cfg.tenantId },
  { Feed: 'Tenant', Version: ver, TenantId: cfg.tenantId, Description: 'Maestro deploy' },
  { feed: 'Tenant', version: ver, tenantId: cfg.tenantId },
  { Feed: { Type: 'Tenant' }, Version: ver, TenantId: cfg.tenantId },
];
for (const body of bodies) {
  const r = await fetch(`${base}/Publish/${projectId}`, { method: 'POST', headers, body: JSON.stringify(body) });
  console.log(`\nPOST => ${r.status}`, (await r.text()).slice(0, 600));
}
