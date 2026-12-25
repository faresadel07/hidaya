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
    s.launch(); s.open(URL(string: "http://localhost:5180/")!); sleep(14)
    let x = s.buttons["Close"].firstMatch; if x.exists { x.tap() }; sleep(1); shot("safari")
    if !any(s, "Share").exists { _ = press("More") }
    _ = press("Share"); shot("share")
    if !any(s, "Add to Home Screen").exists { if any(s, "View More").exists { _ = press("View More") } else { s.swipeUp() }; sleep(1) }
    if !any(s, "Add to Home Screen").exists { s.swipeUp(); sleep(1) }
    if !press("Add to Home Screen") { print("TAP tree", s.debugDescription.prefix(6000)) }
    shot("adding"); if !press("Add") { print("TAP tree", s.debugDescription.prefix(6000)) }
    sleep(2); shot("home")
    let icon = h.icons["هداية"].firstMatch
    guard icon.waitForExistence(timeout: 8) else { print("TAP no icon"); return }
    if !icon.isHittable { XCUIDevice.shared.press(.home); sleep(2) }
    icon.tap(); sleep(3); shot("app3s"); sleep(9); shot("app")
    for (i, dx) in [0.37, 0.61, 0.17].enumerated() { h.coordinate(withNormalizedOffset: CGVector(dx: dx, dy: 0.93)).tap(); sleep(5); shot("tab\(i)") }
    h.coordinate(withNormalizedOffset: CGVector(dx: 0.8, dy: 0.1)).tap(); sleep(3); shot("top")
    print("TAP done")
  }
}
