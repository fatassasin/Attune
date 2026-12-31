import AVFoundation

/// Microphone in, piano tones out. All methods are called on the main thread.
final class Sound {
    /// 16-bit mono samples as base64, and their sample rate.
    var onSound: ((String, Int) -> Void)?
    /// "on", "off" or "denied".
    var onState: ((String) -> Void)?

    private var engine = AVAudioEngine()
    private var voices: [AVAudioPlayerNode] = []
    private var turn = 0
    private var tones: [Int: AVAudioPCMBuffer] = [:]
    private let toneFormat = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)!
    private var wanted = false
    private var allowed: Bool?
    private var tapped = false

    init() {
        let center = NotificationCenter.default
        center.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { [weak self] note in
            guard let self, note.object as? AVAudioEngine === self.engine else { return }
            self.resume()
        }
        center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in self?.resume() }
        center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            let kind = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap { AVAudioSession.InterruptionType(rawValue: $0) }
            if kind == .ended { self?.resume() } else { self?.onState?("off") }
        }
    }

    func listen(_ on: Bool) {
        wanted = on
        guard on else {
            rest()
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
            return
        }
        AVAudioSession.sharedInstance().requestRecordPermission { granted in
            DispatchQueue.main.async {
                self.allowed = granted
                self.resume()
            }
        }
    }

    func rest() {
        if tapped { engine.inputNode.removeTap(onBus: 0) }
        tapped = false
        engine.stop()
    }

    /// Starts from a clean engine, because the input format changes when headphones or a microphone are plugged in.
    func resume() {
        guard wanted, let allowed else { return }
        rest()
        let session = AVAudioSession.sharedInstance()
        do {
            if allowed {
                try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .allowBluetoothA2DP, .mixWithOthers])
            } else {
                try session.setCategory(.playback, options: .mixWithOthers)
            }
            try? session.setPreferredSampleRate(48000)
            try? session.setPreferredIOBufferDuration(0.01)
            try session.setActive(true)
            engine = AVAudioEngine()
            voices = (0..<10).map { _ in AVAudioPlayerNode() }
            voices.forEach {
                engine.attach($0)
                engine.connect($0, to: engine.mainMixerNode, format: toneFormat)
            }
            if allowed { try tap() }
            engine.prepare()
            try engine.start()
            voices.forEach { $0.play() }
            onState?(allowed ? "on" : "denied")
        } catch {
            onState?(allowed ? "off" : "denied")
        }
    }

    private struct NoInput: Error {}

    private func tap() throws {
        let input = engine.inputNode, format = input.outputFormat(forBus: 0), rate = Int(format.sampleRate)
        guard rate > 0, format.channelCount > 0 else { throw NoInput() }
        tapped = true
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let samples = buffer.floatChannelData?[0] else { return }
            var pcm = [Int16](repeating: 0, count: Int(buffer.frameLength))
            for i in pcm.indices { pcm[i] = samples[i].isFinite ? Int16(max(-1, min(1, samples[i])) * 32767) : 0 }
            let text = pcm.withUnsafeBytes { Data($0).base64EncodedString() }
            DispatchQueue.main.async { self?.onSound?(text, rate) }
        }
    }

    func play(_ pitch: Int, level: Float) {
        guard engine.isRunning, !voices.isEmpty, (21...108).contains(pitch) else { return }
        let voice = voices[turn % voices.count], tone = tones[pitch] ?? make(pitch)
        turn += 1
        tones[pitch] = tone
        voice.volume = level
        voice.scheduleBuffer(tone, at: nil, options: .interrupts)
        if !voice.isPlaying { voice.play() }
    }

    /// A plain piano-like tone: overtones that fade faster the higher they are.
    private func make(_ pitch: Int) -> AVAudioPCMBuffer {
        let rate = toneFormat.sampleRate, count = Int(rate * 1.6)
        let buffer = AVAudioPCMBuffer(pcmFormat: toneFormat, frameCapacity: AVAudioFrameCount(count))!
        buffer.frameLength = AVAudioFrameCount(count)
        let out = buffer.floatChannelData![0], base = 440 * pow(2, Double(pitch - 69) / 12)
        for i in 0..<count { out[i] = 0 }
        for h in 1...7 {
            let f = base * Double(h) * (1 + 0.0002 * Double(h * h))
            guard f < rate * 0.45 else { break }
            let step = 2 * Double.pi * f / rate, loud = 0.5 / pow(Double(h), 1.3), fade = (1.6 + 0.9 * Double(h)) / rate
            for i in 0..<count { out[i] += Float(loud * sin(step * Double(i)) * exp(-fade * Double(i))) }
        }
        for i in 0..<count {
            let edge = min(1, Double(i) / (rate * 0.003), Double(count - i) / (rate * 0.05))
            out[i] *= Float(edge)
        }
        return buffer
    }
}
