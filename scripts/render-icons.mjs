// Render the original vector at each installed-app size with Chromium.
// PLAYWRIGHT_MODULE can point to an existing Playwright installation.
import {readFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
 const svg=await readFile(new URL('../public/icon.svg',import.meta.url),'utf8');
 for(const size of [180,192,512]){
  const page=await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
  await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:#101513}svg{display:block;width:100%;height:100%}</style>${svg}`);
  await page.screenshot({path:new URL(`../public/icon-${size}.png`,import.meta.url).pathname});
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:512,height:512},deviceScaleFactor:1});
 await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:#101513}body{display:grid;place-items:center}svg{width:384px;height:384px;display:block}</style>${svg}`);
 await page.screenshot({path:new URL('../public/icon-maskable-512.png',import.meta.url).pathname});
} finally {await browser.close();}
