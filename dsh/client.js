// Половина плагина в браузере: запись слота conversation.input.dock - штатного
// места «full-width entries above the composer card». Порядок 15 ставит полосу
// между целью (10) и очередью (20): по контракту дока DSH отрицательный маргин
// обёртки очереди действует только на композиер, поэтому при первоначальном
// маргине 0 полоса не наезжает на очередь и не получает лишнего зазора.
//
// Никаких порталов (фасад react загрузчика их не отдаёт), никаких вставок в
// чужой DOM, никаких порядков flex у чужих элементов и никаких измерений:
// полоса - обычный элемент разметки композера, её края считает родной flex по
// токенам --dsh-composer-*.
//
// Цвета и размеры берутся из CSS-переменных темы DSH: смена темы перекрашивает
// и эту строку.
window.__ModuleLoader__.load({
  id: '@local/engine-stats-bar',
  factory: function (require) {
    var module = { exports: {} };
    var React = require('react');

    var ROUTE = '/plugin/engine-stats-bar/state';
    var CONFIG_ROUTE = '/plugin/engine-stats-bar/config';
    // Период браузерного опроса маршрута по умолчанию; если снимок несет
    // poll_ms (карточка настроек), бар переходит на него: одна карточка
    // задаёт и частоту опроса движка, и частоту обновления чисел.
    var POLL_MS = 1000;
    // Движок уходит в idle на короткие паузы между запросами DSH (вызов
    // инструмента, разбор ответа). Без запаса строка мигала бы на каждой паузе.
    var HOLD_MS = 1500;
    // Возраст снимка берётся из ответа маршрута (config.stale_ms); это только
    // запасное значение, если ответа с конфигуратора нет.
    var STALE_MS = 3500;

    // Локализация: подписи фаз и весь текст документации, ru/en/zh. Словарь
    // регистрируется в сервисе локали DSH, перевод берется из ctx.locale.bind:
    // язык следует за языком интерфейса DSH; поле Language в карточке включает
    // принудительный en/ru/zh (langO поверх переводчика).
    var NS = 'engine-stats-bar';
    var LANGS = ['en', 'ru', 'zh'];
    var DICT = {
      ru: {
        prefill: 'предзаполнение', thinking: 'анализ', answer: 'ответ',
        tool: 'инструмент', idle: 'ожидание', generating: 'генерация',
        'card.engineurl': 'Адрес движка', 'card.enginekey': 'Ключ движка',
        'card.keyref': 'Ссылка на ключ', 'card.pollms': 'Опрос, мс',
        'card.timeoutms': 'Таймаут, мс', 'card.stalems': 'Устаревание, мс',
        'card.fontsize': 'Кегль, px', 'card.language': 'Язык',
        'card.numbers': 'Числа токенов', 'card.tools': 'Имена инструментов',
        'card.save': 'Сохранить', 'card.auto': 'auto (язык интерфейса DSH)',
        'card.loading': 'Загружаю настройки из маршрута плагина...',
        'card.file': 'Файл настроек в работе (сохранен карточкой).',
        'card.nofile': 'Файла настроек нет - действует строка config из патча.',
        'card.saving': 'сохраняю...', 'card.saved': 'сохранено: ',
        'card.correct': 'поправка', 'card.error': 'ошибка: ',
        'card.about': 'Статус-бар над полем ввода DSH: фазы локального движка Strata (чтение промпта, анализ, ответ, вызов инструмента), числа токенов и узкий трек. Установка: распакуйте архив, Plugins → Add plugin → абсолютный путь к папке, полный рестарт. Настройки применяются со следующего снимка, без перезапуска; Language меняет фазы и документацию.',
        'docs.summary': 'Полная документация: устройство, поля, диагностика, ограничения, удаление',
        'd.design': 'Устройство',
        'd.design.1': 'Бар — запись слота `conversation.input.dock` («полноразмерные записи над карточкой поля ввода»). Ряды слота: To-dos (порядок 0), цель (10), очередь (20), бар (21) — самый близкий к полю; при появлении родные панели выезжают над баром.',
        'd.design.2': 'Карточка повторяет рецепт панели To-dos: радиус, фон меню, обводка, тень, ширина из токенов `--dsh-composer-*`. Измерений, координат и вставок в чужой DOM нет: прокрутка чата полосу не касается.',
        'd.design.3': 'В строке бара: подпись фазы, числа (обработано / весь контекст токенов, tok/s) и узкий трек прогресса. Фазы: prefill — движок читает промпт; thinking — рассуждение; answer — генерация текста; tool — генерация вызова инструмента; idle — движок на связи и ничем не занят; generating — запасная для незнакомой фазы. Во время исполнения инструмента движок не генерирует, бар показывает ожидание. В простое подпись тусклая; бар гаснет, только когда движок выключен или не отвечает.',
        'd.req': 'Требования',
        'd.req.1': 'DSH desktop с системой плагинов; локальный движок Strata (проверено на 0.1.5x), который обслуживает модели. `/metrics` движка может быть без авторизации — плагин опрашивает его без ключа и работает из коробки; с авторизацией попросит ключ.',
        'd.install': 'Установка',
        'd.install.1': 'Распакуйте архив в постоянное место — рекомендуется папка `dsh-plugins` прямо в корне профиля пользователя, например `C:\\Users\\<user>\\dsh-plugins` (тогда путь к плагину: `C:\\Users\\<user>\\dsh-plugins\\engine-stats-bar`): путь стабильный, вне облачной синхронизации, короткий и без пробелов; DSH запоминает его навсегда.',
        'd.install.2': 'DSH → Plugins → Add plugin → абсолютный путь к папке `engine-stats-bar` (относительный менеджер не принимает).',
        'd.install.3': 'Полный рестарт приложения: Node-половина стартует при запуске, браузер-половина подхватывается там же.',
        'd.fields': 'Поля настроек',
        'd.fields.1': 'Engine URL — адрес движка, по умолчанию `http://127.0.0.1:8081` (поле `port` в конфиге `strata serve`; `/metrics` без ключа отвечает 200 — авторизации нет, 401 — есть).',
        'd.fields.2': 'Engine key — Bearer-ключ `/metrics`, нужен только при включенной авторизации; пустое поле = не менять. Ключ остается на стороне Node, в интерфейс попадает маска.',
        'd.fields.3': 'Key reference — имя записи ключа: переменная окружения или хранилище DSH (`.credentials.yaml`). Резолв хранилища в текущих сборках возвращает пусто — рабочая ветка: env с этим именем или явный Engine key.',
        'd.fields.4': 'Poll ms 200..60000 — период опроса движка (200 = 5 Гц); браузерный контур бара перенимает частоту из снимка, с потолком 5 с.',
        'd.fields.5': 'Timeout ms 500..30000 — потолок одного запроса; Stale ms 1000..60000 — возраст снимка, после которого бар гаснет.',
        'd.fields.6': 'Font size px 9..48 — кегль строки; все размеры бара (высота, отступы, подпись, трек) масштабируются от него.',
        'd.fields.7': 'Language — язык фаз, подписей карточки и документации: auto (язык интерфейса DSH), en, ru или zh. В карточке применяется сразу после Save, в баре — со следующего снимка (тоже без перезапуска).',
        'd.fields.8': 'Token numbers / Tool names — показывать ли числа токенов и имена инструментов.',
        'd.fields.9': 'Save — пишет файл `engine-stats-bar.settings.json` рядом с пакетом; значения применяются со следующего снимка, перезапуск не нужен.',
        'd.fields.10': 'Слои настроек — defaults кода → строка `config` в `cordis.patch.yml` → профильный патч DSH → файл карточки.',
        'd.diag': 'Диагностика',
        'd.diag.1': '`GET http://127.0.0.1:<порт DSH>/plugin/engine-stats-bar/state` — снимок как его видит плагин: `ok`, `reason`, `key_note`, `phase`, счётчики, `poll_ms`, `stale_ms`, `font_size`, `client_error`. Порт DSH локальный, меняется при каждом запуске.',
        'd.diag.2': '`GET .../plugin/engine-stats-bar/config` — текущие настройки. Если бара нет в простое: движок запущен? url совпадает? `reason: http 401` — движок с авторизацией, ключ не задан.',
        'd.diag.3': '`client_error` — самодоклад браузерной половины: `apply ok ...` = клиент загрузился живым; `card render FAIL ...` = карточка настроек падает при отрисовке (проверь версию плагина); пусто = клиент не загрузился вообще.',
        'd.limits': 'Ограничения',
        'd.limits.1': 'Бар показывает прогресс генерации, а не задачи: время исполнения инструмента для него — простой.',
        'd.limits.2': 'Маршруты плагина без аутентификации живут только на localhost-порту DSH.',
        'd.limits.3': 'Порядок 15 — полоса между целью и очередью, до отрицательного маргина обёртки очереди; при крупном переезде клиента правится одно число в `dsh/client.js`.',
        'd.limits.4': 'При смене формата `/metrics` бар деградирует до фаз без чисел, не ломаясь.',
        'd.limits.5': 'Переводы (ru/en/zh) лежат в словаре DICT в `dsh/client.js`: правка текстов и добавление языка — туда; китайский сделан машинным уровнем, прави по месту.',
        'd.remove': 'Удаление',
        'd.remove.1': 'Выключите плагин переключателем на Plugins (или удалите там же) и удалите папку. `engine-stats-bar.settings.json` с вписанным ключом удаляется вручную.',
      },
      en: {
        prefill: 'prefill', thinking: 'thinking', answer: 'answering',
        tool: 'tool call', idle: 'idle', generating: 'generating',
        'card.engineurl': 'Engine URL', 'card.enginekey': 'Engine key',
        'card.keyref': 'Key reference', 'card.pollms': 'Poll ms',
        'card.timeoutms': 'Timeout ms', 'card.stalems': 'Stale ms',
        'card.fontsize': 'Font size px', 'card.language': 'Language',
        'card.numbers': 'Token numbers', 'card.tools': 'Tool names',
        'card.save': 'Save', 'card.auto': 'auto (DSH UI language)',
        'card.loading': 'Loading settings from the plugin route...',
        'card.file': 'Settings file in use (saved from this card).',
        'card.nofile': 'No settings file yet - the patch row config is in use.',
        'card.saving': 'saving...', 'card.saved': 'saved: ',
        'card.correct': 'correction', 'card.error': 'error: ',
        'card.about': 'Status bar above the DSH composer: phases of the local Strata engine (prompt reading, thinking, answering, tool call), token numbers and a slim track. Install: unpack the archive, Plugins → Add plugin → absolute path, full app restart. Settings take effect from the next snapshot, no restart; Language switches phases and docs.',
        'docs.summary': 'Full documentation: design, fields, diagnostics, limits, removal',
        'd.design': 'Design',
        'd.design.1': 'The bar is a registration of the `conversation.input.dock` slot ("full-width entries above the composer card"). Slot rows: To-dos (order 0), goal (10), queue (20), the bar (21) — closest to the field; native panels expand above it.',
        'd.design.2': 'The card reuses the To-dos panel recipe: radius, menu background, stroke, shadow, width from `--dsh-composer-*` tokens. No coordinates, no measuring, no inserts into foreign DOM: chat scrolling leaves the bar alone.',
        'd.design.3': 'The row shows: phase label, numbers (processed / full context tokens, tok/s) and a slim progress track. Phases: prefill — engine reads the prompt; thinking — reasoning; answer — text generation; tool — tool-call generation; idle — engine reachable, doing nothing; generating — fallback for an unknown phase. During tool execution the engine generates nothing, the bar reads idle. In idle the label is dim; the bar disappears only when the engine is off or unresponsive.',
        'd.req': 'Requirements',
        'd.req.1': 'DSH desktop with the plugin system; a local Strata engine (tested on 0.1.5x) serving the models. `/metrics` may be open — the plugin polls without a key; with auth it asks for one.',
        'd.install': 'Installation',
        'd.install.1': 'Unpack the archive to a permanent place — recommended: a `dsh-plugins` folder directly in the user profile root, for example `C:\\Users\\<user>\\dsh-plugins` (then the plugin path is `C:\\Users\\<user>\\dsh-plugins\\engine-stats-bar`): stable, outside cloud sync, short and without spaces; DSH references it forever.',
        'd.install.2': 'DSH → Plugins → Add plugin → absolute path to the `engine-stats-bar` folder (relative paths are rejected).',
        'd.install.3': 'Full app restart: the Node half starts on boot, the browser half is picked up there.',
        'd.fields': 'Settings fields',
        'd.fields.1': 'Engine URL — engine address, default `http://127.0.0.1:8081` (the `port` field of the `strata serve` config; `/metrics` answers 200 without a key = no auth, 401 = auth on).',
        'd.fields.2': 'Engine key — Bearer key for `/metrics`, needed only with auth enabled; empty field = keep. The key stays on the Node side, the UI shows a mask.',
        'd.fields.3': 'Key reference — key record name: environment variable or DSH keychain (`.credentials.yaml`). Keychain resolve returns empty in current builds — working paths: env with this name, or an explicit Engine key.',
        'd.fields.4': 'Poll ms 200..60000 — engine polling period (200 = 5 Hz); the browser side adopts the cadence from the snapshot, capped at 5 s.',
        'd.fields.5': 'Timeout ms 500..30000 — per-request ceiling; Stale ms 1000..60000 — snapshot age after which the bar fades out.',
        'd.fields.6': 'Font size px 9..48 — text size; every bar dimension (row height, padding, label, track) scales from it.',
        'd.fields.7': 'Language — language of phases, card labels and docs: auto (DSH UI language), en, ru, zh. Applies in the card right after Save, in the bar from the next snapshot (also without a restart).',
        'd.fields.8': 'Token numbers / Tool names — show token numbers and tool names.',
        'd.fields.9': 'Save — writes `engine-stats-bar.settings.json` next to the package; takes effect from the next snapshot, no restart needed.',
        'd.fields.10': 'Settings layers — code defaults → the `config` row in `cordis.patch.yml` → profile DSH patch → card file.',
        'd.diag': 'Diagnostics',
        'd.diag.1': '`GET http://127.0.0.1:<DSH port>/plugin/engine-stats-bar/state` — snapshot as the plugin sees it: `ok`, `reason`, `key_note`, `phase`, counters, `poll_ms`, `stale_ms`, `font_size`, `client_error`. Local port, rotates each boot.',
        'd.diag.2': '`GET .../plugin/engine-stats-bar/config` — current settings. No bar in idle: engine running? url matches? `reason: http 401` — auth on, key missing.',
        'd.diag.3': '`client_error` — browser-side self-report: `apply ok ...` = the client loaded alive; `card render FAIL ...` = the settings card crashes on render (check the plugin version); empty = the client never loaded.',
        'd.limits': 'Limits',
        'd.limits.1': 'The bar shows generation progress, not task progress: tool execution reads as idle.',
        'd.limits.2': 'Plugin routes live on the localhost DSH port only.',
        'd.limits.3': 'Order 15 keeps the bar between goal and queue, ahead of the queue wrapper\'s negative margin; on a big client move one number in `dsh/client.js` changes.',
        'd.limits.4': 'On a `/metrics` format change the bar degrades to phase labels without numbers, never breaks.',
        'd.limits.5': 'Translations (ru/en/zh) live in the DICT dictionary in `dsh/client.js`: edit texts and add languages there; zh was built at machine-translation quality, fix in place.',
        'd.remove': 'Removal',
        'd.remove.1': 'Flip the switch on Plugins (or delete it there) and delete the folder. `engine-stats-bar.settings.json` with a written key is removed by hand.',
      },
      zh: {
        prefill: '预填充', thinking: '思考中', answer: '生成回答',
        tool: '工具调用', idle: '空闲', generating: '生成中',
        'card.engineurl': '引擎地址', 'card.enginekey': '引擎密钥',
        'card.keyref': '密钥引用', 'card.pollms': '轮询间隔，毫秒',
        'card.timeoutms': '请求上限，毫秒', 'card.stalems': '快照有效期，毫秒',
        'card.fontsize': '字号 px', 'card.language': '语言',
        'card.numbers': 'token 数字', 'card.tools': '工具名',
        'card.save': '保存', 'card.auto': 'auto（DSH 界面语言）',
        'card.loading': '正在从插件路由加载设置...',
        'card.file': '正在使用设置文件（由卡片保存）。',
        'card.nofile': '设置文件尚不存在 - 生效的是补丁中的 config 行。',
        'card.saving': '保存中...', 'card.saved': '已保存：',
        'card.correct': '修正', 'card.error': '错误：',
        'card.about': 'DSH 输入框上方的状态栏：本地 Strata 引擎的阶段（读取提示词、思考、生成回答、工具调用）、token 数字和细进度条。安装：解压 → Plugins → Add plugin → 绝对路径 → 完全重启。设置从下一个快照起生效，无需重启；Language 切换阶段与文档。',
        'docs.summary': '完整文档：结构、设置字段、诊断、限制、卸载',
        'd.design': '结构',
        'd.design.1': '状态栏是对 `conversation.input.dock` 槽位的注册项（「输入卡片上方的整行条目」）。槽位行：To-dos（序号 0）、目标（10）、队列（20）、状态栏（21）——最贴近输入框；原生面板出现时在状态栏上方展开。',
        'd.design.2': '卡片复用 To-dos 面板的配方：圆角、菜单底色、描边、阴影，宽度取自 `--dsh-composer-*` 令牌。没有绝对坐标、没有测量、不向外部 DOM 插节点：滚动聊天记录不影响状态栏。',
        'd.design.3': '状态栏一行里显示：阶段标签、数字（已处理 / 上下文总量 token、tok/s）和细进度条。阶段：预填充 — 引擎读取提示词；思考中 — 推理；生成回答 — 生成文本；工具调用 — 生成调用；空闲 — 引擎在线且不干活；生成中 — 未知阶段的回退显示。工具执行期间引擎不生成，状态栏显示空闲；空闲时标签变暗，只有引擎停机或失联时状态栏才消失。',
        'd.req': '要求',
        'd.req.1': '带插件系统的 DSH desktop；本地 Strata 引擎（实测 0.1.5x）。`/metrics` 可无鉴权——插件不带密钥直接轮询；开启鉴权时会要求填密钥。',
        'd.install': '安装',
        'd.install.1': '把压缩包解压到固定位置（之后不要更换路径）——推荐在用户目录根下建 `dsh-plugins` 文件夹，例如 `C:\\Users\\<user>\\dsh-plugins`（插件路径即 `C:\\Users\\<user>\\dsh-plugins\\engine-stats-bar`）：路径稳定、不进云同步、短且无空格；DSH 永久引用它。',
        'd.install.2': 'DSH → Plugins → Add plugin → 填写 `engine-stats-bar` 文件夹的绝对路径（相对路径不被接受）。',
        'd.install.3': '完全重启应用：Node 半边在启动时运行，浏览器半边同时加载。',
        'd.fields': '设置字段',
        'd.fields.1': 'Engine URL — 引擎地址，默认 `http://127.0.0.1:8081`（`strata serve` 配置里的 `port` 字段；`/metrics` 不带密钥返回 200 = 无鉴权，401 = 有鉴权）。',
        'd.fields.2': 'Engine key — 仅当引擎开启鉴权时需要的 Bearer 密钥；留空 = 不修改。密钥保存在 Node 半边，界面只显示掩码。',
        'd.fields.3': 'Key reference — 密钥记录名：环境变量或 DSH 密钥库（`.credentials.yaml`）。当前版本密钥库解析返回空——可用路径：同名环境变量或显式 Engine key。',
        'd.fields.4': 'Poll ms 200..60000 — 轮询引擎的周期（200 = 5 赫兹）；浏览器侧从快照继承该频率，上限 5 秒。',
        'd.fields.5': 'Timeout ms 500..30000 — 单次请求上限；Stale ms 1000..60000 — 快照年龄超过此值后状态栏熄灭。',
        'd.fields.6': 'Font size px 9..48 — 字号；状态栏的全部尺寸（行高、边距、标签、进度条）按比例缩放。',
        'd.fields.7': 'Language — 阶段、卡片标签与文档语言：auto（跟随 DSH 界面语言）、en、ru、zh。卡片中保存后立即生效，状态栏从下一个快照生效，都无需重启。',
        'd.fields.8': 'Token numbers / Tool names — 是否显示 token 数字和工具名。',
        'd.fields.9': 'Save — 写入包目录旁的 `engine-stats-bar.settings.json`；下一个快照即生效，无需重启。',
        'd.fields.10': '设置层级 — 代码默认值 → `cordis.patch.yml` 中的 `config` 行 → 配置文件补丁 → 卡片文件。',
        'd.diag': '诊断',
        'd.diag.1': '`GET http://127.0.0.1:<DSH 端口>/plugin/engine-stats-bar/state` — 插件看到的快照：`ok`、`reason`、`key_note`、`phase`、计数、`poll_ms`、`stale_ms`、`font_size`、`client_error`。端口仅本机，每次启动变化。',
        'd.diag.2': '`GET .../plugin/engine-stats-bar/config` — 当前设置。空闲时状态栏消失：引擎在跑吗？url 对吗？`reason: http 401` — 引擎有鉴权，密钥未填。',
        'd.diag.3': '`client_error` — 浏览器侧自检报告：`apply ok ...` = 客户端正常加载；`card render FAIL ...` = 设置卡片渲染崩溃（检查插件版本）；空 = 客户端根本没加载。',
        'd.limits': '限制',
        'd.limits.1': '状态栏显示的是生成进度，不是任务进度：工具执行期间它显示空闲。',
        'd.limits.2': '插件路由只监听 DSH 的本机端口。',
        'd.limits.3': '序号 15 使条位于目标与队列之间、在队列包装层负边距之前；客户端大版本迁移时改 `dsh/client.js` 里的一个数字。',
        'd.limits.4': '当 `/metrics` 格式变化时状态栏退化为无数字的阶段显示，不会崩溃。',
        'd.limits.5': '翻译（ru/en/zh）在 `dsh/client.js` 的 DICT 字典里：修改文本和新增语言都在那里；zh 是机器翻译质量，请就地修正。',
        'd.remove': '卸载',
        'd.remove.1': '在 Plugins 页关闭开关（或删除），然后删除文件夹。写入了密钥的 `engine-stats-bar.settings.json` 需手动删除。',
      },
    };
    // Функция перевода от сервиса локали; присваивается в apply из bind.
    var boundT = null;
    // Самодоклад: apply и компоненты сообщают о падениях на POST /config,
    // хост читает их из маршрута /state без DevTools.
    var report = function () {};
    // Перевод по ключу: принудительный язык карточки (langO) важнее t
    // харнеса; без строки от t - фолбэк на ru, потом en.
    function makeT(t, langO, key) {
      if (langO && DICT[langO] && DICT[langO][key] !== undefined) return DICT[langO][key];
      var v = t ? t(key) : null;
      if (typeof v === 'string' && v) return v;
      if (DICT.ru[key] !== undefined) return DICT.ru[key];
      return DICT.en[key] !== undefined ? DICT.en[key] : key;
    }

    var CSS_ID = 'engine-stats-bar';
    var CSS = [
      // Хост записи: ширина и поля - точная формула туду-панели (DXuOLW_root):
      // 100% минус боковые отступы и четыре внутренних отступа дока, потолок
      // card-max минус те же отступы. Маргин первоначальный (0 auto): положение
      // полосы задаёт порядок регистрации 15 (до очереди), а не маргин -
      // отрицательный маргин обёртки очереди действует только на композиер,
      // поэтому наложения на очередь нет и лишнего зазора тоже.
      '.dshsp_host{box-sizing:border-box;flex:none;position:relative;z-index:1;display:block;',
      'width:calc(100% - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px));',
      'max-width:calc(var(--dsh-composer-card-max-width,720px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px));',
      'margin:0 auto;isolation:isolate;font-size:13px}',
      // Карточка-близнец туду-панели (TodoPanel.module.css DXuOLW_root,
      // рецепт слово в слово): радиус lg по всем углам, border 0 с обводкой
      // elevation-stroke цветом border-l1, фон specific-menu, тень
      // elevation-panel. Блюр фона намеренно убран: композер во время
      // генерации - композитная sticky-панель, и backdrop-filter на скролле
      // даёт микро-дрожание; сплошной фон specific-menu плотный и сам по себе.
      // Все внутренние размеры - в em: базовый кегль задан на хосте (поле
      // Font size карточки, из снимка), поэтому бар целиком масштабируется
      // от кегля: высота, отступы, подпись, толщина трека.
      '.dshsp_frame{position:relative;box-sizing:border-box;border:0;isolation:isolate;',
      'display:flex;align-items:center;padding:.31em .92em;',
      'border-radius:var(--dsw-radius-lg,10px);',
      '--dsw-elevation-stroke-color:var(--dsw-alias-border-l1,rgba(255,255,255,.14));',
      'background:var(--dsw-specific-menu,rgba(30,30,30,.72));',
      'box-shadow:var(--dsw-elevation-panel,0 2px 8px rgba(0,0,0,.28))}',
      // Строка внутри рамки: фаза, числа, тонкий трек, скорость.
      '.dshsp_bar{display:flex;align-items:center;gap:.62em;box-sizing:border-box;width:100%;',
      'height:1.08em;',
      'font-size:1em;line-height:1.08em;',
      'color:var(--dsw-alias-label-secondary,rgba(160,160,160,.92));user-select:none;',
      'font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.dshsp_kind{min-width:6.9em;font-size:.85em;letter-spacing:.04em;text-transform:uppercase;',
      'color:var(--dsw-alias-label-tertiary,rgba(127,127,127,.85))}',
      '.dshsp_num{white-space:nowrap}',
      '.dshsp_track{flex:1 1 auto;min-width:2.75em;height:.15em;border-radius:.08em;overflow:hidden;',
      'background:var(--dsw-alias-border-l1,rgba(255,255,255,.12))}',
      '.dshsp_fill{display:block;height:100%;border-radius:.08em;transition:width .12s linear;',
      'background:var(--dsw-alias-state-business-primary,#4c8dff)}',
      '.dshsp_meta{white-space:nowrap;color:var(--dsw-alias-label-tertiary,rgba(127,127,127,.85))}',
      // Прозрачность убрана по просьбе владельца: раньше состояния IDLE и hold
      // приглушались до 0.5/0.45, и полоса была единственным полупрозрачным
      // элементом дока (остальные карточки - сплошные; токен фона specific-menu
      // сам по себе почти непрозрачный). Теперь полоса всегда на полной
      // плотности, фон как у карточек дока.
      '.dshsp_frame{transition:none}',
      // Карточка настроек на странице плагина: сетка подписи и поля, поле
      // вводится в файл настроек маршрутом /config. Стиль - переменные темы,
      // как у строки; карточка живёт на светлой и тёмной теме одинаково.
      '.dshsp_cfg{display:grid;grid-template-columns:minmax(120px,150px) minmax(220px,420px);',
      'gap:6px 10px;align-items:center;font-size:13px;max-width:640px;padding:8px 0;',
      'color:var(--dsw-alias-label-primary,rgba(235,235,235,.95))}',
      '.dshsp_cfglabel{font-size:12px;color:var(--dsw-alias-label-tertiary,rgba(127,127,127,.9))}',
      '.dshsp_cfg input[type="text"],.dshsp_cfg input[type="password"],.dshsp_cfg input[type="number"]{',
      'font:inherit;padding:4px 8px;border-radius:6px;',
      'color:var(--dsw-alias-label-primary,rgba(235,235,235,.95));',
      'background:var(--dsw-alias-bg-l1,rgba(255,255,255,.06));',
      'border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.14))}',
      '.dshsp_cfg button{grid-column:2;justify-self:start;font:inherit;padding:4px 14px;border-radius:6px;',
      'cursor:pointer;color:var(--dsw-alias-label-primary,rgba(235,235,235,.95));',
      'background:var(--dsw-alias-bg-l2,rgba(255,255,255,.10));',
      'border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.2))}',
      '.dshsp_cfgnote{grid-column:1 / -1;font-size:12px;user-select:text;',
      'color:var(--dsw-alias-label-tertiary,rgba(127,127,127,.9))}',
      // Сворачиваемый блок документации под карточкой настроек: рисует его
      // сам плагин (React), поэтому details/summary работают как в браузере,
      // а не как вырезанный рендерером HTML из README.
      '.dshsp_docs{margin:18px 0 8px;max-width:760px}',
      '.dshsp_docs summary{cursor:pointer;font-size:13px;user-select:none;padding:4px 0;',
      'color:var(--dsw-alias-label-secondary,rgba(160,160,160,.92))}',
      '.dshsp_doctitle{font-size:13px;font-weight:600;margin:16px 0 6px;',
      'color:var(--dsw-alias-label-primary,rgba(235,235,235,.95))}',
      '.dshsp_docline{font-size:13px;line-height:1.65;margin:8px 0;user-select:text;',
      'color:var(--dsw-alias-label-tertiary,rgba(127,127,127,.92))}',
      '.dshsp_docs ul,.dshsp_docs ol{margin:6px 0;padding-left:20px}',
      '.dshsp_docs li{font-size:13px;line-height:1.65;margin:6px 0;user-select:text;',
      'color:var(--dsw-alias-label-tertiary,rgba(127,127,127,.92))}',
      '.dshsp_docs b{font-weight:600;color:var(--dsw-alias-label-primary,rgba(235,235,235,.95))}',
      '.dshsp_docs code{font-family:var(--dsh-content-font-family-code,monospace);font-size:12px;',
      'padding:2px 6px;border-radius:4px;user-select:text;',
      'background:var(--dsw-alias-bg-l2,rgba(255,255,255,.08));',
      'color:var(--dsw-alias-label-secondary,rgba(160,160,160,.95))}',
      '@media (prefers-reduced-motion:reduce){.dshsp_fill{transition:none}.dshsp_frame{transition:none}}'
    ].join('');

    function ensureCss() {
      if (typeof document === 'undefined') return;
      var sel = 'style[data-plugin-css="' + CSS_ID + '"]';
      if (document.querySelector(sel)) return;
      var tag = document.createElement('style');
      tag.dataset.plugin = '@local/engine-stats-bar';
      tag.dataset.pluginCss = CSS_ID;
      tag.textContent = CSS;
      document.head.appendChild(tag);
    }

    // Разделитель разрядов — узкий пробел: 132 105, как в родном интерфейсе.
    function thin(value) {
      if (value === null || value === undefined) return '?';
      var text = String(Math.round(value));
      return text.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }

    function percent(done, total) {
      if (done === null || total === null || total <= 0) return null;
      var p = (done / total) * 100;
      if (p < 0) p = 0;
      if (p > 100) p = 100;
      return Math.round(p * 10) / 10;
    }

    function counts(done, total, numbers) {
      if (!numbers) return '';
      if (done === null) return '';
      if (total === null) return thin(done) + ' tok';
      return thin(done) + ' / ' + thin(total);
    }

    // Снимок -> что показать. Функция чистая: без времени и без стороны
    // эффектов; годность снимка решает вызывающий код в момент ответа.
    function view(snapshot) {
      var numbers = snapshot.numbers !== false;
      var state = snapshot.state || 'idle';
      var phase = snapshot.phase || '';
      var cap = numbers ? snapshot.cap : null;

      if (state === 'reading') {
        var read = numbers ? snapshot.read : null;
        var total = numbers ? snapshot.total : null;
        var p = percent(read, total);
        var rate = numbers ? (snapshot.prefill_rate || snapshot.rate) : null;
        var meta = rate ? thin(rate) + ' tok/s' : (numbers && typeof snapshot.elapsed === 'number' ? Math.round(snapshot.elapsed) + ' s' : '');
        return { kind: 'prefill', key: 'prefill', text: counts(read, total, numbers), pct: p, meta: meta };
      }

      if (state === 'generating') {
        var gen = numbers ? snapshot.gen : null;
        var pp = percent(gen, cap);
        var drate = numbers ? snapshot.rate : null;
        var tail = drate ? thin(drate) + ' tok/s' : '';
        if (phase === 'thinking') {
          return { kind: 'thinking', key: 'thinking', text: counts(gen, cap, numbers), pct: pp, meta: tail };
        }
        if (phase === 'answering') {
          return { kind: 'answer', key: 'answer', text: counts(gen, cap, numbers), pct: pp, meta: tail };
        }
        if (/^writing a tool call/.test(phase)) {
          return { kind: 'tool', key: 'tool', text: counts(gen, cap, numbers), pct: pp, meta: snapshot.tool ? snapshot.tool : 'tool call' };
        }
        if (phase === 'tool call complete') {
          return { kind: 'tool', key: 'tool', text: counts(gen, cap, numbers), pct: pp, meta: (snapshot.tool ? snapshot.tool + ' done' : 'tool call done') };
        }
        return { kind: 'other', key: 'generating', rawPhase: phase, text: counts(gen, cap, numbers), pct: pp, meta: tail };
      }

      // idle и unloaded: строка не гаснет - движок на связи и ничем не занят,
      // показываем IDLE. Строка живёт всегда, пока движок отвечает: композер
      // не дёргается на появлении и исчезновении.
      return { kind: 'idle', key: 'idle', text: null, pct: null, meta: '' };
    }

    // Карточка настроек плагина: адрес движка, ключ, ссылка на ключ в
    // хранилище DSH, тайминги опроса и два переключателя. Читает и пишет
    // маршрут /config на Node-половине; нажатие Save сохраняет файл
    // настроек рядом с пакетом, и со следующего снимка плагин работает
    // по-новому - без перезапуска приложения.
    // Диапазоны числовых полей карточки: браузерные min/max у input плюс
    // clamp перед отправкой. Совпадают с границами sanitize в Node-половине.
    var FIELD_BOUNDS = {
      poll_ms: [200, 60000],
      timeout_ms: [500, 30000],
      stale_ms: [1000, 60000],
      font_size: [9, 48],
    };

    // Полный текст документации - сворачиваемый блок под сеткой настроек.
    // README на странице DSH рендерит свой прокручиваемый контейнер и
    // вырезает HTML из markdown, поэтому сворачивание рисует React.
    // Раздел: [ключ заголовка, вид, ключи пунктов]; вид: p - абзацы,
    // ul - список, ol - нумерованный, fields - «Имя — текст» с полужирным
    // именем. Текст в обратных кавыках рендерится моноширинным со фоном.
    var DOC_SECTIONS = [
      ['d.design', 'ul', ['d.design.1', 'd.design.2', 'd.design.3']],
      ['d.req', 'p', ['d.req.1']],
      ['d.install', 'ol', ['d.install.1', 'd.install.2', 'd.install.3']],
      ['d.fields', 'fields', ['d.fields.1', 'd.fields.2', 'd.fields.3', 'd.fields.4', 'd.fields.5', 'd.fields.6', 'd.fields.7', 'd.fields.8', 'd.fields.9', 'd.fields.10']],
      ['d.diag', 'ul', ['d.diag.1', 'd.diag.2', 'd.diag.3']],
      ['d.limits', 'ul', ['d.limits.1', 'd.limits.2', 'd.limits.3', 'd.limits.4', 'd.limits.5']],
      ['d.remove', 'p', ['d.remove.1']],
    ];
    // Текст с метками `код` -> чередование обычный/mono.
    // from - срез переведённой строки: в fields-ветке имя поля уже выведено
    // жирным, текст берут после разделителя, иначе имя дублируется.
    function docInline(T, key, ck, from) {
      var chunks = String(T(key)).slice(from || 0).split('`');
      var out = [];
      for (var i = 0; i < chunks.length; i++) {
        if (!chunks[i]) continue;
        out.push(i % 2 === 1
          ? React.createElement('code', { key: ck + 'c' + i }, chunks[i])
          : chunks[i]);
      }
      return out;
    }
    // Проппы приходят объектом: переводчик лежит в props.T. В 0.8.x
    // параметр назывался T и вызывался как функция прямо на объекте
    // пропсов - из-за этого карточка настроек падала целиком.
    function DocsSection(props) {
      var T = props.T;
      var body = [React.createElement('summary', { key: 'sum' }, T('docs.summary'))];
      DOC_SECTIONS.forEach(function (sec, i) {
        var parts = [React.createElement('div', { key: 't', className: 'dshsp_doctitle' }, T(sec[0]))];
        if (sec[1] === 'p') {
          sec[2].forEach(function (key, j) {
            parts.push(React.createElement('p', { key: 'l' + j, className: 'dshsp_docline' },
              docInline(T, key, 'l' + j)));
          });
        } else {
          var items = sec[2].map(function (key, j) {
            var line = String(T(key));
            if (sec[1] === 'fields') {
              var sep = line.indexOf(' — ');
              if (sep > 0) {
                return React.createElement('li', { key: 'i' + j }, [
                  React.createElement('b', { key: 'b' }, line.slice(0, sep)),
                  ' — ',
                  docInline(T, key, 'i' + j, sep + 3)
                ]);
              }
            }
            return React.createElement('li', { key: 'i' + j }, docInline(T, key, 'i' + j));
          });
          parts.push(React.createElement(sec[1], { key: 'list' }, items));
        }
        body.push(React.createElement('div', { key: 's' + i }, parts));
      });
      return React.createElement('details', { className: 'dshsp_docs' }, body);
    }

    function SettingsCardInner() {
      var s = React.useState(null);
      var data = s[0];
      var setData = s[1];
      var f = React.useState(null);
      var form = f[0];
      var setForm = f[1];
      var n = React.useState('');
      var note = n[0];
      var setNote = n[1];

      React.useEffect(function () {
        var stop = false;
        fetch(CONFIG_ROUTE, { cache: 'no-store' })
          .then(function (res) {
            return res.ok ? res.json() : null;
          })
          .then(function (d) {
            if (stop || !d || !d.ok) return;
            setData(d);
            setForm({
              url: d.url,
              key: '',
              key_ref: d.key_ref,
              poll_ms: d.poll_ms,
              timeout_ms: d.timeout_ms,
              stale_ms: d.stale_ms,
              numbers: d.numbers,
              show_tool: d.show_tool,
              font_size: d.font_size,
              language: d.language || 'auto',
            });
          })
          .catch(function () {});
        return function () {
          stop = true;
        };
      }, []);

      function set(key, value) {
        setForm(function (prev) {
          var next = {};
          for (var k in prev) next[k] = prev[k];
          next[key] = value;
          return next;
        });
      }

      function textInput(type, key, placeholder) {
        var value = form[key] === null || form[key] === undefined ? '' : String(form[key]);
        var attrs = {
          type: type,
          value: value,
          placeholder: placeholder || '',
          // Браузер не должен предлагать сохранять ключ движка как пароль
          // и подставлять адреса в поля карточки.
          autoComplete: 'off',
          onChange: function (e) {
            set(key, e.target.value);
          },
        };
        var b = FIELD_BOUNDS[key];
        if (type === 'number' && b) {
          attrs.min = b[0];
          attrs.max = b[1];
          attrs.step = 1;
        }
        return React.createElement('input', attrs);
      }

      function checkInput(key) {
        return React.createElement('input', {
          type: 'checkbox',
          checked: Boolean(form[key]),
          onChange: function (e) {
            set(key, e.target.checked);
          },
        });
      }

      function langSelect() {
        return React.createElement(
          'select',
          {
            value: form.language,
            onChange: function (e) {
              set('language', e.target.value);
            },
          },
          [
            React.createElement('option', { key: 'auto', value: 'auto' }, T('card.auto')),
            React.createElement('option', { key: 'en', value: 'en' }, 'English'),
            React.createElement('option', { key: 'ru', value: 'ru' }, 'Русский'),
            React.createElement('option', { key: 'zh', value: 'zh' }, '中文')
          ]
        );
      }

      function save() {
        // Числа карточки жмутся к диапазону до отправки; список поправок
        // показываем в заметке, чтобы правка не была молчаливой.
        var clamped = [];
        function numField(key) {
          var b = FIELD_BOUNDS[key];
          var raw = Number(form[key]);
          var v = Number.isFinite(raw) ? raw : (b ? b[0] : 0);
          v = Math.round(v);
          if (b && v !== Math.min(b[1], Math.max(b[0], v))) {
            v = Math.min(b[1], Math.max(b[0], v));
          }
          if (b && Number.isFinite(raw) && raw !== v) clamped.push(key + ' ' + raw + ' -> ' + v);
          return v;
        }
        var body = {
          url: form.url,
          key_ref: form.key_ref,
          poll_ms: numField('poll_ms'),
          timeout_ms: numField('timeout_ms'),
          stale_ms: numField('stale_ms'),
          numbers: form.numbers,
          show_tool: form.show_tool,
          font_size: numField('font_size'),
          language: form.language,
        };
        // Пустое поле ключа = «не менять»: маскированный ключ нельзя
        // восстановить из маски, а затирать пустотой нельзя.
        if (form.key) body.key = form.key;
        setNote(T('card.saving'));
        fetch(CONFIG_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
          .then(function (res) {
            return res.json().then(function (d) {
              return { code: res.status, d: d };
            });
          })
          .then(function (r) {
            if (r.d && r.d.ok) {
              setNote(T('card.saved') + (r.d.saved || []).join(', ') + (clamped.length ? ' (' + T('card.correct') + ': ' + clamped.join('; ') + ')' : ''));
              setForm(function (prev) {
                var next = {};
                for (var k in prev) next[k] = prev[k];
                next.key = '';
                return next;
              });
              // Маска ключа и путь в шапке - из свежего GET: после записи
              // нового ключа маска должна показывать новое окончание. Форму
              // не трогаем, поля пользователя остаются как есть.
              fetch(CONFIG_ROUTE, { cache: 'no-store' })
                .then(function (res) {
                  return res.ok ? res.json() : null;
                })
                .then(function (d) {
                  if (d && d.ok) setData(d);
                })
                .catch(function () {});
            } else {
              setNote(T('card.error') + ((r.d && r.d.reason) || ('http ' + r.code)));
            }
          })
          .catch(function (e) {
            setNote(T('card.error') + e);
          });
      }

      if (!data || !form) {
        return React.createElement('div', { className: 'dshsp_cfg' },
          React.createElement('span', { className: 'dshsp_cfgnote' },
            makeT(boundT, null, 'card.loading')));
      }

      // Переводчик карточки: язык - принудительный из поля Language, при
      // auto - язык интерфейса DSH. T объявлен до rows: подписи полей и
      // тексты заметок идут из словаря, как и документация.
      var langO = form.language && form.language !== 'auto' ? form.language : null;
      var T = function (key) {
        return makeT(boundT, langO, key);
      };

      var rows = [];
      rows.push(React.createElement('span', { key: 'about', className: 'dshsp_cfgnote' },
        T('card.about')));
      function add(label, node) {
        rows.push(React.createElement('span', { key: label + 'l', className: 'dshsp_cfglabel' }, label));
        rows.push(React.createElement('span', { key: label + 'f' }, node));
      }
      add(T('card.engineurl'), textInput('text', 'url'));
      add(T('card.enginekey'), textInput('password', 'key', data.key_masked || 'not set'));
      add(T('card.keyref'), textInput('text', 'key_ref'));
      add(T('card.pollms'), textInput('number', 'poll_ms'));
      add(T('card.timeoutms'), textInput('number', 'timeout_ms'));
      add(T('card.stalems'), textInput('number', 'stale_ms'));
      add(T('card.fontsize'), textInput('number', 'font_size'));
      add(T('card.language'), langSelect());
      add(T('card.numbers'), checkInput('numbers'));
      add(T('card.tools'), checkInput('show_tool'));
      rows.push(React.createElement('span', { key: 'fill' }));
      rows.push(React.createElement('button', { key: 'save', type: 'button', onClick: save }, T('card.save')));
      rows.push(React.createElement('span', { key: 'note', className: 'dshsp_cfgnote' },
        note || (data.settings_file ? T('card.file') : T('card.nofile'))));
      rows.push(React.createElement('span', { key: 'path', className: 'dshsp_cfgnote' }, data.settings_path));
      return React.createElement(
        'div',
        {},
        [
          // Сворачиваемый блок документации - над сеткой настроек, по
          // умолчанию свернут; на сетку он не влияет, язык у него общий с
          // карточкой (T), как у подписей полей и фаз бара.
          React.createElement(DocsSection, { key: 'docs', T: T }),
          React.createElement('div', { key: 'cfg', className: 'dshsp_cfg' }, rows)
        ]
      );
    }

    // Обёртка карточки: рендер падает - граница слота гасит вход молча;
    // здесь падение видно текстом на странице и докладом в /state.
    function SettingsCard() {
      try {
        return SettingsCardInner();
      } catch (e) {
        report('card render FAIL: ' + String((e && e.stack) || (e && e.message) || e).slice(0, 300));
        return React.createElement('div', { className: 'dshsp_cfg' },
          React.createElement('span', { className: 'dshsp_cfgnote' },
            'settings card error: ' + String((e && e.message) || e)));
      }
    }

    // Запись слота: та же схема, что туду (order 0), цель (10) и очередь (20):
    // React-компонент, который рисует свой ряд в стеке композера. Полоса не
    // рисуется, только когда движок недоступен (снимок протух) - тогда
    // композер выглядит ровно как без плагина.
    function StrataProgressInner() {
      // current = { view, at, held }: показ, время последнего живого снимка,
      // и флаг «это уже запас, а не живой снимок».
      var snap = React.useState(null);
      var current = snap[0];
      var setCurrent = snap[1];

      React.useEffect(function () {
        ensureCss();
        var stop = false;
        var timer = 0;
        var pollMs = POLL_MS;

        function settle(data) {
          if (stop) return;
          // Частоту задаёт карточка: снимок несет poll_ms с движковой стороны,
          // берем его в пределах 200..5000 мс, иначе остаемся на дефолте.
          var pm = Number(data && data.poll_ms);
          if (pm >= 200 && pm <= 5000) pollMs = pm;
          // Кегль тоже из снимка (поле Font size карточки): 9..48 px,
          // остальное - на дефолт 13 в CSS.
          var fs = null;
          var fsv = Number(data && data.font_size);
          if (fsv >= 9 && fsv <= 48) fs = Math.round(fsv);
          // Принудительный язык из карточки (поле Language): en/ru/zh,
          // auto и все остальное - null, то есть язык интерфейса DSH.
          var langO = data && LANGS.indexOf(data.language) >= 0 ? data.language : null;
          var stamp = Date.now();
          var v = null;
          var stale = (data && data.stale_ms) || STALE_MS;
          if (data && data.ok && stamp - (data.ts || 0) <= stale) {
            v = view(data);
          }
          setCurrent(function (prev) {
            if (v) return { view: v, at: stamp, held: false, fs: fs, langO: langO };
            if (prev && stamp - prev.at < HOLD_MS) return { view: prev.view, at: prev.at, held: true, fs: prev.fs, langO: prev.langO };
            return null;
          });
        }

        function tick() {
          fetch(ROUTE, { cache: 'no-store' })
            .then(function (res) {
              return res.ok ? res.json() : null;
            })
            .then(settle)
            .catch(function () {
              settle(null);
            });
          timer = setTimeout(tick, pollMs);
        }

        tick();
        return function () {
          stop = true;
          if (timer) clearTimeout(timer);
        };
      }, []);

      // Запас на один снимок: если показ держится из последнего живого, через
      // HOLD_MS после живого снимка он гаснет. Для живых показов таймер не
      // ставится: следующий опрос сам решит, показывать ли.
      React.useEffect(function () {
        if (!current || !current.held) return;
        var left = HOLD_MS - (Date.now() - current.at);
        var t = setTimeout(function () {
          setCurrent(null);
        }, left > 0 ? left : 0);
        return function () {
          clearTimeout(t);
        };
      }, [current]);

      if (!current) return null;
      var shown = current.view;
      var label = makeT(boundT, current.langO,
        shown.key === 'other' ? (shown.rawPhase || 'generating') : shown.key);

      var children = [
        React.createElement('span', { key: 'kind', className: 'dshsp_kind' }, label)
      ];
      if (shown.text) {
        children.push(React.createElement('span', { key: 'num', className: 'dshsp_num' }, shown.text));
      }
      if (shown.pct !== null) {
        children.push(React.createElement('span', { key: 'track', className: 'dshsp_track', 'aria-hidden': 'true' },
          React.createElement('span', { className: 'dshsp_fill', style: { width: shown.pct + '%' } })));
      }
      if (shown.meta) {
        children.push(React.createElement('span', { key: 'meta', className: 'dshsp_meta' }, shown.meta));
      }

      var aria = label + (shown.text ? ' ' + shown.text : '') + (shown.meta ? ' ' + shown.meta : '');
      return React.createElement(
        'div',
        {
          className: 'dshsp_host',
          style: { fontSize: (current.fs || 13) + 'px' },
          'data-engine-stats-bar': shown.kind,
          'data-hold': current.held ? '1' : '0',
          role: 'status',
          // aria-live off: строка меняется раз в секунду и экран доступности
          // не должен это зачитывать; подпись остаётся.
          'aria-live': 'off',
          'aria-label': aria
        },
        React.createElement('div', { className: 'dshsp_frame' },
          React.createElement('div', { className: 'dshsp_bar' }, children))
      );
    }

    // Обёртка бара: падения рендера видны докладом; наружу - null, композер
    // выглядит как без плагина.
    function StrataProgress() {
      try {
        return StrataProgressInner();
      } catch (e) {
        report('bar render FAIL: ' + String((e && e.stack) || (e && e.message) || e).slice(0, 300));
        return null;
      }
    }

    module.exports.name = '@local/engine-stats-bar';
    module.exports.inject = ['slots', 'locale'];
    module.exports.apply = function (ctx) {
      // Самодиагностика: доклад на POST /config - 'apply ok' = живы; стек =
      // видно что упало; null = apply не вызван (беда в инъекте/загрузке).
      report = function (msg) {
        try {
          fetch(CONFIG_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ client_error: String(msg).slice(0, 300) }),
          }).catch(function () {});
        } catch (e) {
          // Доклад не доставлен: нет и Node-маршрута - видно по null в /state.
        }
      };
      try {
        ensureCss();
        if (ctx.locale && typeof ctx.locale.bind === 'function') {
          boundT = ctx.locale.bind(NS);
        }
        if (ctx.locale && typeof ctx.locale.register === 'function') {
          ctx.effect(function () {
            return ctx.locale.register(NS, DICT);
          }, 'engine-stats-bar: locale dictionaries');
        }
      } catch (e) {
        report('apply FAIL: ' + String((e && e.stack) || (e && e.message) || e));
      }
      // Порядок записей input.dock по реестру: todo 0, goal 10, queue 20.
      // 21 = последняя запись стека: полоса стоит вплотную к полю ввода, а
      // при появлении очереди, цели или туду они выезжают над полосой.
      ctx.slots.inject('conversation.input.dock', function () {
        return ctx.slots.register(
          { name: 'conversation.input.dock', id: 'engine-stats-bar', order: 15 },
          StrataProgress
        );
      });
      // Карточка настроек: менеджер плагинов показывает её на странице
      // бандла (ключ = имя пакета) и на странице записи патча
      // (ключ = «пакет#id-записи»). Обе ведут в один и тот же маршрут.
      ctx.slots.inject('plugins.bundle.config', function () {
        return ctx.slots.register(
          { name: 'plugins.bundle.config', key: '@local/engine-stats-bar' },
          SettingsCard
        );
      });
      ctx.slots.inject('plugins.row.config', function () {
        return ctx.slots.register(
          { name: 'plugins.row.config', key: '@local/engine-stats-bar#engine-stats-bar' },
          SettingsCard
        );
      });
      report('apply ok');
    };

    return module.exports;
  }
});
