package ru.nexus.ai;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Реальные системные отступы (статус-бар, навбар, вырез экрана) для WebView.
 *
 * env(safe-area-inset-*) в WebView при edge-to-edge почти всегда отдаёт 0,
 * а инъекция скрипта из MainActivity срабатывает раньше загрузки страницы.
 * Этот плагин вызывается из JS уже после загрузки — страница спрашивает
 * отступы сама и ставит CSS-переменные --sat/--sab/--sal/--sar.
 */
@CapacitorPlugin(name = "SafeArea")
public class SafeAreaPlugin extends Plugin {

    @PluginMethod
    public void get(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(getBridge().getWebView());
            if (insets != null) {
                Insets bars = insets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                float density = getContext().getResources().getDisplayMetrics().density;
                ret.put("top", bars.top / density);
                ret.put("bottom", bars.bottom / density);
                ret.put("left", bars.left / density);
                ret.put("right", bars.right / density);
            }
        } catch (Exception e) {
            // отступы недоступны — вернём пустой объект, JS оставит env()-фолбэк
        }
        call.resolve(ret);
    }
}
