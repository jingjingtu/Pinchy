import Cocoa
import ApplicationServices

// Only fixed input operations are accepted. No subprocess, shell or clipboard access.
final class RemoteInput {
    private var dragging = false
    private var deadline: DispatchWorkItem?
    private let keys: [String:CGKeyCode] = [
        "enter":36, "space":49, "tab":48, "backspace":51, "esc":53,
        "left":123, "right":124, "up":126, "down":125,
        "next":124, "prev":123, "exit":53
    ]
    private func point() -> CGPoint { CGEvent(source:nil)?.location ?? .zero }
    private func pointer(_ type:CGEventType, _ p:CGPoint, right:Bool=false, clicks:Int=1){
        let e = CGEvent(mouseEventSource:nil,mouseType:type,mouseCursorPosition:p,mouseButton:right ? .right : .left)
        e?.setIntegerValueField(.mouseEventClickState,value:Int64(clicks))
        e?.post(tap:.cghidEventTap)
    }
    func release(){
        deadline?.cancel()
        if dragging {pointer(.leftMouseUp,point());dragging=false}
    }
    private func resetTimer(){
        deadline?.cancel()
        let item = DispatchWorkItem { [weak self] in self?.release() }
        deadline = item
        DispatchQueue.main.asyncAfter(deadline:.now()+2,execute:item)
    }
    private func press(_ code:CGKeyCode, _ units:[UniChar] = []){
        for down in [true,false] {
            let e = CGEvent(keyboardEventSource:nil,virtualKey:code,keyDown:down)
            e?.flags = []
            if !units.isEmpty { e?.keyboardSetUnicodeString(stringLength:units.count,unicodeString:units) }
            e?.post(tap:.cghidEventTap)
        }
    }
    func handle(_ input:[String:Any]) -> String {
        guard let op = input["op"] as? String else {return "invalid"}
        if op == "request" {
            let options=[kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String:true] as CFDictionary
            _ = AXIsProcessTrustedWithOptions(options)
        }
        guard AXIsProcessTrusted() else {release();return "ax"}
        if op == "status" || op == "request" {return "ok"}
        if op == "release" {release();return "ok"}
        if let info = CGSessionCopyCurrentDictionary() as? [String:Any],
           info["CGSSessionScreenIsLocked"] as? Bool == true || info["kCGSessionOnConsoleKey"] as? Bool == false {
            release();return "locked"
        }
        let p=point()
        switch op {
        case "move","scroll":
            guard let x=input["x"] as? Double, let y=input["y"] as? Double, abs(x)<=600,abs(y)<=600 else {return "invalid"}
            if op == "scroll" {
                CGEvent(scrollWheelEvent2Source:nil,units:.pixel,wheelCount:2,wheel1:Int32(y),wheel2:Int32(x),wheel3:0)?.post(tap:.cghidEventTap)
            } else {
                let next=CGPoint(x:p.x+x,y:p.y+y)
                var ids=[CGDirectDisplayID](repeating:0,count:32), n:UInt32=0
                CGGetActiveDisplayList(UInt32(ids.count),&ids,&n)
                let targets=ids.prefix(Int(n)).map { CGDisplayBounds($0) }.map { b in
                    CGPoint(x:max(b.minX,min(b.maxX-1,next.x)),y:max(b.minY,min(b.maxY-1,next.y)))
                }
                let dest=targets.min { hypot($0.x-next.x,$0.y-next.y)<hypot($1.x-next.x,$1.y-next.y) } ?? next
                pointer(dragging ? .leftMouseDragged : .mouseMoved,dest)
                if dragging { resetTimer() }
            }
        case "hold":
            if !dragging {pointer(.leftMouseDown,p);dragging=true}
            resetTimer()
        case "click","rightClick","double":
            release()
            let right=op=="rightClick"
            for i in 1...(op=="double" ? 2 : 1) {
                pointer(right ? .rightMouseDown : .leftMouseDown,p,right:right,clicks:i)
                pointer(right ? .rightMouseUp : .leftMouseUp,p,right:right,clicks:i)
            }
        case "text":
            guard let text=input["text"] as? String, !text.isEmpty,text.utf16.count<=500 else {return "invalid"}
            guard text.allSatisfy({String($0).utf16.count <= 16}) else {return "invalid"}
            var chunk=[UniChar]()
            for c in text {
                let u=Array(String(c).utf16)
                if chunk.count+u.count>16 {if !chunk.isEmpty {press(0,chunk)};chunk=[]}

                chunk += u
            }
            if !chunk.isEmpty {press(0,chunk)}
        case "key","slide":
            guard let name=input["key"] as? String,let code=keys[name] else {return "invalid"}
            press(code)
        default:return "invalid"
        }
        return "ok"
    }
}

let remoteInput=RemoteInput()
func readCommands(_ channel:FileHandle,_ output:FileHandle){
    DispatchQueue.global(qos:.userInitiated).async {
        var pending=Data()
        while true {
            let data=channel.availableData
            if data.isEmpty {break}
            pending.append(data)
            while let end=pending.firstIndex(of:10){
                let line=pending.prefix(upTo:end)
                pending.removeSubrange(...end)
                guard let json=try? JSONSerialization.jsonObject(with:line) as? [String:Any],let id=json["pinch"] as? Int else {continue}
                DispatchQueue.main.async {
                    let result=remoteInput.handle(json)
                    output.write(Data("\(id) \(result)\n".utf8))
                }
            }
        }
        DispatchQueue.main.async {
            remoteInput.release()
            #if !PINCHY_MENU
            exit(0)
            #endif
        }
    }
}
#if !PINCHY_MENU
readCommands(.standardInput,.standardOutput)
dispatchMain()
#endif
