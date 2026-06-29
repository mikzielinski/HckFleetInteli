import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const configPath = path.join(root, '.uipath/deploy-config.staging.json');
const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const pkgId = cfg.packageName || 'DPDCarInvestigator.AppV2.DPDDriverExpense';
const pkgDisplayName = cfg.packageDisplayName || 'DPDCarInvestigator.AppV2.DPDDriverExpense';
const ver = process.argv[2] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const distDir = path.join(root, 'dist');
const outDir = path.join(root, '.uipath');
const templateDir = path.join(outDir, 'nupkg-inspect', 'content');
const STUDIO_PROJECT_ID = process.env.STUDIO_PROJECT_ID || cfg.studioProjectId;
const OAUTH_CLIENT_ID =
  process.env.VITE_UIPATH_CLIENT_ID || '98aa3ef7-06e0-431b-9997-1963d708bd45';
const routingName = cfg.routingName || 'dpddriver';
const hostedBase = (cfg.hostedUrl || `https://${cfg.organization}.staging.uipath.host/${routingName}/`).replace(
  /\/?$/,
  '',
);

const nuspec = `<?xml version="1.0"?>
<package>
  <metadata>
    <id>${pkgId}</id>
    <version>${ver}</version>
    <title>${pkgDisplayName}</title>
    <authors>UiPath Developer</authors>
    <owners>UiPath</owners>
    <requireLicenseAcceptance>false</requireLicenseAcceptance>
    <description>Xelto Express Driver Expense Manager</description>
    <projectUrl>https://github.com/mikzielinski/dpdDriverApp</projectUrl>
    <tags>uipath automation webapp xelto driver expense</tags>
  </metadata>
  <files>
    <file src="content/**/*" target="content/" />
  </files>
</package>`;

async function addDir(zip, dir, prefix) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const target = prefix ? `${prefix}/${entry}` : entry;
    if (fs.statSync(full).isDirectory()) {
      await addDir(zip, full, target);
    } else {
      zip.file(target, fs.readFileSync(full));
    }
  }
}

if (!fs.existsSync(distDir)) {
  throw new Error(`Brak folderu dist/. Uruchom najpierw: npm run build`);
}

for (const f of ['bindings.json', 'bindings_v2.json', 'entry-points.json', 'package-descriptor.json']) {
  const src = path.join(templateDir, f);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(distDir, f));
  }
}

const operate = {
  $schema: 'https://cloud.uipath.com/draft/2024-12/operate',
  projectId: STUDIO_PROJECT_ID,
  main: 'index.html',
  contentType: 'webapp',
  targetFramework: 'Portable',
  targetRuntime: 'Coded',
  runtimeOptions: { requiresUserInteraction: false, isAttended: false },
  designOptions: { projectProfile: 'Development', outputType: 'webapp' },
};
fs.writeFileSync(path.join(distDir, 'operate.json'), JSON.stringify(operate, null, 2));

const scope =
  process.env.VITE_UIPATH_SCOPE ||
  'DataFabric.Schema.Read DataFabric.Data.Read DataFabric.Data.Write OR.Execution OR.Jobs OR.Folders.Read';

fs.writeFileSync(
  path.join(distDir, 'uipath.json'),
  JSON.stringify(
    {
      packageName: pkgId,
      scope,
      clientId: OAUTH_CLIENT_ID,
      orgName: cfg.organization,
      tenantName: cfg.tenant,
      baseUrl: cfg.apiBaseUrl || 'https://staging.api.uipath.com',
      redirectUri: `${hostedBase}/`,
    },
    null,
    2,
  ),
);

const zip = new JSZip();
zip.file(`${pkgId}.nuspec`, nuspec);
await addDir(zip, distDir, 'content');
const buf = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 },
});
const out = path.join(outDir, `${pkgId}.${ver}.nupkg`);
fs.writeFileSync(out, buf);
console.log(`Wrote ${out} (${buf.length} bytes)`);
