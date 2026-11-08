'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const guard = path.resolve(__dirname, '../runtime/security-review-guard.cjs');

test('security guard allows only the report path inside cwd', t => {
  const cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bear-guard-')));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const report = 'docs/analysis/demo/reports/demo_security-review.md';
  function check(input, expected) {
    const result = spawnSync(process.execPath, [guard], { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', timeout: 5000 });
    assert.equal(result.status, expected, JSON.stringify(input) + ': ' + (result.error || result.stderr));
  }
  for (const file_path of [report, path.join(cwd, report)]) check({ cwd, tool_input: { file_path } }, 0);
  for (const file_path of ['README.md', '/tmp/reports/a_security-review.md',
    'docs/analysis/demo/reports/../reports/a_security-review.md',
    'docs/analysis/demo/reports/a.md', 'docs/analysis/demo/reports/nested/a_security-review.md',
    'docs/analysis/demo/reports/a_security-review.md\0']) {
    check({ cwd, tool_input: { file_path }, unrelated: { file_path: path.join(cwd, report) } }, 2);
  }
  for (const input of ['{', 'null', '{}', JSON.stringify({ cwd: '.', tool_input: { file_path: report } })]) check(input, 2);
  const reports = path.dirname(path.join(cwd, report));
  fs.mkdirSync(reports, { recursive: true });
  const victim = path.join(cwd, 'victim.md');
  fs.writeFileSync(victim, 'preserve');
  const target = path.join(cwd, report);
  fs.symlinkSync(victim, target);
  check({ cwd, tool_input: { file_path: report } }, 2);
  fs.unlinkSync(target);
  fs.linkSync(victim, target);
  check({ cwd, tool_input: { file_path: report } }, 2);
  fs.unlinkSync(target);
  fs.rmdirSync(reports);
  fs.symlinkSync(cwd, reports);
  check({ cwd, tool_input: { file_path: report } }, 2);
  assert.equal(fs.readFileSync(victim, 'utf8'), 'preserve');
});
