import AVFoundation
import UIKit

/// Sound and haptics. Sounds are synthesized, so the app ships no audio files.
@MainActor
final class Feedback {
    enum Sound: CaseIterable { case shot, dry, reload, hit, kill, hurt, start }

    private let engine = AVAudioEngine()
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!
    private var players: [AVAudioPlayerNode] = []
    private var nextPlayer = 0
    private var buffers: [Sound: AVAudioPCMBuffer] = [:]
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let notice = UINotificationFeedbackGenerator()

    init() {
        for _ in 0..<6 {
            let player = AVAudioPlayerNode()
            engine.attach(player)
            engine.connect(player, to: engine.mainMixerNode, format: format)
            players.append(player)
        }
        for sound in Sound.allCases { buffers[sound] = makeBuffer(sound) }
    }

    func start() {
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)
        try? AVAudioSession.sharedInstance().setActive(true)
        try? engine.start()
        heavy.prepare()
    }

    func stop() {
        engine.stop()
    }

    func play(_ sound: Sound) {
        switch sound {
        case .shot: heavy.impactOccurred()
        case .dry, .reload, .hit, .start: light.impactOccurred()
        case .kill: notice.notificationOccurred(.success)
        case .hurt: notice.notificationOccurred(.error)
        }
        // The engine stops by itself on calls and headphone changes.
        if !engine.isRunning { try? engine.start() }
        guard engine.isRunning, let buffer = buffers[sound] else { return }
        let player = players[nextPlayer]
        nextPlayer = (nextPlayer + 1) % players.count
        player.scheduleBuffer(buffer, at: nil, options: .interrupts)
        player.play()
    }

    // MARK: Synthesis

    private func makeBuffer(_ sound: Sound) -> AVAudioPCMBuffer? {
        func tone(_ hz: Double, _ t: Double) -> Double { sin(2 * .pi * hz * t) }
        func noise() -> Double { .random(in: -1...1) }
        func click(_ t: Double, at start: Double) -> Double {
            t < start ? 0 : noise() * exp(-(t - start) * 180)
        }
        switch sound {
        case .shot:
            return render(0.45) { t in
                0.9 * noise() * exp(-t * 22) + 0.8 * tone(95 - 90 * t, t) * exp(-t * 14)
            }
        case .dry: return render(0.06) { 0.4 * click($0, at: 0) }
        case .reload: return render(0.5) { 0.5 * click($0, at: 0) + 0.6 * click($0, at: 0.35) }
        case .hit: return render(0.09) { 0.45 * tone(1_500, $0) * exp(-$0 * 45) }
        case .kill:
            return render(0.35) { t in
                0.45 * (t < 0.1 ? tone(880, t) : tone(1_320, t)) * exp(-t * 9)
            }
        case .hurt: return render(0.3) { 0.8 * tone(150 - 200 * $0, $0) * exp(-$0 * 12) }
        case .start: return render(0.4) { 0.4 * tone(1_046, $0) * exp(-$0 * 8) }
        }
    }

    private func render(_ duration: Double, _ sample: (Double) -> Double) -> AVAudioPCMBuffer? {
        let count = Int(duration * format.sampleRate)
        guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count)),
              let output = buffer.floatChannelData?[0] else { return nil }
        buffer.frameLength = AVAudioFrameCount(count)
        for i in 0..<count {
            output[i] = Float(min(1, max(-1, sample(Double(i) / format.sampleRate))))
        }
        return buffer
    }
}
