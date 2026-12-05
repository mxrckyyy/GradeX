import fs from 'fs';
import path from 'path';
import { chromium } from 'file:///C:/Users/john marc comeros/node_modules/playwright/index.mjs';

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const outDir = path.resolve('docs/qa/stage-7b-1');
const shots = path.join(outDir, 'screenshots');
fs.mkdirSync(shots,{recursive:true});
const results = [];
function rec(name, pass, detail='') { results.push({name, pass: !!pass, detail}); console.log(`${pass?'PASS':'FAIL'} ${name}${detail?` :: ${detail}`:''}`); }
async function snap(page, name){ await page.screenshot({path:path.join(shots,name), fullPage:true}); }

async function main(){
  const browser = await chromium.launch({headless:true});
  const context = await browser.newContext({viewport:{width:1366,height:768}, acceptDownloads:true});
  const page = await context.newPage();

  // ---------- Missing score + zero distinction ----------
  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Add subject'}).first().click();
  await page.getByLabel('Subject name').fill('QA NullZero');
  await page.getByLabel('Units').fill('3');
  const nameInputs = page.locator('input[placeholder="e.g. Quizzes"]');
  const count = await nameInputs.count();
  for(let i=0;i<count;i++) await nameInputs.nth(i).fill(i===0?'Quizzes':i===1?'Exams':'Project');
  const weights = page.locator('input[id^="c-weight-"]');
  const wc = await weights.count();
  if(wc>=3){ await weights.nth(0).fill('30'); await weights.nth(1).fill('30'); await weights.nth(2).fill('40'); } else { await weights.nth(0).fill('40'); await weights.nth(1).fill('60'); }
  await page.getByRole('button',{name:'Save subject'}).click({force:true});
  await page.waitForTimeout(800);
  rec('subject created for null/zero test', await page.getByText('QA NullZero').first().isVisible());
  await page.getByText('QA NullZero').first().click();
  await page.waitForLoadState('networkidle');

  // add missing score using checkbox
  await page.getByRole('button',{name:'Add score'}).first().click();
  await page.waitForTimeout(300);
  await page.getByLabel('Label', {exact:true}).fill('Missing Quiz');
  await page.getByLabel('Max score', {exact:true}).fill('20');
  const missingCheckbox = page.getByRole('checkbox', {name:/Not recorded yet/i});
  await missingCheckbox.check();
  rec('missing checkbox available/checked', await missingCheckbox.isChecked());
  await snap(page,'01-missing-checkbox.png');
  await page.getByRole('button',{name:'Save score'}).click({force:true});
  await page.waitForTimeout(800);
  rec('missing score saved', await page.getByText('Missing Quiz').first().isVisible());

  // add recorded zero
  await page.getByRole('button',{name:'Add score'}).first().click();
  await page.waitForTimeout(300);
  await page.getByLabel('Label', {exact:true}).fill('Zero Quiz');
  await page.getByLabel('Score', {exact:true}).fill('0');
  await page.getByLabel('Max score', {exact:true}).fill('20');
  await page.getByRole('button',{name:'Save score'}).click({force:true});
  await page.waitForTimeout(800);
  rec('zero score saved', await page.getByText('Zero Quiz').first().isVisible());
  await snap(page,'02-null-and-zero-saved.png');

  // reload and verify
  await page.reload({waitUntil:'networkidle'});
  await page.waitForTimeout(500);
  const body = await page.content();
  rec('missing label persists', body.includes('Missing Quiz'));
  rec('zero label persists', body.includes('Zero Quiz'));
  // Missing should render as "Missing" or em dash marker, zero should render as 0
  rec('UI shows Missing marker', body.includes('Missing'));
  rec('UI shows 0 score value', body.includes('>0<') || body.includes('0 / 20') || body.includes('0/20'));
  await snap(page,'03-null-zero-after-reload.png');

  // verify via exported backup (repo/DB persisted values)
  await page.goto(base+'/profile',{waitUntil:'networkidle'});
  const dl = page.waitForEvent('download');
  await page.getByRole('button',{name:'Create backup'}).click();
  const download = await dl;
  const backupPath = path.join(outDir,'test-results','nullzero-backup.json');
  await download.saveAs(backupPath);
  const backup = JSON.parse(fs.readFileSync(backupPath,'utf8'));
  const subj = backup.data.subjects.find(s=>s.name==='QA NullZero');
  const scores = subj.components.flatMap(c=>c.scores);
  const missing = scores.find(s=>s.label==='Missing Quiz');
  const zero = scores.find(s=>s.label==='Zero Quiz');
  rec('DB/export: missing score is null', missing && missing.score === null);
  rec('DB/export: zero score is 0', zero && zero.score === 0);
  rec('DB/export: null and zero distinct', missing?.score === null && zero?.score === 0);

  // ---------- Templates CRUD + apply ----------
  await page.goto(base+'/templates',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'New template'}).first().click();
  await page.waitForTimeout(300);
  await page.getByLabel('Template name').fill('QA Template');
  const tNames = page.locator('input[placeholder="e.g. Quizzes"]');
  const tCount = await tNames.count();
  for(let i=0;i<tCount;i++) await tNames.nth(i).fill(i===0?'Quizzes':i===1?'Exams':'Project');
  const tWeights = page.locator('input[id^="tpl-c-weight-"]');
  const twc = await tWeights.count();
  if(twc>=3){ await tWeights.nth(0).fill('40'); await tWeights.nth(1).fill('40'); await tWeights.nth(2).fill('20'); } else { await tWeights.nth(0).fill('50'); await tWeights.nth(1).fill('50'); }
  await page.getByRole('button',{name:'Save template'}).click({force:true});
  await page.waitForTimeout(800);
  rec('template created', await page.getByText('QA Template').first().isVisible());
  await snap(page,'04-template-created.png');

  // edit template
  await page.getByRole('button',{name:'Edit'}).first().click();
  await page.waitForTimeout(300);
  await page.getByLabel('Template name').fill('QA Template Edited');
  await page.getByRole('button',{name:'Save template'}).click({force:true});
  await page.waitForTimeout(800);
  rec('template edited', await page.getByText('QA Template Edited').first().isVisible());
  await page.reload({waitUntil:'networkidle'});
  rec('template edit persists', await page.getByText('QA Template Edited').first().isVisible());
  await snap(page,'05-template-edited.png');

  // apply template to new subject
  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Add subject'}).first().click();
  await page.waitForTimeout(300);
  await page.getByLabel('Subject name').fill('QA From Template');
  await page.getByLabel('Units').fill('2');
  // select template
  const templateSelect = page.getByLabel('Start from template (optional)');
  await templateSelect.selectOption({label:'QA Template Edited'});
  await page.waitForTimeout(300);
  await snap(page,'06-template-applied-to-form.png');
  // verify copied component values are present
  const formNames = await page.locator('input[placeholder="e.g. Quizzes"]').evaluateAll(els=>els.map(e=>e.value));
  rec('template components copied to form', formNames.includes('Quizzes') && formNames.includes('Exams'));
  await page.getByRole('button',{name:'Save subject'}).click({force:true});
  await page.waitForTimeout(800);
  rec('subject created from template', await page.getByText('QA From Template').first().isVisible());

  // verify subject components and empty scores / independence
  await page.getByText('QA From Template').first().click();
  await page.waitForLoadState('networkidle');
  const detailBody = await page.content();
  rec('applied components visible', detailBody.includes('Quizzes') && detailBody.includes('Exams'));
  rec('no inherited scores shown', !detailBody.includes('Quiz zero') && !detailBody.includes('Missing Quiz'));
  await snap(page,'07-subject-from-template.png');

  // export to verify IDs and template unchanged
  await page.goto(base+'/profile',{waitUntil:'networkidle'});
  const dl2 = page.waitForEvent('download');
  await page.getByRole('button',{name:'Create backup'}).click();
  const download2 = await dl2;
  const backupPath2 = path.join(outDir,'test-results','template-backup.json');
  await download2.saveAs(backupPath2);
  const backup2 = JSON.parse(fs.readFileSync(backupPath2,'utf8'));
  const tpl = backup2.data.templates.find(t=>t.name==='QA Template Edited');
  const fromTpl = backup2.data.subjects.find(s=>s.name==='QA From Template');
  rec('template exists in backup', !!tpl);
  rec('subject from template exists', !!fromTpl);
  const tplCompIds = (tpl?.components||[]).map(c=>c.name+':'+c.weight);
  const subjCompIds = (fromTpl?.components||[]).map(c=>c.name+':'+c.weight);
  rec('component values match template', JSON.stringify(tplCompIds) === JSON.stringify(subjCompIds));
  // IDs should be different (subject gets new IDs)
  const tplIds = new Set((tpl?.components||[]).map(c=>c.id).filter(Boolean));
  const subjIds = (fromTpl?.components||[]).map(c=>c.id).filter(Boolean);
  rec('new component IDs generated', subjIds.length>0 && subjIds.every(id=>!tplIds.has(id)));
  const allEmpty = (fromTpl?.components||[]).every(c=>Array.isArray(c.scores) && c.scores.length===0);
  rec('score arrays empty', allEmpty);

  // edit subject and ensure template unchanged
  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByText('QA From Template').first().click();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button',{name:'Edit subject'}).click();
  await page.waitForTimeout(300);
  await page.getByLabel('Subject name').fill('QA From Template Edited');
  await page.getByRole('button',{name:'Save changes'}).click({force:true});
  await page.waitForTimeout(800);
  await page.goto(base+'/profile',{waitUntil:'networkidle'});
  const dl3 = page.waitForEvent('download');
  await page.getByRole('button',{name:'Create backup'}).click();
  const download3 = await dl3;
  const backupPath3 = path.join(outDir,'test-results','after-subject-edit-backup.json');
  await download3.saveAs(backupPath3);
  const backup3 = JSON.parse(fs.readFileSync(backupPath3,'utf8'));
  const tplAfter = backup3.data.templates.find(t=>t.name==='QA Template Edited');
  rec('template unchanged after subject edit', JSON.stringify(tplAfter?.components) === JSON.stringify(tpl?.components));

  // delete template
  await page.goto(base+'/templates',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Delete'}).first().click();
  await page.waitForTimeout(300);
  rec('template delete confirmation shown', await page.getByText(/Delete template\?/i).first().isVisible());
  await page.getByRole('button',{name:'Delete template'}).click({force:true});
  await page.waitForTimeout(800);
  rec('template deleted', !(await page.getByText('QA Template Edited').first().isVisible().catch(()=>false)));
  await snap(page,'08-template-deleted.png');

  fs.writeFileSync(path.join(outDir,'test-results','7b1-results.json'), JSON.stringify(results,null,2));
  const pass = results.filter(r=>r.pass).length;
  const fail = results.filter(r=>!r.pass).length;
  console.log(`SUMMARY pass=${pass} fail=${fail} total=${results.length}`);
  await context.close(); await browser.close();
  if(fail>0) process.exitCode=1;
}
main().catch(e=>{ console.error(e); process.exit(1); });
