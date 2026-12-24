package ru.nexus.ai;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import androidx.core.view.WindowCompat;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SshTunnelPlugin.class);
        super.onCreate(savedInstanceState);
        // Edge-to-edge: контент рисуется под статус-баром и навбаром,
        // вместо чёрной полосы сверху — прозрачные системные панели.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(android.graphics.Color.TRANSPARENT);
        getWindow().setNavigationBarColor(android.graphics.Color.TRANSPARENT);
    }
}
