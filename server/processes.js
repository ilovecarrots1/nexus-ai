// Реестр активных и недавних процессов/оболочек (SSH, локальный shell, Android).
// Позволяет UI показывать статус выполняющихся команд снизу (как в OpenCode).

const processes = new Map(); // id -> entry
const MAX_RECENT = 20;
const KEEP_FINISHED_MS = 30000;

function trimOld() {
  const now = Date.now();
  for (const [id, p] of processes) {
    if (p.status !== "running" && p.finishedAt && now - p.finishedAt > KEEP_FINISHED_MS) {
      processes.delete(id);
    }
  }
  if (processes.size <= MAX_RECENT) return;
  const finished = [...processes.values()]
    .filter((p) => p.status !== "running")
    .sort((a, b) => (a.finishedAt || 0) - (b.finishedAt || 0));
  while (processes.size > MAX_RECENT && finished.length) {
    const oldest = finished.shift();
    processes.delete(oldest.id);
  }
}

export function startProcess({ id, name, command, source, target, conversationId }) {
  trimOld();
  const procId = id || ("proc_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6));
  const entry = {
    id: procId,
    name: String(name || "").trim() || "Выполнение команды",
    command: String(command || "").trim().slice(0, 500),
    source: source || "shell",
    target: target || "",
    conversationId: conversationId || null,
    status: "running",
    startedAt: Date.now(),
    finishedAt: null,
    durationMs: null,
    exitCode: null,
    preview: "",
  };
  processes.set(procId, entry);
  return entry;
}

export function finishProcess(id, { status = "done", exitCode = null, preview = "" } = {}) {
  const entry = processes.get(id);
  if (!entry) return null;
  entry.status = status;
  entry.finishedAt = Date.now();
  entry.durationMs = entry.finishedAt - entry.startedAt;
  if (exitCode !== null && exitCode !== undefined) entry.exitCode = exitCode;
  if (preview) entry.preview = String(preview).slice(0, 1000);
  trimOld();
  return entry;
}

export function listProcesses(conversationId = null) {
  trimOld();
  const all = [...processes.values()];
  const filtered = conversationId
    ? all.filter((p) => !p.conversationId || p.conversationId === conversationId)
    : all;
  return filtered.sort((a, b) => {
    if (a.status === "running" && b.status !== "running") return -1;
    if (a.status !== "running" && b.status === "running") return 1;
    return b.startedAt - a.startedAt;
  });
}
