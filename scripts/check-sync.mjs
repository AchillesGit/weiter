// Exercise the real synchronization hook against mocked Supabase responses.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const plan=JSON.parse(await readFile(new URL('../src/demo-plan.json',import.meta.url),'utf8'));
const state={version:1,nextDay:1,plan,workouts:[],trainingBlock:{phase:'base',id:0,cycles:0,days:[],initialPending:true,offer:false,dismissed:false}};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
 const page=await browser.newPage();
 let mode='fail',reads=0;
 await page.route('https://htziqaxhhlcihknmjxzo.supabase.co/**',async route=>{
  const url=route.request().url();
  if(url.includes('/rest/v1/training_seed'))reads++;
  if(mode==='fail')return route.abort();
  const body=url.includes('/training_seed')?{plan}:[{data:state,revision:1}];
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.clock.install();
 await page.goto('http://127.0.0.1:5175/');
 const firstRead=page.waitForRequest(r=>r.url().includes('/rest/v1/training_seed'));
 await page.evaluate(async initial=>{
  const {default:React}=await import('/node_modules/.vite/deps/react.js');
  const {default:{createRoot}}=await import('/node_modules/.vite/deps/react-dom_client.js');
  const {useTrainingSync}=await import('/src/useTrainingSync.ts');
  const node=document.createElement('div');node.id='sync-check';document.body.appendChild(node);
  function Harness(){
   const [state,setState]=React.useState(initial);
   window.syncCheckChange=setState;
   const result=useTrainingSync('test-user',state,setState);
   return React.createElement('output',{'data-busy':String(result.syncBusy)},result.syncWarning??'');
  }
  createRoot(node).render(React.createElement(Harness));
 },state);
 await firstRead;
 const warning=page.locator('#sync-check output');
 await page.waitForFunction(()=>document.querySelector('#sync-check output')?.dataset.busy==='false');
 assert.equal(reads,1);assert.equal(await warning.textContent(),'');
 {const read=page.waitForRequest(r=>r.url().includes('/rest/v1/training_seed'));await page.clock.runFor(10000);await read;}
 await page.waitForFunction(()=>document.querySelector('#sync-check output')?.dataset.busy==='false');
 assert.equal(reads,2);assert.equal(await warning.textContent(),'');
 {const read=page.waitForRequest(r=>r.url().includes('/rest/v1/training_seed'));await page.clock.runFor(10000);await read;}
 await warning.filter({hasText:'Cloud-Sicherung ausstehend'}).waitFor();
 assert.equal(reads,3);
 mode='success';
 {const read=page.waitForRequest(r=>r.url().includes('/rest/v1/training_seed'));await page.clock.runFor(10000);await read;}
 await page.waitForFunction(()=>document.querySelector('#sync-check output')?.textContent==='');
 assert.equal(reads,4);
 mode='fail';
 await page.evaluate(()=>window.syncCheckChange(s=>({...s,cardio:[{id:'cardio',date:'2026-01-01'}]})));
 await page.clock.runFor(1000);
 await page.waitForFunction(()=>document.querySelector('#sync-check output')?.dataset.busy==='false');
 assert.equal(await warning.textContent(),'','successful recovery must reset the failure streak');
 await page.close();
 console.log('Sync hook checks passed: warning after three failures, recovery clears it and resets the streak.');
} finally {await browser.close();}
