import AVFoundation

/// Microphone in, piano notes out. All methods are called on the main thread.
final class Sound {
    /// 16-bit mono samples, and their sample rate.
    var onSound: ((Data, Int) -> Void)?
    /// "on", "off", "denied", or "play" while the App plays and does not listen.
    var onState: ((String) -> Void)?

    private var engine = AVAudioEngine()
    private var voices: [(node: AVAudioPlayerNode, free: Date)] = []
    private var notes: [String: AVAudioPCMBuffer] = [:]
    private var performing = false
    private var quiet: Timer?
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)!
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
        performing = false
        quiet?.invalidate()
        guard on else { return close() }
        AVAudioSession.sharedInstance().requestRecordPermission { granted in
            DispatchQueue.main.async {
                self.allowed = granted
                self.resume()
            }
        }
    }

    private func close() {
        rest()
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    /// While the App plays a song it does not listen: with the microphone open for measuring, iOS keeps the speaker soft and thin.
    func perform(_ on: Bool) {
        performing = on
        if on || wanted { resume() } else { close() }
    }

    func rest() {
        if tapped { engine.inputNode.removeTap(onBus: 0) }
        tapped = false
        engine.stop()
    }

    /// Starts from a clean engine, because the input format changes when headphones or a microphone are plugged in.
    func resume() {
        guard performing || wanted && allowed != nil else { return }
        let hear = !performing && allowed == true
        rest()
        let session = AVAudioSession.sharedInstance()
        do {
            if hear {
                try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .allowBluetoothA2DP, .mixWithOthers])
            } else {
                try session.setCategory(.playback, options: .mixWithOthers)
            }
            try? session.setPreferredSampleRate(48000)
            try? session.setPreferredIOBufferDuration(0.01)
            try session.setActive(true)
            engine = AVAudioEngine()
            /* a full chord is louder than one note, so the peaks are held back before they reach the speaker */
            let mixer = AVAudioMixerNode(), limiter = AVAudioUnitEffect(audioComponentDescription: AudioComponentDescription(componentType: kAudioUnitType_Effect, componentSubType: kAudioUnitSubType_PeakLimiter, componentManufacturer: kAudioUnitManufacturer_Apple, componentFlags: 0, componentFlagsMask: 0))
            engine.attach(mixer)
            engine.attach(limiter)
            let stereo = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
            engine.connect(mixer, to: limiter, format: stereo)
            engine.connect(limiter, to: engine.mainMixerNode, format: stereo)
            AudioUnitSetParameter(limiter.audioUnit, kLimiterParam_PreGain, kAudioUnitScope_Global, 0, hear ? 8 : 3, 0)
            voices = (0..<24).map { _ in (AVAudioPlayerNode(), .distantPast) }
            voices.forEach {
                engine.attach($0.node)
                engine.connect($0.node, to: mixer, format: format)
            }
            if hear { try tap() }
            engine.prepare()
            try engine.start()
            voices.forEach { $0.node.play() }
            onState?(performing ? "play" : hear ? "on" : "denied")
        } catch {
            onState?(performing || allowed == true ? "off" : "denied")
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
            let data = pcm.withUnsafeBytes { Data($0) }
            DispatchQueue.main.async { self?.onSound?(data, rate) }
        }
    }

    /// `held`: seconds until the key is let go. Also works while nothing is listening, as when a piano sound is being chosen.
    func play(_ pitch: Int, level: Float, held: Double, voice: String) {
        guard (21...108).contains(pitch) else { return }
        if !wanted {
            if !performing { perform(true) }
            quiet?.invalidate()
            quiet = Timer.scheduledTimer(withTimeInterval: held + 4, repeats: false) { [weak self] _ in
                guard let self, !self.wanted else { return }
                self.perform(false)
            }
        }
        guard engine.isRunning, let note = self.note(pitch, voice), let turn = voices.indices.min(by: { voices[$0].free < voices[$1].free }) else { return }
        let node = voices[turn].node, sounding = release(note, after: held)
        voices[turn].free = Date() + Double(sounding.frameLength) / format.sampleRate
        node.volume = level
        node.scheduleBuffer(sounding, at: nil, options: .interrupts)
        if !node.isPlaying { node.play() }
    }

    /// Every third key is stored (tools/make-piano.js); the ones between are the nearest stored key played a little faster or slower.
    private func note(_ pitch: Int, _ voice: String) -> AVAudioPCMBuffer? {
        if let done = notes["\(voice)\(pitch)"] { return done }
        let near = 21 + (pitch - 21 + 1) / 3 * 3
        guard let url = Bundle.main.url(forResource: "\(voice)-\(near)", withExtension: "m4a", subdirectory: "piano"),
              let file = try? AVAudioFile(forReading: url),
              let raw = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)),
              (try? file.read(into: raw)) != nil, let source = raw.floatChannelData?[0] else { return nil }
        let count = Int(raw.frameLength), start = max(1, ((0..<count).first { abs(source[$0]) > 0.001 } ?? 0) - 32), step = pow(2, Double(pitch - near) / 12)
        let length = Int(Double(count - start - 3) / step)
        guard length > 0, let made = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(length)), let out = made.floatChannelData?[0] else { return nil }
        made.frameLength = AVAudioFrameCount(length)
        for i in 0..<length {
            let x = Double(start) + Double(i) * step, k = Int(x), t = Float(x - Double(k))
            let a = source[k - 1], b = source[k], c = source[k + 1], d = source[k + 2]
            out[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
        }
        if notes.count > 100 { notes = [:] }
        notes["\(voice)\(pitch)"] = made
        return made
    }

    #if DEBUG
    /// Whether the stored notes are in the App and can be read: length and peak of a stored key and of one made from it.
    func check() -> String {
        [60, 61].map { pitch in
            guard let note = note(pitch, "grand"), let x = note.floatChannelData?[0] else { return "\(pitch) missing" }
            return "\(pitch): \(note.frameLength) samples, peak \((0..<Int(note.frameLength)).map { abs(x[$0]) }.max() ?? 0)"
        }.joined(separator: ", ")
    }
    #endif

    /// The dampers fall on the strings: the sound fades over a fifth of a second rather than stopping at once.
    private func release(_ note: AVAudioPCMBuffer, after held: Double) -> AVAudioPCMBuffer {
        let rate = format.sampleRate, length = min(Int(note.frameLength), Int((held + 1.1) * rate)), from = Int(held * rate)
        guard from < length, let cut = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(length)), let out = cut.floatChannelData?[0], let source = note.floatChannelData?[0] else { return note }
        cut.frameLength = AVAudioFrameCount(length)
        out.update(from: source, count: length)
        let fall = Float(exp(-1 / (0.2 * rate))), edge = Float(0.05 * rate)
        var gain: Float = 1
        for i in from..<length {
            out[i] *= gain * min(1, Float(length - i) / edge)
            gain *= fall
        }
        return cut
    }
}
