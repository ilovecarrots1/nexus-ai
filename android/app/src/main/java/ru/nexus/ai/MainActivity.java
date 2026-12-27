package ru.nexus.ai;

import android.content.Intent;
import android.os.Bundle;
import android.view.ViewGroup;
import com.getcapacitor.BridgeActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.WindowCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SshTunnelPlugin.class);
        registerPlugin(SafeAreaPlugin.class);
        registerPlugin(AstralNativePlugin.class);
        super.onCreate(savedInstanceState);
        // Edge-to-edge: контент рисуется под статус-баром и навбаром,
        // вместо чёрной полосы сверху — прозрачные системные панели.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(android.graphics.Color.TRANSPARENT);
        getWindow().setNavigationBarColor(android.graphics.Color.TRANSPARENT);
        // env(safe-area-inset-*) в WebView при edge-to-edge часто отдаёт 0,
        // поэтому замеряем реальные отступы нативно и пробрасываем в CSS:
        // documentElement.style.--sat (top) и --sab (bottom).
        ViewGroup content = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            float density = getResources().getDisplayMetrics().density;
            String cssTop = String.valueOf(bars.top / density);
            String cssBottom = String.valueOf(bars.bottom / density);
            if (bridge != null && bridge.getWebView() != null) {
                bridge.getWebView().evaluateJavascript(
                    "document.documentElement.style.setProperty('--sat','" + cssTop + "px');" +
                    "document.documentElement.style.setProperty('--sab','" + cssBottom + "px');", null);
            }
            return windowInsets;
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        AstralBridgeService.setAppForeground(this, true);
        handleBridgeIntent(getIntent());
    }

    @Override
    public void onPause() {
        AstralBridgeService.setAppForeground(this, false);
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleBridgeIntent(intent);
    }

    private void handleBridgeIntent(Intent intent) {
        if (intent == null) return;
        try {
            String conv = intent.getStringExtra("conversationId");
            if (conv != null && !conv.trim().isEmpty()) {
                AstralBridgeService.setPendingConversation(this, conv.trim());
                intent.removeExtra("conversationId");
            }
        } catch (Exception ignored) {}
    }
}
