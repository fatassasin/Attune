import UIKit
import UniformTypeIdentifiers
import WebKit

/// Shows the interface in `web/` and gives it what a web page cannot do itself:
/// the microphone, piano tones, files, saved data and screen orientation.
final class Shell: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, UIDocumentPickerDelegate {
    let sound = Sound()
    private let takes = Takes()
    private let click = UISelectionFeedbackGenerator()
    private var web: WKWebView!
    private var ready = false
    private var waiting: [(String, Data)] = []
    private var landscape = false { didSet { turn() } }

    private var isPhone: Bool { UIDevice.current.userInterfaceIdiom == .phone }
    private var store: URL {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder.appendingPathComponent("attune.json")
    }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        isPhone ? (landscape ? .landscape : .allButUpsideDown) : .all
    }
    override var prefersHomeIndicatorAutoHidden: Bool { landscape }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { landscape ? .bottom : [] }
    override var prefersStatusBarHidden: Bool { landscape }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.149, green: 0.161, blue: 0.169, alpha: 1)
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "app")
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.navigationDelegate = self
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        sound.onSound = { [weak self] data, rate in
            guard let self else { return }
            let at = self.takes.add(data, rate: rate)
            self.run("fromApp.pcm('\(data.base64EncodedString())',\(rate),\(at))")
        }
        sound.onState = { [weak self] in self?.run("fromApp.mic('\($0)')") }
        load()
    }

    private func load() {
        ready = false
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        if let data = try? Data(contentsOf: store), (try? JSONSerialization.jsonObject(with: data)) != nil, let json = String(data: data, encoding: .utf8) {
            scripts.addUserScript(WKUserScript(source: "window.__store=\(json)", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        } else {
            scripts.addUserScript(WKUserScript(source: "window.__store={}", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        guard let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else { return }
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    /// iOS may end the page's process when memory is short; start it again rather than leave a blank screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        sound.listen(false)
        takes.stop()
        load()
    }

    private func run(_ script: String) { web.evaluateJavaScript(script, completionHandler: nil) }

    // MARK: requests from the page

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let what = body["do"] as? String else { return }
        switch what {
        case "ready":
            ready = true
            waiting.forEach { send($0.0, $0.1) }
            waiting = []
            #if DEBUG
            if let demo = ProcessInfo.processInfo.environment["DEMO"] {
                web.evaluateJavaScript(demo + ";1") { _, error in
                    let text = (error.map { "\($0)" } ?? "ok") + "; " + self.sound.check()
                    try? text.write(toFile: NSTemporaryDirectory() + "shown", atomically: true, encoding: .utf8)
                }
            }
            #endif
        case "mic": sound.listen(body["on"] as? Bool ?? false)
        case "tone": if let pitch = body["p"] as? Int { sound.play(pitch, level: Float(body["v"] as? Double ?? 0.6), held: body["d"] as? Double ?? 1.4, voice: body["s"] as? String ?? "grand") }
        case "out": sound.perform(body["on"] as? Bool ?? false)
        case "take": if body["on"] as? Bool ?? false { takes.start(body["line"] as? String ?? "{}") } else { takes.stop() }
        case "log": if let line = body["line"] as? String { takes.log(line) }
        case "tick": click.selectionChanged()
        case "save": if let text = body["data"] as? String { try? Data(text.utf8).write(to: store, options: .atomic) }
        case "orient": landscape = body["land"] as? Bool ?? false
        case "awake": UIApplication.shared.isIdleTimerDisabled = body["on"] as? Bool ?? false
        case "settings": if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        case "pick": pick()
        default: break
        }
    }

    private func turn() {
        setNeedsUpdateOfHomeIndicatorAutoHidden()
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
        setNeedsStatusBarAppearanceUpdate()
        setNeedsUpdateOfSupportedInterfaceOrientations()
        guard isPhone, let scene = view.window?.windowScene else { return }
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: landscape ? .landscape : .portrait)) { _ in }
    }

    // MARK: MIDI files

    private func pick() {
        let types = [UTType.midi] + ["mid", "midi", "kar"].compactMap { UTType(filenameExtension: $0) }
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: types, asCopy: true)
        picker.delegate = self
        present(picker, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { urls.forEach(open) }

    func open(_ url: URL) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let data = try? Data(contentsOf: url) else { return run("fromApp.say('这个文件打不开')") }
        if ready { send(url.lastPathComponent, data) } else { waiting.append((url.lastPathComponent, data)) }
    }

    private func send(_ name: String, _ data: Data) {
        guard let quoted = try? JSONSerialization.data(withJSONObject: [name, data.base64EncodedString()]), let list = String(data: quoted, encoding: .utf8) else { return }
        run("fromApp.midi(...\(list))")
    }
}
