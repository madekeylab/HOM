import GameCore
import SwiftUI

struct GameView: View {
    @StateObject private var session: GameSession
    @Environment(\.dismiss) private var dismiss
    private let onExit: (() -> Void)?

    init(link: PeerLink?, onExit: (() -> Void)? = nil) {
        _session = StateObject(wrappedValue: GameSession(link: link))
        self.onExit = onExit
    }

    var body: some View {
        ZStack {
            ARStageView(stage: session.stage).ignoresSafeArea()
            HurtFlash(count: session.hurtCount)
            // Ignoring the safe area keeps the crosshair at the true centre of the camera image.
            ZStack {
                Crosshair(stage: session.stage)
                HitMarker(mark: session.hitMark)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .ignoresSafeArea()
            .allowsHitTesting(false)
            HUD(session: session)
            StatusOverlay(session: session, stage: session.stage, exit: exit)
        }
        .onAppear { session.start() }
        .onDisappear { session.stop() }
    }

    private func exit() {
        if let onExit { onExit() } else { dismiss() }
    }
}

// MARK: - HUD

private struct HUD: View {
    @ObservedObject var session: GameSession

    var body: some View {
        let match = session.match
        ZStack {
            VStack(spacing: 4) {
                Text("\(match.opponent.deaths) : \(match.me.deaths)")
                    .font(.system(size: 26, weight: .heavy, design: .rounded))
                Text("\(match.rules.killsToWin)킬 먼저 달성 시 승리").font(.caption2)
                HealthBar(health: match.opponent.health, maximum: match.rules.maxHealth, color: .red)
            }
            .frame(maxHeight: .infinity, alignment: .top)

            HStack(spacing: 10) {
                Text("\(match.me.health)")
                    .font(.system(size: 32, weight: .heavy, design: .rounded))
                HealthBar(health: match.me.health, maximum: match.rules.maxHealth, color: .green)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)

            HStack(alignment: .bottom, spacing: 20) {
                VStack(alignment: .trailing, spacing: 2) {
                    Text("\(match.weapon.ammo)")
                        .font(.system(size: 40, weight: .heavy, design: .rounded))
                        .foregroundStyle(match.weapon.ammo <= 3 ? .red : .white)
                    Text(match.weapon.isReloading ? "장전 중" : "/ \(match.rules.magazineSize)").font(.caption)
                }
                VStack(spacing: 14) {
                    Button(action: session.reload) {
                        Image(systemName: "arrow.clockwise")
                            .font(.title2.bold())
                            .frame(width: 56, height: 56)
                            .background(.black.opacity(0.45), in: Circle())
                    }
                    .accessibilityLabel("재장전")
                    FireButton(action: session.pullTrigger)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
        }
        .foregroundStyle(.white)
        .shadow(color: .black.opacity(0.6), radius: 3)
        .padding(.vertical, 16)
        .padding(.horizontal, 8)
    }
}

private struct HealthBar: View {
    let health: Int
    let maximum: Int
    let color: Color

    var body: some View {
        ZStack(alignment: .leading) {
            Capsule().fill(.black.opacity(0.5))
            Capsule().fill(color).frame(width: 130 * CGFloat(health) / CGFloat(maximum))
        }
        .frame(width: 130, height: 8)
        .animation(.easeOut(duration: 0.2), value: health)
    }
}

/// Fires on touch-down; a normal Button would wait for the finger to lift.
private struct FireButton: View {
    let action: () -> Void
    @State private var isPressed = false

    var body: some View {
        Image(systemName: "scope")
            .font(.system(size: 36, weight: .bold))
            .frame(width: 92, height: 92)
            .background(Color.red.opacity(isPressed ? 1 : 0.75), in: Circle())
            .overlay(Circle().stroke(.white, lineWidth: 3))
            .scaleEffect(isPressed ? 0.92 : 1)
            .contentShape(Circle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { _ in
                        guard !isPressed else { return }
                        isPressed = true
                        action()
                    }
                    .onEnded { _ in isPressed = false }
            )
            .accessibilityLabel("발사")
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { action() }
    }
}

// MARK: - Aim

private struct Crosshair: View {
    @ObservedObject var stage: ARStage

    var body: some View {
        ZStack {
            ForEach(0..<4) { i in
                Rectangle()
                    .frame(width: 2, height: 10)
                    .offset(y: -12)
                    .rotationEffect(.degrees(Double(i) * 90))
            }
            Circle().frame(width: 3, height: 3)
        }
        .foregroundStyle(stage.isOnTarget ? .red : .white)
        .shadow(color: .black, radius: 1)
    }
}

private struct HitMarker: View {
    let mark: GameSession.HitMark?
    @State private var isVisible = false

    var body: some View {
        VStack(spacing: 30) {
            Image(systemName: "xmark")
                .font(.system(size: mark?.isKill == true ? 44 : 30, weight: .bold))
                .foregroundStyle(mark?.isKill == true ? .red : .white)
        }
        .overlay(alignment: .bottom) {
            Text(mark?.isKill == true ? "처치!" : (mark?.zone == .head ? "헤드샷" : ""))
                .font(.headline.bold())
                .foregroundStyle(.yellow)
                .fixedSize()
                .offset(y: 30)
        }
        .opacity(isVisible ? 1 : 0)
        .task(id: mark) {
            guard mark != nil else { return }
            isVisible = true
            try? await Task.sleep(for: .milliseconds(mark?.isKill == true ? 700 : 180))
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.15)) { isVisible = false }
        }
    }
}

private struct HurtFlash: View {
    let count: Int
    @State private var opacity = 0.0

    var body: some View {
        RadialGradient(colors: [.clear, .red], center: .center, startRadius: 120, endRadius: 480)
            .opacity(opacity)
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .onChange(of: count) {
                opacity = 0.8
                withAnimation(.easeOut(duration: 0.5)) { opacity = 0 }
            }
    }
}

// MARK: - Lobby, countdown, death and results

private struct StatusOverlay: View {
    @ObservedObject var session: GameSession
    @ObservedObject var stage: ARStage
    let exit: () -> Void
    @State private var confirmingExit = false

    var body: some View {
        let match = session.match
        ZStack {
            if let message = stage.errorMessage {
                panel(title: "카메라를 쓸 수 없습니다", detail: message, button: nil)
            } else {
                switch match.phase {
                case .lobby:
                    panel(
                        title: match.mode == .practice ? "혼자 연습" : "대결 준비",
                        detail: match.mode == .practice
                            ? "화면 중앙을 사람에게 맞추고 쏘세요. 조준점이 빨개지면 명중합니다."
                            : readyDetail(match),
                        button: match.isWaitingForOpponent ? nil : "준비 완료"
                    )
                case .countdown(let until):
                    Text("\(max(1, Int((until - session.now).rounded(.up))))")
                        .font(.system(size: 110, weight: .black, design: .rounded))
                        .shadow(radius: 8)
                        .allowsHitTesting(false)
                case .playing:
                    if let respawnAt = match.me.respawnAt {
                        VStack(spacing: 8) {
                            Text("쓰러졌습니다").font(.largeTitle.bold())
                            Text("\(max(1, Int((respawnAt - session.now).rounded(.up))))초 후 부활")
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(Color.red.opacity(0.35).ignoresSafeArea())
                    } else if session.now < match.me.protectedUntil {
                        Text("부활 보호 중")
                            .font(.headline)
                            .frame(maxHeight: .infinity, alignment: .bottom)
                            .padding(.bottom, 24)
                            .allowsHitTesting(false)
                    }
                case .ended(let outcome):
                    panel(
                        title: title(for: outcome),
                        detail: "\(match.opponent.deaths) : \(match.me.deaths)"
                            + (match.mode == .duel ? "\n" + readyDetail(match) : ""),
                        button: match.isWaitingForOpponent ? nil : "다시 하기"
                    )
                }
            }
            Button { confirmingExit = true } label: {
                Image(systemName: "xmark")
                    .font(.headline)
                    .frame(width: 44, height: 44)
                    .background(.black.opacity(0.45), in: Circle())
            }
            .accessibilityLabel("나가기")
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
            .padding(.top, 12)
        }
        .foregroundStyle(.white)
        .confirmationDialog("게임에서 나갈까요?", isPresented: $confirmingExit, titleVisibility: .visible) {
            Button("나가기", role: .destructive, action: exit)
        }
    }

    private func readyDetail(_ match: Match) -> String {
        if match.isWaitingForOpponent { return "상대를 기다리는 중…" }
        return match.opponentIsReady ? "상대가 준비를 마쳤습니다." : "두 사람 모두 준비하면 시작합니다."
    }

    private func title(for outcome: Match.Outcome) -> String {
        switch outcome {
        case .won: "승리!"
        case .lost: "패배"
        case .draw: "무승부"
        }
    }

    private func panel(title: String, detail: String, button: String?) -> some View {
        VStack(spacing: 14) {
            Text(title).font(.largeTitle.bold())
            Text(detail).multilineTextAlignment(.center)
            if let button {
                Button(button, action: session.ready)
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .tint(.red)
            }
        }
        .padding(28)
        .frame(maxWidth: 420)
        .background(.black.opacity(0.7), in: RoundedRectangle(cornerRadius: 20))
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.black.opacity(0.25).ignoresSafeArea())
    }
}
