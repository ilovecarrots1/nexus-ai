package ru.nexus.ai;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONObject;

/**
 * Нативный мост для Astral: уведомления, фоновый сервис (уведомления + управление
 * устройством через root/shell), проверка root и запуск тестовых команд.
 */
@CapacitorPlugin(
        name = "AstralNative",
        permissions = {
                @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" })
        }
)
public class AstralNativePlugin extends Plugin {

    @PluginMethod
    public void configure(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences.Editor ed = AstralBridgeService.getPrefs(ctx).edit();
        Boolean appVisible = call.getBoolean("appVisible");
        if (appVisible != null) {
            AstralBridgeService.setAppForeground(ctx, appVisible);
        }
        if (call.getData().has("visibleConversation")) {
            String conv = call.getString("visibleConversation", "");
            AstralBridgeService.setVisibleConversation(ctx, conv == null ? "" : conv);
        }
        Boolean notifyWhenOpen = call.getBoolean("notifyWhenOpen");
        if (notifyWhenOpen != null) ed.putBoolean(AstralBridgeService.K_NOTIFY_OPEN, notifyWhenOpen);
        Boolean hideText = call.getBoolean("hideText");
        if (hideText != null) ed.putBoolean(AstralBridgeService.K_HIDE_TEXT, hideText);
        String sound = call.getString("sound");
        if (sound != null && (sound.equals("chime") || sound.equals("system") || sound.equals("none"))) {
            ed.putString(AstralBridgeService.K_SOUND, sound);
        }
        Boolean notificationsEnabled = call.getBoolean("notificationsEnabled");
        if (notificationsEnabled != null) ed.putBoolean(AstralBridgeService.K_NOTIFY_ENABLED, notificationsEnabled);
        Boolean deviceControlEnabled = call.getBoolean("deviceControlEnabled");
        if (deviceControlEnabled != null) ed.putBoolean(AstralBridgeService.K_DEVICE_CONTROL, deviceControlEnabled);
        ed.apply();
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void startBridge(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences.Editor ed = AstralBridgeService.getPrefs(ctx).edit();
        String url = call.getString("url", "");
        if (url == null) url = "";
        url = url.trim();
        while (url.endsWith("/")) url = url.substring(0, url.length() - 1);
        if (url.isEmpty()) {
            call.reject("Не указан адрес сервера Astral");
            return;
        }
        ed.putString(AstralBridgeService.K_URL, url);
        String token = call.getString("token");
        if (token != null) ed.putString(AstralBridgeService.K_TOKEN, token);
        if (call.getData().has("notificationsEnabled")) {
            Boolean n = call.getBoolean("notificationsEnabled");
            if (n != null) ed.putBoolean(AstralBridgeService.K_NOTIFY_ENABLED, n);
        }
        if (call.getData().has("deviceControlEnabled")) {
            Boolean d = call.getBoolean("deviceControlEnabled");
            if (d != null) ed.putBoolean(AstralBridgeService.K_DEVICE_CONTROL, d);
        }
        if (call.getData().has("sound")) {
            String sound = call.getString("sound");
            if (sound != null && (sound.equals("chime") || sound.equals("system") || sound.equals("none"))) {
                ed.putString(AstralBridgeService.K_SOUND, sound);
            }
        }
        Boolean hideText = call.getBoolean("hideText");
        if (hideText != null) ed.putBoolean(AstralBridgeService.K_HIDE_TEXT, hideText);
        Boolean notifyWhenOpen = call.getBoolean("notifyWhenOpen");
        if (notifyWhenOpen != null) ed.putBoolean(AstralBridgeService.K_NOTIFY_OPEN, notifyWhenOpen);
        ed.apply();
        try {
            Intent i = new Intent(ctx, AstralBridgeService.class);
            i.setAction(AstralBridgeService.ACTION_START);
            ContextCompat.startForegroundService(ctx, i);
        } catch (Exception e) {
            call.reject("Не удалось запустить фоновый мост: " + (e.getMessage() == null ? e.toString() : e.getMessage()));
            return;
        }
        JSObject res = new JSObject();
        res.put("running", true);
        res.put("deviceId", AstralBridgeService.getOrCreateDeviceId(ctx));
        call.resolve(res);
    }

    @PluginMethod
    public void stopBridge(PluginCall call) {
        Context ctx = getContext();
        try {
            ctx.stopService(new Intent(ctx, AstralBridgeService.class));
        } catch (Exception ignored) {}
        JSObject res = new JSObject();
        res.put("running", false);
        call.resolve(res);
    }

    @PluginMethod
    public void bridgeStatus(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences p = AstralBridgeService.getPrefs(ctx);
        JSObject res = new JSObject();
        res.put("running", AstralBridgeService.isRunning());
        res.put("deviceId", AstralBridgeService.getOrCreateDeviceId(ctx));
        res.put("url", p.getString(AstralBridgeService.K_URL, ""));
        res.put("hasToken", !p.getString(AstralBridgeService.K_TOKEN, "").isEmpty());
        res.put("root", p.getBoolean(AstralBridgeService.K_ROOT, false));
        res.put("notificationPermission", hasNotificationPermission(ctx));
        res.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(res);
    }

    @PluginMethod
    public void getDeviceId(PluginCall call) {
        JSObject res = new JSObject();
        res.put("deviceId", AstralBridgeService.getOrCreateDeviceId(getContext()));
        call.resolve(res);
    }

    @PluginMethod
    public void notificationPermissionState(PluginCall call) {
        Context ctx = getContext();
        boolean granted = hasNotificationPermission(ctx);
        JSObject res = new JSObject();
        res.put("granted", granted);
        res.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(res);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT < 33 || hasNotificationPermission(ctx)) {
            JSObject res = new JSObject();
            res.put("granted", true);
            call.resolve(res);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermissionCallback");
    }

    @PermissionCallback
    private void notificationsPermissionCallback(PluginCall call) {
        PermissionState st = null;
        try { st = getPermissionState("notifications"); } catch (Exception ignored) {}
        JSObject res = new JSObject();
        res.put("granted", st == PermissionState.GRANTED || hasNotificationPermission(getContext()));
        call.resolve(res);
    }

    @PluginMethod
    public void notify(PluginCall call) {
        Context ctx = getContext();
        String title = call.getString("title", "Astral");
        String body = call.getString("body", "");
        String type = call.getString("type", "answer");
        String sound = "chime";
        JSONObject data = call.getData();
        Object rawSound = data.has("sound") ? data.opt("sound") : null;
        if (rawSound instanceof Boolean) {
            sound = ((Boolean) rawSound) ? "chime" : "none";
        } else if (rawSound != null) {
            String s = String.valueOf(rawSound);
            if (s.equals("chime") || s.equals("system") || s.equals("none")) sound = s;
        }
        Boolean hideTextB = call.getBoolean("hideText");
        boolean hideText = hideTextB != null && hideTextB;
        String conversationId = call.getString("conversationId", "");
        AstralBridgeService.showNotificationDirect(ctx, title, body, type, sound, hideText, conversationId);
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getPendingConversation(PluginCall call) {
        String id = AstralBridgeService.takePendingConversation(getContext());
        JSObject res = new JSObject();
        res.put("conversationId", id == null ? "" : id);
        call.resolve(res);
    }


    @PluginMethod
    public void haptic(PluginCall call) {
        String type = call.getString("type", "light");
        try {
            Context ctx = getContext();
            Vibrator v = null;
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) v = vm.getDefaultVibrator();
            } else {
                v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (v != null && v.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= 26) {
                    int ms = "heavy".equals(type) ? 28 : "medium".equals(type) ? 16 : "success".equals(type) ? 18 : "error".equals(type) ? 35 : 9;
                    int amp = "heavy".equals(type) ? 210 : "medium".equals(type) ? 140 : "success".equals(type) ? 160 : "error".equals(type) ? 230 : 85;
                    v.vibrate(VibrationEffect.createOneShot(ms, amp));
                } else {
                    v.vibrate(12);
                }
            }
        } catch (Exception ignored) {}
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void checkRoot(final PluginCall call) {
        getBridge().execute(() -> {
            RootRunner.Result r = RootRunner.run("id", true, 6);
            boolean ok = r.exitCode == 0 && r.stdout != null && r.stdout.contains("uid=0");
            AstralBridgeService.setRootCache(ok);
            try {
                AstralBridgeService.getPrefs(getContext()).edit().putBoolean(AstralBridgeService.K_ROOT, ok).apply();
            } catch (Exception ignored) {}
            JSObject res = new JSObject();
            res.put("root", ok);
            res.put("exitCode", r.exitCode);
            res.put("output", ((r.stdout == null ? "" : r.stdout) + (r.stderr == null ? "" : r.stderr)).trim());
            if (r.error != null) res.put("error", r.error);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void runCommand(final PluginCall call) {
        final String command = call.getString("command", "");
        Boolean rootB = call.getBoolean("root");
        final boolean root = rootB == null || rootB;
        Integer timeoutI = call.getInt("timeoutSec", 30);
        final int timeoutSec = timeoutI == null ? 30 : Math.max(1, Math.min(300, timeoutI));
        if (command == null || command.trim().isEmpty()) {
            call.reject("Пустая команда");
            return;
        }
        getBridge().execute(() -> {
            RootRunner.Result r = RootRunner.run(command, root, timeoutSec);
            JSObject res = resultToJs(r);
            call.resolve(res);
        });
    }

    private static JSObject resultToJs(RootRunner.Result r) {
        JSObject res = new JSObject();
        res.put("exitCode", r.exitCode);
        res.put("stdout", r.stdout == null ? "" : r.stdout);
        res.put("stderr", r.stderr == null ? "" : r.stderr);
        if (r.error != null) res.put("error", r.error);
        res.put("timedOut", r.timedOut);
        res.put("durationMs", r.durationMs);
        return res;
    }

    private static boolean hasNotificationPermission(Context ctx) {
        if (Build.VERSION.SDK_INT < 33) return true;
        try {
            return ContextCompat.checkSelfPermission(ctx, "android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
        } catch (Exception e) {
            return false;
        }
    }
}
