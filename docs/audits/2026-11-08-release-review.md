# Ревью изменений перед 0.7.0

Проверен весь исходный diff относительно `c667710`, включая новый аудит совместимости
и runtime guard. Пользовательские установки и опубликованный cache не изменялись.

## Исправлено при ревью

- Исключение ограниченных агентов из plugin-зеркала проверяло значение `hooks`,
  которое скалярный parser возвращает пустой строкой. Теперь проверяется наличие
  ключа; generated `security-reviewer` исключён, native Claude agent сохранён.
- Runtime-команда guard экранируется как shell argument и YAML scalar. Тест
  запускает её из пути с пробелами, кавычками, `$` и backticks.
- Guard отклоняет hardlink и необычные типы файлов, дополнительно к traversal,
  symlink и путям вне cwd. Негативные тесты также проверяют подложное поле пути
  в постороннем JSON object и повреждённый stdin.
- Native skill copy мигрируется и при наличии независимой старой описи Codex.
  Режим `--overwrite` для объявленных legacy-копий Claude сохраняет backup.
- Пересобрано зеркало; выровнены agent ID и ссылки; README использует объявленный
  `BEAR_VAULT`. Вывод mirror показывает число действительно поставляемых агентов.
- Подготовлена версия `0.7.0`: смена default provider и исключение plugin agent
  отражены как изменения совместимости с инструкцией перехода.

## Проверки

- `npm test`: 106/106 на macOS, Node.js 26.13.0.
- `make check`, `make mirror-check`, `git diff --check`: успешно.
- `RELEASE_TAG=v0.7.0 node bin/version-check.js`: версии согласованы.
- Независимый Psych YAML parser: 125 source/mirror SKILL.md и agent headers.
- Тесты включают установку реального каталога для четырёх провайдеров и разбор
  generated Codex TOML через Python `tomllib`.
- Новые проверки: plugin schema и выбор доменов, отсутствие Claude flag в Codex,
  plugin exclusion, native guard lifecycle, переносимость README, native migration.
- Локальный npm-архив: 441 файл, runtime guard включён, ограниченного plugin agent
  нет. Установка из распакованного архива и полное снятие описи прошли для Codex
  (39 компонентов) и Claude Code (48 компонентов) без `BEAR_VAULT`. Generated Codex
  TOML разобран через `tomllib`, Claude agent YAML — через Psych.

## Оставшиеся ограничения

- A2 и A6 из [аудита совместимости](2026-11-07-codex-claude-compatibility.md)
  остаются открыты: inline Codex hooks вместе с `hooks.json` и одновременный
  native/plugin channel. Изменения этого выпуска их не закрывают.
- Нет smoke-загрузки и вызова агентов внутри реальных клиентов после trust hooks.
  Файловые проверки и отдельный запуск guard не подтверждают поведение модели.
- Матрица Node 18/20/22 и Linux остаётся проверкой GitHub CI после push;
  локальный результат относится к указанной macOS-среде.
- YAML независимо проверен перед выпуском; встроенный frontmatter parser
  по-прежнему не является полноценным YAML validator.

Основание для исключения plugin agent — [документация Claude Code](https://code.claude.com/docs/en/sub-agents).
Различие plugin env и trust — [документация Codex hooks](https://learn.chatgpt.com/docs/hooks).
