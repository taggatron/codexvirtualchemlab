import fs from 'node:fs/promises';
import { chromium } from '../../../qa_playwright_shim.mjs';
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({viewport:{width:1100,height:800},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.route('**/amt-scene-preview',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0;background:#eaf0ef"><canvas id="scene" style="width:1100px;height:800px"></canvas></body></html>'}));
await page.goto('http://127.0.0.1:4173/amt-scene-preview');
await page.evaluate(async()=>{
 const {AAQScene}=await import('/aaq-scene.js?v=amt-scene-test');
 const {buildAMT130Scene}=await import('/aaq-amt130-scene.js?v=amt-scene-test');
 window.rig=new AAQScene(document.querySelector('#scene'));
 rig.resize(1100,800,1); buildAMT130Scene(rig);
 window.paint=(s)=>{rig.updates.forEach(fn=>fn(s,8,true));rig.renderer.render(rig.scene,rig.camera);return rig.root.userData.amt130Motion};
});
const states=[['01-ready',{stage:0,progress:0,running:false}],['02-infusion',{stage:1,progress:.55,running:true}],['03-sham',{stage:1,progress:.95,running:true}],['04-followup',{stage:2,progress:.75,running:true}]];
const reports={};
for(const[name,state]of states){reports[name]=await page.evaluate(s=>paint(s),state);await page.screenshot({path:`output/playwright/amt-scene/${name}.png`})}
await fs.writeFile('output/playwright/amt-scene/report.json',JSON.stringify({reports,errors},null,2));
await browser.close();console.log(JSON.stringify({errors,reports}));
