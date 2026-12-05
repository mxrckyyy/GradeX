import fs from 'fs';
import path from 'path';
import { chromium } from 'file:///C:/Users/john marc comeros/node_modules/playwright/index.mjs';

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const outDir = path.resolve('docs/qa/stage-7b');
const shots = path.join(outDir, 'screenshots');
const downloadsDir = path.join(outDir, 'downloads');
fs.mkdirSync(shots,{recursive:true}); fs.mkdirSync(downloadsDir,{recursive:true});
const results = [];
function rec(name, pass, detail='') { results.push({name, pass: !!pass, detail}); console.log(`${pass?'PASS':'FAIL'} ${name}${detail?` :: ${detail}`:''}`); }

async function snap(page, name){ await page.screenshot({path:path.join(shots,name), fullPage:true}); }

async function main(){
  const browser = await chromium.launch({headless:true});
  const context = await browser.newContext({viewport:{width:1366,height:768}, acceptDownloads:true});
  const page = await context.newPage();
  page.on('pageerror', e => rec('pageerror', false, String(e)));

  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await snap(page,'01-subjects-empty.png');
  rec('subjects page loads', await page.getByRole('heading',{name:'Subjects', exact:true}).isVisible());

  await page.getByRole('button',{name:'Add subject'}).first().click();
  await page.getByLabel('Subject name').fill('QA Math');
  await page.getByLabel('Units').fill('3');
  const nameInputs = page.locator('input[placeholder="e.g. Quizzes"]');
  const count = await nameInputs.count();
  for(let i=0;i<count;i++) await nameInputs.nth(i).fill(i===0?'Quizzes':'Exams');
  const weights = page.locator('input[id^="c-weight-"]');
  const wc = await weights.count();
  if(wc>=3){ await weights.nth(0).fill('30'); await weights.nth(1).fill('30'); await weights.nth(2).fill('40'); }
  else { await weights.nth(0).fill('40'); await weights.nth(1).fill('60'); }
  await snap(page,'02-subject-form-filled.png');
  await page.getByRole('button',{name:'Save subject'}).click({force:true});
  await page.waitForTimeout(800);
  rec('subject created', await page.getByText('QA Math').first().isVisible());
  await snap(page,'03-subject-created.png');

  await page.getByText('QA Math').first().click();
  await page.waitForLoadState('networkidle');
  rec('subject detail opens', page.url().includes('/subjects/'));
  const detailUrl = page.url();
  await snap(page,'04-subject-detail.png');

  await page.goto(base+'/subjects/not-a-real-id',{waitUntil:'networkidle'});
  const invalidHandled = await page.getByText(/not found|couldn|back/i).first().isVisible().catch(()=>false);
  rec('invalid subject id handled', invalidHandled);
  await snap(page,'05-invalid-subject-id.png');
  await page.goto(detailUrl,{waitUntil:'networkidle'});

  await page.getByRole('button',{name:'Edit subject'}).click();
  await page.getByLabel('Subject name').fill('QA Math Edited');
  await page.getByRole('button',{name:'Save changes'}).click({force:true});
  await page.waitForTimeout(800);
  rec('subject edited', await page.getByRole('heading',{name:'QA Math Edited'}).isVisible().catch(()=>false));
  await page.reload({waitUntil:'networkidle'});
  rec('subject edit persists after refresh', await page.getByText('QA Math Edited').first().isVisible());
  await snap(page,'06-subject-edited-persisted.png');

  await page.getByRole('button',{name:'Edit subject'}).click();
  const w = page.locator('input[id^="c-weight-"]');
  await w.nth(0).fill('30'); await w.nth(1).fill('30');
  await page.getByRole('button',{name:'Save changes'}).click({force:true});
  await page.waitForTimeout(500);
  const blocked = await page.getByText(/must total 100|cannot save|100%/i).first().isVisible().catch(()=>false);
  rec('invalid weight total blocks save', blocked);
  await snap(page,'07-invalid-weight-total.png');
  await page.getByRole('button',{name:'Cancel'}).click({force:true});
  await page.waitForTimeout(300);

  await page.getByRole('button',{name:'Add score'}).first().click();
  await page.getByLabel('Score').fill('18');
  await page.getByLabel('Max score').fill('20');
  await page.getByLabel('Label').fill('Quiz 1');
  await page.getByRole('button',{name:'Save score'}).click({force:true});
  await page.waitForTimeout(800);
  rec('score added', await page.getByText('Quiz 1').first().isVisible());

  await page.getByRole('button',{name:'Add score'}).first().click();
  await page.getByLabel('Score').fill('0');
  await page.getByLabel('Max score').fill('20');
  await page.getByLabel('Label').fill('Quiz zero');
  await page.getByRole('button',{name:'Save score'}).click({force:true});
  await page.waitForTimeout(800);
  rec('zero score added', await page.getByText('Quiz zero').first().isVisible());

  await page.getByRole('button',{name:'Add score'}).first().click();
  await page.getByLabel('Score').fill('');
  await page.getByLabel('Max score').fill('20');
  await page.getByLabel('Label').fill('Quiz missing');
  await page.getByRole('button',{name:'Save score'}).click({force:true});
  await page.waitForTimeout(800);
  rec('missing score added', await page.getByText('Quiz missing').first().isVisible());
  await snap(page,'08-scores-added.png');

  await page.reload({waitUntil:'networkidle'});
  const bodyAfter = await page.content();
  rec('scores persist after refresh', bodyAfter.includes('Quiz 1') && bodyAfter.includes('Quiz missing'));
  rec('zero score visible after reload', bodyAfter.includes('Quiz zero'));
  rec('missing score visible after reload', bodyAfter.includes('Quiz missing'));
  await snap(page,'09-scores-persisted.png');

  await page.getByRole('button',{name:'Edit'}).first().click();
  await page.getByLabel('Label').fill('Quiz 1 edited');
  await page.getByRole('button',{name:'Save score'}).click({force:true});
  await page.waitForTimeout(800);
  rec('score edited', await page.getByText('Quiz 1 edited').first().isVisible());

  const deleteScoreBtn = page.getByRole('button',{name:'Delete'}).first();
  await deleteScoreBtn.click();
  await page.waitForTimeout(800);
  rec('score deleted', !(await page.getByText('Quiz 1 edited').first().isVisible().catch(()=>false)));
  await snap(page,'10-score-deleted.png');

  await page.goto(base+'/templates',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:/Add template|New template/i}).first().click();
  await page.waitForTimeout(300);
  await page.getByLabel('Template name').fill('QA Template');
  const tNames = page.locator('input[placeholder="e.g. Quizzes"]');
  if(await tNames.count()>=2){ await tNames.nth(0).fill('Quizzes'); await tNames.nth(1).fill('Exams'); }
  const tWeights = page.locator('input[id^="c-weight-"]');
  if(await tWeights.count()>=2){ await tWeights.nth(0).fill('40'); await tWeights.nth(1).fill('60'); }
  while(await page.getByRole('button',{name:/Remove/}).count()>2){ await page.getByRole('button',{name:/Remove/}).last().click(); }
  await page.getByRole('button',{name:/Save template|Create template/i}).click({force:true});
  await page.waitForTimeout(800);
  rec('template created', await page.getByText('QA Template').first().isVisible());
  await snap(page,'11-template-created.png');

  await page.goto(base+'/profile',{waitUntil:'networkidle'});
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button',{name:'Create backup'}).click();
  const download = await downloadPromise;
  const backupPath = path.join(downloadsDir, 'gradex-backup-test.json');
  await download.saveAs(backupPath);
  const backup = JSON.parse(fs.readFileSync(backupPath,'utf-8'));
  rec('backup downloaded', fs.existsSync(backupPath));
  rec('backup has app identity', backup.app === 'Gradex');
  rec('backup has subjects', Array.isArray(backup.data?.subjects) && backup.data.subjects.length >= 1);
  rec('backup has templates', Array.isArray(backup.data?.templates) && backup.data.templates.length >= 1);
  const subj = backup.data.subjects.find(s=>s.name==='QA Math Edited');
  rec('backup contains edited subject', !!subj);
  const hasZero = JSON.stringify(subj).includes('"score":0');
  const hasNull = JSON.stringify(subj).includes('"score":null');
  rec('backup preserves zero score', hasZero);
  rec('backup preserves null score', hasNull);
  await snap(page,'12-backup-exported.png');

  await page.getByRole('button',{name:'Restore backup'}).click();
  await page.waitForTimeout(300);
  const badPath = path.join(downloadsDir,'bad.json');
  fs.writeFileSync(badPath,'{not json');
  await page.locator('input[type="file"]').setInputFiles(badPath);
  await page.waitForTimeout(500);
  rec('invalid JSON rejected', await page.getByText(/cannot be restored|invalid|JSON/i).first().isVisible());
  await snap(page,'13-invalid-restore.png');
  await page.getByRole('button',{name:'Cancel'}).click({force:true});

  await page.getByRole('button',{name:'Restore backup'}).click();
  await page.locator('input[type="file"]').setInputFiles(backupPath);
  await page.waitForTimeout(500);
  rec('restore preview shown', await page.getByText(/Backup preview|subjects in backup/i).first().isVisible());
  await page.getByRole('checkbox').check();
  await snap(page,'14-restore-preview.png');
  await page.getByRole('button',{name:'Replace local data'}).click();
  await page.waitForTimeout(2000);
  await page.waitForLoadState('networkidle').catch(()=>{});
  await snap(page,'15-after-restore.png');
  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  rec('restored subject present after reload', await page.getByText('QA Math Edited').first().isVisible());
  await snap(page,'16-restored-subjects.png');

  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByText('QA Math Edited').first().click();
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'}).catch(()=>{});
  await page.waitForTimeout(1000);
  rec('offline subject detail loads', page.url().includes('/subjects/') && await page.getByText('QA Math Edited').first().isVisible().catch(()=>false));
  await snap(page,'17-offline-subject-detail.png');
  await context.setOffline(false);

  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:/Delete QA Math Edited/i}).click();
  await page.waitForTimeout(300);
  rec('delete confirmation shown', await page.getByText(/Delete subject\?/i).first().isVisible());
  await page.getByRole('button',{name:'Delete subject'}).click({force:true});
  await page.waitForTimeout(800);
  rec('subject deleted', !(await page.getByText('QA Math Edited').first().isVisible().catch(()=>false)));
  await snap(page,'18-subject-deleted.png');

  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.keyboard.press('Tab');
  const skipFocused = await page.evaluate(()=>document.activeElement?.classList.contains('skip-link'));
  rec('skip link receives focus', !!skipFocused);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const mainFocused = await page.evaluate(()=>document.activeElement?.id === 'main-content');
  rec('skip link moves focus to main', !!mainFocused);
  await snap(page,'19-keyboard-skip-link.png');

  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Add subject'}).first().click();
  await page.waitForTimeout(300);
  const modalOpen = await page.getByRole('dialog').isVisible().catch(()=>false);
  rec('modal opens', modalOpen);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  rec('escape closes modal', !(await page.getByRole('dialog').isVisible().catch(()=>false)));
  await snap(page,'20-modal-escape.png');

  fs.writeFileSync(path.join(outDir,'test-results','crud-results.json'), JSON.stringify(results,null,2));
  const pass = results.filter(r=>r.pass).length;
  const fail = results.filter(r=>!r.pass).length;
  console.log(`SUMMARY pass=${pass} fail=${fail} total=${results.length}`);
  await context.close(); await browser.close();
  if(fail>0) process.exitCode=1;
}
main().catch(e=>{ console.error(e); process.exit(1); });



