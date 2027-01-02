import Foundation

public struct ImagePoint: Equatable, Sendable {
    public var x, y: Double
    public init(x: Double, y: Double) { self.x = x; self.y = y }

    func distance(to other: ImagePoint) -> Double {
        hypot(x - other.x, y - other.y)
    }

    func distance(toSegment a: ImagePoint, _ b: ImagePoint) -> Double {
        let dx = b.x - a.x, dy = b.y - a.y
        let lengthSquared = dx * dx + dy * dy
        guard lengthSquared > 0 else { return distance(to: a) }
        let t = min(1, max(0, ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared))
        return distance(to: ImagePoint(x: a.x + t * dx, y: a.y + t * dy))
    }
}

public enum BodyJoint: CaseIterable, Sendable {
    case nose, leftEye, rightEye, leftEar, rightEar, neck
    case leftShoulder, rightShoulder, leftElbow, rightElbow, leftWrist, rightWrist
    case root, leftHip, rightHip, leftKnee, rightKnee, leftAnkle, rightAnkle
}

/// Decides which part of a detected skeleton the crosshair is on.
/// Points may use any unit as long as x and y share the same scale.
public enum PoseHitTest {
    private static let faceJoints: [BodyJoint] = [.nose, .leftEye, .rightEye, .leftEar, .rightEar]
    private static let torsoBones: [(BodyJoint, BodyJoint)] = [
        (.neck, .root), (.leftShoulder, .leftHip), (.rightShoulder, .rightHip),
        (.leftShoulder, .rightShoulder), (.leftHip, .rightHip),
    ]
    private static let limbBones: [(BodyJoint, BodyJoint)] = [
        (.leftShoulder, .leftElbow), (.leftElbow, .leftWrist),
        (.rightShoulder, .rightElbow), (.rightElbow, .rightWrist),
        (.leftHip, .leftKnee), (.leftKnee, .leftAnkle),
        (.rightHip, .rightKnee), (.rightKnee, .rightAnkle),
    ]

    public static func zone(at aim: ImagePoint, joints: [BodyJoint: ImagePoint]) -> HitZone? {
        guard let unit = headHeight(of: joints) else { return nil }

        let face = faceJoints.compactMap { joints[$0] }
        if !face.isEmpty {
            let count = Double(face.count)
            let center = ImagePoint(x: face.reduce(0) { $0 + $1.x } / count,
                               y: face.reduce(0) { $0 + $1.y } / count)
            if aim.distance(to: center) <= unit * 0.6 { return .head }
        }
        if touches(aim, torsoBones, joints, radius: unit * 0.4) { return .body }
        if touches(aim, limbBones, joints, radius: unit * 0.3) { return .body }
        return nil
    }

    private static func touches(
        _ aim: ImagePoint, _ bones: [(BodyJoint, BodyJoint)], _ joints: [BodyJoint: ImagePoint], radius: Double
    ) -> Bool {
        bones.contains { a, b in
            guard let a = joints[a], let b = joints[b] else { return false }
            return aim.distance(toSegment: a, b) <= radius
        }
    }

    /// Approximate on-screen head height. Takes the largest estimate because
    /// turning sideways shrinks widths and leaning shrinks heights.
    private static func headHeight(of joints: [BodyJoint: ImagePoint]) -> Double? {
        func span(_ a: BodyJoint, _ b: BodyJoint, _ factor: Double) -> Double? {
            guard let a = joints[a], let b = joints[b] else { return nil }
            return a.distance(to: b) * factor
        }
        let estimates = [
            span(.neck, .root, 0.45),
            span(.leftShoulder, .rightShoulder, 0.6),
            span(.nose, .neck, 0.9),
            span(.leftEar, .rightEar, 1.4),
        ].compactMap { $0 }
        guard let best = estimates.max(), best > 0 else { return nil }
        return best
    }
}
