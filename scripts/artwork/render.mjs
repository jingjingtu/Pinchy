// From the repository root, run node scripts/artwork/render.mjs on a Mac with Chrome.
import {chromium} from 'playwright-core'
import QRCode from 'qrcode'

const qr=await QRCode.toDataURL('https://github.com/jingjingtu/Pinchy',{width:360,margin:4,color:{dark:'#24212e'}})
const browser=await chromium.launch({channel:'chrome'})
try {
  for(const poster of [false,true]){
    const page=await browser.newPage({
      viewport:poster?{width:1080,height:1440}:{width:1280,height:640},
      deviceScaleFactor:poster?1:1.5
    })
    for(const en of [false,true]){
      const url=new URL('index.html',import.meta.url)
      if(en) url.searchParams.set('en','1')
      if(poster) url.searchParams.set('poster','1')
      await page.goto(url.href)
      await page.evaluate(async src=>{
        document.getElementById('qr').src=src
        await document.fonts.ready
        await Promise.all([...document.images].map(img=>img.decode()))
      },qr)
      const name=(poster?'poster':'pinchy')+(en?'-en':'')
      await page.screenshot({path:'docs/'+name+'.jpg',type:'jpeg',quality:95})
    }
    await page.close()
  }
} finally {
  await browser.close()
}
