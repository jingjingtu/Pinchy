// Do not send text anywhere automatically. The only external path is a second,
// explicit click on a labeled Google Translate button.
export function languagePair(text) {
  return /\p{Script=Han}/u.test(text)
    ? { sourceLanguage: 'zh', targetLanguage: 'en' }
    : { sourceLanguage: 'en', targetLanguage: 'zh' }
}

export function googleURL(text, pair) {
  const iso = lang => lang === 'zh' ? 'zh-CN' : 'en'
  const url = new URL('https://translate.google.com/')
  url.search = new URLSearchParams({
    sl: iso(pair.sourceLanguage), tl: iso(pair.targetLanguage), text, op: 'translate'
  })
  return url.href
}

export function translationTools(form) {
  const field = form.querySelector('textarea')
  const box = document.createElement('details')
  box.className = 'translation'
  box.innerHTML = `
    <summary>中英互译 <span>中文 ⇄ EN</span></summary>
    <div class="translation-row">
      <button type="button" class="pair-lang" aria-label="切换翻译方向"></button>
      <button type="button" class="local-tr">本机翻译</button>
    </div>
    <small aria-live="polite" class="tr-note"></small>
    <div class="tr-output" hidden><p></p><button type="button">使用译文</button></div>
    <div class="online-tr"><button type="button">Google 翻译 ↗</button>
    <small>点击后才会把当前文字发送给 Google，在新网页查看译文。请勿输入敏感信息。</small></div>`
  form.after(box)
  const el = selector => box.querySelector(selector)
  const local = el('.local-tr'), change = el('.pair-lang'), online = el('.online-tr button')
  const note = el('.tr-note'), result = el('.tr-output')
  let pair = languagePair(field.value), manual = false, generation = 0
  function refresh() {
    generation++
    const text = field.value.trim()
    if (!manual || !text) { manual = false; pair = languagePair(text) }
    change.textContent = pair.sourceLanguage === 'zh' ? '中文 → EN ⇄' : 'EN → 中文 ⇄'
    result.hidden = true
    el('.tr-output p').textContent = ''
    local.hidden = !window.Translator?.create
    local.disabled = online.disabled = !text
    note.textContent = !text ? '请先在上方输入文字。' : local.hidden
      ? '当前浏览器不支持本机翻译，可选用下方网页翻译。'
      : '由当前浏览器处理，首次使用可能需要下载语言包。'
  }
  change.onclick = () => {
    manual = true
    pair = {sourceLanguage:pair.targetLanguage,targetLanguage:pair.sourceLanguage}
    refresh()
  }
  local.onclick = async () => {
    const id = ++generation, source = field.value
    let engine
    const controller = new AbortController()
    const deadline = setTimeout(() => {
      controller.abort()
      if (id !== generation) return
      generation++
      local.disabled = false
      note.textContent = '语言包准备超时。请检查网络后重试，或选择网页翻译。'
    }, 45000)
    result.hidden = true
    local.disabled = true
    note.textContent = '正在准备语言包…'
    try {
      engine = await window.Translator.create({
        ...pair, signal:controller.signal,
        monitor(monitor) {
          monitor.addEventListener('downloadprogress', event => {
            if (id === generation) note.textContent = '正在下载语言包 ' + Math.round(event.loaded*100) + '%'
          })
        }
      })
      if (id !== generation) return
      const text = await engine.translate(source)
      if (id !== generation || source !== field.value) return
      if (!text.trim()) throw Error('empty')
      el('.tr-output p').textContent = text
      const tooLong = text.length > field.maxLength
      el('.tr-output button').disabled = tooLong
      result.hidden = false
      note.textContent = tooLong ? '译文超出输入长度，请分段翻译。' : '翻译完成，确认后可替换上方文字。'
    } catch {
      if (id === generation) note.textContent = '本机翻译暂不可用，可重试或选择网页翻译。'
    } finally {
      clearTimeout(deadline)
      engine?.destroy?.()
      if (id === generation) local.disabled = false
    }
  }
  el('.tr-output button').onclick = () => {
    field.value = el('.tr-output p').textContent
    manual = false
    field.dispatchEvent(new Event('input', {bubbles:true}))
    box.open = false
    field.focus()
  }
  online.onclick = () => {
    if (field.value.trim()) window.open(googleURL(field.value, pair),'_blank','noopener,noreferrer')
  }
  field.addEventListener('input', refresh)
  box.addEventListener('toggle', refresh)
  refresh()
}
