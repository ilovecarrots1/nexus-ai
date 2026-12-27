package ru.nexus.ai;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONObject;

/**
 * Обработчик действий из системных уведомлений Astral:
 *  - «Открыть» / тап по уведомлению — открывает приложение на нужном чате;
 *  - «Остановить» автономную работу — шлёт POST /api/autowork/stop на сервер;
 *  - остановка фонового моста из постоянного уведомления.
 */
public class NotifyActionReceiver extends BroadcastReceiver {

    public static final String ACTION_OPEN = "ru.nexus.ai.action.OPEN";
    public static final String ACTION_STOP_AUTOWORK = "ru.nexus.ai.action.STOP_AUTOWORK";
    public static final String ACTION_STOP_CHAT = "ru.nexus.ai.action.STOP_CHAT";
    public static final String ACTION_STOP_SERVICE = "ru.nexus.ai.action.STOP_SERVICE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        final String action = intent.getAction();
        final String conversationId = intent.getStringExtra("conversationId");
        final int notificationId = intent.getIntExtra("notificationId", 0);

        if (ACTION_OPEN.equals(action)) {
            if (conversationId != null && !conversationId.isEmpty()) {
                AstralBridgeService.setPendingConversation(context, conversationId);
            }
            Intent open = new Intent(context, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            if (conversationId != null && !conversationId.isEmpty()) open.putExtra("conversationId", conversationId);
            try { context.startActivity(open); } catch (Exception ignored) {}
            if (notificationId != 0) {
                try { NotificationManagerCompat.from(context).cancel(notificationId); } catch (Exception ignored) {}
            }
            return;
        }

        if (ACTION_STOP_SERVICE.equals(action)) {
            try {
                context.stopService(new Intent(context, AstralBridgeService.class));
            } catch (Exception ignored) {}
            if (notificationId != 0) {
                try { NotificationManagerCompat.from(context).cancel(notificationId); } catch (Exception ignored) {}
            }
            return;
        }

        if (ACTION_STOP_AUTOWORK.equals(action) || ACTION_STOP_CHAT.equals(action)) {
            final PendingResult pending = goAsync();
            new Thread(() -> {
                try {
                    if (ACTION_STOP_AUTOWORK.equals(action)) {
                        AstralBridgeService.postJson(context, "/api/autowork/stop", "{}");
                    } else if (conversationId != null && !conversationId.isEmpty()) {
                        JSONObject b = new JSONObject();
                        b.put("conversationId", conversationId);
                        AstralBridgeService.postJson(context, "/api/chat/stop", b.toString());
                    }
                } catch (Exception ignored) {
                } finally {
                    if (notificationId != 0) {
                        try { NotificationManagerCompat.from(context).cancel(notificationId); } catch (Exception ignored) {}
                    }
                    try { pending.finish(); } catch (Exception ignored) {}
                }
            }, "AstralNotifyAction").start();
        }
    }
}
