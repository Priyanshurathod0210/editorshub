import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/Priyanshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,channel:'msedge'}),context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage(),errors=[],results=[];
page.on('pageerror',e=>errors.push(e.message));
const test=async(name,fn)=>{try{await fn();results.push({name,pass:true});console.log('PASS '+name)}catch(e){results.push({name,pass:false,error:e.message});console.log('FAIL '+name+': '+e.message)}};
const go=async(path='/')=>{await page.goto('http://127.0.0.1:4173'+path,{waitUntil:'networkidle'});await page.waitForTimeout(300)};
await test('desktop reduced motion exposes all work and career episodes',async()=>{
 await page.emulateMedia({reducedMotion:'reduce'});await go();assert.ok(await page.evaluate(()=>window.STACK));
 for(const el of await page.locator('.card,.ep').all()){await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();assert.ok(r.x>=-1&&r.x+r.width<=1441&&r.y<900&&r.y+r.height>0,JSON.stringify(r));assert.equal(await el.evaluate(e=>getComputedStyle(e).opacity),'1')}
 await page.screenshot({path:'qa/reduced-motion-desktop.png'});
});
await test('closed dialogs are inert and hiring summary restores its opener',async()=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await go();
 assert.ok(await page.locator('.hire-pop').evaluate(e=>e.inert&&e.getAttribute('aria-hidden')==='true'));
 await page.locator('#hint').focus();await page.keyboard.type('hire');await page.waitForTimeout(100);
 assert.ok(await page.locator('.hire-close').evaluate(e=>e===document.activeElement));
 await page.keyboard.press('Escape');await page.waitForTimeout(100);assert.ok(await page.locator('#hint').evaluate(e=>e===document.activeElement));
});
await test('editing note closes to its trigger and remains available',async()=>{
 await page.locator('.links>a[href="#about"]').click();await page.waitForTimeout(2600);
 const note=page.locator('.kd-f').first();await note.focus();await page.keyboard.press('Enter');await page.waitForTimeout(800);
 assert.ok(await page.locator('.kd-x').evaluate(e=>e===document.activeElement));await page.keyboard.press('Escape');await page.waitForTimeout(200);
 assert.ok(await note.evaluate(e=>e===document.activeElement&&!e.disabled));assert.ok(await page.locator('.kd-note').evaluate(e=>e.inert));
 await page.screenshot({path:'qa/about-reviewed.png'});
});
await test('blocked clipboard gives honest fallback across contact, desk and game',async()=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Blocked'))}}));await go();
 const plane=await page.locator('.hs[data-cursor="Paper plane"]').boundingBox();await page.mouse.click(plane.x+plane.width/2,plane.y+plane.height/2);await page.waitForTimeout(200);
 assert.match(await page.locator('.template-toast').innerText(),/Select and copy/);
 await page.locator('.links>a[href="#contact"]').click();await page.waitForTimeout(2600);await page.locator('#copyMail').click();await page.waitForTimeout(100);
 assert.equal(await page.locator('#copyMail').innerText(),'Copy manually');assert.match(await page.locator('.template-toast').innerText(),/Select and copy/);
 await page.evaluate(()=>window.__game.hit());await page.waitForTimeout(650);assert.match(await page.locator('#gdmsg').innerText(),/Write to me at/);assert.doesNotMatch(await page.locator('#gdmsg').innerText(),/clipboard/);
 await page.keyboard.press('Escape');assert.ok(await page.locator('#gdone').evaluate(e=>e.inert));
});
await test('editing the central identity changes homepage, portrait and case titles',async()=>{
 const config=readFileSync('dist/portfolio.js','utf8').replaceAll('Mira Kapoor','Jamie Test').replace("firstName: 'Mira', lastName: 'Kapoor'","firstName: 'Jamie', lastName: 'Test'");
 await page.route('**/portfolio.js',route=>route.fulfill({contentType:'text/javascript',body:config}));await go();
 assert.match(await page.title(),/Jamie Test/);assert.equal(await page.locator('#pf').getAttribute('aria-label'),'Portrait of Jamie Test');
 await go('/case.html?id=in-motion');assert.match(await page.title(),/Jamie Test/);assert.ok(await page.locator('div.lb').evaluate(e=>e.inert));
 await go('/case.html?id=missing');assert.match(await page.title(),/Jamie Test/);
});
await test('review paths produce no uncaught errors',async()=>assert.deepEqual(errors,[]));
writeFileSync('qa/review-report.json',JSON.stringify({date:new Date().toISOString(),results,errors},null,2));await browser.close();console.log(`${results.filter(x=>x.pass).length}/${results.length} passed`);if(results.some(x=>!x.pass))process.exitCode=1;
