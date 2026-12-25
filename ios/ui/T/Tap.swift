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
    let e = any(s, p, l); guard e.waitForExistence(timeout: 30) else { print("TAP no \(l)"); shot("no"); return }
    e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2)
  }
  func testAll() {
    continueAfterFailure = true
    s.launch(); sleep(5); s.open(URL(string: "http://localhost:5180/about")!); sleep(40); shot("a-warm")
    let X = s.buttons["Close"].firstMatch
    if X.exists { X.tap() } else { s.coordinate(withNormalizedOffset: CGVector(dx: 0.905, dy: 0.709)).tap() }
    sleep(2); s.open(URL(string: "http://localhost:5180/mushaf/604")!)
    print("TAP ready \(s.webViews.buttons["استماع"].firstMatch.waitForExistence(timeout: 90))"); sleep(12); shot("a-page")
    for i in 0..<3 { press("==", "استماع"); sleep(3); if any(s, "==", "متواصل").exists { break }; print("TAP again \(i)") }
    shot("b-sheet"); press("==", "متواصل"); press("BEGINSWITH", "استمع بصوت"); sleep(8); shot("c-playing")
    XCUIDevice.shared.press(.home); sleep(3); shot("c-home")
    let lock = NSSelectorFromString("pressLockButton"); print("TAP can lock \(XCUIDevice.shared.responds(to: lock))")
    XCUIDevice.shared.perform(lock); sleep(3)
    for i in 1...7 { XCUIDevice.shared.press(.home); sleep(2); shot("d-lock\(i)"); XCUIDevice.shared.perform(lock); sleep(8) }
    XCUIDevice.shared.press(.home); sleep(1)
    let h = XCUIApplication(bundleIdentifier: "com.apple.springboard"); print("TAP board " + h.debugDescription.split(separator: "\n").filter { $0.contains("سورة") || $0.contains("rack") || $0.contains("lay") }.prefix(20).joined(separator: "|"))
    s.activate(); sleep(4); shot("e-back"); print("TAP done")
  }
}

final class art: Base {
  func testAll() {
    continueAfterFailure = true
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    s.launch(); sleep(5); s.open(URL(string: "http://localhost:5180/t.html")!); sleep(15)
    for _ in 0..<4 { if s.webViews.buttons["on"].firstMatch.exists { break }; s.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap(); sleep(4) }
    sleep(8); shot("a")
    let lock = NSSelectorFromString("pressLockButton")
    XCUIDevice.shared.press(.home); sleep(2); shot("b"); XCUIDevice.shared.perform(lock); sleep(2); XCUIDevice.shared.press(.home)
    for i in 1...14 { sleep(7); shot("l\(i)"); if i % 2 == 0 { XCUIDevice.shared.perform(lock); sleep(1); XCUIDevice.shared.press(.home) } }
    print("TAP done")
  }
}

final class dhikr: Base {
  func testAll() {
    continueAfterFailure = true
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    s.launch(); sleep(5); s.open(URL(string: "http://localhost:5180/about")!); sleep(35)
    let X = s.buttons["Close"].firstMatch
    if X.exists { X.tap() } else { s.coordinate(withNormalizedOffset: CGVector(dx: 0.905, dy: 0.709)).tap() }
    sleep(2); s.open(URL(string: "http://localhost:5180/adhkar/prayer?at=5")!); sleep(20); shot("a")
    let c = { s.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "اضغط للعد")).firstMatch.label }
    let log = { print("TAP LOG " + s.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "LOG")).firstMatch.label) }
    print("TAP start " + c())
    for (i, d) in [(0.5, 0.35), (0.1, 0.3), (0.9, 0.5), (0.15, 0.75), (0.5, 0.2)].enumerated() { s.coordinate(withNormalizedOffset: CGVector(dx: d.0, dy: d.1)).tap(); sleep(1); print("TAP \(i + 1) " + c()) }
    let m = s.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)); m.doubleTap(); sleep(1); print("TAP double +2 " + c()); log()
    s.webViews.firstMatch.tap(withNumberOfTaps: 10, numberOfTouches: 1); sleep(2); print("TAP ten +10 " + c()); log()
    for _ in 0..<5 { m.tap() }; sleep(1); print("TAP five +5 " + c()); log()
    m.press(forDuration: 1.2); sleep(1); print("TAP held +0 " + c()); shot("b")
    m.press(forDuration: 0.05, thenDragTo: s.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.25))); sleep(1); print("TAP dragged +0 " + c()); shot("c")
    print("TAP done")
  }
}

final class np: Base {
  func testAll() {
    continueAfterFailure = true
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), h = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    s.launch(); sleep(5); s.open(URL(string: "http://localhost:5180/t2.html#x")!); sleep(12)
    let X = s.buttons["Close"].firstMatch
    if X.exists { X.tap() } else { s.coordinate(withNormalizedOffset: CGVector(dx: 0.905, dy: 0.709)).tap() }
    for v in ["wq", "q", "m", "sm", "smqhp", "site"] {
      s.open(URL(string: v == "site" ? "http://localhost:5180/mushaf/604" : "http://localhost:5180/t2.html?\(v)#\(v)")!); sleep(v == "site" ? 15 : 5)
      if v == "site" {
        for l in ["استماع", "متواصل", "استمع بصوت"] { let e = any(s, l == "استمع بصوت" ? "BEGINSWITH" : "==", l); _ = e.waitForExistence(timeout: 30); e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2) }
      } else { s.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)).tap() }
      sleep(6); shot(v + "-page"); XCUIDevice.shared.press(.home); sleep(4); shot(v + "-home")
      sleep(v == "site" ? 25 : 1); if v == "site" { shot(v + "-home2") }
      s.activate(); sleep(2)
    }
    print("TAP done")
  }
}
