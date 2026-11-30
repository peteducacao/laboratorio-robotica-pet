import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.webmanifest':'application/manifest+json'};
const server=createServer((req,res)=>{
  let path;
  try{path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));if(path===root)path=resolve(root,'index.html');}
  catch{return res.writeHead(400).end()}
  if(!path.startsWith(root+'/'))return res.writeHead(403).end();
  try{res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':'no-store'}).end(readFileSync(path))}
  catch{res.writeHead(404).end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const screen of [{width:390,height:844,mobile:true},{width:844,height:390,mobile:true},{width:1024,height:768,mobile:true},{width:1366,height:900,mobile:false}]){
  const {width,height,mobile}=screen;
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.welcome-approved-art').naturalWidth>0);
  async function verify(landscape){
   if(landscape)await page.waitForFunction(()=>document.querySelector('.welcome-extension').dataset.ready==='true');
   const m=await page.evaluate(()=>{
    const art=document.querySelector('.welcome-approved-art'),canvas=document.querySelector('.welcome-extension'),link=document.querySelector('#enterProjects');
    const rect=art.getBoundingClientRect(),scene=document.querySelector('.welcome').getBoundingClientRect(),hit=link.getBoundingClientRect();
    const visible=getComputedStyle(canvas).display!=='none';
    let sideAlpha=[],centerAlpha=null;
    if(visible){const ctx=canvas.getContext('2d');const y=Math.floor(canvas.height/2);sideAlpha=[ctx.getImageData(0,y,1,1).data[3],ctx.getImageData(canvas.width-1,y,1,1).data[3]];centerAlpha=ctx.getImageData(Math.floor(canvas.width/2),y,1,1).data[3]}
    return {visible,sideAlpha,centerAlpha,fit:getComputedStyle(art).objectFit,pseudo:getComputedStyle(document.querySelector('.welcome'),'::before').content,artRatio:art.naturalWidth/art.naturalHeight,rect:{width:rect.width,height:rect.height},scene:{width:scene.width,height:scene.height},hit:{width:hit.width,height:hit.height},href:link.getAttribute('href')};
   });
   assert.equal(m.visible,landscape);
   assert.equal(m.hit.width,m.scene.width);assert.equal(m.hit.height,m.scene.height);
   assert.ok(m.href.startsWith('projects.html'));
   if(landscape){
    assert.equal(m.fit,'contain','Preservar a proporção da arte central');
    assert.equal(m.pseudo,'none','Não repetir a arte ampliada e desfocada');
    assert.deepEqual(m.sideAlpha,[255,255],'Laterais preenchidas');
    assert.equal(m.centerAlpha,0,'Extensão nunca desenha sobre o centro');
    assert.ok(m.scene.height*m.artRatio<m.scene.width);
   }
  }
  await verify(mobile&&width>height);
  if(width===390){
   await page.setViewportSize({width:844,height:390});
   await verify(true);
   await page.setViewportSize({width:390,height:844});
   await verify(false);
  }
  await page.locator('#enterProjects').click();await page.waitForURL(/projects\.html/);
  assert.equal(await page.locator('#projectsGrid').count(),1);
  assert.deepEqual(errors,[]);await context.close();
  console.log('OK abertura '+width+'x'+height);
 }
}finally{
 if(browser)await browser.close();
 await new Promise(ok=>server.close(ok));
}
