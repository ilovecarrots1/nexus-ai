package ru.nexus.ai;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.jcraft.jsch.ChannelExec;
import com.jcraft.jsch.JSch;
import com.jcraft.jsch.Session;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;

/**
 * Прямое SSH-подключение к машине с Nexus AI:
 *  - вход по паролю или приватному ключу (порт по умолчанию 22, пользователь root);
 *  - при необходимости запускает Nexus-сервер на удалённой машине в фоне (nohup);
 *  - пробрасывает удалённый порт Nexus на 127.0.0.1:<свободный порт> внутри телефона.
 * WebView после этого работает с http://127.0.0.1:<порт> как с обычным сервером Nexus.
 */
@CapacitorPlugin(name = "SshTunnel")
public class SshTunnelPlugin extends Plugin {

    private static final String TAG = "SshTunnel";
    private final Object lock = new Object();

    private Session session;
    private int localPort = 0;
    private String remoteHost = "127.0.0.1";
    private int remotePort = 8787;
    private String currentHost = "";
    private String currentUser = "";
    private int currentSshPort = 22;

    @PluginMethod
    public void connect(final PluginCall call) {
        final String host = safe(call.getString("host", "")).trim();
        final String username = safe(call.getString("username", "root")).trim().isEmpty()
                ? "root" : safe(call.getString("username", "root")).trim();
        final String password = safe(call.getString("password", ""));
        final String privateKey = safe(call.getString("privateKey", ""));
        final String passphrase = safe(call.getString("passphrase", ""));
        final int port = intOpt(call, "port", 22);
        final int rPort = intOpt(call, "remotePort", 8787);
        final String rHost = safe(call.getString("remoteHost", "127.0.0.1")).trim();
        final String startCommand = safe(call.getString("startCommand", "")).trim();
        final int timeoutMs = Math.max(3000, Math.min(60000, intOpt(call, "timeoutMs", 15000)));

        if (host.isEmpty()) {
            call.reject("Укажите адрес SSH-сервера");
            return;
        }
        if (port < 1 || port > 65535) {
            call.reject("Неверный порт SSH (должен быть от 1 до 65535)");
            return;
        }
        if (rPort < 1 || rPort > 65535) {
            call.reject("Неверный порт Nexus на удалённой машине");
            return;
        }
        if (password.isEmpty() && privateKey.isEmpty()) {
            call.reject("Укажите пароль или приватный SSH-ключ");
            return;
        }

        new Thread(() -> {
            try {
                JSObject result = doConnect(host, port, username, password, privateKey, passphrase, rHost, rPort, startCommand, timeoutMs);
                call.resolve(result);
            } catch (Exception e) {
                call.reject(friendlyError(e), e);
            }
        }, "NexusSshConnect").start();
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        closeSession();
        JSObject res = new JSObject();
        res.put("connected", false);
        call.resolve(res);
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject res = new JSObject();
        boolean connected;
        synchronized (lock) {
            connected = session != null && session.isConnected();
            res.put("connected", connected);
            res.put("localPort", connected ? localPort : 0);
            res.put("host", currentHost);
            res.put("username", currentUser);
            res.put("sshPort", currentSshPort);
            res.put("remotePort", remotePort);
        }
        call.resolve(res);
    }

    @Override
    protected void handleOnDestroy() {
        closeSession();
        super.handleOnDestroy();
    }

    private JSObject doConnect(
            String host, int port, String username, String password, String privateKey, String passphrase,
            String rHost, int rPort, String startCommand, int timeoutMs
    ) throws Exception {
        synchronized (lock) {
            closeSessionLocked();

            JSch jsch = new JSch();
            boolean useKey = !privateKey.trim().isEmpty();
            if (useKey) {
                byte[] keyBytes = normalizeKey(privateKey).getBytes(StandardCharsets.UTF_8);
                byte[] pass = passphrase.isEmpty() ? null : passphrase.getBytes(StandardCharsets.UTF_8);
                jsch.addIdentity("nexus-key", keyBytes, null, pass);
            }

            Session s = jsch.getSession(username, host, port);
            if (!password.isEmpty()) s.setPassword(password);
            s.setConfig("StrictHostKeyChecking", "no");
            s.setConfig("PreferredAuthentications", useKey ? "publickey,password,keyboard-interactive" : "password,keyboard-interactive,publickey");
            s.setServerAliveInterval(15000);
            s.setServerAliveCountMax(4);
            s.connect(timeoutMs);

            // Проверяем, запущен ли Nexus на удалённой машине; если нет — пробуем запустить.
            boolean healthy = checkHealth(s, rHost, rPort);
            if (!healthy && !startCommand.isEmpty()) {
                runCommand(s, startCommand, 6000);
                for (int i = 0; i < 25 && !healthy; i++) {
                    Thread.sleep(800);
                    healthy = checkHealth(s, rHost, rPort);
                }
            }
            if (!healthy) {
                try { s.disconnect(); } catch (Exception ignored) { }
                if (startCommand.isEmpty()) {
                    throw new Exception("Nexus-сервер не отвечает на удалённой машине (" + rHost + ":" + rPort + "). Запустите его или укажите команду запуска в разделе «Дополнительно».");
                }
                throw new Exception("Не удалось запустить Nexus-сервер на " + rHost + ":" + rPort + ". Проверьте путь в команде запуска и установлен ли Node.js на удалённой машине.");
            }

            int local = 0;
            Exception lastErr = null;
            for (int attempt = 0; attempt < 5 && local == 0; attempt++) {
                int candidate = findFreePort();
                try {
                    s.setPortForwardingL("127.0.0.1", candidate, rHost, rPort);
                    local = candidate;
                } catch (Exception e) {
                    lastErr = e;
                }
            }
            if (local == 0) {
                try { s.disconnect(); } catch (Exception ignored) { }
                throw lastErr != null ? lastErr : new Exception("Не удалось открыть локальный порт для SSH-туннеля");
            }

            session = s;
            localPort = local;
            remoteHost = rHost;
            remotePort = rPort;
            currentHost = host;
            currentUser = username;
            currentSshPort = port;

            JSObject res = new JSObject();
            res.put("localPort", local);
            res.put("host", host);
            res.put("username", username);
            res.put("remotePort", rPort);
            res.put("url", "http://127.0.0.1:" + local);
            return res;
        }
    }

    private void closeSession() {
        synchronized (lock) {
            closeSessionLocked();
        }
    }

    private void closeSessionLocked() {
        if (session != null) {
            try {
                if (localPort > 0) session.delPortForwardingL(localPort);
            } catch (Exception ignored) { }
            try { session.disconnect(); } catch (Exception ignored) { }
        }
        session = null;
        localPort = 0;
        currentHost = "";
        currentUser = "";
    }

    private boolean checkHealth(Session s, String host, int port) {
        String url = "http://" + host + ":" + port + "/api/health";
        // curl / wget / bash /dev/tcp — что-нибудь да найдётся на Linux/Android/Termux.
        String cmd = "(command -v curl >/dev/null 2>&1 && curl -fsS -m 2 " + url + " >/dev/null 2>&1) "
                + "|| (command -v wget >/dev/null 2>&1 && wget -q -T 2 -O /dev/null " + url + " >/dev/null 2>&1) "
                + "|| (command -v bash >/dev/null 2>&1 && bash -c 'exec 3<>/dev/tcp/" + host + "/" + port + "' >/dev/null 2>&1)";
        try {
            ExecResult r = runCommand(s, cmd, 5000);
            return r.code == 0;
        } catch (Exception e) {
            return false;
        }
    }

    private ExecResult runCommand(Session s, String command, int timeoutMs) throws Exception {
        ChannelExec channel = (ChannelExec) s.openChannel("exec");
        channel.setCommand(command);
        channel.setInputStream(null);
        InputStream in = channel.getInputStream();
        InputStream err = channel.getErrStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ByteArrayOutputStream errOut = new ByteArrayOutputStream();
        channel.connect(5000);
        byte[] buf = new byte[4096];
        long deadline = System.currentTimeMillis() + timeoutMs;
        while (true) {
            while (in.available() > 0) {
                int n = in.read(buf);
                if (n < 0) break;
                if (out.size() < 65536) out.write(buf, 0, n);
            }
            while (err.available() > 0) {
                int n = err.read(buf);
                if (n < 0) break;
                if (errOut.size() < 65536) errOut.write(buf, 0, n);
            }
            if (channel.isClosed()) break;
            if (System.currentTimeMillis() > deadline) {
                channel.disconnect();
                break;
            }
            Thread.sleep(50);
        }
        int code = channel.getExitStatus();
        channel.disconnect();
        ExecResult res = new ExecResult();
        res.code = code;
        res.out = new String(out.toByteArray(), StandardCharsets.UTF_8);
        res.err = new String(errOut.toByteArray(), StandardCharsets.UTF_8);
        return res;
    }

    private static int findFreePort() throws Exception {
        try (ServerSocket socket = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))) {
            socket.setReuseAddress(true);
            return socket.getLocalPort();
        }
    }

    private static String normalizeKey(String key) {
        String k = key.replace("\r\n", "\n").replace("\r", "\n").trim();
        return k + "\n";
    }

    private static String friendlyError(Exception e) {
        String msg = e.getMessage() == null ? "" : e.getMessage();
        String low = msg.toLowerCase();
        if (low.contains("auth fail") || low.contains("auth cancel") || low.contains("userauth")) {
            return "Ошибка авторизации SSH: неверный пароль или ключ (проверьте пользователя, пароль/ключ и парольную фразу)";
        }
        if (low.contains("connection refused") || low.contains("connection is closed by foreign host")) {
            return "SSH-соединение отклонено: SSH-сервер не запущен или неверный порт";
        }
        if (low.contains("unknownhost") || low.contains("name or service not known") || low.contains("no route to host")) {
            return "Хост не найден: проверьте адрес SSH-сервера и сеть";
        }
        if (low.contains("timeout") || low.contains("timed out")) {
            return "Таймаут SSH-подключения: хост недоступен или порт закрыт";
        }
        if (low.contains("invalid privatekey") || low.contains("unsupported key") || low.contains("algorithm negotiation")) {
            return "Не удалось прочитать приватный ключ SSH (поддерживаются ключи OpenSSH/PEM, например id_ed25519 или id_rsa)";
        }
        if (low.contains("network is unreachable") || low.contains("connect failed")) {
            return "Нет сетевого доступа к SSH-серверу";
        }
        return msg.isEmpty() ? "Ошибка SSH-подключения" : msg;
    }

    private static String safe(String s) {
        return s == null ? "" : s;
    }

    private static int intOpt(PluginCall call, String name, int def) {
        try {
            Object v = call.getData().opt(name);
            if (v instanceof Number) return ((Number) v).intValue();
            if (v instanceof String) return Integer.parseInt(((String) v).trim());
        } catch (Exception ignored) { }
        return def;
    }

    private static class ExecResult {
        int code;
        String out;
        String err;
    }
}
