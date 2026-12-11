package it.dexsite.plugins;

import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

/**
 * Salva un file (il PDF del preventivo) nella cartella temporanea dell'app e ne restituisce l'indirizzo file://,
 * da passare alla condivisione o all'app che apre i PDF (apps/web/src/lib/native-files.ts). Il telefono svuota la
 * cartella da solo quando serve spazio.
 */
@CapacitorPlugin(name = "CacheFiles")
public class CacheFilesPlugin extends Plugin {

    @PluginMethod
    public void write(PluginCall call) {
        String name = call.getString("name");
        String data = call.getString("data");
        if (name == null || data == null || name.contains("/") || name.contains("\\") || name.startsWith(".")) {
            call.reject("nome o contenuto non valido");
            return;
        }
        try {
            File dir = new File(getContext().getCacheDir(), "condivisi");
            if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("cartella non creata");
            File file = new File(dir, name);
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(Base64.decode(data, Base64.DEFAULT));
            }
            JSObject ret = new JSObject();
            ret.put("uri", Uri.fromFile(file).toString());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("impossibile salvare il file", e);
        }
    }
}
