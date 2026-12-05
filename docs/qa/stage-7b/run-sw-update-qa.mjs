import fs from 'fs';
import path from 'path';
import http from 'http';
import { chromium } from 'file:///C:/Users/john marc comeros/node_modules/playwright/index.mjs';

const root = path.resolve('docs/qa/stage-7b/sw-test');
const aDir = path.join(root,'build-a');
const bDir = path.join(root,'build-b');
const dist = path.resolve('dist');
fs.rmSync(root,{recursive:true,force:true});
fs.mkdirSync(root,{recursive:true});
fs.cpSync(dist, aDir, {recursive:true});
fs.cpSync(dist, bDir, {recursive:true});
// Build B: change SW version and a visible marker in index.html
let sw = fs.readFileSync(path.join(bDir,'sw.js'),'utf8');
sw = sw.replace("const VERSION = 'gradex-shell-v1';", "const VERSION = 'gradex-shell-v2';");
fs.writeFileSync(path.join(bDir,'sw.js'), sw);
let html = fs.readFileSync(path.join(bDir,'index.html'),'utf8');
html = html.replace('<title>Gradex — Grades. Progress. Simplified.</title>','<title>Gradex — Grades. Progress. Simplified. (v2)</title>');
fs.writeFileSync(path.join(bDir,'index.html'), html);

let activeDir = aDir;
function serve(dir){
  return http.createServer((req,res)=>{
    const urlPath = decodeURIComponent((req.url||'/').split('?')[0]);
    let filePath = path.join(dir, urlPath === '/' ? '/index.html' : urlPath);
    if(!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()){
      // SPA fallback for navigations
      if(!path.extname(urlPath)) filePath = path.join(dir,'index.html');
    }
    if(!fs.existsSync(filePath)){ res.statusCode=404; res.end('not found'); return; }
    const ext = path.extname(filePath).toLowerCase();
    const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
    res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', ext==='.html' || ext==='.js' && urlPath==='/sw.js' ? 'no-cache' : 'no-cache');
    fs.createReadStream(filePath).pipe(res);
  });
}

const results = [];
function rec(name,pass,detail=''){ results.push({name,pass:!!pass,detail}); console.log(`${pass?'PASS':'FAIL'} ${name}${detail?` :: ${detail}`:''}`); }

const server = serve(()=>activeDir); // not used
// actual server uses mutable activeDir
const server2 = http.createServer((req,res)=>{
  const dir = activeDir;
  const urlPath = decodeURIComponent((req.url||'/').split('?')[0]);
  let filePath = path.join(dir, urlPath === '/' ? '/index.html' : urlPath);
  if(!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()){
    if(!path.extname(urlPath)) filePath = path.join(dir,'index.html');
  }
  if(!fs.existsSync(filePath)){ res.statusCode=404; res.end('not found'); return; }
  const ext = path.extname(filePath).toLowerCase();
  const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
  res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control','no-cache');
  fs.createReadStream(filePath).pipe(res);
});

await new Promise(resolve=>server2.listen(4175, '127.0.0.1', resolve));
const base='http://127.0.0.1:4175';
const browser = await chromium.launch({headless:true});
const context = await browser.newContext();
const page = await context.newPage();
await page.goto(base+'/',{waitUntil:'networkidle'});
await page.waitForTimeout(3000);
const sw1 = await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return {active:!!r?.active,waiting:!!r?.waiting,script:r?.active?.scriptURL,controller:!!navigator.serviceWorker.controller};});
rec('Build A SW active', sw1.active && sw1.controller, JSON.stringify(sw1));

// Switch to Build B
activeDir = bDir;
await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); await r.update(); });
await page.waitForTimeout(3000);
const sw2 = await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return {active:!!r?.active,waiting:!!r?.waiting,activeScript:r?.active?.scriptURL,waitingScript:r?.waiting?.scriptURL};});
rec('Build B worker waiting (no auto-activate)', sw2.waiting === true, JSON.stringify(sw2));

// Check update banner visible
const banner = await page.getByText('A new version of Gradex is ready.').isVisible().catch(()=>false);
rec('Update banner shown', banner);
await page.screenshot({path:path.join(root,'update-banner.png'), fullPage:true});

// Accept update
if(banner){
  await page.getByRole('button',{name:'Refresh to update'}).click();
  await page.waitForTimeout(3000);
  await page.waitForLoadState('networkidle').catch(()=>{});
}
const sw3 = await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return {active:!!r?.active,waiting:!!r?.waiting,controller:!!navigator.serviceWorker.controller};});
const title = await page.title();
rec('After update: controller active, no waiting', sw3.active && !sw3.waiting && sw3.controller, JSON.stringify(sw3));
rec('After update: Build B content served', title.includes('(v2)'), title);
await page.screenshot({path:path.join(root,'after-update.png'), fullPage:true});

fs.mkdirSync(path.join('docs/qa/stage-7b/test-results'),{recursive:true});
fs.copyFileSync(path.join(root,'update-banner.png'), 'docs/qa/stage-7b/screenshots/sw-update-banner.png');
fs.copyFileSync(path.join(root,'after-update.png'), 'docs/qa/stage-7b/screenshots/sw-after-update.png');
fs.writeFileSync('docs/qa/stage-7b/test-results/sw-update-results.json', JSON.stringify(results,null,2));
const pass=results.filter(r=>r.pass).length; const fail=results.filter(r=>!r.pass).length;
console.log(`SUMMARY pass=${pass} fail=${fail} total=${results.length}`);
await context.close(); await browser.close(); server2.close();
if(fail>0) process.exitCode=1;
