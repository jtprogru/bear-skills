#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

function checkVersions(pkg, plugin, marketplace, tag = '') {
  const version = pkg.version;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('package.json: ожидается версия MAJOR.MINOR.PATCH');
  }
  const entry = marketplace.plugins.find(p => p.name === pkg.name);
  const versions = {
    'plugin.json': plugin.version,
    'marketplace.json metadata': marketplace.metadata.version,
    'marketplace.json plugin': entry?.version,
  };
  for (const [name, actual] of Object.entries(versions)) {
    if (actual !== version) throw new Error(`${name}: ${actual}, ожидается ${version}`);
  }
  if (tag && tag !== `v${version}`) {
    throw new Error(`Тег ${tag} не совпадает с версией пакета v${version}`);
  }
  return version;
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  try {
    const version = checkVersions(read('package.json'), read('.claude-plugin/plugin.json'),
      read('.claude-plugin/marketplace.json'), process.env.RELEASE_TAG || '');
    console.log(`Версии согласованы: ${version}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { checkVersions };
