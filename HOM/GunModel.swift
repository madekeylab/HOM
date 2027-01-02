import RealityKit
import UIKit

/// A pistol built from simple shapes, held at the lower right of the view.
@MainActor
final class GunModel {
    let root = Entity()
    private let body = Entity()
    private let slide = Entity()
    private let flash = Entity()
    private var animation: Task<Void, Never>?

    private let restPose = Transform(
        scale: [0.6, 0.6, 0.6],
        rotation: simd_quatf(angle: 0.10, axis: [0, 1, 0]),
        translation: [0.065, -0.075, -0.30]
    )

    init() {
        let metal = SimpleMaterial(color: UIColor(white: 0.22, alpha: 1), roughness: 0.35, isMetallic: true)
        let polymer = SimpleMaterial(color: UIColor(white: 0.10, alpha: 1), roughness: 0.8, isMetallic: false)

        func box(_ size: SIMD3<Float>, at position: SIMD3<Float>, _ material: SimpleMaterial,
                 tilt: Float = 0, in parent: Entity) {
            let part = ModelEntity(mesh: .generateBox(size: size, cornerRadius: 0.003), materials: [material])
            part.position = position
            part.orientation = simd_quatf(angle: tilt, axis: [1, 0, 0])
            parent.addChild(part)
        }
        // The barrel points along -Z, away from the player.
        box([0.026, 0.028, 0.170], at: [0, 0.014, 0], metal, in: slide)
        box([0.004, 0.007, 0.006], at: [0, 0.031, -0.076], metal, in: slide)
        box([0.014, 0.007, 0.006], at: [0, 0.031, 0.076], metal, in: slide)
        box([0.024, 0.018, 0.150], at: [0, -0.008, -0.004], polymer, in: body)
        box([0.025, 0.100, 0.042], at: [0, -0.060, 0.056], polymer, tilt: -0.22, in: body)
        box([0.006, 0.004, 0.044], at: [0, -0.040, 0.012], polymer, in: body)
        box([0.006, 0.026, 0.004], at: [0, -0.027, -0.010], polymer, in: body)
        box([0.005, 0.020, 0.005], at: [0, -0.024, 0.016], metal, tilt: 0.2, in: body)
        body.addChild(slide)

        let core = ModelEntity(mesh: .generateSphere(radius: 0.013), materials: [UnlitMaterial(color: .white)])
        let glow = ModelEntity(mesh: .generateSphere(radius: 0.022),
                               materials: [UnlitMaterial(color: UIColor.orange.withAlphaComponent(0.6))])
        glow.scale = [1, 1, 1.8]
        flash.addChild(glow)
        flash.addChild(core)
        flash.position = [0, 0.014, -0.11]
        flash.isEnabled = false
        body.addChild(flash)

        root.addChild(body)
        body.transform = restPose
    }

    func playShot() {
        animate { gun in
            gun.flash.isEnabled = true
            gun.flash.orientation = simd_quatf(angle: .random(in: 0...(2 * .pi)), axis: [0, 0, 1])
            gun.slide.position.z = 0.03
            var kick = gun.restPose
            kick.translation += [0, 0.012, 0.035]
            kick.rotation = kick.rotation * simd_quatf(angle: 0.20, axis: [1, 0, 0])
            gun.body.transform = kick
            try await Task.sleep(for: .milliseconds(45))
            gun.flash.isEnabled = false
            gun.slide.position.z = 0
            gun.body.move(to: gun.restPose, relativeTo: gun.root, duration: 0.12, timingFunction: .easeOut)
        }
    }

    func playReload(duration: TimeInterval) {
        animate { gun in
            var lowered = gun.restPose
            lowered.translation += [0, -0.10, 0.03]
            lowered.rotation = lowered.rotation * simd_quatf(angle: -0.7, axis: [1, 0, 0])
            gun.body.move(to: lowered, relativeTo: gun.root, duration: 0.25, timingFunction: .easeIn)
            try await Task.sleep(for: .seconds(max(0.25, duration - 0.25)))
            gun.body.move(to: gun.restPose, relativeTo: gun.root, duration: 0.25, timingFunction: .easeOut)
        }
    }

    /// Runs one animation at a time, always starting from the rest pose.
    private func animate(_ steps: @escaping @MainActor (GunModel) async throws -> Void) {
        animation?.cancel()
        body.stopAllAnimations()
        flash.isEnabled = false
        slide.position.z = 0
        body.transform = restPose
        animation = Task { [weak self] in
            guard let self else { return }
            try? await steps(self)
        }
    }
}
