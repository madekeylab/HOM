import Foundation

public enum HitZone: String, Codable, Sendable {
    case head, body
}

/// Balance values. Both phones must run the same build, so these are not negotiated.
public struct GameRules: Equatable, Sendable {
    public var maxHealth = 100
    public var bodyDamage = 20
    public var headDamage = 50
    public var killsToWin = 5
    public var magazineSize = 12
    public var fireInterval: TimeInterval = 0.18
    public var reloadDuration: TimeInterval = 1.5
    public var respawnDelay: TimeInterval = 3
    public var spawnProtection: TimeInterval = 2
    public var countdown: TimeInterval = 3

    public init() {}

    public func damage(for zone: HitZone) -> Int {
        zone == .head ? headDamage : bodyDamage
    }
}
