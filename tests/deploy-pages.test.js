const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Pages upload and deployment use the same attempt-specific artifact', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/deploy-pages.yml'), 'utf8');
  const upload = workflow.match(/uses: actions\/upload-pages-artifact@v3\n\s+with:\n(?:[^\n]*\n)*?\s+name: ([^\n]+)/);
  const deploy = workflow.match(/uses: actions\/deploy-pages@v4\n\s+with:\n\s+artifact_name: ([^\n]+)/);

  assert.ok(upload, 'Pages artifact upload has a name');
  assert.ok(deploy, 'Pages deployment selects an artifact');
  assert.equal(upload[1], 'github-pages-${{ github.run_attempt }}');
  assert.equal(deploy[1], upload[1]);
});
