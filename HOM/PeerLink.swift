import Foundation
import GameCore
import MultipeerConnectivity

/// Finds a nearby phone and exchanges match messages with it directly over
/// Wi-Fi or Bluetooth. There is no server and no account.
@MainActor
final class PeerLink: NSObject, ObservableObject {
    enum State: Equatable {
        case searching
        case inviting(String)
        case connected(String)
    }
    struct Invitation: Identifiable {
        let id = UUID()
        let name: String
        fileprivate let peer: MCPeerID
        fileprivate let respond: (Bool, MCSession?) -> Void
    }

    /// Change the number whenever `Message` or `GameRules` changes, so that
    /// incompatible builds do not see each other.
    private static let serviceType = "hom-arena1"

    @Published private(set) var state: State = .searching
    @Published private(set) var nearby: [MCPeerID] = []
    @Published private(set) var invitation: Invitation?
    @Published private(set) var errorMessage: String?

    /// Messages that arrive before the game screen is listening are kept for it.
    var onMessage: ((Message) -> Void)? {
        didSet {
            guard let onMessage else { return }
            let waiting = undelivered
            undelivered = []
            waiting.forEach(onMessage)
        }
    }

    private let me: MCPeerID
    /// Breaks the tie when both players invite each other at the same moment.
    private let tieBreaker = UUID().uuidString
    private let session: MCSession
    private let advertiser: MCNearbyServiceAdvertiser
    private let browser: MCNearbyServiceBrowser
    private var invitedPeer: MCPeerID?
    private var undelivered: [Message] = []

    init(name: String) {
        me = MCPeerID(displayName: name)
        session = MCSession(peer: me, securityIdentity: nil, encryptionPreference: .required)
        advertiser = MCNearbyServiceAdvertiser(peer: me, discoveryInfo: nil, serviceType: Self.serviceType)
        browser = MCNearbyServiceBrowser(peer: me, serviceType: Self.serviceType)
        super.init()
        session.delegate = self
        advertiser.delegate = self
        browser.delegate = self
    }

    func start() {
        errorMessage = nil
        advertiser.startAdvertisingPeer()
        browser.startBrowsingForPeers()
    }

    func stop() {
        onMessage = nil
        answerInvitation(accept: false)
        advertiser.stopAdvertisingPeer()
        browser.stopBrowsingForPeers()
        session.disconnect()
    }

    func invite(_ peer: MCPeerID) {
        guard state == .searching else { return }
        state = .inviting(peer.displayName)
        invitedPeer = peer
        browser.invitePeer(peer, to: session, withContext: Data(tieBreaker.utf8), timeout: 20)
    }

    func answerInvitation(accept: Bool) {
        guard let invitation else { return }
        self.invitation = nil
        let accepted = accept && state == .searching
        if accepted {
            state = .inviting(invitation.name)
            invitedPeer = invitation.peer
        }
        invitation.respond(accepted, accepted ? session : nil)
    }

    func send(_ message: Message) {
        guard !session.connectedPeers.isEmpty,
              let data = try? JSONEncoder().encode(message) else { return }
        do {
            try session.send(data, toPeers: session.connectedPeers, with: .reliable)
        } catch {
            errorMessage = "전송 실패: \(error.localizedDescription)"
        }
    }

    // MARK: Events, already on the main actor

    private func received(invitationFrom peer: MCPeerID, context: Data?,
                          respond: @escaping (Bool, MCSession?) -> Void) {
        if case .inviting = state, peer == invitedPeer {
            // Both invited each other: only the lower id's invitation goes through.
            let theirs = context.map { String(decoding: $0, as: UTF8.self) } ?? ""
            let accept = theirs < tieBreaker
            respond(accept, accept ? session : nil)
            return
        }
        guard state == .searching, invitation == nil else {
            respond(false, nil)
            return
        }
        invitation = Invitation(name: peer.displayName, peer: peer, respond: respond)
    }

    private func changed(_ peer: MCPeerID, to newState: MCSessionState) {
        switch newState {
        case .connected:
            // With mutual invitations the declined one may already have reset `invitedPeer`.
            invitedPeer = peer
            state = .connected(peer.displayName)
            errorMessage = nil
            advertiser.stopAdvertisingPeer()
            browser.stopBrowsingForPeers()
            nearby = []
        case .notConnected:
            guard peer == invitedPeer else { return }
            // A declined invitation of a mutual pair reports here while the other one connects.
            guard !session.connectedPeers.contains(peer) else { return }
            let wasConnected = state == .connected(peer.displayName)
            state = .searching
            invitedPeer = nil
            undelivered = []
            errorMessage = wasConnected ? "상대와 연결이 끊겼습니다." : "연결되지 않았습니다. 다시 시도해 주세요."
            if wasConnected {
                advertiser.startAdvertisingPeer()
                browser.startBrowsingForPeers()
            }
        default: break
        }
    }

    private func deliver(_ message: Message) {
        if let onMessage { onMessage(message) } else { undelivered.append(message) }
    }

    private func failed(_ error: Error) {
        errorMessage = "주변 기기를 찾을 수 없습니다. Wi-Fi와 로컬 네트워크 권한을 확인해 주세요."
    }
}

// MultipeerConnectivity calls its delegates on private queues. Everything hops to
// the main queue, which also keeps messages in order.
extension PeerLink: MCSessionDelegate {
    nonisolated func session(_ session: MCSession, peer: MCPeerID, didChange newState: MCSessionState) {
        DispatchQueue.main.async { self.changed(peer, to: newState) }
    }

    nonisolated func session(_ session: MCSession, didReceive data: Data, fromPeer peer: MCPeerID) {
        guard let message = try? JSONDecoder().decode(Message.self, from: data) else { return }
        DispatchQueue.main.async { self.deliver(message) }
    }

    nonisolated func session(_ session: MCSession, didReceive stream: InputStream,
                             withName name: String, fromPeer peer: MCPeerID) {}
    nonisolated func session(_ session: MCSession, didStartReceivingResourceWithName name: String,
                             fromPeer peer: MCPeerID, with progress: Progress) {}
    nonisolated func session(_ session: MCSession, didFinishReceivingResourceWithName name: String,
                             fromPeer peer: MCPeerID, at url: URL?, withError error: Error?) {}
}

extension PeerLink: MCNearbyServiceAdvertiserDelegate {
    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser,
                                didReceiveInvitationFromPeer peer: MCPeerID, withContext context: Data?,
                                invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        DispatchQueue.main.async {
            self.received(invitationFrom: peer, context: context, respond: invitationHandler)
        }
    }

    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser,
                                didNotStartAdvertisingPeer error: Error) {
        DispatchQueue.main.async { self.failed(error) }
    }
}

extension PeerLink: MCNearbyServiceBrowserDelegate {
    nonisolated func browser(_ browser: MCNearbyServiceBrowser, foundPeer peer: MCPeerID,
                             withDiscoveryInfo info: [String: String]?) {
        DispatchQueue.main.async {
            if !self.nearby.contains(peer) { self.nearby.append(peer) }
        }
    }

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, lostPeer peer: MCPeerID) {
        DispatchQueue.main.async { self.nearby.removeAll { $0 == peer } }
    }

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) {
        DispatchQueue.main.async { self.failed(error) }
    }
}
