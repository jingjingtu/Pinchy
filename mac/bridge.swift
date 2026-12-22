import Cocoa
import ApplicationServices
import Vision
func out(_ s:String) -> Never {print(s);exit(0)}
let mode = CommandLine.arguments.dropFirst().first ?? "status"
if mode=="access" {out(AXIsProcessTrusted() ? (CGPreflightScreenCaptureAccess() ? "ok":"screen"):"ax")}
guard AXIsProcessTrusted() else {out("ax")}
guard let app = NSRunningApplication.runningApplications(withBundleIdentifier:"com.tencent.meeting").first else {out("closed")}
let pid=app.processIdentifier
let root=AXUIElementCreateApplication(pid)
func val(_ el:AXUIElement,_ key:String)->CFTypeRef?{
    var v:CFTypeRef?
    AXUIElementCopyAttributeValue(el,key as CFString,&v)
    return v
}
func txt(_ e:AXUIElement,_ k:String)->String {val(e,"AX"+k) as? String ?? ""}
func check()->String {
    let wins=val(root,"AXWindows") as? [AXUIElement] ?? []
    var other=false
    for w in wins {
        let title=txt(w,"Title")
        if title != "腾讯会议" {
            // A tiny empty hover tooltip is also reported as an AXSystemDialog.
            var size=CGSize.zero
            if title.isEmpty,txt(w,"Subrole")=="AXSystemDialog",children(w).isEmpty,
               let v=val(w,"AXSize"),AXValueGetValue(v as! AXValue,.cgSize,&size),
               size.width>0,size.height>0,size.width<=120,size.height<=60 {continue}
            other=true
            continue
        }
        let fields=(val(w,"AXChildren") as? [AXUIElement] ?? []).filter{txt($0,"Role")=="AXStaticText"}.map{txt($0,"Value").trimmingCharacters(in:.whitespacesAndNewlines)}
        let number=fields.first{$0.range(of:"^[0-9]{3,4}[- ]?[0-9]{3}[- ]?[0-9]{3,4}$",options:.regularExpression) != nil}
        if let n=number {return (fields.contains(where:{$0.contains("快速会议")}) ? "live:":"busy:")+n.filter{$0.isNumber}}
        if fields.contains(where:{$0.contains("快速会议")}) {return "busy"}
    }
    return other ? "dialog":"ready"
}
func windowsAX() -> [AXUIElement] { val(root,"AXWindows") as? [AXUIElement] ?? [] }
func children(_ e:AXUIElement) -> [AXUIElement] { val(e,"AXChildren") as? [AXUIElement] ?? [] }
func joinWindow() -> AXUIElement? {windowsAX().first{txt($0,"Title")=="加入会议"}}
func boolAttr(_ e:AXUIElement,_ key:String) -> Bool? { (val(e,"AX"+key) as? NSNumber)?.boolValue }
func press(_ e:AXUIElement)->Bool {AXUIElementPerformAction(e,"AXPress" as CFString) == .success}
func formSubmit(_ target:String, dry:Bool) -> Never {
    guard target.range(of:"^[0-9]{9,10}$",options:.regularExpression) != nil else {out("invalid")}
    guard let w=joinWindow(),app.isActive,check()=="dialog" else {out("focus")}
    let inputs=children(w)
    guard let field=inputs.first(where:{txt($0,"Role")=="AXTextField" && [txt($0,"Title"),txt($0,"Description")].contains("请输入会议号")}),
          let button=inputs.first(where:{txt($0,"Role")=="AXButton" && txt($0,"Title")=="加入会议"}) else {out("form")}
    func readCode()->String {txt(field,"Value").filter{$0.isNumber}}
    guard readCode().isEmpty || readCode()==target else {out("changed")}
    AXUIElementSetAttributeValue(field,"AXFocused" as CFString,kCFBooleanTrue)
    guard AXUIElementSetAttributeValue(field,"AXValue" as CFString,target as CFString) == .success else {out("field")}
    usleep(420000)
    guard readCode()==target else {out("field")}
    let toggles=["入会开启摄像头","入会开启麦克风"].compactMap{key in inputs.first{txt($0,"Role")=="AXCheckBox" && txt($0,"Title")==key}}
    guard toggles.count==2 else{out("privacy")}
    for e in toggles where boolAttr(e,"Value")==true {
        guard app.isActive,press(e) else {out("privacy")}
        usleep(200000)
    }
    for _ in 0..<15 {
        if boolAttr(button,"Enabled")==true {break}
        usleep(100000)
    }
    guard boolAttr(button,"Enabled")==true else {out("disabled")}
    guard app.isActive,check()=="dialog",let same=joinWindow(),CFEqual(same,w),readCode()==target else {out("changed")}
    guard toggles.allSatisfy({boolAttr($0,"Value")==false}) else {out("privacy")}
    if dry {out("prepared")}
    guard press(button) else {out("uncertain")}
    out("sent")
}
func joinFeedback()->String {
    let current=check()
    if current.hasPrefix("busy:") || current.hasPrefix("live:"){return current}
    for w in windowsAX() where txt(w,"Title") != "腾讯会议" {
        let values=([w]+children(w)).flatMap{e in [txt(e,"Title"),txt(e,"Value"),txt(e,"Description")]}
        for s in values {
            if s.contains("会议不存在") || s.contains("会议已结束") || s.contains("无效的会议") || s.contains("会议号有误") || s.contains("会议号不存在") || s.contains("会议已过期"){return "invalid"}
            if s.contains("入会密码") || s.contains("输入密码"){return "password"}
            if s.contains("等候室") || s.contains("等待主持人"){return "waiting"}
            if s.contains("无法加入") || s.contains("禁止入会") || s.contains("会议已锁定"){return "denied"}
        }
    }
    return current
}
if mode=="joinStatus"{out(joinFeedback())}
if mode=="joinSubmit" || mode=="joinDry" {
    formSubmit(readLine() ?? "",dry:mode=="joinDry")
}

let status=check()
if mode=="status" || status != "ready" {out(status)}
guard mode=="create" || mode=="probe" || mode=="joinOpen" else {out("unknown")}
guard CGPreflightScreenCaptureAccess() else {out("screen")}
guard app.isActive else {out("focus")}
func windows()->[[String:Any]] {
    (CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements], kCGNullWindowID) as? [[String:Any]] ?? []).filter{$0[kCGWindowOwnerPID as String] as? Int == Int(pid)}
}
let list=windows()
for item in list {
    guard let id=item[kCGWindowNumber as String] as? Int,let bounds=CGRect(dictionaryRepresentation:item[kCGWindowBounds as String] as! CFDictionary),bounds.width>=640,bounds.height>=420 else {continue}
    let proc=Process()
    proc.executableURL=URL(fileURLWithPath:"/usr/sbin/screencapture")
    let file=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString+".png")
    defer {try? FileManager.default.removeItem(at:file)}
    proc.arguments=["-x","-o","-l",String(id),file.path]
    try? proc.run()
    proc.waitUntilExit()
    guard proc.terminationStatus==0,let img=NSImage(contentsOf:file)?.cgImage(forProposedRect:nil,context:nil,hints:nil) else{continue}
    let req=VNRecognizeTextRequest()
    req.recognitionLanguages=["zh-Hans","en-US"]
    try? VNImageRequestHandler(cgImage:img).perform([req])
    var quick:CGPoint?,join:CGPoint?
    for row in req.results ?? [] {
      guard let s=row.topCandidates(1).first?.string else {continue}
      let b=row.boundingBox
      let pt=CGPoint(x:bounds.minX+b.midX*bounds.width,y:bounds.minY+(1-b.midY)*bounds.height)
      if s.hasPrefix("快速会议") && s.count<=6 {quick=pt}
      if s=="加入会议" {join=pt}
    }
    guard let q=quick,let j=join, abs(q.y-j.y)<9,q.x-j.x>70,q.x-j.x<180 else {continue}
    guard app.isActive,check()=="ready", let current=windows().first(where:{$0[kCGWindowNumber as String] as? Int==id}),CGRect(dictionaryRepresentation:current[kCGWindowBounds as String] as! CFDictionary)==bounds else {out("focus")}
    if mode=="probe"{out("located")}
    let point=mode=="joinOpen" ? CGPoint(x:j.x,y:j.y-42) : CGPoint(x:q.x-3,y:q.y)
    var hit:AXUIElement?
    AXUIElementCopyElementAtPosition(AXUIElementCreateSystemWide(),Float(point.x),Float(point.y),&hit)
    var owner:pid_t=0
    guard let hit=hit,AXUIElementGetPid(hit,&owner) == .success,owner==pid else {out("focus")}
    for type in [CGEventType.mouseMoved,.leftMouseDown,.leftMouseUp] {
      let event=CGEvent(mouseEventSource:nil,mouseType:type,mouseCursorPosition:point,mouseButton:.left)
      event?.setIntegerValueField(.mouseEventClickState,value:1)
      event?.post(tap:.cghidEventTap)
      usleep(55000)
    }
    out("sent")
}
out("unavailable")
