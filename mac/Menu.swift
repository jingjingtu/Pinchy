import Cocoa
import Foundation

final class MenuApp: NSObject, NSApplicationDelegate {
    private var item: NSStatusItem!
    private let service = Process()
    private let requests=Pipe(), answers=Pipe()
    private let base = URL(string:"http://127.0.0.1:8765")!
    private var exiting = false
    private var started = false
    private var poll: Timer?

    func applicationDidFinishLaunching(_ notification: Notification) {
        item = NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
        if let icon = NSImage(named:"AppIcon") {
            icon.size = NSSize(width:19,height:19)
            item.button?.image = icon
        } else { item.button?.title = "Pinchy 小钳" }
        item.button?.toolTip = "Pinchy 小钳"
        let menu = NSMenu()
        for (label, action) in [("打开 Pinchy 小钳",#selector(openPanel)),("连接 iPhone",#selector(pair)),("开启鼠标与键盘权限",#selector(authorize)),("退出并断开连接",#selector(quit))] {
            let entry = menu.addItem(withTitle:label,action:action,keyEquivalent:"")
            entry.target = self
        }
        item.menu = menu
        do {
            let folder = try FileManager.default.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:true).appendingPathComponent("Pinchy")
            try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
            let root = Bundle.main.bundleURL.appendingPathComponent("Contents")
            service.executableURL = root.appendingPathComponent("MacOS/node")
            service.currentDirectoryURL = root.appendingPathComponent("Resources/app")
            service.arguments = ["server.mjs"]
            var env = ProcessInfo.processInfo.environment
            env["PINCHY_DATA"] = folder.path
            env["PINCHY_BRIDGE"] = root.appendingPathComponent("MacOS/bridge").path
            env["PINCHY_PARENT"] = String(ProcessInfo.processInfo.processIdentifier)
            env["PORT"] = "8765"
            env["NODE_OPTIONS"] = nil
            service.environment = env
            service.terminationHandler = { [weak self] _ in
                DispatchQueue.main.async {
                    guard let self = self, !self.exiting else { return }
                    self.fail("服务已停止。请检查端口 8765 是否已被其他程序占用，再重新打开。")
                }
            }
            service.standardOutput = requests
            service.standardInput = answers
            try service.run()
            readCommands(requests.fileHandleForReading, answers.fileHandleForWriting)
            let deadline = Date().addingTimeInterval(15)
            poll = Timer.scheduledTimer(withTimeInterval:0.4,repeats:true) { [weak self] timer in
                guard let self = self else { return }
                if Date() > deadline { self.fail("启动超时，请重新打开应用。"); return }
                let request = URLRequest(url:self.base.appendingPathComponent("ready"),timeoutInterval:1)
                URLSession.shared.dataTask(with:request){ data,_,_ in
                    guard let data = data, let info = try? JSONSerialization.jsonObject(with:data) as? [String:Any], info["pid"] as? Int32 == self.service.processIdentifier else {return}
                    DispatchQueue.main.async {
                        if self.started || self.exiting {return}
                        self.started = true
                        self.poll?.invalidate()
                        self.openPanel()
                    }
                }.resume()
            }
        } catch { fail(error.localizedDescription) }
    }
    func fail(_ message:String){
        if exiting {return}
        exiting = true
        poll?.invalidate()
        NSApp.activate(ignoringOtherApps:true)
        let alert = NSAlert()
        alert.messageText="Pinchy 小钳 启动失败"
        alert.informativeText=message
        alert.runModal()
        quit()
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {
        if started {openPanel()}
        return true
    }
    @objc func openPanel(){ NSWorkspace.shared.open(base.appendingPathComponent("admin")) }
    @objc func pair(){ NSWorkspace.shared.open(URL(string:"/admin?iphone",relativeTo:base)!.absoluteURL) }
    @objc func authorize(){
        _ = remoteInput.handle(["op":"request"])
        NSWorkspace.shared.open(URL(string:"x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")!)
    }
    @objc func quit(){ NSApp.terminate(nil) }
    func applicationWillTerminate(_ notification:Notification) {
        exiting = true
        remoteInput.release()
        if service.isRunning {service.terminate()}
    }
}
let app = NSApplication.shared
let delegate = MenuApp()
app.setActivationPolicy(.accessory)
app.delegate = delegate
app.run()
