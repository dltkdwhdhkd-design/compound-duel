import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canPlayHere, fallbackURL, gameOrigin, pagesOrigin, projectKey, requestRoom, roomEndpoint } from './pages.mjs'

test('room and volume settings stay within the game path',()=>{
  assert.equal(projectKey('/school/game/index.html'), projectKey('/school/game/'))
  assert.notEqual(projectKey('/first/game/'),projectKey('/second/game/'))
})
test('offline and foreign origins do not contact the API',async()=>{
  let called=0
  for (const origin of ['null','file://','http://localhost','https://sample.github.io']) {
    assert.equal(await canPlayHere(origin,()=>{called++}),false)
  }
  assert.equal(called,0)
})
test('fallback links only include a valid code or lobby mode',()=>{
  assert.equal(fallbackURL('join','987654'),gameOrigin+'/?room=987654')
  assert.equal(fallbackURL('join','abc'),gameOrigin+'/?mode=join')
  assert.equal(fallbackURL('join','123456&token=leak'),gameOrigin+'/?mode=join')
  assert.equal(fallbackURL('create','123456'),gameOrigin+'/?mode=create')
})
test('the first cross-origin check sends neither credentials nor participant data',async()=>{
  let data
  const request=async(url,init)=>{
    data={url,init}
    return Response.json({ok:true})
  }
  assert.equal(await canPlayHere(pagesOrigin,request),true)
  assert.equal(data.url,roomEndpoint)
  assert.equal(data.init.credentials,'omit')
  assert.equal(data.init.method,'POST')
  assert.equal(data.init.mode,'cors')
  assert.equal(data.init.headers['content-type'],'application/json')
  assert.deepEqual(JSON.parse(data.init.body),{op:'ping'})
})
test('an unavailable service can fall back before the first write',async()=>{
  for (const fail of [
    ()=>Promise.reject(Error('offline')),
    ()=>Response.json({error:'unavailable'},{status:500}),
    ()=>Response.json({ok:false}),
    ()=>new Response('<!doctype html>')
  ]) assert.equal(await canPlayHere(pagesOrigin,fail),false)
})
test('a failed write is never repeated',async()=>{
  let count=0
  const request=async()=>{count++;throw new Error('ambiguous')}
  await assert.rejects(requestRoom({op:'join',team:0,code:'987654',name:'Na'},request))
  assert.equal(count,1)
})
