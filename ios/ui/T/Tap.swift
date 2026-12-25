import XCTest
final class Tap: XCTestCase {
  let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
  func open(_ path: String) { s.open(URL(string: "http://localhost:5180" + path)!); sleep(5) }
  func find(_ label: String) -> XCUIElement { s.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@ OR label BEGINSWITH %@", label, label)).firstMatch }
  func testAll() {
    continueAfterFailure = true
    s.launch(); open("/mushaf/50"); sleep(3); shot("first")
    let list: [(String, String, String)] = [
      ("/mushaf/50", "الفهرس", "إغلاق"), ("/mushaf/50", "استماع", "إغلاق"), ("/mushaf/50", "بحث", "إغلاق"), ("/mushaf/50", "خيارات", "إغلاق"),
      ("/mushaf/50", "الأذكار", "أذكار الصباح"), ("/", "الإعدادات", "حساب المواقيت"), ("/", "الصحبة", "صحبة"), ("/", "عمّان", "إغلاق"),
      ("/adhkar", "أذكار الصباح", "إغلاق"), ("/adhkar", "المسبحة", "رجوع"),
    ]
    for (k, (path, label, want)) in list.enumerated() {
      open(path)
      let b = find(label)
      guard b.waitForExistence(timeout: 6) else { print("TAP \(k) \(path) \(label) NOT FOUND"); shot("missing\(k)"); continue }
      let f = b.frame
      s.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
      let hit = find(want).waitForExistence(timeout: 4)
      shot("tap\(k)")
      var second = ""
      if !hit { s.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap(); second = find(want).waitForExistence(timeout: 4) ? "second tap opens" : "second tap nothing"; shot("again\(k)") }
      print("TAP \(k) \(path) \(label) \(Int(f.midX)),\(Int(f.midY)) \(hit ? "ONE TAP" : "MISSED") \(second)")
    }
  }
}
