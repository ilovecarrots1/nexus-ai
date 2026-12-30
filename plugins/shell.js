// Плагин: выполнение команд в локальном shell (на машине, где запущен сервер Nexus).
import { exec } from 'node:child_process';
import os from 'node:os';

export default {
  name: 'Локальный терминал',
  description: 'Выполнение shell-команд на машине, где запущен сервер Nexus (в рабочей папке). Требует подтверждения.',
  version: '1.0.0',
  author: 'Nexus',
  tools: [
    {
      name: 'run_command',
      description: 'Выполняет shell-команду на локальной машине сервера Nexus в рабочей директории. Возвращает stdout, stderr и код выхода.',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Команда для выполнения' },
          label: { type: 'string', description: 'Короткое имя процесса для статуса в UI (например: «Сборка APK», «Тест скрипта»)' },
          timeout_sec: { type: 'number', description: 'Таймаут в секундах (по умолчанию 60, максимум 600)' },
        },
        required: ['command'],
      },
      requiresApproval: true,
      handler: async (args, ctx) => {
        const timeout = Math.min(Math.max(Number(args.timeout_sec) || 60, 1), 600) * 1000;
        return new Promise((resolve) => {
          exec(String(args.command), { cwd: ctx.workspaceDir, timeout, maxBuffer: 4 * 1024 * 1024, shell: process.env.SHELL || '/bin/bash' }, (err, stdout, stderr) => {
            const parts = [];
            if (stdout?.trim()) parts.push(stdout.trimEnd());
            if (stderr?.trim()) parts.push(`[stderr]\n${stderr.trimEnd()}`);
            if (err) {
              if (err.killed) parts.push(`[прервано по таймауту ${Math.round(timeout / 1000)} с]`);
              parts.push(`[exit code: ${err.code ?? '?'}]`);
            } else {
              parts.push('[exit code: 0]');
            }
            resolve(parts.join('\n') || '(пустой вывод)');
          });
        });
      },
    },
    {
      name: 'system_info',
      description: 'Краткая информация о локальной машине сервера: ОС, CPU, память, текущая директория.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      requiresApproval: false,
      handler: async (args, ctx) => {
        const cpus = os.cpus();
        return [
          `Хост: ${os.hostname()}`,
          `ОС: ${os.type()} ${os.release()} (${os.arch()})`,
          `CPU: ${cpus[0]?.model?.trim() || '?'} × ${cpus.length}`,
          `Память: ${(os.freemem() / 1073741824).toFixed(1)} / ${(os.totalmem() / 1073741824).toFixed(1)} ГБ свободно`,
          `Uptime: ${Math.round(os.uptime() / 3600)} ч`,
          `Рабочая папка: ${ctx.workspaceDir}`,
        ].join('\n');
      },
    },
  ],
};
