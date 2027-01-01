import Foundation

/// Keeps what the microphone heard and what the screen showed, so a wrong or missed key can be looked at later.
/// A take is `<time>.pcm` (16-bit mono) and `<time>.jsonl` (events, each with its position in the sound).
/// All methods are called on the main thread.
final class Takes {
    static let keep = 10
    static let longest = 20 * 60

    private let queue = DispatchQueue(label: "takes")
    private var sound: FileHandle?
    private var events: FileHandle?
    private var head = ""
    private var rate = 0
    private var count = 0

    private var folder: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("takes", isDirectory: true)
    }

    func start(_ line: String) {
        stop()
        head = line
        let files = FileManager.default
        var place = folder
        try? files.createDirectory(at: place, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? place.setResourceValues(values)
        let old = ((try? files.contentsOfDirectory(atPath: place.path)) ?? []).sorted()
        let names = Array(Set(old.map { ($0 as NSString).deletingPathExtension })).sorted()
        for name in names.dropLast(Takes.keep - 1) {
            for file in old where (file as NSString).deletingPathExtension == name { try? files.removeItem(at: place.appendingPathComponent(file)) }
        }
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.dateFormat = "yyyyMMdd-HHmmss-SSS"
        let base = place.appendingPathComponent(clock.string(from: Date()))
        sound = create(base.appendingPathExtension("pcm"))
        events = create(base.appendingPathExtension("jsonl"))
        let info = Bundle.main.infoDictionary ?? [:]
        log("{\"n\":0,\"app\":\"\(info["CFBundleShortVersionString"] ?? "") (\(info["CFBundleVersion"] ?? ""))\"}")
        log(line)
    }

    private func create(_ url: URL) -> FileHandle? {
        FileManager.default.createFile(atPath: url.path, contents: nil)
        return try? FileHandle(forWritingTo: url)
    }

    func stop() {
        let open = [sound, events]
        queue.async { open.forEach { try? $0?.close() } }
        sound = nil
        events = nil
        rate = 0
        count = 0
    }

    /// Returns where in the take this block begins.
    func add(_ pcm: Data, rate now: Int) -> Int {
        guard sound != nil else { return 0 }
        if rate != 0, rate != now { start(head) }
        if rate == 0 {
            rate = now
            log("{\"n\":0,\"rate\":\(now)}")
        }
        let at = count
        count += pcm.count / 2
        if at < Takes.longest * now {
            let file = sound
            queue.async { try? file?.write(contentsOf: pcm) }
        }
        return at
    }

    func log(_ line: String) {
        guard let file = events else { return }
        queue.async { try? file.write(contentsOf: Data((line + "\n").utf8)) }
    }
}
