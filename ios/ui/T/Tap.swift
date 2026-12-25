import XCTest
final class Tap: XCTestCase {
  let s = XCUIApplication()
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func any(_ l: String) -> XCUIElement { s.descendants(matching: .any).matching(NSPredicate(format: "label == %@", l)).firstMatch }
  func one(_ site: String, _ share: String) {
    let n = String(site.filter { $0.isLetter || $0.isNumber }) + share
    s.launch(); sleep(3); s.buttons["load " + site].tap(); sleep(20); shot(n + "-page")
    s.buttons[share].tap(); sleep(6); shot(n + "-share")
    var step = "none"
    for _ in 0..<14 {
      let go = any("Add to Home Screen"), wide = any("View More")
      if go.exists && go.isHittable { go.tap(); step = "pressed"; break }
      if wide.exists && wide.isHittable { wide.tap(); step = "wider" } else { s.swipeUp(); if step == "none" { step = "swiped" } }
      sleep(2)
    }
    print("TAP \(n) \(step)")
    sleep(8); shot(n + "-adding"); sleep(12); shot(n + "-adding2")
    if step == "pressed" { s.coordinate(withNormalizedOffset: CGVector(dx: 0.88, dy: 0.126)).tap(); sleep(6) }
    XCUIDevice.shared.press(.home); sleep(4); shot(n + "-home")
  }
  func testAll() {
    continueAfterFailure = true
    for site in [".app/"] { for how in ["shareA", "shareB"] { one(site, how) } }
    print("TAP done")
  }
}
