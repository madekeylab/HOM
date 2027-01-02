import XCTest
@testable import GameCore

/// Two phones wired together with an ordered queue per direction.
private struct Wire {
    var a = Match(mode: .duel), b = Match(mode: .duel)
    var toA: [Message] = [], toB: [Message] = []

    mutating func onA(_ body: (inout Match) -> [Match.Effect]) {
        for case .send(let m) in body(&a) { toB.append(m) }
    }
    mutating func onB(_ body: (inout Match) -> [Match.Effect]) {
        for case .send(let m) in body(&b) { toA.append(m) }
    }
    mutating func deliver(at now: TimeInterval) {
        while !toA.isEmpty || !toB.isEmpty {
            if !toB.isEmpty { let m = toB.removeFirst(); onB { $0.receive(m, at: now) } }
            if !toA.isEmpty { let m = toA.removeFirst(); onA { $0.receive(m, at: now) } }
        }
    }
    mutating func tick(at now: TimeInterval) {
        onA { $0.tick(at: now) }
        onB { $0.tick(at: now) }
        deliver(at: now)
    }
    mutating func start(at now: TimeInterval) {
        onA { $0.ready(at: now) }
        onB { $0.ready(at: now) }
        deliver(at: now)
        tick(at: now + 3)
    }
    mutating func killB(at now: TimeInterval) {
        for _ in 0..<2 {
            onA { $0.landHit(.head, shotRound: $0.round, at: now) }
            deliver(at: now)
        }
    }
    mutating func killA(at now: TimeInterval) {
        for _ in 0..<2 {
            onB { $0.landHit(.head, shotRound: $0.round, at: now) }
            deliver(at: now)
        }
    }
}

final class MatchTests: XCTestCase {
    func testDuelStartsOnlyWhenBothReady() {
        var w = Wire()
        w.onA { $0.ready(at: 0) }
        w.deliver(at: 0)
        XCTAssertEqual(w.a.phase, .lobby)
        XCTAssertTrue(w.a.isWaitingForOpponent)
        XCTAssertTrue(w.b.opponentIsReady)
        w.onB { $0.ready(at: 1) }
        w.deliver(at: 1)
        XCTAssertEqual(w.a.phase, .countdown(until: 4))
        w.tick(at: 3.9)
        XCTAssertFalse(w.a.canShoot)
        w.tick(at: 4)
        XCTAssertTrue(w.a.canShoot && w.b.canShoot)
    }

    func testDamageIsAppliedByVictimAndMirrored() {
        var w = Wire()
        w.start(at: 0)
        w.onA { $0.landHit(.body, shotRound: 1, at: 4) }
        XCTAssertEqual(w.a.opponent.health, 100)
        w.deliver(at: 4)
        XCTAssertEqual(w.b.me.health, 80)
        XCTAssertEqual(w.a.opponent.health, 80)
    }

    func testDeathRespawnAndProtection() {
        var w = Wire()
        w.start(at: 0)
        w.killB(at: 4)
        XCTAssertFalse(w.b.canShoot)
        XCTAssertEqual(w.a.opponent.deaths, 1)
        XCTAssertEqual(w.a.landHit(.body, shotRound: 1, at: 5), [], "dead targets are not hit")
        w.tick(at: 7)
        XCTAssertEqual(w.b.me.health, 100)
        XCTAssertEqual(w.a.opponent.health, 100)
        w.onA { $0.landHit(.body, shotRound: 1, at: 8) }
        w.deliver(at: 8)
        XCTAssertEqual(w.b.me.health, 100, "protected after respawn")
        w.onA { $0.landHit(.body, shotRound: 1, at: 9) }
        w.deliver(at: 9)
        XCTAssertEqual(w.b.me.health, 80)
    }

    func testWinAndRematch() {
        var w = Wire()
        w.start(at: 0)
        for i in 0..<5 {
            let t = 4 + Double(i) * 10
            w.killB(at: t)
            w.tick(at: t + 3)
        }
        XCTAssertEqual(w.a.phase, .ended(.won))
        XCTAssertEqual(w.b.phase, .ended(.lost))

        w.start(at: 100)
        XCTAssertEqual(w.a.round, 2)
        XCTAssertEqual(w.b.round, 2)
        XCTAssertEqual(w.a.phase, .playing)
        XCTAssertEqual(w.a.opponent.deaths, 0)
        XCTAssertEqual(w.a.landHit(.body, shotRound: 1, at: 104), [], "shot from last round")
        XCTAssertEqual(w.b.receive(.hit(round: 1, zone: .head), at: 104), [])
    }

    func testSimultaneousFinalKillsAreADrawOnBothPhones() {
        var w = Wire()
        w.start(at: 0)
        for i in 0..<4 {
            let t = 4 + Double(i) * 10
            w.killB(at: t)
            w.killA(at: t)
            w.tick(at: t + 3)
        }
        for _ in 0..<2 {
            w.onA { $0.landHit(.head, shotRound: 1, at: 60) }
            w.onB { $0.landHit(.head, shotRound: 1, at: 60) }
        }
        w.deliver(at: 60)
        XCTAssertEqual(w.a.phase, .ended(.draw))
        XCTAssertEqual(w.b.phase, .ended(.draw))
    }

    func testPracticeTargetTakesDamageAndRespawns() {
        var m = Match(mode: .practice)
        XCTAssertEqual(m.ready(at: 0), [])
        XCTAssertEqual(m.tick(at: 3), [.started])
        _ = m.landHit(.head, shotRound: 1, at: 4)
        XCTAssertEqual(m.landHit(.head, shotRound: 1, at: 4), [.landedHit(.head), .scoredKill])
        _ = m.tick(at: 7)
        XCTAssertEqual(m.opponent.health, 100)
    }

    func testWeaponCadenceEmptyAndReload() {
        var m = Match(mode: .practice)
        _ = m.ready(at: 0); _ = m.tick(at: 3)
        XCTAssertEqual(m.pullTrigger(at: 3), [.fired])
        XCTAssertEqual(m.pullTrigger(at: 3.1), [])
        for i in 1..<12 { XCTAssertEqual(m.pullTrigger(at: 3 + Double(i)), [.fired]) }
        XCTAssertEqual(m.weapon.ammo, 0)
        XCTAssertEqual(m.pullTrigger(at: 20), [.dryFired, .reloadStarted])
        XCTAssertEqual(m.pullTrigger(at: 20.5), [])
        XCTAssertEqual(m.tick(at: 21.5), [.reloadFinished])
        XCTAssertEqual(m.weapon.ammo, 12)
        XCTAssertEqual(m.reload(at: 22), [], "full magazine")
    }

    func testMessagesSurviveEncoding() throws {
        for m in [Message.ready(round: 1), .hit(round: 2, zone: .head), .status(round: 3, health: 40, deaths: 2)] {
            XCTAssertEqual(try JSONDecoder().decode(Message.self, from: JSONEncoder().encode(m)), m)
        }
    }
}

final class PoseHitTestTests: XCTestCase {
    /// Standing person, y up, about 8 units tall.
    private let person: [BodyJoint: ImagePoint] = [
        .nose: ImagePoint(x: 0, y: 7.4), .leftEar: ImagePoint(x: -0.35, y: 7.5), .rightEar: ImagePoint(x: 0.35, y: 7.5),
        .neck: ImagePoint(x: 0, y: 6.5), .root: ImagePoint(x: 0, y: 4.2),
        .leftShoulder: ImagePoint(x: -0.9, y: 6.4), .rightShoulder: ImagePoint(x: 0.9, y: 6.4),
        .leftHip: ImagePoint(x: -0.5, y: 4.2), .rightHip: ImagePoint(x: 0.5, y: 4.2),
        .leftKnee: ImagePoint(x: -0.5, y: 2.2), .leftAnkle: ImagePoint(x: -0.5, y: 0.3),
        .rightKnee: ImagePoint(x: 0.5, y: 2.2), .rightAnkle: ImagePoint(x: 0.5, y: 0.3),
    ]
    private func zone(_ x: Double, _ y: Double) -> HitZone? {
        PoseHitTest.zone(at: ImagePoint(x: x, y: y), joints: person)
    }

    func testZones() {
        XCTAssertEqual(zone(0, 7.5), .head)
        XCTAssertEqual(zone(0, 5.5), .body)
        XCTAssertEqual(zone(-0.5, 1.5), .body)
        XCTAssertNil(zone(2.5, 5.5))
        XCTAssertNil(zone(0, 9))
        XCTAssertNil(PoseHitTest.zone(at: ImagePoint(x: 0, y: 0), joints: [:]))
    }
}
