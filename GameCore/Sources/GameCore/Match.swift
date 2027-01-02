import Foundation

/// Sent between the two phones over a reliable, ordered channel.
public enum Message: Codable, Equatable, Sendable {
    case ready(round: Int)
    case hit(round: Int, zone: HitZone)
    case status(round: Int, health: Int, deaths: Int)
}

public struct Fighter: Equatable, Sendable {
    public internal(set) var health: Int
    public internal(set) var deaths = 0
    public internal(set) var respawnAt: TimeInterval?
    public internal(set) var protectedUntil: TimeInterval = -.infinity

    public var isAlive: Bool { health > 0 }
}

/// Rules for one match, driven by an injected monotonic clock.
///
/// Each phone owns its own player's health: a shooter only *claims* a hit, and
/// the phone that was hit applies it and broadcasts the result. Both phones
/// therefore reach the same score without a server.
public struct Match: Equatable, Sendable {
    public enum Mode: Equatable, Sendable { case practice, duel }
    public enum Outcome: Equatable, Sendable { case won, lost, draw }
    public enum Phase: Equatable, Sendable {
        case lobby
        case countdown(until: TimeInterval)
        case playing
        case ended(Outcome)
    }
    public enum Effect: Equatable, Sendable {
        case send(Message)
        case started
        case fired, dryFired
        case reloadStarted, reloadFinished
        case landedHit(HitZone)
        case tookDamage
        case died, respawned
        case scoredKill
        case ended(Outcome)
    }

    public let mode: Mode
    public let rules: GameRules
    public private(set) var phase: Phase = .lobby
    public private(set) var me: Fighter
    public private(set) var opponent: Fighter
    public private(set) var weapon: Weapon
    public private(set) var round = 0
    private var localReadyRound = 0
    private var remoteReadyRound = 0

    public init(mode: Mode, rules: GameRules = GameRules()) {
        self.mode = mode
        self.rules = rules
        me = Fighter(health: rules.maxHealth)
        opponent = Fighter(health: rules.maxHealth)
        weapon = Weapon(rules: rules)
    }

    public var isWaitingForOpponent: Bool {
        localReadyRound > round && remoteReadyRound != localReadyRound
    }
    public var opponentIsReady: Bool { remoteReadyRound > round }
    public var canShoot: Bool { phase == .playing && me.isAlive }

    // MARK: Local input

    public mutating func ready(at now: TimeInterval) -> [Effect] {
        switch phase {
        case .lobby, .ended: break
        case .countdown, .playing: return []
        }
        guard localReadyRound == round else { return [] }
        localReadyRound = round + 1
        if mode == .practice {
            remoteReadyRound = localReadyRound
            startIfBothReady(at: now)
            return []
        }
        startIfBothReady(at: now)
        return [.send(.ready(round: localReadyRound))]
    }

    public mutating func pullTrigger(at now: TimeInterval) -> [Effect] {
        guard canShoot else { return [] }
        switch weapon.pullTrigger(at: now) {
        case .fired: return [.fired]
        case .empty: return [.dryFired] + reload(at: now)
        case .notReady: return []
        }
    }

    public mutating func reload(at now: TimeInterval) -> [Effect] {
        guard canShoot, weapon.startReload(at: now) else { return [] }
        return [.reloadStarted]
    }

    /// Call when the camera confirms that a shot fired in `shotRound` was on a person.
    public mutating func landHit(_ zone: HitZone, shotRound: Int, at now: TimeInterval) -> [Effect] {
        guard phase == .playing, shotRound == round, opponent.isAlive else { return [] }
        switch mode {
        case .duel:
            return [.landedHit(zone), .send(.hit(round: round, zone: zone))]
        case .practice:
            guard now >= opponent.protectedUntil else { return [] }
            var effects: [Effect] = [.landedHit(zone)]
            if Self.applyDamage(zone, to: &opponent, rules: rules, at: now) {
                effects.append(.scoredKill)
                effects += updateOutcome()
            }
            return effects
        }
    }

    // MARK: Remote input

    public mutating func receive(_ message: Message, at now: TimeInterval) -> [Effect] {
        guard mode == .duel else { return [] }
        switch message {
        case .ready(let readyRound):
            guard readyRound == round + 1 else { return [] }
            remoteReadyRound = readyRound
            startIfBothReady(at: now)
            return []

        case .hit(let hitRound, let zone):
            guard hitRound == round else { return [] }
            // The peer's countdown can finish slightly earlier than ours.
            guard phase == .playing, me.isAlive, now >= me.protectedUntil else { return [] }
            var effects: [Effect] = [.tookDamage]
            let died = Self.applyDamage(zone, to: &me, rules: rules, at: now)
            effects.append(.send(statusMessage))
            if died {
                effects.append(.died)
                effects += updateOutcome()
            }
            return effects

        case .status(let statusRound, let health, let deaths):
            guard statusRound == round, round > 0 else { return [] }
            let scored = deaths > opponent.deaths
            opponent.health = min(max(health, 0), rules.maxHealth)
            opponent.deaths = max(opponent.deaths, deaths)
            return (scored ? [.scoredKill] : []) + updateOutcome()
        }
    }

    // MARK: Time

    public mutating func tick(at now: TimeInterval) -> [Effect] {
        var effects: [Effect] = []
        if case .countdown(let until) = phase, now >= until {
            phase = .playing
            effects.append(.started)
        }
        guard phase == .playing else { return effects }

        if weapon.tick(at: now) { effects.append(.reloadFinished) }
        if Self.respawnIfDue(&me, rules: rules, at: now) {
            weapon = Weapon(rules: rules)
            effects.append(.respawned)
            if mode == .duel { effects.append(.send(statusMessage)) }
        }
        if mode == .practice { _ = Self.respawnIfDue(&opponent, rules: rules, at: now) }
        return effects
    }

    // MARK: Internals

    private var statusMessage: Message {
        .status(round: round, health: me.health, deaths: me.deaths)
    }

    private mutating func startIfBothReady(at now: TimeInterval) {
        guard localReadyRound == round + 1, remoteReadyRound == localReadyRound else { return }
        round = localReadyRound
        me = Fighter(health: rules.maxHealth)
        opponent = Fighter(health: rules.maxHealth)
        weapon = Weapon(rules: rules)
        phase = .countdown(until: now + rules.countdown)
    }

    /// Returns true when the damage was fatal.
    private static func applyDamage(
        _ zone: HitZone, to fighter: inout Fighter, rules: GameRules, at now: TimeInterval
    ) -> Bool {
        fighter.health = max(0, fighter.health - rules.damage(for: zone))
        guard fighter.health == 0 else { return false }
        fighter.deaths += 1
        fighter.respawnAt = now + rules.respawnDelay
        return true
    }

    private static func respawnIfDue(_ fighter: inout Fighter, rules: GameRules, at now: TimeInterval) -> Bool {
        guard let due = fighter.respawnAt, now >= due else { return false }
        fighter.respawnAt = nil
        fighter.health = rules.maxHealth
        fighter.protectedUntil = now + rules.spawnProtection
        return true
    }

    /// Re-evaluated even after the end, so that two simultaneous final kills
    /// settle on a draw on both phones.
    private mutating func updateOutcome() -> [Effect] {
        let won = opponent.deaths >= rules.killsToWin
        let lost = me.deaths >= rules.killsToWin
        guard won || lost else { return [] }
        let outcome: Outcome = won && lost ? .draw : (won ? .won : .lost)
        guard phase != .ended(outcome) else { return [] }
        phase = .ended(outcome)
        return [.ended(outcome)]
    }
}
