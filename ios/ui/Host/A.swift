import SwiftUI
import WebKit
import LinkPresentation
let web = WKWebView(frame: .zero)
final class Source: NSObject, UIActivityItemSource {
  let u: URL; init(_ u: URL) { self.u = u }
  func activityViewControllerPlaceholderItem(_ c: UIActivityViewController) -> Any { u }
  func activityViewController(_ c: UIActivityViewController, itemForActivityType t: UIActivity.ActivityType?) -> Any? { u }
  func activityViewControllerLinkMetadata(_ c: UIActivityViewController) -> LPLinkMetadata? { let m = LPLinkMetadata(); m.originalURL = u; m.url = u; m.title = web.title; return m }
}
struct Web: UIViewRepresentable { func makeUIView(context: Context) -> WKWebView { web }; func updateUIView(_ v: WKWebView, context: Context) {} }
func top() -> UIViewController { (UIApplication.shared.connectedScenes.first as! UIWindowScene).windows.first!.rootViewController! }
@main struct A: App { var body: some Scene { WindowGroup { VStack {
  HStack {
    ForEach(["https://hidaya-pearl.vercel.app/", "http://localhost:5180/"], id: \.self) { u in Button("load " + String(u.suffix(6))) { web.load(URLRequest(url: URL(string: u)!)) }.font(.caption) }
    Button("shareA") { top().present(UIActivityViewController(activityItems: [web.url!, web], applicationActivities: nil), animated: true) }
    Button("shareC") { top().present(UIActivityViewController(activityItems: [web.url!], applicationActivities: nil), animated: true) }
    Button("shareD") { top().present(UIActivityViewController(activityItems: [Source(web.url!)], applicationActivities: nil), animated: true) }
    Button("shareB") { top().present(UIActivityViewController(activityItems: [Source(web.url!), web], applicationActivities: nil), animated: true) }
  }
  Web() } } } }
