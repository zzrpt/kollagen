const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildSite } = require('../scripts/build-site');

test('deployment versions scripts, nested styles, fonts and dynamic images when any asset changes', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kollageen-cache-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const source = path.join(directory, 'source');
  fs.cpSync(path.join(__dirname, '../src'), source, { recursive: true });
  const destination = path.join(directory, 'site');
  const version = buildSite(source, destination);
  const read = file => fs.readFileSync(path.join(destination, file), 'utf8');
  assert.match(read('index.html'), new RegExp(`js/app\\.js\\?v=${version}`));
  assert.match(read('index.html'), new RegExp(`css/foundation\\.css\\?v=${version}`));
  assert.match(read('css/foundation.css'), new RegExp(`variables\\.css\\?v=${version}`));
  assert.match(read('css/theme.css'), new RegExp(`jost-latin\\.woff2\\?v=${version}`));
  assert.ok(read('js/landing.js').includes(`assets/landing/\${scene}.webp?v=${version}`));
  assert.equal(buildSite(source, destination), version);
  fs.appendFileSync(path.join(source, 'css/variables.css'), '\n/* deployment test */\n');
  const nextVersion = buildSite(source, destination);
  assert.notEqual(nextVersion, version);
  assert.match(read('index.html'), new RegExp(`js/app\\.js\\?v=${nextVersion}`));
  assert.match(read('css/foundation.css'), new RegExp(`variables\\.css\\?v=${nextVersion}`));
  assert.ok(!fs.readFileSync(path.join(source, 'index.html'), 'utf8').includes('?v='));
});
