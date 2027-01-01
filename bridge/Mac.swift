import AppKit
import WebKit
import UniformTypeIdentifiers

final class RejectRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

final class Table: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    let test = CommandLine.arguments.contains("--check")
    var window: NSWindow!
    var sharePicker: NSSharingServicePicker?
    var browser: WKWebView!
    var index: URL!
    let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.timeoutIntervalForRequest = 11
        config.timeoutIntervalForResource = 12
        return URLSession(configuration: config, delegate:RejectRedirects(), delegateQueue:OperationQueue.main)
    }()
    func applicationDidFinishLaunching(_ notification: Notification) {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        if test {
            let stub = """
            Object.defineProperty(document,'hidden',{get(){return false}});
            window.requestAnimationFrame=callback=>{window.nextFrame=callback;return 1};
            """
            cfg.userContentController.addUserScript(WKUserScript(source:stub,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        }
        cfg.userContentController.addScriptMessageHandler(self, contentWorld:.page, name:"harbour")
        let size = NSRect(x:0, y:0, width:1280, height:720)
        browser = WKWebView(frame:size, configuration:cfg)
        browser.navigationDelegate = self
        window = NSWindow(contentRect:size, styleMask:[.titled,.resizable,.miniaturizable,.closable], backing:.buffered, defer:false)
        window.title = "雾港夜局"
        window.backgroundColor = NSColor(calibratedRed:0.04,green:0.05,blue:0.09,alpha:1)
        window.minSize = NSSize(width:800,height:488)
        window.contentView = browser
        window.isReleasedWhenClosed = false
        window.center()
        index = Bundle.main.resourceURL!.appendingPathComponent("game/index.html").standardizedFileURL
        if !test {
            let main = NSMenu()
            let app = NSMenuItem()
            main.addItem(app)
            let submenu = NSMenu()
            submenu.addItem(withTitle:"退出雾港夜局",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
            app.submenu = submenu
            let edit = NSMenuItem()
            main.addItem(edit)
            let editing = NSMenu(title:"编辑")
            for (name,action,key) in [("撤销","undo:","z"),("剪切","cut:","x"),("复制","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")] {
                editing.addItem(withTitle:name,action:NSSelectorFromString(action),keyEquivalent:key)
            }
            edit.submenu = editing
            NSApplication.shared.mainMenu = main
            window.makeKeyAndOrderFront(nil)
            NSApplication.shared.activate(ignoringOtherApps:true)
        } else {
            DispatchQueue.main.asyncAfter(deadline:.now()+30){exit(10)}
        }
        browser.loadFileURL(index,allowingReadAccessTo:index.deletingLastPathComponent())
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.navigationType == .linkActivated,
           navigationAction.sourceFrame.isMainFrame,
           webView.url?.standardizedFileURL == index,
           let url = navigationAction.request.url,
           url.absoluteString == "https://x.com/kayshen_xu" {
            decisionHandler(.cancel)
            if !test {NSWorkspace.shared.open(url)}
            return
        }
        decisionHandler(navigationAction.request.url?.standardizedFileURL == index ? .allow:.cancel)
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard test else {return}
        // Offscreen smoke check. It cannot access external endpoints.
        let js = """
        const wait = t=>new Promise(r=>setTimeout(r,t));
        const by = k=>document.getElementById(k);
        for(let i=0;i<50&&!by('status').hidden;i++)await wait(90);
        if(!by('status').hidden)return by('status').textContent;
        if(!window.harbourHost)return 'bridge missing';
        const links=[...document.querySelectorAll('a.creator-link')];
        if(links.length!==3||links.some(a=>a.href!=='https://x.com/kayshen_xu'||a.target!=='_self'))return 'creator links missing';
        if(!window.nextFrame)return 'tick missing';
        nextFrame(50);
        if(!by('status').hidden)return by('status').textContent;
        const frame=by('play').toDataURL('image/png');
        if(frame.length<24000)return 'empty frame';
        window.harbourHost.settings();
        if(!by('settings').open)return 'dialog error';
        if(port) {
          by('base').value='http://127.0.0.1:'+port+'/v1';
          by('model').value='nova-dry-run';
          by('secret').value='fake-game-token';
          for (let b of document.querySelectorAll('[data-api]')){
            b.click();by('probe').click();
            for(let i=0;i<90&&by('probe').disabled;i++)await wait(100);
            if(!by('msg').classList.contains('ok'))return by('msg').textContent;
          }
          by('copy').click();by('apply').click();
          if(window.harbourHost.count()!==3)return 'seats mismatch';
          const npc=window.fogNPCs;
          if(!npc||npc.enabled(1)||npc.enabled(2)||npc.enabled(3))return 'room did not start offline';
          npc.edit(2,()=>{});
          by('copy').click();
          by('apply').click();
          if(!npc.enabled(2)||npc.enabled(3)||npc.enabled(1))return 'wrong room seat';
          npc.edit(2,()=>{});
          by('resetAll').click();
          if(npc.enabled(2)||window.harbourHost.count()!==3)return 'room leaked into solo';
          npc.destroy();
        } else {by('x').click()}
        if(!window.fogFriends)return 'rooms shell not loaded';
        window.fogFriends.showScore({won:true,online:false,round:5,hits:2,checks:2,bluffs:3,escaped:2});
        for(let i=0;i<50&&by('save-score').disabled;i++)await wait(80);
        if(by('save-score').disabled || by('score-card').toDataURL('image/png').length<50000)return 'score error';
        by('score-close').click();
        if(testRoom) {
          window.fogFriends.open();by('host-room').click();
          for(let i=0;i<160&&!window.fogFriends.table?.ready;i++)await wait(100);
          if(!window.fogFriends.table?.ready)return 'room smoke test: '+by('room-message').textContent;
          window.fogFriends.table.close();
        }
        return frame;
        """
        let port = Int(ProcessInfo.processInfo.environment["FOG_TEST_PORT"] ?? "") ?? 0
        browser.callAsyncJavaScript(js,arguments:["port":port,"testRoom":ProcessInfo.processInfo.environment["FOG_TEST_ROOM"]=="1"],in:nil,in:.page) { result in
            switch result {
            case .success(let value):
                if let raw=value as? String, raw.hasPrefix("data:image/png;base64,"),
                    let png=Data(base64Encoded:String(raw.dropFirst(22))) {
                    if let target=ProcessInfo.processInfo.environment["FOG_TEST_FRAME"] {
                        try? png.write(to:URL(fileURLWithPath:target))
                    }
                    print("WKWebView ready · PNG bytes",png.count)
                    exit(0)
                }
                print(value)
                exit(4)
            case .failure(let error):
                print("WKWebView", error)
                exit(5)
            }
        }
    }
    func userContentController(_ userContentController: WKUserContentController,didReceive message: WKScriptMessage,replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, browser.url?.standardizedFileURL == index,
              let call = message.body as? [String:Any] else {
            replyHandler(nil,"Invalid request")
            return
        }
        if let encoded = (call["saveReport"] ?? call["shareReport"]) as? String {
            guard !test, encoded.hasPrefix("data:image/png;base64,"), encoded.count<16000000,
                  let data=Data(base64Encoded:String(encoded.dropFirst(22))),
                  let photo=NSImage(data:data) else {replyHandler(nil,"Invalid card");return}
            if call["shareReport"] != nil {
                sharePicker=NSSharingServicePicker(items:[photo])
                sharePicker?.show(relativeTo:browser.bounds,of:browser,preferredEdge:.minY)
                replyHandler(["saved":true],nil)
            } else {
                let panel=NSSavePanel()
                panel.nameFieldStringValue="雾港夜局-战报.png"
                panel.allowedContentTypes=[.png]
                panel.beginSheetModal(for:window){ result in
                    guard result == .OK,let url=panel.url else {replyHandler(["saved":false],nil);return}
                    do {try data.write(to:url,options:.atomic);replyHandler(["saved":true],nil)}
                    catch {replyHandler(nil,"Save failed")}
                }
            }
            return
        }
        guard let str = call["url"] as? String,
              let url = URL(string:str), let host = url.host,
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil,
              let kind = call["protocol"] as? String,
              let path = ["anthropic":"/messages","chat":"/chat/completions","responses":"/responses"][kind],
              url.path.hasSuffix(path),
              url.scheme == "https" || (url.scheme == "http" && ["localhost","127.0.0.1","::1","[::1]"].contains(host)),
              !test || host=="127.0.0.1",
              let payload = call["body"] as? [String:Any],
              let data = try? JSONSerialization.data(withJSONObject:payload), data.count<32768,
              let key = call["key"] as? String, key.rangeOfCharacter(from:.newlines)==nil else {
            replyHandler(["status":400],nil)
            return
        }
        var request = URLRequest(url:url)
        request.httpMethod = "POST"
        request.httpBody = data
        request.setValue("application/json",forHTTPHeaderField:"Content-Type")
        if kind=="anthropic" {
            request.setValue("2023-06-01",forHTTPHeaderField:"anthropic-version")
            if !key.isEmpty {request.setValue(key,forHTTPHeaderField:"x-api-key")}
        } else if !key.isEmpty {request.setValue("Bearer "+key,forHTTPHeaderField:"Authorization")}
        session.dataTask(with:request){ bytes, response, error in
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            guard error==nil,status==200,let bytes=bytes,bytes.count<=262144,
                  let raw = String(data:bytes,encoding:.utf8) else {
                replyHandler(["status":status,"raw":""],nil)
                return
            }
            replyHandler(["status":200,"raw":raw],nil)
        }.resume()
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
}
let app=NSApplication.shared
let table=Table()
app.setActivationPolicy(table.test ? .prohibited:.regular)
app.delegate=table
app.run()
