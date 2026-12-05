import fs from 'fs';
import { chromium } from 'file:///C:/Users/john marc comeros/node_modules/playwright/index.mjs';
const base='http://127.0.0.1:4173';
const out='docs/qa/stage-8a';
fs.mkdirSync(out,{recursive:true});
const results=[]; const rec=(name,pass,detail='')=>{results.push({name,pass:!!pass,detail}); console.log(`${pass?'PASS':'FAIL'} ${name}${detail?` :: ${detail}`:''}`);};
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1366,height:768}, acceptDownloads:true});
const page=await context.newPage();
await page.goto(base+'/profile',{waitUntil:'networkidle'});
await page.waitForTimeout(1000);
rec('Profile loads', await page.getByRole('heading',{name:'Settings & preferences'}).isVisible());
const targetInput=page.getByLabel('Target grade');
await targetInput.fill('88');
await page.getByRole('button',{name:'Save preferences'}).click();
await page.waitForTimeout(800);
rec('Save shows success', await page.getByText('Preferences saved on this device.').isVisible());
await page.screenshot({path:`${out}/profile-saved.png`,fullPage:true});
await page.reload({waitUntil:'networkidle'});
await page.waitForTimeout(1000);
rec('Target persisted after reload', await page.getByLabel('Target grade').inputValue()==='88');
await page.screenshot({path:`${out}/profile-reloaded.png`,fullPage:true});

// create a subject so simulator shows inputs
await page.goto(base+'/subjects',{waitUntil:'networkidle'});
await page.getByRole('button',{name:'Add subject'}).first().click();
await page.getByLabel('Subject name').fill('QA Sim');
await page.getByLabel('Units').fill('3');
const names=page.locator('input[placeholder="e.g. Quizzes"]'); const n=await names.count();
for(let i=0;i<n;i++) await names.nth(i).fill(i===0?'Quizzes':i===1?'Exams':'Project');
const ws=page.locator('input[id^="c-weight-"]'); const wc=await ws.count();
if(wc>=3){await ws.nth(0).fill('30');await ws.nth(1).fill('30');await ws.nth(2).fill('40');} else {await ws.nth(0).fill('40');await ws.nth(1).fill('60');}
await page.getByRole('button',{name:'Save subject'}).click({force:true});
await page.waitForTimeout(800);

await page.goto(base+'/simulator',{waitUntil:'networkidle'});
await page.waitForTimeout(1000);
rec('Simulator uses saved target', await page.getByLabel('Target grade (%)').inputValue()==='88');
await page.screenshot({path:`${out}/simulator-target.png`,fullPage:true});
await page.getByLabel('Target grade (%)').fill('77');
await page.goto(base+'/profile',{waitUntil:'networkidle'});
await page.waitForTimeout(1000);
rec('Profile target unchanged after simulator temp edit', await page.getByLabel('Target grade').inputValue()==='88');
await page.goto(base+'/simulator',{waitUntil:'networkidle'});
await page.waitForTimeout(1000);
rec('Simulator reopens with saved target (not temp)', await page.getByLabel('Target grade (%)').inputValue()==='88');

// backup contains settings
await page.goto(base+'/profile',{waitUntil:'networkidle'});
const dl=page.waitForEvent('download');
await page.getByRole('button',{name:'Create backup'}).click();
const download=await dl;
const p=`${out}/settings-backup.json`;
await download.saveAs(p);
const backup=JSON.parse(fs.readFileSync(p,'utf8'));
rec('Backup contains targetGrade 88', backup.data?.settings?.targetGrade===88);
rec('Backup contains passingMark', backup.data?.settings?.passingMark===75);
rec('Backup contains gradingScale', backup.data?.settings?.gradingScale==='percentage');

fs.writeFileSync(`${out}/smoke-results.json`, JSON.stringify(results,null,2));
console.log(`SUMMARY pass=${results.filter(r=>r.pass).length} fail=${results.filter(r=>!r.pass).length} total=${results.length}`);
await context.close(); await browser.close();
process.exit(results.some(r=>!r.pass)?1:0);
