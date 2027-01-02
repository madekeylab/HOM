import ARKit
import GameCore
import Vision

/// Answers "is the crosshair on a person?" from camera frames, on device only.
///
/// Two signals are combined. ARKit's per-pixel person mask catches partly hidden
/// people (someone peeking past a door), and Vision's skeleton separates head
/// from body and reaches people too far away for the low-resolution mask.
///
/// The camera image is shown centred (aspect fill), so the crosshair at the
/// centre of the screen is always the centre of the image.
final class PersonDetector {
    /// Everything needed from a frame, so the ARFrame itself is not retained.
    struct Snapshot {
        let image: CVPixelBuffer
        let maskIsOnPerson: Bool
    }

    private let queue = DispatchQueue(label: "hom.person-detector", qos: .userInteractive)
    /// Ignores the player's own hand or finger in front of the lens.
    private static let minimumDistance: Float = 0.5
    private static let minimumConfidence: Float = 0.3

    static func snapshot(of frame: ARFrame) -> Snapshot {
        Snapshot(image: frame.capturedImage, maskIsOnPerson: isMaskOnPerson(frame))
    }

    /// Calls back on the main queue.
    func evaluate(_ snapshot: Snapshot, completion: @escaping (HitZone?) -> Void) {
        queue.async {
            let zone = Self.skeletonZone(in: snapshot.image) ?? (snapshot.maskIsOnPerson ? .body : nil)
            DispatchQueue.main.async { completion(zone) }
        }
    }

    // MARK: Person mask

    static func isMaskOnPerson(_ frame: ARFrame) -> Bool {
        guard let mask = frame.segmentationBuffer,
              centerValue(of: mask, as: UInt8.self).map({ $0 > 127 }) == true
        else { return false }
        if let depth = frame.estimatedDepthData,
           let meters = centerValue(of: depth, as: Float32.self),
           meters > 0, meters < minimumDistance {
            return false
        }
        return true
    }

    private static func centerValue<T>(of buffer: CVPixelBuffer, as type: T.Type) -> T? {
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(buffer) else { return nil }
        let row = CVPixelBufferGetHeight(buffer) / 2
        let column = CVPixelBufferGetWidth(buffer) / 2
        return base
            .advanced(by: row * CVPixelBufferGetBytesPerRow(buffer))
            .assumingMemoryBound(to: T.self)[column]
    }

    // MARK: Skeleton

    private static let jointNames: [VNHumanBodyPoseObservation.JointName: BodyJoint] = [
        .nose: .nose, .leftEye: .leftEye, .rightEye: .rightEye,
        .leftEar: .leftEar, .rightEar: .rightEar, .neck: .neck,
        .leftShoulder: .leftShoulder, .rightShoulder: .rightShoulder,
        .leftElbow: .leftElbow, .rightElbow: .rightElbow,
        .leftWrist: .leftWrist, .rightWrist: .rightWrist,
        .root: .root, .leftHip: .leftHip, .rightHip: .rightHip,
        .leftKnee: .leftKnee, .rightKnee: .rightKnee,
        .leftAnkle: .leftAnkle, .rightAnkle: .rightAnkle,
    ]

    private static func skeletonZone(in image: CVPixelBuffer) -> HitZone? {
        let request = VNDetectHumanBodyPoseRequest()
        // The app is locked to landscape-right, which is the sensor's own orientation.
        let handler = VNImageRequestHandler(cvPixelBuffer: image, orientation: .up)
        do { try handler.perform([request]) } catch { return nil }

        // Vision returns 0...1 on both axes; restore the aspect ratio to measure distances.
        let aspect = Double(CVPixelBufferGetWidth(image)) / Double(CVPixelBufferGetHeight(image))
        let aim = ImagePoint(x: 0.5 * aspect, y: 0.5)
        var best: HitZone?
        for person in request.results ?? [] {
            guard let recognized = try? person.recognizedPoints(.all) else { continue }
            var joints: [BodyJoint: ImagePoint] = [:]
            for (name, point) in recognized where point.confidence >= minimumConfidence {
                guard let joint = jointNames[name] else { continue }
                joints[joint] = ImagePoint(x: point.location.x * aspect, y: point.location.y)
            }
            switch PoseHitTest.zone(at: aim, joints: joints) {
            case .head: return .head
            case .body: best = .body
            case nil: break
            }
        }
        return best
    }
}
