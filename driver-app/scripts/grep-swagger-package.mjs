#!/usr/bin/env node
import fs from 'fs';
import os from 'os';

const auth = Object.fromEntries(
  fs.readFileSync(path.join(os.homedir(), '.uipath', '.auth'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);
import path from 'path';
const token = auth.UIPATH_ACCESS_TOKEN;
const swagger = await (await fetch('https://staging.uipath.com/mzpocevylrxu/studio_/backend/swagger/v1/swagger.json', {
  headers: { Authorization: `Bearer ${token}` },
})).json();

for (const [name, schema] of Object.entries(swagger.components?.schemas || {})) {
  const s = JSON.stringify(schema);
  if (/PackageName|packageName/i.test(s) && /publish|Publish|coded|webapp|WebApp/i.test(name + s)) {
    console.log('\n===', name, '===');
    console.log(s.slice(0, 1500));
  }
}
