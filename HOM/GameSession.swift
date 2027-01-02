import GameCore
import QuartzCore
import SwiftUI

/// Connects the rules to the camera, the other phone, sound and the HUD.
@MainActor
final class GameSession: ObservableObject {
    struct HitMark: Equatable {
        let id: Int
        let zone: HitZone
        let isKill: Bool
    }

    @Published private(set) var match: Match
    @Published private(set) var now: TimeInterval = CACurrentMediaTime()
    @Published private(set) var hitMark: HitMark?
    @Published private(set) var hurtCount = 0

    let stage = ARStage()
    private let link: PeerLink?
    private let detector = PersonDetector()
    private let feedback = Feedback()
    private var timer: Timer?

    /// Pass a connected link for a duel, or nil to practise alone.
    init(link: PeerLink?) {
        self.link = link
        match = Match(mode: link == nil ? .practice : .duel)
    }

    func start() {
        guard timer == nil else { return }
        UIApplication.shared.isIdleTimerDisabled = true
        feedback.start()
        stage.start()
        link?.onMessage = { [weak self] message in
            guard let self else { return }
            self.apply { $0.receive(message, at: $1) }
        }
        timer = Timer.scheduledTimer(withTimeInterval: 1 / 20, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                self.now = CACurrentMediaTime()
                self.apply { $0.tick(at: $1) }
            }
        }
    }

    func stop() {
        timer?.invalidate()
        timer = nil
        link?.onMessage = nil
        stage.stop()
        feedback.stop()
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func ready() { apply { $0.ready(at: $1) } }
    func pullTrigger() { apply { $0.pullTrigger(at: $1) } }
    func reload() { apply { $0.reload(at: $1) } }

    private func apply(_ action: (inout Match, TimeInterval) -> [Match.Effect]) {
        var updated = match
        let effects = action(&updated, CACurrentMediaTime())
        if updated != match { match = updated }
        effects.forEach(perform)
    }

    private func perform(_ effect: Match.Effect) {
        switch effect {
        case .send(let message): link?.send(message)
        case .started:
            stage.setGunVisible(true)
            feedback.play(.start)
        case .fired: fire()
        case .dryFired: feedback.play(.dry)
        case .reloadStarted:
            feedback.play(.reload)
            stage.playReload(duration: match.rules.reloadDuration)
        case .landedHit(let zone):
            feedback.play(.hit)
            hitMark = HitMark(id: (hitMark?.id ?? 0) + 1, zone: zone, isKill: false)
        case .scoredKill:
            feedback.play(.kill)
            hitMark = HitMark(id: (hitMark?.id ?? 0) + 1, zone: hitMark?.zone ?? .body, isKill: true)
        case .tookDamage:
            feedback.play(.hurt)
            hurtCount += 1
        case .died: stage.setGunVisible(false)
        case .respawned: stage.setGunVisible(true)
        case .reloadFinished, .ended: break
        }
    }

    private func fire() {
        // Capture the frame first: the hit is judged on what was on screen at the tap.
        let snapshot = stage.snapshot()
        feedback.play(.shot)
        stage.playShot()
        guard let snapshot else { return }
        let round = match.round
        detector.evaluate(snapshot) { [weak self] zone in
            MainActor.assumeIsolated {
                guard let self, let zone else { return }
                self.apply { $0.landHit(zone, shotRound: round, at: $1) }
            }
        }
    }
}
