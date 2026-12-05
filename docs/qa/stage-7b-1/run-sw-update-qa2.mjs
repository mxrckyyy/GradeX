import fs from 'fs';
import path from 'path';
import http from 'http';
import { chromium } from 'file:///C:/Users/john marc comeros/node_modules/playwright/index.mjs';

const root = path.resolve('docs/qa/stage-7b-1/sw-test');
const aDir = path.join(root,'build-a');
const bDir = path.join(root,'build-b');
const dist = path.resolve('dist');
fs.rmSync(root,{recursive:true,force:true});
fs.mkdirSync(root,{recursive:true});
fs.cpSync(dist, aDir, {recursive:true});
fs.cpSync(dist, bDir, {recursive:true});
let sw = fs.readFileSync(path.join(bDir,'sw.js'),'utf8');
sw = sw.replace("const VERSION = 'gradex-shell-v1';", "const VERSION = 'gradex-shell-v2';");
fs.writeFileSync(path.join(bDir,'sw.js'), sw);
let html = fs.readFileSync(path.join(bDir,'index.html'),'utf8');
html = html.replace('<meta name="description" content="Gradex — Grades. Progress. Simplified.','<meta name="description" content="Gradex v2 marker — Grades. Progress. Simplified.');
fs.writeFileSync(path.join(bDir,'index.html'), html);

let activeDir = aDir;
const server = http.createServer((req,res)=>{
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
await new Promise(resolve=>server.listen(4176,'127.0.0.1',resolve));
const base='http://127.0.0.1:4176';
const results=[]; function rec(name,pass,detail=''){results.push({name,pass:!!pass,detail}); console.log(`${pass?'PASS':'FAIL'} ${name}${detail?` :: ${detail}`:''}`); }

const browser = await chromium.launch({headless:true});
const context = await browser.newContext();
const page = await context.newPage();
await page.goto(base+'/',{waitUntil:'networkidle'});
await page.waitForTimeout(3000);
const sw1 = await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return {active:!!r?.active,waiting:!!r?.waiting,controller:!!navigator.serviceWorker.controller};});
rec('Build A SW active', sw1.active && sw1.controller, JSON.stringify(sw1));

activeDir = bDir;
await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); await r.update(); });
await page.waitForTimeout(3000);
const sw2 = await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return {active:!!r?.active,waiting:!!r?.waiting};});
rec('Build B worker waiting (no auto-activate)', sw2.waiting === true, JSON.stringify(sw2));
const banner = await page.getByText('A new version of Gradex is ready.').isVisible().catch(()=>false);
rec('Update banner shown', banner);

const reloadPromise = page.waitForEvent('load', {timeout:10000}).catch(()=>null);
if(banner){ await page.getByRole('button',{name:'Refresh to update'}).click(); }
await reloadPromise;
await page.waitForTimeout(2000);
const sw3 = await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return {active:!!r?.active,waiting:!!r?.waiting,controller:!!navigator.serviceWorker.controller};});
const marker = await page.evaluate(()=>document.querySelector('meta[name="description"]')?.content||'');
rec('After update: controller active, no waiting', sw3.active && !sw3.waiting && sw3.controller, JSON.stringify(sw3));
rec('After update: Build B content served', marker.includes('v2 marker'), marker);
await page.screenshot({path:'docs/qa/stage-7b-1/screenshots/sw-update-after.png', fullPage:true});
fs.writeFileSync('docs/qa/stage-7b-1/test-results/sw-update-results-2.json', JSON.stringify(results,null,2));
console.log(`SUMMARY pass=${results.filter(r=>r.pass).length} fail=${results.filter(r=>!r.pass).length} total=${results.length}`);
await context.close(); await browser.close(); server.close();
fs.rmSync(root,{recursive:true,force:true});
process.exit(results.some(r=>!r.pass)?1:0);
