import XCTest
final class Tap: XCTestCase {
  let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let h = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let w = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func any(_ a: XCUIApplication, _ l: String) -> XCUIElement { a.descendants(matching: .any).matching(NSPredicate(format: "label == %@", l)).firstMatch }
  func press(_ l: String, _ t: Double = 6) -> Bool {
    let e = any(s, l); guard e.waitForExistence(timeout: t) else { print("TAP no \(l)"); shot("no-\(l)"); return false }
    if e.isHittable { e.tap() } else { e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
    sleep(2); return true
  }
  func testAll() {
    continueAfterFailure = true
    s.launch(); sleep(5); s.open(URL(string: "http://localhost:5180/")!)
    let there = s.webViews.staticTexts["اليوم"].firstMatch.waitForExistence(timeout: 70); print("TAP page \(there)"); sleep(6)
    let x = any(s, "close"), X = s.buttons["Close"].firstMatch
    if X.exists { X.tap() } else if x.exists { x.tap() } else { s.coordinate(withNormalizedOffset: CGVector(dx: 0.905, dy: 0.709)).tap() }
    sleep(2); shot("safari")
    let more = s.coordinate(withNormalizedOffset: CGVector(dx: 0.856, dy: 0.934))
    more.tap(); sleep(2); if !any(s, "Share").exists { more.tap(); sleep(2) }
    shot("menu"); _ = press("Share"); sleep(2); shot("share")
    var step = "none"
    for _ in 0..<20 {
      let go = any(s, "Add to Home Screen"), wide = any(s, "View More")
      if go.exists && go.isHittable { go.tap(); step = "pressed"; break }
      if wide.exists && wide.isHittable { wide.tap(); step = "wider" } else if go.exists || step == "wider" { s.swipeUp() }
      sleep(2)
    }
    print("TAP add \(step)")
    let add = s.coordinate(withNormalizedOffset: CGVector(dx: 0.88, dy: 0.126))
    _ = any(s, "Open as Web App").waitForExistence(timeout: 40); sleep(3); shot("adding")
    for _ in 0..<5 { if any(s, "Open as Web App").exists { add.tap(); sleep(4) } }
    sleep(2); shot("home")
    let icon = h.icons["هداية"].firstMatch
    guard icon.waitForExistence(timeout: 30) else { print("TAP no icon"); return }
    shot("springboard"); if !icon.isHittable { XCUIDevice.shared.press(.home); sleep(2) }
    icon.tap(); sleep(6); shot("app6s")
    for i in 1...6 { sleep(12); shot("still\(i)") }
    w.terminate(); sleep(3); XCUIDevice.shared.press(.home); sleep(3)
    if icon.isHittable { icon.tap() }
    for i in 1...4 { sleep(10); shot("again\(i)") }
    for (i, dx) in [0.37, 0.61, 0.17].enumerated() { h.coordinate(withNormalizedOffset: CGVector(dx: dx, dy: 0.93)).tap(); sleep(5); shot("tab\(i)") }
    h.coordinate(withNormalizedOffset: CGVector(dx: 0.8, dy: 0.1)).tap(); sleep(3); shot("top")
    let p = { (x: Double) in self.h.coordinate(withNormalizedOffset: CGVector(dx: x, dy: 0.935)) }
    p(0.85).press(forDuration: 0.6, thenDragTo: p(0.2), withVelocity: 180, thenHoldForDuration: 0.8); sleep(3); shot("slid")
    print("TAP done")
  }
}
