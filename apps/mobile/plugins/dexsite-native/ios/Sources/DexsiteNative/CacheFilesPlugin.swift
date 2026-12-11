import Capacitor
import Foundation

/// Salva un file (il PDF del preventivo) nella cartella temporanea dell'app e ne restituisce l'indirizzo file://,
/// da passare alla condivisione o all'app che apre i PDF (apps/web/src/lib/native-files.ts).
@objc(CacheFilesPlugin)
public class CacheFilesPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CacheFilesPlugin"
    public let jsName = "CacheFiles"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise)
    ]

    @objc func write(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), let base64 = call.getString("data"),
              !name.contains("/"), !name.hasPrefix("."),
              let data = Data(base64Encoded: base64) else {
            call.reject("nome o contenuto non valido")
            return
        }
        do {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent("condivisi", isDirectory: true)
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let file = dir.appendingPathComponent(name)
            try data.write(to: file, options: .atomic)
            call.resolve(["uri": file.absoluteString])
        } catch {
            call.reject("impossibile salvare il file", nil, error)
        }
    }
}
