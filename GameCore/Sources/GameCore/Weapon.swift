import Foundation

public struct Weapon: Equatable, Sendable {
    public enum TriggerResult: Equatable, Sendable {
        case fired, empty, notReady
    }

    public private(set) var ammo: Int
    public private(set) var reloadEndsAt: TimeInterval?
    private var nextShotAt: TimeInterval = -.infinity
    private let rules: GameRules

    public init(rules: GameRules) {
        self.rules = rules
        ammo = rules.magazineSize
    }

    public var isReloading: Bool { reloadEndsAt != nil }

    public mutating func pullTrigger(at now: TimeInterval) -> TriggerResult {
        guard !isReloading, now >= nextShotAt else { return .notReady }
        guard ammo > 0 else { return .empty }
        ammo -= 1
        nextShotAt = now + rules.fireInterval
        return .fired
    }

    /// Returns false when already reloading or the magazine is full.
    public mutating func startReload(at now: TimeInterval) -> Bool {
        guard !isReloading, ammo < rules.magazineSize else { return false }
        reloadEndsAt = now + rules.reloadDuration
        return true
    }

    /// Returns true on the tick that completes a reload.
    public mutating func tick(at now: TimeInterval) -> Bool {
        guard let end = reloadEndsAt, now >= end else { return false }
        reloadEndsAt = nil
        ammo = rules.magazineSize
        return true
    }
}
