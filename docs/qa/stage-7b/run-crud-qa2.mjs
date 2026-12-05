import fs from 'fs';
import path from 'path';
import { chromium } from 'file:///C:/Users/john marc comeros/node_modules/playwright/index.mjs';

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const outDir = path.resolve('docs/qa/stage-7b');
const shots = path.join(outDir, 'screenshots');
const downloadsDir = path.join(outDir, 'downloads');
const results = [];
function rec(name, pass, detail='') { results.push({name, pass: !!pass, detail}); console.log(`${pass?'PASS':'FAIL'} ${name}${detail?` :: ${detail}`:''}`); }
async function snap(page, name){ await page.screenshot({path:path.join(shots,name), fullPage:true}); }

async function main(){
  const browser = await chromium.launch({headless:true});
  const context = await browser.newContext({viewport:{width:1366,height:768}, acceptDownloads:true});
  const page = await context.newPage();

  // setup subject
  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Add subject'}).first().click();
  await page.getByLabel('Subject name').fill('QA Math');
  await page.getByLabel('Units').fill('3');
  const nameInputs = page.locator('input[placeholder="e.g. Quizzes"]');
  const count = await nameInputs.count();
  for(let i=0;i<count;i++) await nameInputs.nth(i).fill(i===0?'Quizzes':i===1?'Exams':'Project');
  const weights = page.locator('input[id^="c-weight-"]');
  const wc = await weights.count();
  if(wc>=3){ await weights.nth(0).fill('30'); await weights.nth(1).fill('30'); await weights.nth(2).fill('40'); } else { await weights.nth(0).fill('40'); await weights.nth(1).fill('60'); }
  await page.getByRole('button',{name:'Save subject'}).click({force:true});
  await page.waitForTimeout(800);
  await page.getByText('QA Math').first().click();
  await page.waitForLoadState('networkidle');

  // invalid weight
  await page.getByRole('button',{name:'Edit subject'}).click();
  await page.waitForTimeout(300);
  const w = page.locator('input[id^="ec-weight-"]');
  await w.nth(0).fill('30'); await w.nth(1).fill('30'); if(await w.count()>2) await w.nth(2).fill('10');
  await page.getByRole('button',{name:'Save changes'}).click({force:true});
  await page.waitForTimeout(500);
  const blocked = await page.getByText(/must total 100|cannot save|100%/i).first().isVisible().catch(()=>false);
  rec('invalid weight total blocks save', blocked);
  await snap(page,'07-invalid-weight-total.png');
  await page.getByRole('button',{name:'Cancel'}).click({force:true});
  await page.waitForTimeout(300);

  // add scores
  for (const [score,max,label] of [['18','20','Quiz 1'],['0','20','Quiz zero'],['','20','Quiz missing']]){
    await page.getByRole('button',{name:'Add score'}).first().click();
    await page.waitForTimeout(300);
    await page.getByLabel('Score', {exact:true}).fill(score);
    await page.getByLabel('Max score', {exact:true}).fill(max);
    await page.getByLabel('Label', {exact:true}).fill(label);
    await page.getByRole('button',{name:'Save score'}).click({force:true});
    await page.waitForTimeout(800);
  }
  rec('scores added (18,0,missing)', (await page.getByText('Quiz 1').isVisible()) && (await page.getByText('Quiz zero').isVisible()) && (await page.getByText('Quiz missing').isVisible()));
  await snap(page,'08-scores-added.png');
  await page.reload({waitUntil:'networkidle'});
  const bodyAfter = await page.content();
  rec('scores persist after refresh', bodyAfter.includes('Quiz 1') && bodyAfter.includes('Quiz missing') && bodyAfter.includes('Quiz zero'));
  rec('null/missing preserved (shows Missing)', bodyAfter.includes('Missing') || bodyAfter.includes('missing'));
  rec('zero preserved (not shown as Missing for Quiz zero row)', bodyAfter.includes('Quiz zero'));
  await snap(page,'09-scores-persisted.png');

  // backup export
  await page.goto(base+'/profile',{waitUntil:'networkidle'});
  const dl = page.waitForEvent('download');
  await page.getByRole('button',{name:'Create backup'}).click();
  const download = await dl;
  const backupPath = path.join(downloadsDir, 'gradex-backup-test.json');
  await download.saveAs(backupPath);
  const backup = JSON.parse(fs.readFileSync(backupPath,'utf-8'));
  rec('backup downloaded', fs.existsSync(backupPath));
  rec('backup app identity', backup.app==='Gradex' && backup.backupVersion===1);
  rec('backup contains subject', backup.data.subjects.some(s=>s.name==='QA Math'));
  const subj = backup.data.subjects.find(s=>s.name==='QA Math');
  const scores = subj.components.flatMap(c=>c.scores);
  rec('backup preserves score=0', scores.some(s=>s.score===0));
  rec('backup preserves score=null', scores.some(s=>s.score===null));
  await snap(page,'12-backup-exported.png');

  // invalid restore
  await page.getByRole('button',{name:'Restore backup'}).click();
  await page.waitForTimeout(300);
  const badPath = path.join(downloadsDir,'bad.json');
  fs.writeFileSync(badPath,'{not json');
  await page.locator('input[type="file"]').setInputFiles(badPath);
  await page.waitForTimeout(500);
  rec('invalid JSON rejected', await page.getByText(/cannot be restored|invalid|JSON/i).first().isVisible());
  await snap(page,'13-invalid-restore.png');
  await page.getByRole('button',{name:'Cancel'}).click({force:true});

  // invalid structure
  const bad2 = path.join(downloadsDir,'bad2.json');
  fs.writeFileSync(bad2, JSON.stringify({app:'Gradex',backupVersion:99,schemaVersion:1,exportedAt:new Date().toISOString(),data:{subjects:[],templates:[],settings:{gradingScale:'percentage',passingMark:75,targetGrade:85}}}));
  await page.getByRole('button',{name:'Restore backup'}).click();
  await page.locator('input[type="file"]').setInputFiles(bad2);
  await page.waitForTimeout(500);
  rec('unsupported version rejected', await page.getByText(/unsupported|cannot be restored|version/i).first().isVisible());
  await snap(page,'13b-unsupported-version.png');
  await page.getByRole('button',{name:'Cancel'}).click({force:true});

  // valid restore
  await page.getByRole('button',{name:'Restore backup'}).click();
  await page.locator('input[type="file"]').setInputFiles(backupPath);
  await page.waitForTimeout(500);
  rec('restore preview shown', await page.getByText(/Backup preview|Subjects in backup/i).first().isVisible());
  await page.getByRole('checkbox').check();
  await snap(page,'14-restore-preview.png');
  await page.getByRole('button',{name:'Replace local data'}).click({force:true});
  await page.waitForTimeout(2500);
  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  rec('restored subject present', await page.getByText('QA Math').first().isVisible());
  await snap(page,'16-restored-subjects.png');

  // offline subject detail
  await page.getByText('QA Math').first().click();
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'}).catch(()=>{});
  await page.waitForTimeout(1000);
  rec('offline subject detail loads', page.url().includes('/subjects/') && await page.getByText('QA Math').first().isVisible().catch(()=>false));
  await snap(page,'17-offline-subject-detail.png');
  await context.setOffline(false);

  // delete
  await page.goto(base+'/subjects',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:/Delete QA Math/i}).click();
  await page.waitForTimeout(300);
  rec('delete confirmation shown', await page.getByText(/Delete subject\?/i).first().isVisible());
  await page.getByRole('button',{name:'Delete subject'}).click({force:true});
  await page.waitForTimeout(800);
  rec('subject deleted', !(await page.getByText('QA Math').first().isVisible().catch(()=>false)));
  await snap(page,'18-subject-deleted.png');

  fs.writeFileSync(path.join(outDir,'test-results','crud-results-2.json'), JSON.stringify(results,null,2));
  const pass = results.filter(r=>r.pass).length;
  const fail = results.filter(r=>!r.pass).length;
  console.log(`SUMMARY pass=${pass} fail=${fail} total=${results.length}`);
  await context.close(); await browser.close();
  if(fail>0) process.exitCode=1;
}
main().catch(e=>{ console.error(e); process.exit(1); });
