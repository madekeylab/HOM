import MultipeerConnectivity
import SwiftUI

struct HomeView: View {
    private enum Screen: Identifiable {
        case practice, duel
        var id: Self { self }
    }

    @AppStorage("playerName") private var name = "플레이어\(Int.random(in: 100...999))"
    @State private var screen: Screen?
    @FocusState private var editingName: Bool

    /// MCPeerID requires 1 to 63 UTF-8 bytes.
    private var safeName: String {
        let trimmed = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(12))
        return trimmed.isEmpty || trimmed.utf8.count > 63 ? "플레이어" : trimmed
    }

    var body: some View {
        HStack(spacing: 48) {
            VStack(alignment: .leading, spacing: 8) {
                Text("HOM").font(.system(size: 64, weight: .black, design: .rounded))
                Text("내 주변이 전장이 되는 AR 대결").foregroundStyle(.secondary)
                Label("주변을 살피고, 뛰거나 계단·도로 근처에서 플레이하지 마세요. 동의한 사람과만 즐겨 주세요.",
                      systemImage: "exclamationmark.triangle.fill")
                    .font(.footnote)
                    .foregroundStyle(.yellow)
                    .padding(.top, 16)
            }
            .frame(maxWidth: 320, alignment: .leading)

            VStack(spacing: 14) {
                TextField("닉네임", text: $name)
                    .textFieldStyle(.roundedBorder)
                    .submitLabel(.done)
                    .focused($editingName)
                Button { open(.duel) } label: {
                    Label("1:1 대결", systemImage: "person.2.fill").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .tint(.red)
                Button { open(.practice) } label: {
                    Label("혼자 연습", systemImage: "scope").frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
            }
            .controlSize(.large)
            .frame(width: 260)
        }
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.black.ignoresSafeArea())
        .fullScreenCover(item: $screen) { screen in
            switch screen {
            case .practice: GameView(link: nil)
            case .duel: DuelView(name: safeName)
            }
        }
    }

    private func open(_ next: Screen) {
        editingName = false
        screen = next
    }
}

/// Finds an opponent, then shows the game for as long as the connection lasts.
struct DuelView: View {
    @StateObject private var link: PeerLink
    @Environment(\.dismiss) private var dismiss

    init(name: String) {
        _link = StateObject(wrappedValue: PeerLink(name: name))
    }

    private var isConnected: Bool {
        if case .connected = link.state { return true }
        return false
    }

    var body: some View {
        Group {
            if isConnected {
                GameView(link: link, onExit: { dismiss() })
            } else {
                lobby
            }
        }
        .background(Color.black.ignoresSafeArea())
        .onAppear { link.start() }
        .onDisappear { link.stop() }
        .alert(
            "\(link.invitation?.name ?? "")님의 대결 신청",
            isPresented: Binding(get: { link.invitation != nil }, set: { _ in })
        ) {
            Button("수락") { link.answerInvitation(accept: true) }
            Button("거절", role: .cancel) { link.answerInvitation(accept: false) }
        }
    }

    private var lobby: some View {
        VStack(spacing: 16) {
            HStack {
                Button("닫기", systemImage: "xmark") { dismiss() }
                Spacer()
            }
            if case .inviting(let name) = link.state {
                Spacer()
                ProgressView("\(name)님과 연결 중…")
                Spacer()
            } else {
                Text("상대 찾기").font(.title.bold())
                Text("두 사람 모두 이 화면을 열고, 한 명이 상대 이름을 누르세요.")
                    .foregroundStyle(.secondary)
                if link.nearby.isEmpty {
                    Spacer()
                    ProgressView("주변 기기를 찾는 중…")
                    Spacer()
                } else {
                    ScrollView {
                        ForEach(link.nearby, id: \.self) { peer in
                            Button { link.invite(peer) } label: {
                                Label(peer.displayName, systemImage: "iphone.radiowaves.left.and.right")
                                    .frame(maxWidth: 320)
                            }
                            .buttonStyle(.bordered)
                            .controlSize(.large)
                        }
                    }
                }
            }
            if let message = link.errorMessage {
                Text(message).font(.footnote).foregroundStyle(.orange)
            }
        }
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
