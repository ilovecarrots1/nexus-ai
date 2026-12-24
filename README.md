# Nexus AI

**Универсальный AI-клиент: все модели в одном месте, MCP-серверы, SSH-серверы с терминалом, плагины и агентный режим — в браузере и в Android-приложении.**

[![Build Android APK](https://github.com/ilovecarrots1/nexus-ai/actions/workflows/android.yml/badge.svg)](https://github.com/ilovecarrots1/nexus-ai/actions/workflows/android.yml)
[![Скачать APK](https://img.shields.io/badge/APK-последняя%20сборка-6d7cff)](https://github.com/ilovecarrots1/nexus-ai/releases/latest)

---

## Возможности

- **Мультимодельность.** OpenAI, Anthropic (Claude), Google Gemini, OpenRouter, DeepSeek, Groq, Ollama, LM Studio и любой OpenAI-совместимый API. Переключение модели прямо в шапке чата, загрузка списка моделей у провайдера одной кнопкой, поиск по моделям.
- **Агентный режим.** Модель сама вызывает инструменты (SSH, MCP, плагины) и продолжает рассуждать до финального ответа. Настраивается лимит шагов агента.
- **Подтверждение опасных действий.** Команды SSH, запись файлов, MCP-инструменты и плагины по умолчанию требуют подтверждения. Можно разрешить один раз, «всегда в этом чате» или включить авто-подтверждение для чата/глобально.
- **SSH-серверы.** Интерактивный терминал прямо в браузере/APK (xterm.js + WebSocket) и инструменты для ИИ: выполнение команд, чтение/запись файлов через SFTP, список каталогов. Вход по паролю или приватному ключу.
- **MCP (Model Context Protocol).** Подключение MCP-серверов через stdio, Streamable HTTP и SSE. Готовые шаблоны (файлы, память, sequential thinking), инструменты, ресурсы, маскирование секретов окружения.
- **Плагины.** Обычные JS-файлы в папке `plugins/`, добавляющие инструменты. В комплекте: локальные файлы (песочница в `workspace/`), локальный терминал, веб-инструменты (fetch и поиск DuckDuckGo). Включение/выключение, перезагрузка и удаление из интерфейса.
- **Удобный чат.** Потоковый вывод (SSE), отображение размышлений моделей, Markdown с подсветкой кода, кнопка копирования кода, предпросмотр HTML/SVG в песочнице, вложения (изображения и текстовые файлы, drag & drop, вставка из буфера), библиотека промптов, экспорт чата в Markdown, редактирование сообщений, перегенерация ответа, остановка генерации.
- **Организация работы.** Поиск, закрепление, переименование и удаление чатов; системный промпт, температура и лимит токенов для каждого чата; тёмная и светлая темы; командная палитра `Ctrl+K`; горячие клавиши.
- **Русский интерфейс** и адаптивная вёрстка для телефона и десктопа.
- **Безопасность.** API-ключи, пароли и приватные ключи SSH хранятся только на сервере Nexus и никогда не возвращаются в браузер/APK. Доступ к API и терминалу можно закрыть ключом `X-Access-Token`.

---

## Как это устроено

```
┌──────────────────────────┐        HTTPS / HTTP + WebSocket        ┌─────────────────────────────────────┐
│  Браузер или APK (клиент)│  ◄──────────────────────────────────►  │  Сервер Nexus AI (Node.js)          │
│  public/ (интерфейс)     │     REST API, SSE-чат, /ws/ssh         │  • чат и агентный цикл              │
│  Capacitor WebView       │                                        │  • провайдеры LLM (ключи тут)       │
└──────────────────────────┘                                        │  • SSH-клиент, MCP-клиент, плагины  │
                                                                    │  • data/config.json, data/conversations│
                                                                    └─────────────────────────────────────┘
```

**APK — это клиент.** Модели, MCP-серверы, SSH-подключения и плагины работают на сервере Nexus AI. Сервер можно запустить на компьютере, домашнем сервере, VPS или прямо на телефоне в Termux. APK подключается к нему по адресу вида `http://192.168.1.10:8787` (или `https://…` при публикации через reverse-proxy).

---

## Быстрый старт (сервер)

Требуется **Node.js 18+** (рекомендуется 20+ — свежие MCP-серверы через `npx` требуют Node 20/22).

```bash
git clone https://github.com/ilovecarrots1/nexus-ai.git
cd nexus-ai
npm install
npm start
```

Откройте `http://localhost:8787`. При первом запуске создаются `data/config.json`, папка `data/conversations/` и `workspace/`.

Переменные окружения:

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `NEXUS_PORT` | `8787` | Порт сервера |
| `NEXUS_HOST` | `0.0.0.0` | Интерфейс прослушивания |
| `NEXUS_ACCESS_TOKEN` | — | Ключ доступа (если задан, переопределяет ключ из настроек) |
| `NEXUS_DATA_DIR` | `./data` | Каталог конфигурации и истории чатов |
| `NEXUS_PLUGINS_DIR` | `./plugins` | Каталог плагинов |
| `NEXUS_WORKSPACE_DIR` | `./workspace` | Рабочая папка плагина локальных файлов и shell-плагина |

Пример автозапуска через systemd:

```ini
[Unit]
Description=Nexus AI
After=network.target

[Service]
WorkingDirectory=/opt/nexus-ai
ExecStart=/usr/bin/node server/index.js
Environment=NEXUS_ACCESS_TOKEN=придумайте-длинный-ключ
Restart=always

[Install]
WantedBy=multi-user.target
```

### Первичная настройка

1. **Провайдер и модель.** Нажмите шестерёнку → «Провайдеры и модели» → «Изменить» у нужного провайдера → вставьте API-ключ → «Проверить и загрузить модели». Для OpenRouter, Groq, Ollama, LM Studio и других список моделей подтянется автоматически; можно добавить модель вручную. Затем выберите модель в шапке чата.
   - Ollama: Base URL `http://127.0.0.1:11434`, ключ не нужен.
   - Anthropic: тип API «Anthropic (Messages API)», Base URL `https://api.anthropic.com`.
2. **SSH-сервер (необязательно).** Настройки → «SSH-серверы» → «Добавить SSH-сервер». Укажите хост, порт, пользователя и пароль или приватный ключ. Кнопка «Проверить» тестирует подключение, «Терминал» открывает интерактивную сессию, а ИИ получает инструменты `ssh_exec`, `ssh_read_file`, `ssh_write_file`, `ssh_list_dir`.
3. **MCP-сервер (необязательно).** Настройки → «MCP-серверы». Нажмите готовый шаблон (например, «Файлы (workspace)» — запустит `npx -y @modelcontextprotocol/server-filesystem <workspace>`) или добавьте свой сервер. После сохранения Nexus сразу подключится и покажет инструменты.
4. **Ключ доступа (настоятельно рекомендуется).** Настройки → «Общие» → «Ключ доступа». После сохранения этот клиент продолжит работать, а другим устройствам потребуется ввести ключ на экране подключения. При доступе из интернета обязательно используйте HTTPS (Caddy/Nginx + Let's Encrypt).

---

## Android-приложение (APK)

Готовый APK автоматически собирается GitHub Actions при каждом изменении в `main`:

- **Последний APK:** [github.com/ilovecarrots1/nexus-ai/releases/latest](https://github.com/ilovecarrots1/nexus-ai/releases/latest) (файл `NexusAI-<номер>.apk`)
- **Артефакты всех сборок:** вкладка [Actions](https://github.com/ilovecarrots1/nexus-ai/actions) → последняя сборка → блок Artifacts → `nexus-ai-apk`.
- **Ручной запуск:** Actions → «Build Android APK» → Run workflow.

APK собирается в debug-варианте (подпись debug-ключом) — этого достаточно для установки на телефон вручную. Для публикации в Google Play нужна собственная release-подпись.

### Установка и подключение

1. Скачайте APK из Release и установите на Android (разрешите установку из неизвестных источников).
2. Убедитесь, что сервер Nexus запущен и телефон и компьютер в одной сети (или сервер доступен по интернету).
3. При первом запуске приложение попросит **адрес сервера** (`http://192.168.1.10:8787` — адрес, который сервер печатает в консоли как «В сети») и **ключ доступа**, если он задан.
4. Дальше всё как в браузере: чаты, модели, настройки, терминал и инструменты. Адрес сервера и ключ можно сменить в настройках: «Общие» → «Адрес сервера Nexus».

> Если сервер недоступен с телефона, проверьте, что он слушает `0.0.0.0`, порт 8787 открыт в файрволе, а Wi-Fi не использует изоляцию клиентов.

### Запуск сервера на телефоне (Termux)

```bash
pkg update && pkg install nodejs-lts git openssh
git clone https://github.com/ilovecarrots1/nexus-ai.git
cd nexus-ai
npm install
# необязательно: ключ доступа
export NEXUS_ACCESS_TOKEN=длинный-секретный-ключ
npm start
```

После запуска в Termux укажите в APK адрес `http://127.0.0.1:8787`. Учтите, что Android может останавливать фоновые процессы Termux — для стабильной работы лучше держать сервер на компьютере/VPS, а APK использовать как клиент.

### Сборка APK вручную

```bash
npm install
npx cap sync android
cd android
./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Нужны JDK 17 и Android SDK с платформой 34 (`platforms;android-34`, `build-tools;34.0.0`). Именно это окружение настраивает workflow `.github/workflows/android.yml`.

---

## Плагины

Плагин — это `.js`/`.mjs` файл в папке `plugins/` с экспортом по умолчанию:

```js
export default {
  name: 'Мой плагин',
  description: 'Что делает плагин',
  tools: [
    {
      name: 'echo',
      description: 'Повторяет текст',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string', description: 'Текст' } },
        required: ['text'],
      },
      requiresApproval: false, // true — спрашивать подтверждение перед вызовом
      async handler(args, ctx) {
        // ctx: { workspaceDir, settings, getConfig, log }
        return `Эхо: ${args.text}`;
      },
    },
  ],
};
```

После добавления файла нажмите «Перезагрузить» в настройках плагинов. Инструмент появится у модели под именем `plugin_<id>_<имя_инструмента>`.

Встроенные плагины:

| Плагин | Инструменты | Примечание |
|---|---|---|
| `local-files` | `list_files`, `read_file`, `write_file`, `edit_file`, `search_files` | Доступ только внутри `workspace/` (защита от выхода по `..`). Запись и редактирование требуют подтверждения. |
| `shell` | `run_command`, `system_info` | Команды выполняются на машине сервера Nexus в рабочей папке; таймаут и лимит вывода. |
| `web-tools` | `web_fetch`, `web_search` | Загрузка страниц и поиск через DuckDuckGo. |

> Плагины выполняются на сервере с его правами. Устанавливайте только код, которому доверяете.

---

## MCP-серверы

Поддерживаются транспорты:

- **stdio** — команда запускается на сервере Nexus (например, `npx -y @modelcontextprotocol/server-filesystem /path`). Переменные окружения задаются построчно `KEY=VALUE`; секреты хранятся на сервере и маскируются в интерфейсе.
- **Streamable HTTP / SSE** — подключение по URL (`https://…/mcp`).

Популярные серверы:

```text
npx -y @modelcontextprotocol/server-filesystem /path/to/folder
npx -y @modelcontextprotocol/server-memory
npx -y @modelcontextprotocol/server-sequential-thinking
npx -y @modelcontextprotocol/server-everything
```

Инструменты MCP доступны модели как `mcp_<id>_<tool>`, а также `mcp_list_resources` и `mcp_read_resource`. По умолчанию каждый вызов MCP требует подтверждения; для конкретного сервера можно включить «Без подтверждения инструментов».

---

## API (кратко)

Все эндпоинты начинаются с `/api`. Если задан ключ доступа, нужен заголовок `X-Access-Token: <ключ>` (или `Authorization: Bearer <ключ>`); исключение — `GET /api/health`.

| Метод и путь | Назначение |
|---|---|
| `GET /api/health` | Проверка сервера, версия, требуется ли ключ |
| `GET /api/state` | Настройки, провайдеры, SSH, MCP, плагины, промпты (секреты замаскированы) |
| `GET /api/tools` | Список доступных инструментов |
| `PATCH /api/settings` | Общие настройки и ключ доступа (`__CLEAR__` — удалить) |
| `POST/PUT/DELETE /api/providers[/:id]` | Управление провайдерами |
| `POST /api/providers/:id/models/refresh` | Загрузить список моделей у провайдера |
| `POST/PUT/DELETE /api/ssh[/:id]` | Управление SSH-серверами |
| `POST /api/ssh/:id/test` | Проверка SSH-подключения |
| `POST/PUT/DELETE /api/mcp[/:id]` | Управление MCP-серверами |
| `POST /api/mcp/:id/connect`, `/disconnect` | Подключение/отключение MCP |
| `GET /api/plugins`, `PATCH/DELETE /api/plugins/:id` | Плагины: список, включение, удаление |
| `POST /api/plugins/reload` | Перезагрузить плагины с диска |
| `POST/PUT/DELETE /api/prompts[/:id]` | Библиотека промптов |
| `GET/POST /api/conversations`, `GET/PATCH/DELETE /api/conversations/:id` | Чаты |
| `POST /api/chat` | Чат (ответ — поток SSE) |
| `POST /api/chat/approve` | Решение по подтверждению инструмента: `allow`, `always`, `deny` |
| `POST /api/chat/stop` | Остановить генерацию |
| `WS /ws/ssh?id=…&token=…&cols=…&rows=…` | WebSocket-терминал SSH (сообщения JSON, данные в base64) |

События SSE в `POST /api/chat`: `start`, `title`, `step`, `reasoning`, `delta`, `tool_call`, `approval_request`, `approval_resolved`, `tool_running`, `tool_result`, `usage`, `done`, `error`, `aborted`.

---

## Безопасность

- Ключи провайдеров, SSH-секреты и переменные окружения MCP **не покидают сервер**: в API и интерфейс они возвращаются пустыми или в виде `••••••••`. Для сохранения прежнего значения используется маркер `__KEEP__`, для очистки — `__CLEAR__`.
- Задайте ключ доступа (`NEXUS_ACCESS_TOKEN` или в настройках) перед открытием сервера в общую/публичную сеть.
- Для работы через интернет ставьте Nexus за HTTPS reverse-proxy (Caddy, Nginx, Traefik). Не публикуйте порт 8787 напрямую.
- Инструменты с подтверждением — ваша защита от неожиданных команд. Не отключайте подтверждение для SSH/плагинов, если не доверяете модели и промптам.
- Файлы конфигурации создаются с правами `0600`. Каталог `data/` содержит секреты — не коммитьте его и делайте резервные копии безопасно.
- В APK включён HTTP без шифрования (`usesCleartextTraffic`) — это нужно для подключения к локальному серверу по `http://192.168.x.x`. Для подключения через интернет используйте HTTPS-адрес.

---

## Структура проекта

```text
server/                 Node.js-сервер (Express + ws)
  index.js              HTTP/WebSocket, авторизация, статика
  routes.js             REST API
  chat.js               SSE-чат, агентный цикл, подтверждения
  providers.js          адаптеры OpenAI / Anthropic / Ollama
  tools.js              реестр инструментов (SSH, MCP, плагины)
  ssh.js                SSH-команды, SFTP, интерактивная оболочка
  mcp.js                менеджер MCP-клиентов
  plugins.js            загрузчик плагинов
  store.js, config.js   чаты и конфигурация
plugins/                встроенные плагины (local-files, shell, web-tools)
public/                 веб-интерфейс (HTML/CSS/JS, vendor-библиотеки офлайн)
android/                Android-проект Capacitor
capacitor.config.json   конфигурация Capacitor (webDir: public)
.github/workflows/      сборка APK и публикация Release
scripts/vendor.mjs      копирование vendor-библиотек из node_modules
data/                   конфигурация и чаты (создаётся при запуске, не коммитится)
workspace/              рабочая папка плагинов (не коммитится)
```

## Лицензия

MIT
