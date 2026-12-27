package ru.nexus.ai;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.provider.Settings;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Фоновый мост Astral (foreground service):
 *  1) long-poll сервера /api/device/poll и выполнение команд устройства (root/shell);
 *  2) опрос /api/notifications и показ системных уведомлений с приятным звуком;
 *  3) постоянное уведомление, чтобы Android не убивал процесс при свёрнутом приложении.
 */
public class AstralBridgeService extends Service {

    public static final String ACTION_START = "ru.nexus.ai.action.START_BRIDGE";
    public static final String ACTION_STOP = "ru.nexus.ai.action.STOP_BRIDGE";

    private static final String PREFS = "astral_bridge_prefs";
    public static final String K_URL = "url";
    public static final String K_TOKEN = "token";
    public static final String K_DEVICE_ID = "deviceId";
    public static final String K_DEVICE_CONTROL = "deviceControl";
    public static final String K_NOTIFY_ENABLED = "notificationsEnabled";
    public static final String K_SOUND = "sound";
    public static final String K_HIDE_TEXT = "hideText";
    public static final String K_NOTIFY_OPEN = "notifyWhenOpen";
    public static final String K_APP_VISIBLE = "appVisible";
    public static final String K_VISIBLE_CONV = "visibleConversation";
    public static final String K_NOTIFY_SINCE = "notifySince";
    public static final String K_ROOT = "rootAvailable";
    public static final String K_PENDING_CONV = "pendingConversation";

    private static final String CH_SERVICE = "astral_service";
    private static final String CH_ANSWER_CHIME = "astral_answers_chime";
    private static final String CH_ANSWER_SYSTEM = "astral_answers_system";
    private static final String CH_ANSWER_SILENT = "astral_answers_silent";
    private static final String CH_ERROR = "astral_errors";
    private static final String CH_APPROVAL = "astral_approval";
    private static final String CH_AUTOWORK_CHIME = "astral_autowork_chime";
    private static final String CH_AUTOWORK_SILENT = "astral_autowork_silent";

    private static final int SERVICE_NOTIF_ID = 9901;

    private static volatile boolean running = false;
    private static volatile boolean appForeground = true;
    private static volatile String visibleConversation = "";
    private static volatile boolean rootChecked = false;
    private static volatile boolean rootAvailable = false;

    private volatile boolean stopped = false;
    private Thread commandThread;
    private Thread notifyThread;

    public static SharedPreferences getPrefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean isRunning() {
        return running;
    }

    public static void setRootCache(boolean available) {
        rootChecked = true;
        rootAvailable = available;
    }

    public static void setAppForeground(Context ctx, boolean fg) {
        appForeground = fg;
        try { getPrefs(ctx).edit().putBoolean(K_APP_VISIBLE, fg).apply(); } catch (Exception ignored) {}
    }

    public static void setVisibleConversation(Context ctx, String convId) {
        visibleConversation = convId == null ? "" : convId;
        try { getPrefs(ctx).edit().putString(K_VISIBLE_CONV, visibleConversation).apply(); } catch (Exception ignored) {}
    }

    public static String getOrCreateDeviceId(Context ctx) {
        synchronized (AstralBridgeService.class) {
            SharedPreferences p = getPrefs(ctx);
            String id = p.getString(K_DEVICE_ID, "");
            if (id == null || id.trim().isEmpty()) {
                String rnd = UUID.randomUUID().toString().replace("-", "");
                id = "android-" + rnd.substring(0, 10);
                p.edit().putString(K_DEVICE_ID, id).apply();
            }
            return id;
        }
    }

    public static void setPendingConversation(Context ctx, String convId) {
        if (convId == null) return;
        try { getPrefs(ctx).edit().putString(K_PENDING_CONV, convId).apply(); } catch (Exception ignored) {}
    }

    public static String takePendingConversation(Context ctx) {
        synchronized (AstralBridgeService.class) {
            SharedPreferences p = getPrefs(ctx);
            String id = p.getString(K_PENDING_CONV, "");
            if (id != null && !id.isEmpty()) {
                p.edit().remove(K_PENDING_CONV).apply();
                return id;
            }
            return "";
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        appForeground = getPrefs(this).getBoolean(K_APP_VISIBLE, true);
        visibleConversation = getPrefs(this).getString(K_VISIBLE_CONV, "");
        createChannels(this);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null && intent.getAction() != null ? intent.getAction() : ACTION_START;
        if (ACTION_STOP.equals(action)) {
            stopped = true;
            running = false;
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (NotifyActionReceiver.ACTION_STOP_AUTOWORK.equals(action)) {
            new Thread(() -> {
                try { postJson(this, "/api/autowork/stop", "{}"); } catch (Exception ignored) {}
            }, "AstralStopAutowork").start();
            return START_STICKY;
        }
        running = true;
        stopped = false;
        startInForeground();
        ensureThreads();
        return START_STICKY;
    }

    private void startInForeground() {
        Notification n = buildServiceNotification(this);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(SERVICE_NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else {
                startForeground(SERVICE_NOTIF_ID, n);
            }
        } catch (Exception e) {
            try { startForeground(SERVICE_NOTIF_ID, n); } catch (Exception ignored) {}
        }
    }

    private void stopForegroundCompat() {
        try {
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
        } catch (Exception ignored) {}
        try {
            NotificationManagerCompat.from(this).cancel(SERVICE_NOTIF_ID);
        } catch (Exception ignored) {}
    }

    private void ensureThreads() {
        if (commandThread == null || !commandThread.isAlive()) {
            commandThread = new Thread(this::commandLoop, "AstralDeviceBridge");
            commandThread.setDaemon(true);
            commandThread.start();
        }
        if (notifyThread == null || !notifyThread.isAlive()) {
            notifyThread = new Thread(this::notificationLoop, "AstralNotifyBridge");
            notifyThread.setDaemon(true);
            notifyThread.start();
        }
    }

    @Override
    public void onDestroy() {
        stopped = true;
        running = false;
        if (commandThread != null) { try { commandThread.interrupt(); } catch (Exception ignored) {} }
        if (notifyThread != null) { try { notifyThread.interrupt(); } catch (Exception ignored) {} }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /* ---------- Каналы уведомлений ---------- */

    private static void createChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            Uri chime = Uri.parse("android.resource://" + ctx.getPackageName() + "/" + R.raw.astral_chime);
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();

            NotificationChannel svc = new NotificationChannel(CH_SERVICE, "Astral: фоновый мост", NotificationManager.IMPORTANCE_LOW);
            svc.setDescription("Постоянное уведомление фонового моста: ответы ИИ и управление устройством");
            svc.setShowBadge(false);
            svc.setSound(null, null);
            nm.createNotificationChannel(svc);

            makeChannel(nm, CH_ANSWER_CHIME, "Ответы ИИ (фирменный звон)", NotificationManager.IMPORTANCE_HIGH, chime, attrs);
            makeChannel(nm, CH_ANSWER_SYSTEM, "Ответы ИИ (системный звук)", NotificationManager.IMPORTANCE_HIGH, null, attrs);
            makeSilentChannel(nm, CH_ANSWER_SILENT, "Ответы ИИ (без звука)", NotificationManager.IMPORTANCE_HIGH);
            makeChannel(nm, CH_ERROR, "Ошибки ИИ", NotificationManager.IMPORTANCE_HIGH, null, attrs);
            makeChannel(nm, CH_APPROVAL, "Подтверждение инструментов", NotificationManager.IMPORTANCE_HIGH, chime, attrs);
            makeChannel(nm, CH_AUTOWORK_CHIME, "Автономная работа", NotificationManager.IMPORTANCE_DEFAULT, chime, attrs);
            makeSilentChannel(nm, CH_AUTOWORK_SILENT, "Автономная работа (тихо)", NotificationManager.IMPORTANCE_DEFAULT);
        } catch (Exception ignored) {}
    }

    private static void makeChannel(NotificationManager nm, String id, String name, int importance, Uri sound, AudioAttributes attrs) {
        NotificationChannel ch = new NotificationChannel(id, name, importance);
        if (sound != null) {
            ch.setSound(sound, attrs);
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 120, 80, 120});
        }
        ch.setShowBadge(true);
        nm.createNotificationChannel(ch);
    }

    private static void makeSilentChannel(NotificationManager nm, String id, String name, int importance) {
        NotificationChannel ch = new NotificationChannel(id, name, importance);
        ch.setSound(null, null);
        ch.enableVibration(false);
        ch.setShowBadge(true);
        nm.createNotificationChannel(ch);
    }

    /** Короткий звук без системного уведомления (ответ в уже открытом чате при notifyWhenOpen). */
    private static void playChimeOnly(Context ctx, String soundSetting) {
        String s = soundSetting == null ? "chime" : soundSetting;
        if ("none".equals(s)) return;
        try {
            Uri uri = "system".equals(s)
                    ? Settings.System.DEFAULT_NOTIFICATION_URI
                    : Uri.parse("android.resource://" + ctx.getPackageName() + "/" + R.raw.astral_chime);
            Ringtone r = RingtoneManager.getRingtone(ctx, uri);
            if (r == null) return;
            r.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
            if (Build.VERSION.SDK_INT >= 28) r.setLooping(false);
            r.play();
        } catch (Exception ignored) {}
    }

    public static String pickChannel(String type, String soundSetting, boolean itemSound) {
        String s = soundSetting == null ? "chime" : soundSetting;
        if ("error".equals(type)) return CH_ERROR;
        if ("approval".equals(type)) return CH_APPROVAL;
        if ("autowork".equals(type)) {
            return itemSound && !"none".equals(s) ? CH_AUTOWORK_CHIME : CH_AUTOWORK_SILENT;
        }
        if (!itemSound || "none".equals(s)) return CH_ANSWER_SILENT;
        if ("system".equals(s)) return CH_ANSWER_SYSTEM;
        return CH_ANSWER_CHIME;
    }

    private static String optNullableString(JSONObject o, String key) {
        if (o == null || !o.has(key) || o.isNull(key)) return null;
        String v = o.optString(key, "");
        return v.isEmpty() ? null : v;
    }

    private static PendingIntent openAppIntent(Context ctx, String conversationId, int requestCode) {
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (conversationId != null && !conversationId.isEmpty()) open.putExtra("conversationId", conversationId);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(ctx, requestCode, open, flags);
    }

    private static Notification buildServiceNotification(Context ctx) {
        Intent stopIntent = new Intent(ctx, NotifyActionReceiver.class);
        stopIntent.setAction(NotifyActionReceiver.ACTION_STOP_SERVICE);
        stopIntent.putExtra("notificationId", SERVICE_NOTIF_ID);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) piFlags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent stopPi = PendingIntent.getBroadcast(ctx, SERVICE_NOTIF_ID + 1, stopIntent, piFlags);
        PendingIntent openPi = openAppIntent(ctx, null, SERVICE_NOTIF_ID);
        return new NotificationCompat.Builder(ctx, CH_SERVICE)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Astral")
                .setContentText("Фоновый мост активен: ответы ИИ и управление устройством")
                .setContentIntent(openPi)
                .setOngoing(true)
                .setShowWhen(false)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .addAction(0, "Остановить", stopPi)
                .build();
    }

    /** Показ уведомления из JSON-объекта сервера ({title, body, type, conversationId, seq, ts, sound}). */
    public static void showNotification(Context ctx, JSONObject item, String channel, boolean hideText) {
        try {
            if (Build.VERSION.SDK_INT >= 33
                    && ContextCompat.checkSelfPermission(ctx, "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            String type = item.optString("type", "info");
            String title = item.optString("title", "Astral");
            String body = item.optString("body", "");
            String convId = optNullableString(item, "conversationId");
            long seq = item.optLong("seq", 0);
            long ts = item.optLong("ts", System.currentTimeMillis());
            int nid = 20000 + (int) (Math.abs(seq > 0 ? seq : (title + ts).hashCode()) % 5000);
            int reqCode = 30000 + (int) (Math.abs(seq > 0 ? seq : ts) % 5000);
            String text = hideText ? "Новое уведомление Astral" : body;
            PendingIntent openPi = openAppIntent(ctx, convId, reqCode);

            NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, channel)
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(title)
                    .setContentText(text)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                    .setAutoCancel(true)
                    .setContentIntent(openPi)
                    .setWhen(ts)
                    .setShowWhen(true)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setGroup("astral_group")
                    .setVisibility(hideText ? NotificationCompat.VISIBILITY_SECRET : NotificationCompat.VISIBILITY_PRIVATE);
            if ("error".equals(type)) b.setCategory(NotificationCompat.CATEGORY_ERROR);
            else if ("approval".equals(type)) b.setCategory(NotificationCompat.CATEGORY_REMINDER);
            else if ("autowork".equals(type)) b.setCategory(NotificationCompat.CATEGORY_PROGRESS);

            if ("autowork".equals(type)) {
                Intent stopIntent = new Intent(ctx, NotifyActionReceiver.class);
                stopIntent.setAction(NotifyActionReceiver.ACTION_STOP_AUTOWORK);
                stopIntent.putExtra("notificationId", nid);
                int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= 23) piFlags |= PendingIntent.FLAG_IMMUTABLE;
                PendingIntent stopPi = PendingIntent.getBroadcast(ctx, reqCode + 1, stopIntent, piFlags);
                b.addAction(0, "Остановить", stopPi);
            }

            NotificationManagerCompat.from(ctx).notify(nid, b.build());
        } catch (Exception ignored) {}
    }

    /** Прямой показ уведомления из JS (например, кнопка «Проверить уведомление»). */
    public static void showNotificationDirect(Context ctx, String title, String body, String type, String soundSetting, boolean hideText, String convId) {
        try {
            createChannels(ctx);
            JSONObject item = new JSONObject();
            item.put("title", title == null ? "Astral" : title);
            item.put("body", body == null ? "" : body);
            item.put("type", type == null ? "answer" : type);
            item.put("sound", 1);
            item.put("seq", System.currentTimeMillis() % 100000);
            item.put("ts", System.currentTimeMillis());
            if (convId != null && !convId.isEmpty()) item.put("conversationId", convId);
            String channel = pickChannel(type == null ? "answer" : type, soundSetting, true);
            showNotification(ctx, item, channel, hideText);
        } catch (Exception ignored) {}
    }

    /* ---------- HTTP ---------- */

    static String httpRequest(Context ctx, String method, String path, String body, int connectMs, int readMs) throws IOException {
        SharedPreferences p = getPrefs(ctx);
        String base = p.getString(K_URL, "");
        String token = p.getString(K_TOKEN, "");
        if (base == null || base.trim().isEmpty()) throw new IOException("Сервер не настроен");
        base = base.trim();
        while (base.endsWith("/")) base = base.substring(0, base.length() - 1);
        HttpURLConnection c = null;
        try {
            URL u = new URL(base + path);
            c = (HttpURLConnection) u.openConnection();
            c.setRequestMethod(method);
            c.setConnectTimeout(connectMs);
            c.setReadTimeout(readMs);
            c.setRequestProperty("Accept", "application/json");
            if (token != null && !token.isEmpty()) c.setRequestProperty("X-Access-Token", token);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] out = body.getBytes(StandardCharsets.UTF_8);
                c.setFixedLengthStreamingMode(out.length);
                try (OutputStream os = c.getOutputStream()) {
                    os.write(out);
                }
            }
            int code = c.getResponseCode();
            InputStream is = (code >= 200 && code < 300) ? c.getInputStream() : c.getErrorStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                }
            }
            if (code < 200 || code >= 300) {
                String msg = sb.toString();
                throw new IOException("HTTP " + code + (msg.isEmpty() ? "" : ": " + msg.substring(0, Math.min(200, msg.length()))));
            }
            return sb.toString();
        } catch (IOException e) {
            throw e;
        } catch (Exception e) {
            throw new IOException(e.getMessage() == null ? e.toString() : e.getMessage());
        } finally {
            if (c != null) { try { c.disconnect(); } catch (Exception ignored) {} }
        }
    }

    public static void postJson(Context ctx, String path, String body) throws IOException {
        httpRequest(ctx, "POST", path, body, 8000, 10000);
    }

    /* ---------- Цикл команд устройства ---------- */

    private void commandLoop() {
        while (!stopped) {
            try {
                SharedPreferences p = getPrefs(this);
                String base = p.getString(K_URL, "");
                boolean dc = p.getBoolean(K_DEVICE_CONTROL, true);
                if (base == null || base.isEmpty() || !dc) {
                    try { Thread.sleep(2500); } catch (InterruptedException ie) { break; }
                    continue;
                }
                String deviceId = getOrCreateDeviceId(this);
                if (!rootChecked) {
                    rootAvailable = RootRunner.hasRoot();
                    rootChecked = true;
                    p.edit().putBoolean(K_ROOT, rootAvailable).apply();
                }
                JSONObject info = new JSONObject();
                info.put("deviceId", deviceId);
                info.put("name", (Build.MANUFACTURER + " " + Build.MODEL).trim());
                info.put("manufacturer", Build.MANUFACTURER);
                info.put("model", Build.MODEL);
                info.put("android", Build.VERSION.RELEASE);
                info.put("sdk", Build.VERSION.SDK_INT);
                info.put("root", rootAvailable);
                JSONObject payload = new JSONObject();
                payload.put("deviceId", deviceId);
                payload.put("waitMs", 20000);
                payload.put("info", info);
                payload.put("root", rootAvailable);
                String resp = httpRequest(this, "POST", "/api/device/poll", payload.toString(), 8000, 30000);
                JSONObject o = new JSONObject(resp == null || resp.isEmpty() ? "{}" : resp);
                JSONObject cmd = o.optJSONObject("command");
                if (cmd != null && cmd.has("id")) {
                    String cmdId = cmd.optString("id", "");
                    String command = cmd.optString("command", "");
                    boolean asRoot = cmd.optBoolean("root", true);
                    int timeoutSec = cmd.optInt("timeoutSec", 30);
                    RootRunner.Result r = RootRunner.run(command, asRoot, timeoutSec);
                    JSONObject res = new JSONObject();
                    res.put("deviceId", deviceId);
                    res.put("commandId", cmdId);
                    res.put("exitCode", r.exitCode);
                    res.put("stdout", r.stdout == null ? "" : r.stdout);
                    res.put("stderr", r.stderr == null ? "" : r.stderr);
                    if (r.error != null) res.put("error", r.error);
                    res.put("timedOut", r.timedOut);
                    res.put("durationMs", r.durationMs);
                    try {
                        httpRequest(this, "POST", "/api/device/result", res.toString(), 8000, 15000);
                    } catch (Exception ignored) {}
                }
            } catch (InterruptedException ie) {
                break;
            } catch (Exception e) {
                long pause = 3000;
                String m = e.getMessage();
                if (m != null && (m.contains("HTTP 401") || m.contains("HTTP 403"))) pause = 15000;
                try { Thread.sleep(pause); } catch (InterruptedException ie) { break; }
            }
        }
    }

    /* ---------- Цикл уведомлений ---------- */

    private void notificationLoop() {
        boolean cursorInit = false;
        long cursor = -1;
        while (!stopped) {
            try {
                SharedPreferences p = getPrefs(this);
                String base = p.getString(K_URL, "");
                if (base == null || base.isEmpty()) {
                    try { Thread.sleep(2500); } catch (InterruptedException ie) { break; }
                    continue;
                }
                if (!cursorInit) {
                    String recent = httpRequest(this, "GET", "/api/notifications/recent?limit=1", null, 8000, 12000);
                    JSONObject ro = new JSONObject(recent == null || recent.isEmpty() ? "{}" : recent);
                    cursor = ro.optLong("seq", 0);
                    cursorInit = true;
                    p.edit().putLong(K_NOTIFY_SINCE, cursor).apply();
                } else {
                    cursor = p.getLong(K_NOTIFY_SINCE, cursor); // синхронизация с сервером (сброс/очистка)
                }
                String resp = httpRequest(this, "GET", "/api/notifications?since=" + cursor + "&limit=50", null, 8000, 15000);
                JSONObject o = new JSONObject(resp == null || resp.isEmpty() ? "{}" : resp);
                long serverSeq = o.optLong("seq", cursor);
                if (serverSeq < cursor) {
                    cursor = serverSeq;
                    p.edit().putLong(K_NOTIFY_SINCE, cursor).apply();
                }
                boolean enabled = p.getBoolean(K_NOTIFY_ENABLED, true);
                String sound = p.getString(K_SOUND, "chime");
                boolean hideText = p.getBoolean(K_HIDE_TEXT, false);
                boolean notifyWhenOpen = p.getBoolean(K_NOTIFY_OPEN, false);
                JSONArray items = o.optJSONArray("items");
                if (items != null && items.length() > 0) {
                    for (int i = 0; i < items.length(); i++) {
                        JSONObject item = items.optJSONObject(i);
                        if (item == null) continue;
                        long iseq = item.optLong("seq", 0);
                        if (iseq > cursor) cursor = iseq;
                        if (!enabled) continue;
                        String convId = optNullableString(item, "conversationId");
                        // Подавляем системное уведомление, если пользователь прямо сейчас смотрит этот чат
                        boolean sameConv = appForeground && convId != null && convId.equals(visibleConversation);
                        boolean suppressed = appForeground && !notifyWhenOpen
                                && (convId == null || sameConv);
                        if (suppressed) continue;
                        boolean itemSound = item.optInt("sound", 1) != 0;
                        // Открытый чат при notifyWhenOpen: только звон, без дублирующего уведомления
                        if (sameConv) {
                            if (itemSound) playChimeOnly(this, sound);
                            continue;
                        }
                        String type = item.optString("type", "info");
                        String channel = pickChannel(type, sound, itemSound);
                        showNotification(this, item, channel, hideText);
                    }
                    p.edit().putLong(K_NOTIFY_SINCE, cursor).apply();
                }
                try { Thread.sleep(2500); } catch (InterruptedException ie) { break; }
            } catch (InterruptedException ie) {
                break;
            } catch (Exception e) {
                long pause = 4000;
                String m = e.getMessage();
                if (m != null && (m.contains("HTTP 401") || m.contains("HTTP 403"))) pause = 15000;
                try { Thread.sleep(pause); } catch (InterruptedException ie) { break; }
            }
        }
    }
}
