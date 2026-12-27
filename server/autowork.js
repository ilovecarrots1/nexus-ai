// Серверный режим автономной работы: агент работает до дедлайна МСК
// даже если клиент (приложение) закрыт. Цикл: генерация → проверка времени →
// если рано — системное уведомление «продолжай» → снова генерация.
import { getConfig, saveConfig, uid } from './config.js';
import * as store from './store.js';
import { handleChat, stopChat, subscribeStream } from './chat.js';
import { pushNotification } from './notify.js';

const MSK_OFFSET_MS = 3 * 3600e3;
const PING_DELAY_MS = 12e3; // пауза между ответом модели и «продолжай»

let active = null; // { conversationId, until, startedAt, iterations, lastTurnAt, lastError, stopped }

export function getAutoworkStatus() {
  if (!active) return { active: false };
  return {
    active: true,
    conversationId: active.conversationId,
    until: active.until,
    startedAt: active.startedAt,
    iterations: active.iterations,
    lastTurnAt: active.lastTurnAt || null,
    lastError: active.lastError || null,
  };
}

export function stopAutowork() {
  const a = active;
  active = null;
  if (a) {
    try { stopChat(a.conversationId); } catch { /* ignore */ }
    const cfg = getConfig();
    if (cfg.autowork) { delete cfg.autowork; saveConfig(); }
  }
  return Boolean(a);
}

function mskTimeString(ts = Date.now()) {
  return new Date(ts + MSK_OFFSET_MS).toISOString().slice(11, 16);
}

function buildPing(until) {
  const untilH = mskTimeString(until);
  const left = Math.max(1, Math.round((until - Date.now()) / 60e3));
  return `[СИСТЕМНОЕ УВЕДОМЛЕНИЕ · режим автономной работы]
Сейчас ${mskTimeString()} МСК. Ты обязан продолжать работу до ${untilH} МСК (осталось ~${left} мин).
Если текущая задача завершена — не останавливайся: проанализируй результат, найди, что ещё можно улучшить, доработать или добавить, и продолжай.
Доводи каждый этап до конца (код, тесты, проверка результата) и улучшай качество до максимума:
- используй инструменты: веб-поиск (web_search) и чтение страниц (web_fetch) для проверки фактов и поиска лучших решений;
- оформляй планы, схемы и цепочки мыслей диаграммами (блоки \`\`\`mermaid: flowchart, mindmap, sequence);
- в конце каждого этапа оставляй краткое резюме сделанного и что дальше.
Завершить работу можно только когда наступит ${untilH} МСК.`;
}

/** Псевдо-HTTP-ответ: ловит SSE-события чата, не имея реального клиента. */
function makeHeadlessRes(onEvent) {
  const res = {
    writableEnded: false,
    destroyed: false,
    writeHead() { return this; },
    flushHeaders() { /* noop */ },
    write(chunk) {
      try {
        const s = String(chunk);
        for (const line of s.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          try { onEvent(JSON.parse(line.slice(6))); } catch { /* ignore */ }
        }
      } catch { /* ignore */ }
      return true;
    },
    end() { this.writableEnded = true; return this; },
    on() { return this; }, // 'close' никогда не сработает — клиент не отключается
    once() { return this; },
    emit() { return false; },
  };
  res.onEvent = onEvent;
  return res;
}

/** Один ход агента без клиента. Возвращает 'done' | 'error' | 'stopped'. */
async function runTurn(deps, conversationId, content) {
  let result = 'error';
  const body = { conversationId, content, autoApprove: true, kind: 'autowork' };
  const fakeReq = {};
  // Ход живёт на сервере; события автономка получает через общую подписку (emit в chat.js).
  // Фиктивный ответ нужен только для ошибок до старта хода (нет модели и т. п.).
  const fakeRes = makeHeadlessRes((ev) => {
    if (ev.type === 'done') result = 'done';
    else if (ev.type === 'error') { result = 'error'; active && (active.lastError = ev.message); }
    else if (ev.type === 'aborted') result = 'stopped';
  });
  // Подписка на ход: события хода идут через общий буфер (emit в chat.js)
  const unsub = subscribeStream(conversationId, { onEvent: fakeRes.onEvent });
  try {
    await handleChat(fakeReq, fakeRes, deps, body);
  } catch (e) {
    active && (active.lastError = String(e?.message || e));
    result = 'error';
  } finally { unsub(); }
  return result;
}

async function loop(deps) {
  const a = active;
  if (!a) return;
  try {
    while (active === a) {
      if (Date.now() >= a.until) break;
      const content = a.pendingPrompt || buildPing(a.until);
      a.pendingPrompt = null;
      a.iterations += 1;
      const res = await runTurn(deps, a.conversationId, content);
      a.lastTurnAt = Date.now();
      // Чекпоинт: сохраняем прогресс, чтобы после рестарта сервера знать число ходов
      try {
        const c = getConfig();
        if (c.autowork && c.autowork.conversationId === a.conversationId) {
          c.autowork.iterations = a.iterations;
          c.autowork.lastTurnAt = a.lastTurnAt;
          saveConfig();
        }
      } catch { /* ignore */ }
      if (res === 'error' && active === a) {
        pushNotification({
          type: 'autowork', title: 'Автономная работа: ошибка',
          body: a.lastError || 'Ход завершился с ошибкой', conversationId: a.conversationId, sound: false,
        });
      }
      if (res === 'stopped' || active !== a) break; // остановлено вручную
      if (Date.now() >= a.until) break;
      // Модель закончила раньше дедлайна — через паузу придёт «продолжай»
      await new Promise((r) => setTimeout(r, PING_DELAY_MS));
    }
  } catch (e) {
    if (active === a) a.lastError = String(e?.message || e);
  }
  if (active === a) {
    active = null;
    const finishedByDeadline = Date.now() >= a.until;
    const cfg = getConfig();
    if (cfg.autowork) { delete cfg.autowork; saveConfig(); }
    if (finishedByDeadline) {
      pushNotification({
        type: 'autowork', title: 'Автономная работа завершена',
        body: `Дедлайн ${mskTimeString(a.until)} МСК · ходов: ${a.iterations}`,
        conversationId: a.conversationId,
      });
    }
  }
}

/**
 * Запуск автономной работы.
 * @param {object} deps зависимости роутов (getConfig, mcp, plugins, workspaceDir)
 * @param {object} opts { conversationId, until (ms UTC), prompt? }
 */
export function startAutowork(deps, { conversationId, until, prompt }) {
  const conv = store.getConversation(conversationId);
  if (!conv) return { error: 'Диалог не найден' };
  until = Number(until);
  if (!Number.isFinite(until) || until <= Date.now() + 30e3) return { error: 'Укажите время в будущем' };
  if (!conv.model?.providerId || !conv.model?.modelId) return { error: 'В чате не выбрана модель' };

  stopAutowork();
  active = {
    conversationId, until,
    startedAt: Date.now(),
    iterations: 0,
    lastTurnAt: null,
    lastError: null,
    pendingPrompt: String(prompt || '').trim() || buildPing(until),
  };
  const cfg = getConfig();
  cfg.autowork = { conversationId, until, startedAt: Date.now(), iterations: 0 };
  saveConfig();
  loop(deps).catch(() => { if (active) { active = null; } });
  return { ok: true, ...getAutoworkStatus() };
}

/** Возобновление после перезапуска сервера (вызывается из index.js). */
export function resumeAutowork(deps) {
  const cfg = getConfig();
  const aw = cfg.autowork;
  if (!aw?.conversationId || !Number(aw.until)) return false;
  if (aw.until <= Date.now() + 60e3) { delete cfg.autowork; saveConfig(); return false; }
  if (!store.getConversation(aw.conversationId)) { delete cfg.autowork; saveConfig(); return false; }
  const res = startAutowork(deps, { conversationId: aw.conversationId, until: aw.until });
  if (res.ok && active) {
    active.iterations = Math.max(0, Number(aw.iterations) || 0);
    active.startedAt = Number(aw.startedAt) || active.startedAt;
  }
  return Boolean(res.ok);
}
