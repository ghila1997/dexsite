import Capacitor
import UIKit
import WebKit

/// Pareri: quando l'artigiano fa uno screenshot con i tasti, l'app manda al sito l'evento "screenshot" con l'immagine
/// della propria schermata (JPEG in base64), presa da lei: niente permesso sulla galleria. Il sito mostra
/// "Vuoi segnalare un problema?" (apps/web/src/modules/pareri/native.ts).
///
/// E' un pacchetto locale (apps/mobile/plugins/screenshot-report): `cap sync` lo aggiunge da solo al progetto iOS.
@objc(ScreenshotReportPlugin)
public class ScreenshotReportPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ScreenshotReportPlugin"
    public let jsName = "ScreenshotReport"
    public let pluginMethods: [CAPPluginMethod] = []

    override public func load() {
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(screenshotTaken),
            name: UIApplication.userDidTakeScreenshotNotification,
            object: nil
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc private func screenshotTaken() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let webView = self.bridge?.webView else { return }
            let config = WKSnapshotConfiguration()
            // Lato corto al massimo 800 punti: su iPhone diventa circa 1600 pixel sul lato lungo, come le foto.
            config.snapshotWidth = NSNumber(value: Double(min(webView.bounds.width, 800)))
            webView.takeSnapshot(with: config) { image, _ in
                // Senza immagine il sito propone lo stesso la segnalazione.
                guard let data = image?.jpegData(compressionQuality: 0.8) else {
                    self.notifyListeners("screenshot", data: [:])
                    return
                }
                self.notifyListeners("screenshot", data: ["image": data.base64EncodedString()])
            }
        }
    }
}
