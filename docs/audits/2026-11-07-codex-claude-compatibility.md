# Аудит совместимости Codex и Claude Code

Дата: 2026-11-07. База: `c667710` (релиз `v0.6.1`) и текущие незакоммиченные исправления установки. Исходники и пользовательские настройки в ходе аудита не менялись; добавлен только этот отчёт. Временные проверки выполнялись в `/private/tmp`.

## Итог

Подтверждены обе ошибки из запроса и дополнительные проблемы совместимости. Зелёный CI сейчас подтверждает работу файлового установщика, но не полную загрузку компонентов клиентами.

Приоритеты: P1 — не работает компонент или заявленная защита; P2 — конфликт каналов/конфигураций или неоднозначное поведение; P3 — вспомогательная документация.

## Покрытие

- Каталог: 47 skills, 16 agents, 14 rules, 3 commands; все components прошли штатную проверку каталога.
- Независимый YAML-разбор: все 47 исходных и 47 зеркальных SKILL.md корректны; у одного из 16 agents невалидный YAML.
- Генерация в изолированных каталогах: Codex — 70 совместимых компонентов, включая 46 skills, 8 agents и 2 commands в виде дополнительных skills. Все 48 SKILL.md и 8 TOML прошли независимый разбор.
- Claude Code — 80 компонентов; из 16 сгенерированных agents один сохранил невалидный YAML. Все 47 сгенерированных SKILL.md прошли разбор.
- Установленный Codex: 70 компонентов, 164 управляемых файла, отсутствующих/изменённых файлов и битых управляемых симлинков нет.
- Дополнительно разобраны метаданные 90 пользовательских Codex skills, 51 Claude skills, 8 Codex TOML agents, 7 пользовательских Claude agents и cached plugin (47 skills, 16 agents). В plugin-agent найден тот же YAML-дефект.
- Синтаксис source scripts: 2 JS, 1 CJS, 1 shell и 6 Python — без ошибок. Скрипты skills, обращающиеся к внешним сервисам или vault, не запускались.
- 99 тестов прошли; `make check`, `make mirror-check` успешны.
- Самостоятельные сессии Codex/Claude Code с выполнением каждого skill и каждого agent не запускались. Формат, наличие файлов и реальная загрузка/поведение модели — разные уровни проверки.

## Подтверждённые находки

### A1. P1 — plugin hooks не проходят схему Codex

Место: `hooks/hooks.json:2`; тот же файл присутствует в cache `0.6.1`.

Верхнеуровневый `$comment` не принимается загрузчиком Codex. Ошибка пользователя точно совпадает с исходником и cached artifact. Официальный формат использует необязательный `description` и объект `hooks`.

Исправление: заменить `$comment` на `description` в source, добавить проверку hook schema в CI. Правка только cache временная: переустановка её затрёт. Установленный `0.6.1` сам не изменится после правки source.

Источник: https://learn.chatgpt.com/docs/hooks

### A2. P2 — установщик создаёт второй способ задания hooks в одном слое

Места: `bin/lib/storage.js` (`hookSpec`, `configChange`), `bin/lib/providers/codex.js`.

Локально `~/.codex/config.toml` содержит inline `hooks.SessionStart` и `hooks.state`; `~/.codex/hooks.json` содержит отдельный bear-skills SessionStart. Их команды различаются: это не доказательство двойного запуска одной команды, но две формы задания lifecycle hooks в одном пользовательском слое подтверждены.

Адаптер всегда пишет в `hooks.json`, не проверяя inline hooks. Codex объединяет оба источника и выводит предупреждение. Удалять весь `[hooks]` нельзя: там находятся пользовательский hook и состояние доверия.

Исправление: выбирать одну форму для lifecycle definitions, сохранять чужие entries и trust state. Добавить интеграционный тест установки поверх config.toml с inline hooks и проверку в doctor.

Источник: https://learn.chatgpt.com/docs/hooks

### A3. P1 — невалидный YAML у obsidian-note-doctor

Места: `domains/obsidian/agents/obsidian-note-doctor.md:3`, `agents/obsidian-note-doctor.md`; тот же дефект в cache плагина.

Незакавыченный `description` содержит `заметку: «...`. Независимый YAML parser выдаёт `ScannerError: mapping values are not allowed here`. Claude-render сохраняет header и воспроизводит ошибку. Codex-render создаёт JSON-quoted TOML строки, поэтому сгенерированный Codex agent синтаксически корректен.

Штатный `frontmatter()` извлекает строки regex и не валидирует YAML целиком; `make check` пропускает ошибку.

Исправление: использовать `description: >` либо quoted scalar; проверять исходные и сгенерированные headers настоящим YAML parser.

### A4. P1 — security-reviewer не имеет обещанной защиты в Claude plugin

Место: `domains/analysis/agents/security-reviewer.md:6`; generated `agents/security-reviewer.md`.

Agent получает Write/Edit и обещает блокировать запись вне отчёта через frontmatter PreToolUse. По документации Claude Code поля `hooks`, `mcpServers`, `permissionMode` у plugin subagents игнорируются. Значит, именно в plugin-канале этот guard не применяется.

Исправление: отдельная поддерживаемая защита для plugin-канала с надёжной идентификацией агента либо исключение агента из этого канала. Нельзя просто убрать hooks и сохранить обещание защиты. Native user/project agents и plugin agents необходимо проверять отдельно.

Источник: https://code.claude.com/docs/en/sub-agents

### A5. P1 — guard security-reviewer проверяет фрагмент JSON вместо целевого пути

Место: `domains/analysis/agents/security-reviewer.md:12`.

Guard исполнялся отдельно с синтетическим stdin, без записи файлов:

| tool_input.file_path / вход | Exit code |
|---|---:|
| `/repo/docs/analysis/f/reports/f_security-review.md` | 0 |
| `/tmp/reports/x_security-review.md` | 0 |
| `/repo/docs/analysis/f/reports/../../reports/x_security-review.md` | 0 |
| `/tmp/other.md`, но дополнительный JSON object содержит подходящий `file_path` | 0 |
| `/tmp/other.md` без подходящего постороннего поля | 2 |

Regex не ограничивает путь каталогом инициативы, не нормализует `..` и не извлекает именно `tool_input.file_path`.

Исправление: parse JSON, выбрать целевое поле, нормализовать путь относительно cwd, проверить разрешённый корень и basename, учесть symlink-родителей. Не считать текстовую инструкцию или этот grep полноценной границей безопасности.

### A6. P2 — native и plugin каналы Codex одновременно публикуют одинаковые skills

Локально plugin `bear-skills@bear-skills` включён. Между `~/.agents/skills` и plugin `0.6.1/skills` найдено 46 совпадающих имён skills. Это две версии инструкций: cache содержит опубликованный релиз, native установка — текущий checkout.

Codex не объединяет одноимённые skills: оба могут появляться в selector. Это соответствует видимым в сессии вариантам с префиксом `bear-skills:` и без него. Наличие совпадений не доказывает, что каждый skill уже был выполнен дважды.

Исправление: выбрать один канал на провайдера; явно выявлять enabled plugin + native install. Наличие cache само по себе не равно включённому plugin, поэтому текущий doctor даёт лишь эвристическое предупреждение.

Источник: https://learn.chatgpt.com/docs/build-skills

### A7. P2 — один и тот же agent получает разные имена в разных каналах

У пяти Obsidian agents filename/catalog ID имеет префикс `obsidian-`, а source frontmatter использует короткое имя: `inbox-triager`, `journal-keeper`, `knowledge-cartographer`, `note-doctor`, `source-ingester`.

Claude-render сохраняет source `name`; Codex-render пишет `name = c.name`, то есть имя с префиксом. Тексты содержат ссылки на короткие имена, которых в native Codex нет. Разница подтверждена генерацией; фактические попытки делегирования моделью не запускались.

Исправление: единый public agent ID или provider-aware rewriting ссылок; тестировать не только расположение файла, но и объявленное имя.

### A8. P2 — plugin SessionStart использует состояние Claude при запуске в Codex

Место: `hooks/bear-activate.js:23`.

Plugin hook привязан к `CLAUDE_CONFIG_DIR`/`~/.claude`: читает Claude installation inventory и пытается записать `.bear-active` для Claude statusline. Codex поддерживает `CLAUDE_PLUGIN_ROOT` как compatibility alias, поэтому сама переменная в команде допустима и не является ошибкой. Но после исправления A1 Codex будет исполнять этот Claude-specific script.

При наличии Claude inventory список доменов берётся из него раньше проверки plugin-root, хотя содержимое активного Codex plugin может отличаться. Фактический запуск hook внутри клиента после trust не выполнялся.

Исправление: provider-neutral plugin runtime или отдельные manifests/hooks; Claude statusline flag записывать только в соответствующем клиенте.

Источник для compatibility alias: https://learn.chatgpt.com/docs/hooks

### A9. P3 — часть README-ссылок теряется после установки пакетов

Установленный doctor находит README-ссылки вида `../../../../docs/domains/...` внутри `~/.agents/skills/<name>`. В source эти ссылки ведут в repo docs; после переноса skill-пакета такого дерева рядом нет. Пример: `obsidian-refactor-inbox/README.md`.

Исправление: materialize нужную документацию или переписать source-only README links на repository URLs. Предупреждения из примеров `srekit-runbook` про `../../prometheus/...` и postmortem-файлы нельзя автоматически считать реальными потерянными зависимостями: это примеры, и doctor сейчас не различает их с рабочими ссылками.

## Ожидаемые ограничения, а не новые ошибки

- Native Codex отбрасывает 8 agents с непереносимыми tools/hooks: bear-locator, bear-reviewer, bear-surgeon, business-analyst, product-owner, security-reviewer, system-analyst, obsidian-task-keeper. Доступны 8 остальных agents.
- Skill и command `bear-stats` пропускаются вне Claude Code. Итого 10 skipped components.
- Все 8 установленных native Codex agents имеют обязательные строковые поля `name`, `description`, `developer_instructions`.
- `teach-ru` сохраняет `policy.allow_implicit_invocation: false` в `agents/openai.yaml`.
- В source hooks нет синтаксических JS/shell ошибок. Plain stdout на SessionStart и compatibility-переменная `CLAUDE_PLUGIN_ROOT` поддерживаются Codex; объявлять их ошибками оснований нет.

## Порядок исправлений

1. A1, A3 и независимая проверка schemas/YAML для source, generated output и plugin artifacts.
2. A2: lifecycle hooks в одном формате без потери пользовательских entries и доверия.
3. A4–A5: поддерживаемый guard, отдельные проверки native/plugin и негативные тесты путей.
4. A6–A8: каналы установки, единые ID, provider-neutral runtime.
5. A9: переносимость README и отделение примеров от реальных resource links.
6. Smoke-загрузка в реальных Codex и Claude Code: проверить обнаружение skills/agents и выполнение доверенных hooks. Публикация нового релиза — после этих проверок; текущий опубликованный cache нельзя считать исправленным source-правкой.

## Пробелы текущего CI

Штатные 99 тестов не ловят A1–A5: нет проверки строгой Codex hook schema для plugin artifact, полного YAML parser, установки поверх inline TOML hooks и enforcement-тестов plugin subagents. Успешный `node --test` не подтверждает эти контракты.

## Официальные источники

- Codex hooks, sources, trust и plugin env: https://learn.chatgpt.com/docs/hooks
- Codex skills, discovery и invocation policy: https://learn.chatgpt.com/docs/build-skills
- Codex native subagents: https://learn.chatgpt.com/docs/agent-configuration/subagents
- Claude hooks: https://code.claude.com/docs/en/hooks
- Claude subagents, в том числе ограничения plugin frontmatter: https://code.claude.com/docs/en/sub-agents
- Claude skills: https://code.claude.com/docs/en/skills
