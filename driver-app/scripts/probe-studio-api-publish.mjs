#!/usr/bin/env node
/** Try Studio Web backend publish endpoints after codedapp push */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const projectId = cfg.studioProjectId;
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
const org = cfg.organization || cfg.orgName;
const base = `https://staging.uipath.com/${org}/studio_/backend/api`;
const headers = {
  Authorization: `Bearer ${token}`,
  'x-uipath-tenantid': cfg.tenantId,
  'x-uipath-folderkey': cfg.folderKey,
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

const projectRes = await fetch(`${base}/Project/${projectId}`, { headers });
console.log('GET Project', projectRes.status, (await projectRes.text()).slice(0, 400));

const attempts = [
  ['POST', `${base}/Project/${projectId}/Publish`, {}],
  ['POST', `${base}/Project/${projectId}/publish`, {}],
  ['POST', `${base}/Project/${projectId}/App/Publish`, {}],
  ['POST', `${base}/Project/${projectId}/WebApp/Publish`, {}],
  ['POST', `${base}/Publish/Project/${projectId}`, {}],
  ['POST', `${base}/AppPublish/${projectId}`, {}],
  ['POST', `${base}/resourcebuilder/projects/${projectId}/publish`, {}],
];

for (const [method, url, body] of attempts) {
  const r = await fetch(url, { method, headers, body: JSON.stringify(body) });
  const t = await r.text();
  console.log(`${method} ${url.replace(base, '')} => ${r.status}`, t.slice(0, 250));
}
