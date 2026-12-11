package it.dexsite.plugins;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Build;
import android.util.Base64;
import android.webkit.WebView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;

/**
 * Pareri: quando l'artigiano fa uno screenshot con i tasti del telefono, l'app manda al sito l'evento "screenshot"
 * con l'immagine della propria schermata (JPEG in base64), presa da lei: niente permesso sulla galleria.
 * Il sito mostra "Vuoi segnalare un problema?" (modulo pareri, apps/web/src/modules/pareri/native.ts).
 * Funziona da Android 14 (API 34, Activity.ScreenCaptureCallback); prima non c'e' modo di saperlo e non fa niente.
 */
@CapacitorPlugin(name = "ScreenshotReport")
public class ScreenshotReportPlugin extends Plugin {

    private static final int MAX_SIDE = 1600;
    private Activity.ScreenCaptureCallback callback;

    @Override
    protected void handleOnStart() {
        if (Build.VERSION.SDK_INT < 34 || callback != null) return;
        callback = this::onScreenshot;
        getActivity().registerScreenCaptureCallback(getActivity().getMainExecutor(), callback);
    }

    @Override
    protected void handleOnStop() {
        if (Build.VERSION.SDK_INT < 34 || callback == null) return;
        getActivity().unregisterScreenCaptureCallback(callback);
        callback = null;
    }

    private void onScreenshot() {
        WebView view = getBridge().getWebView();
        view.post(() -> {
            JSObject data = new JSObject();
            try {
                data.put("image", snapshot(view));
            } catch (Exception | OutOfMemoryError e) {
                // Senza immagine il sito propone lo stesso la segnalazione.
            }
            notifyListeners("screenshot", data);
        });
    }

    private static String snapshot(WebView view) {
        int w = view.getWidth();
        int h = view.getHeight();
        if (w <= 0 || h <= 0) throw new IllegalStateException("vista vuota");
        Bitmap full = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        view.draw(new Canvas(full));
        float k = Math.min(1f, (float) MAX_SIDE / Math.max(w, h));
        Bitmap out = k < 1f ? Bitmap.createScaledBitmap(full, Math.round(w * k), Math.round(h * k), true) : full;
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        out.compress(Bitmap.CompressFormat.JPEG, 80, bytes);
        if (out != full) out.recycle();
        full.recycle();
        return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
    }
}
