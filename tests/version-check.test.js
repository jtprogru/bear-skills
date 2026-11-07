'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkVersions } = require('../bin/version-check');

function manifests() {
  return [{ name: 'bear-skills', version: '0.6.1' }, { version: '0.6.1' }, {
    metadata: { version: '0.6.1' }, plugins: [{ name: 'bear-skills', version: '0.6.1' }],
  }];
}

test('matching manifests pass with and without a release tag', () => {
  assert.equal(checkVersions(...manifests()), '0.6.1');
  assert.equal(checkVersions(...manifests(), 'v0.6.1'), '0.6.1');
});

test('each stale plugin version blocks release', () => {
  for (const change of [
    m => { m[1].version = '0.5.0'; },
    m => { m[2].metadata.version = '0.5.0'; },
    m => { m[2].plugins[0].version = '0.5.0'; },
    m => { m[2].plugins = []; },
  ]) {
    const m = manifests();
    change(m);
    assert.throws(() => checkVersions(...m), /ожидается 0\.6\.1/);
  }
});

test('release tag must match the package version', () => {
  assert.throws(() => checkVersions(...manifests(), 'v0.6.0'), /не совпадает/);
});
