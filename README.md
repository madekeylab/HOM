# HOM

iPhone 카메라로 즐기는 1:1 AR 슈팅 게임입니다. 서버나 계정 없이 가까이 있는 두 iPhone이 직접 연결됩니다.

## 실행

- iOS 17 이상 iPhone (시뮬레이터에서는 AR이 동작하지 않습니다)
- Xcode 16 이상이 설치된 Mac

1. `HOM.xcodeproj`를 엽니다.
2. HOM 타깃 > Signing & Capabilities에서 본인 Team을 고릅니다. Bundle ID가 겹치면 바꿉니다.
3. iPhone을 연결하고 Run을 누릅니다.

GitHub Actions의 `iOS` 실행 결과에 서명되지 않은 `HOM-unsigned.ipa`도 올라갑니다. 설치하려면 별도로 서명해야 합니다.

## 웹 체험판

`web/index.html`은 설치 없이 혼자 연습 모드를 시험하는 페이지입니다. 카메라를 쓰므로 HTTPS로 열어야 합니다. 규칙 수치는 앱과 같게 유지합니다.

## 규칙

체력 100, 몸통 20, 헤드샷 50, 탄창 12발. 5킬을 먼저 하면 이깁니다. 쓰러지면 3초 뒤 부활하고 2초간 보호됩니다.
수치는 `GameCore/Sources/GameCore/Rules.swift`에 있습니다.

## 구조

| 위치 | 역할 |
|---|---|
| `GameCore/` | 규칙, 점수, 메시지, 골격 기반 부위 판정. 플랫폼과 무관하며 `swift test --package-path GameCore`로 테스트 |
| `HOM/PersonDetector.swift` | ARKit 사람 마스크와 Vision 골격으로 조준점이 사람 위인지 판정 |
| `HOM/PeerLink.swift` | 주변 기기 검색, 초대, 통신 (MultipeerConnectivity) |
| `HOM/GameSession.swift` | 규칙과 카메라, 통신, 소리를 연결 |
| `HOM/ARStage.swift`, `GunModel.swift` | 카메라 화면과 3D 총 |

## 알려진 한계

- 누구를 맞혔는지는 구분하지 않습니다. 다른 사람을 쏴도 상대의 체력이 줄어듭니다.
- 어둡거나 멀거나 몸이 조금만 보이면 인식률이 떨어집니다.
- 카메라 영상은 기기 안에서만 처리하며 저장하거나 전송하지 않습니다.
