package ru.nexus.ai;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.lang.reflect.Method;

/**
 * Выполнение shell-команд на Android-устройстве: от имени root (su -c)
 * или обычного shell (sh -c). Используется фоновым мостом и кнопкой
 * «Проверить команду» в настройках.
 */
public final class RootRunner {

    public static class Result {
        public int exitCode = -1;
        public String stdout = "";
        public String stderr = "";
        public String error = null;
        public boolean timedOut = false;
        public long durationMs = 0;
    }

    private static final int MAX_BYTES = 200000;

    private RootRunner() {}

    public static Result run(String command, boolean root, int timeoutSec) {
        Result r = new Result();
        long started = System.currentTimeMillis();
        Process proc = null;
        try {
            String cmd = command == null ? "" : command;
            if (cmd.trim().isEmpty()) {
                r.error = "Пустая команда";
                return r;
            }
            ProcessBuilder pb = root
                    ? new ProcessBuilder("su", "-c", cmd)
                    : new ProcessBuilder("sh", "-c", cmd);
            pb.redirectErrorStream(false);
            proc = pb.start();
            try { proc.getOutputStream().close(); } catch (Exception ignored) {}

            final InputStream in = proc.getInputStream();
            final InputStream err = proc.getErrorStream();
            final ByteArrayOutputStream outBuf = new ByteArrayOutputStream();
            final ByteArrayOutputStream errBuf = new ByteArrayOutputStream();
            Thread t1 = reader(in, outBuf, "AstralRootOut");
            Thread t2 = reader(err, errBuf, "AstralRootErr");
            t1.start();
            t2.start();

            int timeout = Math.max(1, Math.min(300, timeoutSec <= 0 ? 30 : timeoutSec));
            long deadline = System.currentTimeMillis() + timeout * 1000L;
            boolean finished = false;
            while (System.currentTimeMillis() < deadline) {
                try {
                    proc.exitValue();
                    finished = true;
                    break;
                } catch (IllegalThreadStateException notYet) {
                    try { Thread.sleep(40); } catch (InterruptedException ie) { break; }
                }
            }
            if (!finished) {
                r.timedOut = true;
                destroy(proc);
                // Даём процессу шанс закрыться после destroy
                long grace = System.currentTimeMillis() + 1500L;
                while (System.currentTimeMillis() < grace) {
                    try {
                        proc.exitValue();
                        finished = true;
                        break;
                    } catch (IllegalThreadStateException notYet) {
                        try { Thread.sleep(40); } catch (InterruptedException ie) { break; }
                    }
                }
            }
            try { t1.join(1500); } catch (InterruptedException ignored) {}
            try { t2.join(1500); } catch (InterruptedException ignored) {}
            r.exitCode = finished ? proc.exitValue() : -1;
            r.stdout = outBuf.toString("UTF-8");
            r.stderr = errBuf.toString("UTF-8");
            if (r.timedOut) r.error = "Команда не завершилась за " + timeout + " с";
        } catch (Exception e) {
            String msg = e.getMessage();
            if (root && e instanceof java.io.IOException) {
                r.error = "Не удалось выполнить через root (su): " + (msg == null ? e.toString() : msg);
                if (r.stderr == null || r.stderr.isEmpty()) r.stderr = r.error;
            } else {
                r.error = msg == null ? e.toString() : msg;
            }
        } finally {
            if (proc != null) destroy(proc);
            r.durationMs = System.currentTimeMillis() - started;
        }
        return r;
    }

    private static void destroy(Process p) {
        try { p.destroy(); } catch (Exception ignored) {}
        try {
            Method m = p.getClass().getMethod("destroyForcibly");
            m.invoke(p);
        } catch (Exception ignored) {}
    }

    private static Thread reader(final InputStream stream, final ByteArrayOutputStream out, String name) {
        Thread t = new Thread(() -> {
            byte[] buf = new byte[4096];
            int n;
            try {
                while ((n = stream.read(buf)) > 0) {
                    int room = MAX_BYTES - out.size();
                    if (room > 0) out.write(buf, 0, Math.min(n, room));
                }
            } catch (Exception ignored) {
            } finally {
                try { stream.close(); } catch (Exception ignored) {}
            }
        }, name);
        t.setDaemon(true);
        return t;
    }

    public static boolean hasRoot() {
        try {
            Result r = run("id", true, 6);
            return r.exitCode == 0 && r.stdout != null && r.stdout.contains("uid=0");
        } catch (Exception e) {
            return false;
        }
    }
}
