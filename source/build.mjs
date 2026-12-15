import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
// Pages can cache the existing artwork and fonts across game updates.
// The default build still embeds everything for offline play.
const pages = process.argv.includes('--pages')
const read = name => readFile(join(root, name), 'utf8')
const require = createRequire(import.meta.url)
async function assetURL(name, mime) {
  if (pages && name !== 'favicon.svg') return './source/public/' + name
  const bytes = await readFile(join(root, 'public', name))
  return 'data:' + mime + ';base64,' + bytes.toString('base64')
}
const result = await build({
  absWorkingDir:root, entryPoints:['app/main.jsx'], write:false, bundle:true,
  jsx:'automatic', minify:true, charset:'utf8', target:['es2020'], platform:'browser',
  format:'iife', legalComments:'inline', define:{'process.env.NODE_ENV':'"production"'}
})
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
let css = await read('app/globals.css')
for(const name of ['Galmuri11-Bold.woff2','Galmuri11.woff2']) {
  css=css.replaceAll('/'+name,await assetURL(name,'font/woff2'))
}
const photo=await assetURL('lab.png','image/png')
css=':root{--lab-art:url("'+photo+'")}\n'+css.replaceAll('url(/lab.png)','var(--lab-art)')
const licenses = [
  'Galmuri\n'+await read('public/LICENSE.txt'),
  'QR Code Generator\n'+await read('public/qrcode.LICENSE.txt')
]
for(const name of ['react','react-dom','scheduler','lucide-react']) {
  const dir=dirname(require.resolve(name+'/package.json'))
  licenses.push(name+'\n'+await readFile(join(dir,'LICENSE'),'utf8'))
}
const markup = [
  '<!doctype html>', '<html lang="ko">','<head>',
  '<meta charset="utf-8">','<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta name="theme-color" content="#0a0835">','<meta name="robots" content="noindex,nofollow">',
  '<meta name="referrer" content="no-referrer">',
  '<title>화합물 대전</title>',
  '<meta name="description" content="원자 카드를 모아 분자를 만들고, 반응식으로 겨루는 네 모둠 과학 카드 게임">',
  '<link rel="icon" href="'+await assetURL('favicon.svg','image/svg+xml')+'">',
  '<style>'+css+'</style>','</head>','<body>',
  '<div id="game-root"></div>',
  '<noscript>게임을 실행하려면 브라우저에서 자바스크립트를 사용하도록 설정하세요.</noscript>',
  '<script>'+js+'</script>',
  '<script type="text/plain" id="third-party-licenses">'+licenses.join('\n\n').replace(/<\/script/gi,'<\\/script')+'</script>',
  '</body>','</html>',''
].join('\n')
const output = pages ? '../index.html' : 'dist/index.html'
if (!pages) await mkdir(join(root,'dist'), {recursive:true})
await writeFile(join(root,output),markup)
console.log(output, Buffer.byteLength(markup),'bytes')
