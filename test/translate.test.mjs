import {test} from 'node:test'
import assert from 'node:assert/strict'
import {languagePair,googleURL} from '../public/translate.js'

test('Chinese and English translation directions',()=>{
  assert.deepEqual(languagePair('你好 Mac'),{sourceLanguage:'zh',targetLanguage:'en'})
  assert.deepEqual(languagePair('Hello!'),{sourceLanguage:'en',targetLanguage:'zh'})
})
test('External translation is a fixed destination with correctly encoded text',()=>{
  for(const text of ['收到了 100% & #1','Hello? &tl=fr#example']){
    const url=new URL(googleURL(text,languagePair(text)))
    assert.equal(url.origin,'https://translate.google.com')
    assert.equal(url.searchParams.get('text'),text)
    assert.equal(url.searchParams.get('tl'),text.startsWith('Hello')?'zh-CN':'en')
  }
})
