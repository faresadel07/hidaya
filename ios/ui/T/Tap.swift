import XCTest
class Base: XCTestCase {
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func any(_ a: XCUIApplication, _ p: String, _ l: String) -> XCUIElement { a.descendants(matching: .any).matching(NSPredicate(format: "label \(p) %@", l)).firstMatch }
}
final class icon: Base {
  let s = XCUIApplication()
  func one(_ site: String, _ share: String, _ rest: UInt32) {
    let n = String(site.filter { $0.isLetter || $0.isNumber }) + share + "\(rest)"
    s.launch(); sleep(3); s.buttons["load " + site].tap(); sleep(rest)
    s.buttons[share].tap(); sleep(4)
    var step = "none"
    for _ in 0..<10 {
      let go = any(s, "==", "Add to Home Screen"), wide = any(s, "==", "View More")
      if go.exists && go.isHittable { go.tap(); step = "pressed"; break }
      if wide.exists && wide.isHittable { wide.tap() } else { s.swipeUp() }
      sleep(2)
    }
    print("TAP \(n) \(step)"); sleep(10); shot(n)
  }
  func testAll() {
    continueAfterFailure = true
    one("l.app/", "shareC", 15); one(":5180/", "shareC", 15); one("l.app/", "shareB", 1); one(":5180/", "shareB", 1); one("l.app/", "shareD", 15); one(":5180/", "shareD", 15)
    print("TAP done")
  }
}
final class lock: Base {
  let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  func press(_ p: String, _ l: String) {
    let e = any(s, p, l); guard e.waitForExistence(timeout: 15) else { print("TAP no \(l)"); shot("no"); return }
    e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2)
  }
  func testAll() {
    continueAfterFailure = true
    s.launch(); sleep(5); s.open(URL(string: "http://localhost:5180/mushaf/604")!); sleep(25); shot("a-page")
    press("==", "استماع"); shot("b-sheet"); press("==", "متواصل"); press("BEGINSWITH", "استمع بصوت"); sleep(5); shot("c-playing")
    XCUIDevice.shared.press(.home); sleep(2)
    let lock = NSSelectorFromString("pressLockButton"); print("TAP can lock \(XCUIDevice.shared.responds(to: lock))")
    XCUIDevice.shared.perform(lock); sleep(3)
    for i in 1...7 { XCUIDevice.shared.press(.home); sleep(2); shot("d-lock\(i)"); XCUIDevice.shared.perform(lock); sleep(8) }
    XCUIDevice.shared.press(.home); sleep(1)
    let h = XCUIApplication(bundleIdentifier: "com.apple.springboard"); print("TAP board " + h.debugDescription.split(separator: "\n").filter { $0.contains("سورة") || $0.contains("rack") || $0.contains("lay") }.prefix(20).joined(separator: "|"))
    s.activate(); sleep(4); shot("e-back"); print("TAP done")
  }
}
