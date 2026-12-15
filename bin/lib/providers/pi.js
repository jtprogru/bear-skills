'use strict';
const path = require('node:path');
const docs = 'https://github.com/earendil-works/pi/blob/main/packages/coding-agent/';
module.exports = {
  id: 'pi', label: 'Pi', binaries: ['pi'],
  capabilities: { skills: 'native', rules: 'references + index', agents: 'unsupported', commands: 'prompt templates', runtime: 'APPEND_SYSTEM.md' },
  documentationChecked: '2026-12-15',
  docs: ['README.md', 'docs/configuration.md', 'docs/skills.md', 'docs/prompt-templates.md'].map(file => docs + file),
  root: o => o.scope === 'project' ? path.join(o.project, '.pi') : o.piAgentDir || path.join(o.home, '.pi', 'agent'),
  ruleDir: (o, root) => path.join(root, '.bear-skills', 'rules'),
  ruleExtension: '.md', commandDir: 'prompts', runtimeFile: 'APPEND_SYSTEM.md',
  limitations: ['В Pi нет встроенных subagents. Сторонние расширения адаптер не устанавливает.',
    'Project scope требует доверия. Project APPEND_SYSTEM.md заменяет global, а не дополняет его.',
    'Pi также читает .agents/skills. Не дублируй скиллы, уже установленные для Codex.'],
};
