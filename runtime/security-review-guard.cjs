#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

function permitted(event) {
  const input = event?.tool_input?.file_path;
  if (typeof input !== 'string' || typeof event.cwd !== 'string' || !path.isAbsolute(event.cwd)) return false;
  if (input.includes('\0') || input.split(/[\\/]/).includes('..')) return false;
  const root = fs.realpathSync(event.cwd);
  const target = path.resolve(root, input);
  const rel = path.relative(root, target);
  if (!/^docs\/analysis\/[^/]+\/reports\/[^/]+_security-review\.md$/.test(rel.split(path.sep).join('/'))) return false;
  let cursor = target;
  while (cursor !== root) {
    try {
      const stat = fs.lstatSync(cursor);
      if (stat.isSymbolicLink()) return false;
      if (cursor === target ? !stat.isFile() || stat.nlink > 1 : !stat.isDirectory()) return false;
    }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
    cursor = path.dirname(cursor);
  }
  return true;
}

if (require.main === module) {
  try {
    if (!permitted(JSON.parse(fs.readFileSync(0, 'utf8')))) throw new Error('denied');
  } catch {
    console.error('security-reviewer: разрешён только docs/analysis/<feature>/reports/*_security-review.md внутри cwd, без symlink и ..');
    process.exitCode = 2;
  }
}
module.exports = { permitted };
