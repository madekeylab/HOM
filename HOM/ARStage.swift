import ARKit
import RealityKit
import SwiftUI

/// Owns the camera view and the gun that is drawn on top of it.
@MainActor
final class ARStage: NSObject, ObservableObject {
    @Published private(set) var isOnTarget = false
    @Published private(set) var errorMessage: String?

    let view = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)
    private let gun = GunModel()

    override init() {
        super.init()
        view.renderOptions.formUnion([.disablePersonOcclusion, .disableMotionBlur, .disableDepthOfField])
        let camera = AnchorEntity(.camera)
        camera.addChild(gun.root)
        view.scene.addAnchor(camera)
        view.session.delegate = self
    }

    func start() {
        guard ARWorldTrackingConfiguration.isSupported else {
            errorMessage = "이 기기는 AR을 지원하지 않습니다."
            return
        }
        errorMessage = nil
        let configuration = ARWorldTrackingConfiguration()
        if ARWorldTrackingConfiguration.supportsFrameSemantics(.personSegmentationWithDepth) {
            configuration.frameSemantics.insert(.personSegmentationWithDepth)
        }
        view.session.run(configuration)
    }

    func stop() {
        view.session.pause()
        isOnTarget = false
    }

    func snapshot() -> PersonDetector.Snapshot? {
        view.session.currentFrame.map(PersonDetector.snapshot)
    }

    func playShot() { gun.playShot() }
    func playReload(duration: TimeInterval) { gun.playReload(duration: duration) }
    func setGunVisible(_ visible: Bool) { gun.root.isEnabled = visible }
}

extension ARStage: ARSessionDelegate {
    // ARKit calls the delegate on the main queue because no delegateQueue is set.
    nonisolated func session(_ session: ARSession, didUpdate frame: ARFrame) {
        let onTarget = PersonDetector.isMaskOnPerson(frame)
        MainActor.assumeIsolated {
            if isOnTarget != onTarget { isOnTarget = onTarget }
        }
    }

    nonisolated func session(_ session: ARSession, didFailWithError error: Error) {
        let denied = (error as? ARError)?.code == .cameraUnauthorized
        let message = denied
            ? "카메라 권한이 필요합니다. 설정 > HOM에서 카메라를 켜 주세요."
            : "AR을 시작하지 못했습니다: \(error.localizedDescription)"
        MainActor.assumeIsolated { errorMessage = message }
    }
}

struct ARStageView: UIViewRepresentable {
    let stage: ARStage
    func makeUIView(context: Context) -> ARView { stage.view }
    func updateUIView(_ uiView: ARView, context: Context) {}
}
