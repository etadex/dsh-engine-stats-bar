// Половина плагина на Node. Раз в секунду опрашивает /metrics локального
// движка Strata и хранит последний снимок. Страница читает этот снимок из
// маршрута плагина, поэтому ключ движка не попадает в браузер и CORS не нужен.
//
// Источник данных (движок 0.1.59, serve/server.py): live.state, live.phase,
// live.prompt_read, live.prompt_total, live.generated, live.max_tokens,
// live.tok_s, live.elapsed_s. Фазы считает сам сервер движка: thinking,
// answering, "writing a tool call: <имя>", tool call complete.
//
// Плагин ничего не требует от движка и не меняет его конфиг: он только
// читает. Если движка нет или ключ не подошёл, плагин молча ничего не
// показывает.
//
// Настройки живут в трёх слоях, каждый следующий перекрывает предыдущий:
//  1. значения по умолчанию (DEFAULTS ниже);
//  2. строка config бандла в патче (аргумент apply(ctx, raw));
//  3. файл engine-stats-bar.settings.json рядом с пакетом - его пишет
//     карточка настроек на странице плагина через маршрут /config.
// Файл читается при каждом опросе (по изменению mtime), поэтому сохранение
// в карточке действует со следующего снимка, без перезапуска приложения.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const name = 'engine-stats-bar';
export const inject = ['webServer', 'credentials'];

// Значения по умолчанию. Строка config в cordis.patch.yml перекрывает их,
// файл настроек перекрывает строку.
const DEFAULTS = {
  url: 'http://127.0.0.1:8081',
  engine: 'strata',
  admin_url: '',
  key: '',
  key_ref: '',
  poll_ms: 1000,
  timeout_ms: 2000,
  stale_ms: 3500,
  numbers: true,
  show_tool: true,
  font_size: 13,
  language: 'auto',
};

// Файл настроек - в папке установленной копии плагина. Пишет его карточка
// страницы плагина через маршрут /config.
const SETTINGS_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'engine-stats-bar.settings.json',
);

function num(value) {
  // В /metrics поля могут быть null (например prompt_read до первой строки PP).
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitize(raw) {
  // Из слоя настроек (строка патча или файл карточки) берём только sane
  // значения, остальное остаётся по умолчанию.
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  if (typeof src.url === 'string' && /^https?:\/\//.test(src.url.trim())) out.url = src.url.trim();
  if (typeof src.key === 'string') out.key = src.key.trim();
  if (typeof src.engine === 'string' && ['strata', 'seppia'].includes(src.engine.trim())) {
    out.engine = src.engine.trim();
  }
  if (typeof src.admin_url === 'string') out.admin_url = src.admin_url.trim();
  if (typeof src.key_ref === 'string') out.key_ref = src.key_ref.trim();
  if (src.poll_ms !== undefined) out.poll_ms = clamp(src.poll_ms, 200, 60000, DEFAULTS.poll_ms);
  if (src.timeout_ms !== undefined) out.timeout_ms = clamp(src.timeout_ms, 500, 30000, DEFAULTS.timeout_ms);
  if (src.stale_ms !== undefined) out.stale_ms = clamp(src.stale_ms, 1000, 60000, DEFAULTS.stale_ms);
  if (src.numbers !== undefined) out.numbers = src.numbers !== false;
  if (src.show_tool !== undefined) out.show_tool = src.show_tool !== false;
  if (src.font_size !== undefined) out.font_size = clamp(src.font_size, 9, 48, DEFAULTS.font_size);
  // Язык фаз и документации: auto = язык интерфейса DSH, дальше en/ru/zh.
  if (typeof src.language === 'string' && ['auto', 'en', 'ru', 'zh'].includes(src.language.trim())) {
    out.language = src.language.trim();
  }
  return out;
}

function normalize(sample) {
  const live = (sample && sample.live) || {};
  const engine = (sample && sample.engine) || {};
  const phase = typeof live.phase === 'string' ? live.phase : '';
  let tool = null;
  const m = /^writing a tool call: (.+)$/.exec(phase);
  if (m) tool = m[1].trim();
  // Отдельного поля live.tool в /metrics нет: имя инструмента живёт только
  // в тексте фазы, поэтому ветка одна.
  return {
    state: typeof live.state === 'string' ? live.state : 'idle',
    phase,
    tool,
    read: num(live.prompt_read),
    total: num(live.prompt_total),
    gen: num(live.generated),
    cap: num(live.max_tokens),
    rate: num(live.tok_s),
    elapsed: num(live.elapsed_s),
    prefill_rate: num(live.prefill_tok_s_mean),
    model: typeof engine.model === 'string' ? engine.model : '',
    context: num(engine.max_context),
    vram_free: num(engine.vram_free_mib),
    engine_version: typeof engine.version === 'string' ? engine.version : '',
  };
}

// seppia не даёт /metrics: берем /v1/stats (LiveStats) и раскладываем в ту же
// форму снимка, что и Strata. Фаз у seppia нет, активность определяется по
// сдвигу счетников между опросами: generated_tokens или used_ctx_tokens
// изменились - значит генерация идет.
let seppiaDecodeBase = null;
function normalizeSeppia(body) {
  const lr = (body && body.last_request) || {};
  const kv = (body && body.kv) || {};
  const gpu = (body && body.gpu) || {};
  const live = (body && body.live) || {};
  const used = num(kv.used_tokens);
  const total = num(kv.max_tokens);
  const pf = num(live.prefill_tok_s);
  const dc = num(live.decode_tok_s);
  const prefillS = num(lr.prefill_s);
  const prompt = num(lr.prompt_tokens);
  // Состояние берём прямо из live-полей: преffилл > 0 = читаем промпт,
  // декод > 0 = генерация; между опросами мерцания нет.
  let state = 'idle';
  let gen = null;
  if (pf && pf > 0) {
    state = 'reading';
    seppiaDecodeBase = null;
  } else if (dc && dc > 0) {
    state = 'generating';
    if (seppiaDecodeBase === null) seppiaDecodeBase = used;
    gen = used !== null && seppiaDecodeBase !== null ? Math.max(0, used - seppiaDecodeBase) : null;
  } else {
    seppiaDecodeBase = null;
  }
  return {
    state,
    phase: '',
    tool: null,
    read: state === 'reading' ? used : null,
    total: null,
    gen,
    cap: null,
    rate: dc && dc > 0 ? dc : null,
    elapsed: null,
    prefill_rate: pf && pf > 0 ? pf : (prefillS && prompt ? prompt / prefillS : null),
    model: typeof body.model === 'string' ? body.model : '',
    context: total,
    vram_free: Number.isFinite(gpu.vram_total_bytes) && Number.isFinite(gpu.vram_used_bytes)
      ? (gpu.vram_total_bytes - gpu.vram_used_bytes) / (1024 * 1024)
      : null,
    engine_version: 'seppia',
    seppia_drafter: typeof (body.drafter && body.drafter.label) === 'string' ? body.drafter.label : '',
    seppia_kv: typeof kv.format === 'string' ? kv.format : '',
    seppia_spec: num(lr.spec_tokens_per_round),
  };
}

// Живой запрос из /admin/requests поверх снимка /v1/stats: фаза (queued /
// prefill / decode), прогресс преffилла и живой tok/s.
function applySeppiaLive(norm, live) {
  const out = { ...norm };
  const phase = typeof live.phase === 'string' ? live.phase : '';
  if (phase === 'prefill') {
    out.state = 'reading';
    out.read = num(live.prefill_done);
    out.total = num(live.prefill_total);
    out.gen = null;
    if (num(live.tok_s) && live.tok_s > 0) {
      out.prefill_rate = live.tok_s;
      out.rate = live.tok_s;
    }
    out.elapsed = num(live.elapsed_s);
  } else if (phase === 'decode') {
    out.state = 'generating';
    out.phase = '';
    out.gen = num(live.generated_tokens);
    if (num(live.tok_s) && live.tok_s > 0) out.rate = live.tok_s;
    out.elapsed = num(live.elapsed_s);
  }
  // queued: запрос ждёт в очереди - движок занят другим; оставляем как есть.
  return out;
}

// Ключ движка ищется в трёх слоях, каждый в своей охране: отказ слоя не
// должен уронить плагин. Явный config.key, потом переменная окружения с
// именем key_ref, потом запись key_ref из хранилища ключей DSH. Причина
// неудачи пишется в noteRef (область одной установки плагина, не модуля):
// её видно в снимке маршрута как key_note, без журнала и перезапуска.
async function resolveKey(ctx, cfg, noteRef) {
  noteRef.note = '';
  const explicit = typeof cfg.key === 'string' ? cfg.key.trim() : '';
  if (explicit) return explicit;

  const ref = typeof cfg.key_ref === 'string' ? cfg.key_ref.trim() : '';
  if (!ref) {
    noteRef.note = 'ключа нет: config.key пуст, key_ref не задан';
    return '';
  }
  try {
    if (process.env[ref]) return String(process.env[ref]);
    const got = await ctx.credentials.resolve(ref);
    const value = typeof got === 'string' ? got : (got && (got.value || got.secret || got.apiKey)) || '';
    if (value) return String(value);
    noteRef.note = 'resolve("' + ref + '") вернул пусто';
  } catch (e) {
    noteRef.note = String((e && e.message) || e).slice(0, 160);
  }
  return '';
}

function maskKey(key) {
  // Для карточки: ключ не показываем целиком, по нему проверяют совпадение.
  const text = String(key || '');
  if (!text) return '';
  if (text.length <= 8) return '*'.repeat(text.length);
  return '*'.repeat(text.length - 4) + text.slice(-4);
}

function readJsonBody(req) {
  // POST карточки: JSON с ограничением размера; поток обрывается на лимите.
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 100000) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

// Последний снимок для проверок из тестов; export в конце файла.
let lastSnapshot = null;

export function apply(ctx, raw = {}) {
  const cfgRow = sanitize(raw);
  // Отключение только из строки патча: sanitize не передаёт enabled в cfgRow,
  // вторая проверка никогда не срабатывала.
  if (raw && raw.enabled === false) return;

  const say = (text, meta) => {
    try {
      if (ctx.logger && typeof ctx.logger.info === 'function') ctx.logger.info('[engine-stats-bar] ' + text, meta);
    } catch {
      // Журнал не главный: плагин не должен падать из-за журнала.
    }
  };

  // Файл настроек карточки: слой поверх строки патча.
  let settingsCache = null;
  function fileLayer() {
    try {
      const st = fs.statSync(SETTINGS_PATH);
      if (settingsCache && settingsCache.mtime === st.mtimeMs && settingsCache.size === st.size) {
        return settingsCache.data;
      }
      const data = sanitize(JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8') || '{}'));
      settingsCache = { mtime: st.mtimeMs, size: st.size, data };
      return data;
    } catch {
      settingsCache = null;
      return {};
    }
  }

  function effective() {
    return { ...DEFAULTS, ...cfgRow, ...fileLayer() };
  }

  const noteRef = { note: '' };
  let last = { ok: false, reason: 'starting', ts: Date.now(), fails: 0 };
  // Доклад браузер-половины: apply шлёт на POST /config поле client_error
  // ('apply ok' при успехе, текст стека при падении). Хранится в памяти,
  // в файл настроек не пишется; видно в снимке маршрута /state.
  let clientError = null;
  let cachedKey = null;
  let keyStamp = 0;
  // Источник ключа (явный key + key_ref) помечен строкой: сменился источник -
  // резолвим заново, иначе карточка с новым key_ref вечно шлёт старый ключ.
  let keySourceRef = null;
  let inFlight = false;
  // Серии подряд неудачных опросов: разовый сбой (таймаут, кратковременный
  // 5xx) не должен гасить бар - скрываем его только когда движок молчит
  // подряд FAIL_LIMIT опросов, т.е. когда он действительно не отвечает.
  const FAIL_LIMIT = 4;
  let failStreak = 0;

  function baseOf(cfg, extra) {
    return {
      ts: Date.now(),
      numbers: cfg.numbers !== false,
      show_tool: cfg.show_tool !== false,
      ...extra,
    };
  }

  async function poll() {
    if (inFlight) return;
    inFlight = true;
    const cfg = effective();
    try {
      // Пустой ключ перепроверяем раз в 15 секунд: хранилище ключей DSH
      // наполняется уже после запуска. Смена источника (key или key_ref в
      // карточке) тоже требует резолва, без перезапуска приложения.
      const keySource = String(cfg.key || '') + '|' + String(cfg.key_ref || '');
      if (cachedKey === null || keySource !== keySourceRef || (cachedKey === '' && Date.now() - keyStamp > 15000)) {
        cachedKey = await resolveKey(ctx, cfg, noteRef);
        keySourceRef = keySource;
        keyStamp = Date.now();
      }
      const note = noteRef.note;
      noteRef.note = '';
      const base = String(cfg.url).replace(/\/+$/, '');
      const headers = { accept: 'application/json' };
      if (cachedKey) headers.authorization = 'Bearer ' + cachedKey;
      const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(Number(cfg.timeout_ms) || 2000)
        : undefined;
      const engineKind = String(cfg.engine || 'strata');
      const res = await fetch(base + (engineKind === 'seppia' ? '/v1/stats' : '/metrics'), { headers, signal, cache: 'no-store' });
      if (!res.ok) {
        // 401 значит ключ не подошёл: просим разрешить ключ заново в следующий
        // раз. Если ключ подставлялся - пишем причину в key_note: без неё
        // «http 401» выглядит как сломанный движок, а не как чужой ключ.
        const hadKey = Boolean(cachedKey);
        if (res.status === 401) cachedKey = null;
        failStreak += 1;
        if (failStreak < FAIL_LIMIT) {
          // Единочный сбой: держим последний живой снимок, лишь обновляя метку
          // времени, чтобы браузер не счёл его протухшим и не спрятал бар.
          last = { ...last, ts: Date.now(), poll_note: 'http ' + res.status };
          return;
        }
        last = baseOf(cfg, {
          ok: false,
          reason: 'http ' + res.status,
          key_note: note || (res.status === 401 && hadKey ? 'ключ не подошёл: http 401' : ''),
          fails: (last.fails || 0) + 1,
        });
        return;
      }
      const body = await res.json();
      let norm = engineKind === 'seppia' ? normalizeSeppia(body) : normalize(body);
      if (engineKind === 'seppia') {
        // Живые фазы и прогресс преffилла даёт /admin/requests отдельного
        // админ-слушателя (движок стартует с --admin-port); если его нет,
        // молча остаёмся на снимке /v1/stats.
        const adminUrl = String(cfg.admin_url || '').trim();
        if (adminUrl) {
          try {
            const ares = await fetch(adminUrl + '/admin/requests', {
              headers,
              signal: AbortSignal.timeout(Number(cfg.timeout_ms) || 2000),
              cache: 'no-store',
            });
            if (ares.ok) {
              const ab = await ares.json();
              const live = ab && Array.isArray(ab.requests) && ab.requests.length ? ab.requests[0] : null;
              if (live) norm = applySeppiaLive(norm, live);
            }
          } catch (e) { /* нет админ-слушателя - оставляем снимок /v1/stats */ }
        }
      }
      failStreak = 0;
      last = baseOf(cfg, { ok: true, reason: '', fails: 0, engine_kind: engineKind, ...norm });
    } catch (error) {
      const text = String((error && error.message) || error || 'poll failed').slice(0, 140);
      failStreak += 1;
      if (failStreak < FAIL_LIMIT) {
        last = { ...(last && typeof last === 'object' ? last : {}), ts: Date.now(), poll_note: text };
        return;
      }
      last = baseOf(cfg, { ok: false, reason: text, fails: (last.fails || 0) + 1 });
    } finally {
      lastSnapshot = last;
      inFlight = false;
    }
  }

  // Интервал опроса берётся из действующего конфига: смена poll_ms в карточке
  // меняет таймер, не трогая маршрут и не требуя перезапуска.
  let timer = 0;
  let everyMs = 0;
  function resyncTimer() {
    // Нижний пол совпадает с нижним пределом sanitize: карточка обещает
    // poll_ms от 200, таймер не имеет права поднимать его выше.
    const want = Math.max(200, Number(effective().poll_ms) || 1000);
    if (want === everyMs) return;
    everyMs = want;
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      poll().catch(() => {});
    }, everyMs);
  }
  ctx.effect(() => () => {
    if (timer) clearInterval(timer);
  }, 'engine-stats-bar: poll timer');
  resyncTimer();
  poll().catch(() => {});

  // Пути маршрутов constants: браузерная половина стучится в них по своим
  // константам, настраиваемый route имел бы смысл только у обеих половин.
  const statePath = '/plugin/engine-stats-bar/state';
  const configPath = '/plugin/engine-stats-bar/config';

  const stateRoute = {
    name: 'engine-stats-bar-state',
    kind: 'exact',
    path: statePath,
    handler: async (req, res) => {
      if (req.method !== 'GET') {
        res.writeHead(405).end();
        return;
      }
      resyncTimer();
      const cfg = effective();
      // stale_ms и poll_ms едут в снимке: браузерный компонент берёт возраст
      // из конфига, а не из своей константы.
      const out = {
        ...last,
        engine: String(cfg.url),
        schema: 1,
        engine_kind: String(cfg.engine || 'strata'),
        stale_ms: Number(cfg.stale_ms) || 3500,
        poll_ms: everyMs,
        font_size: Number(cfg.font_size) || 13,
        language: String(cfg.language || 'auto'),
        client_error: clientError,
      };
      if (cfg.numbers === false) {
        for (const key of ['read', 'total', 'gen', 'cap', 'rate', 'elapsed', 'prefill_rate', 'vram_free', 'context']) {
          out[key] = null;
        }
      }
      if (cfg.show_tool === false) {
        out.tool = null;
        if (/^writing a tool call/.test(out.phase || '')) out.phase = 'writing a tool call';
      }
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(out));
    },
  };

  const configRoute = {
    name: 'engine-stats-bar-config',
    kind: 'exact',
    path: configPath,
    handler: async (req, res) => {
      const send = (code, obj) => {
        res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify(obj));
      };
      if (req.method === 'GET') {
        const cfg = effective();
        send(200, {
          ok: true,
          schema: 1,
          settings_path: SETTINGS_PATH,
          settings_file: fs.existsSync(SETTINGS_PATH),
          url: String(cfg.url),
          engine: String(cfg.engine || 'strata'),
          admin_url: String(cfg.admin_url || ''),
          has_key: Boolean(cachedKey),
          key_masked: maskKey(cachedKey),
          key_ref: String(cfg.key_ref || ''),
          poll_ms: everyMs,
          timeout_ms: Number(cfg.timeout_ms),
          stale_ms: Number(cfg.stale_ms),
          font_size: Number(cfg.font_size) || 13,
          language: String(cfg.language || 'auto'),
          numbers: cfg.numbers !== false,
          show_tool: cfg.show_tool !== false,
          last_ok: Boolean(last.ok),
          last_reason: String(last.reason || ''),
        });
        return;
      }
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method not allowed' });
        return;
      }
      try {
        const raw = await readJsonBody(req);
        if (typeof raw.client_error === 'string') {
          clientError = raw.client_error.slice(0, 300) + ' @' + new Date().toISOString();
          send(200, { ok: true, logged: true });
          return;
        }
        const body = sanitize(raw);
        const saved = Object.keys(body);
        let merged = {};
        try {
          merged = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8') || '{}');
        } catch {
          merged = {};
        }
        const next = { ...merged, ...body };
        fs.writeFileSync(SETTINGS_PATH, JSON.stringify(next, null, 2) + '\n');
        settingsCache = null;
        poll().catch(() => {});
        send(200, { ok: true, saved });
      } catch (e) {
        send(400, { ok: false, reason: String((e && e.message) || e).slice(0, 160) });
      }
    },
  };

  // Реестр webServer не наследует проверку соединения DSH: маршруты отдают
  // только счётчики, названия фаз и маску ключа; адрес и порт не слушает
  // ничего, кроме localhost (порт DSH локальный).
  ctx.effect(() => ctx.webServer.register(stateRoute), 'engine-stats-bar: state route');
  ctx.effect(() => ctx.webServer.register(configRoute), 'engine-stats-bar: config route');

  say('started', { url: String(effective().url), route: statePath, config: configPath });
}

// Для проверки из тестов: последний снимок без HTTP.
export const __state = () => lastSnapshot;
