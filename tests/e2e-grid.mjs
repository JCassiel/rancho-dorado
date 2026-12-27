import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const dir = process.env.CAPTURES || 'test-results/grid';
await mkdir(dir,{recursive:true});
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']
});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Use Three's inspector events instead of creating test copies of the meshes.
  await page.addInitScript(()=>{
    window.__THREE_DEVTOOLS__=new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene) return;
      scene.onAfterRender=(_renderer,_scene,camera)=>{
        const tiles=scene.children.filter(m=>Number.isInteger(m.userData.tileId));
        if(tiles.length!==40) return;
        window.readGrid=()=>tiles.map(m=>{
          m.geometry.computeBoundingBox();
          const box=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
          const size=box.getSize(m.position.clone());
          const top=m.geometry.boundingBox.max.y;
          const screen=[[-1,-1],[1,-1],[-1,1]].map(([x,z])=>{
            const v=m.position.clone().set(x*m.geometry.boundingBox.max.x,top,z*m.geometry.boundingBox.max.z);
            v.applyMatrix4(m.matrixWorld).project(camera);
            const r=_renderer.domElement.getBoundingClientRect();
            return [r.left+(1+v.x)*r.width/2,r.top+(1-v.y)*r.height/2];
          });
          return {id:m.userData.tileId,w:size.x,d:size.z,screen};
        });
      };
    });
  });
  await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787');
  assert.equal(await page.getAttribute('meta[name=app-version]','content'),'3.2.1');
  await page.click('[data-map=mexico]');
  await page.fill('#input-name','Pico');
  await page.click('[data-avatar=chile]');
  await page.click('#btn-start-local');
  await page.click('#btn-cam-reset');
  await page.waitForFunction(()=>!!window.readGrid);
  await page.waitForTimeout(3000);
  const boxes=await page.evaluate(()=>window.readGrid());
  assert.equal(new Set(boxes.map(t=>t.id)).size,40);
  const png=await page.screenshot({path:dir+'/tablero.png'});
  await writeFile(dir+'/mallas.json',JSON.stringify(boxes,null,2));
  for(const {id,w,d,screen:[a,b,c]} of boxes){
    assert(Math.abs(w-d)<1e-6 && Math.abs(w-4.6)<1e-6,'world '+id);
    assert(Math.abs(b[0]-a[0]-35)<.05 && Math.abs(c[1]-a[1]-35)<.05,'screen '+id);
    assert(a[0]>0 && a[1]>0 && b[0]<390 && c[1]<844,'bounds '+id);
  }
  console.log('40 mallas verificadas');
  // Decode the browser PNG independently of Three's projection. Scan long
  // runs of dark divider pixels, counting each half of a shared seam once.
  const pixels=await page.evaluate(async data=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(data),s=>s.charCodeAt(0))]));
    const ctx=new OffscreenCanvas(image.width,image.height).getContext('2d');
    ctx.drawImage(image,0,0);
    const rgb=ctx.getImageData(0,0,image.width,image.height).data;
    const line=(vertical,start,end)=>{
      const runs=[];
      for(let i=0;i<(vertical?image.width:image.height);i++){
        let hits=0;
        for(let j=start;j<end;j++){
          const k=4*(vertical ? j*image.width+i : i*image.width+j);
          if(rgb[k]<120 && rgb[k+1]<78 && rgb[k+2]<65 && rgb[k]>rgb[k+1]) hits++;
        }
        if(hits<(end-start)*.9) continue;
        if(runs.at(-1)?.[1]===i) runs.at(-1)[1]++;
        else runs.push([i,i+1]);
      }
      return runs;
    };
    const vertical=line(true,245,540);
    const horizontal=line(false,45,345).filter(([y])=>y>150 && y<630);
    if(vertical.length!==4 || horizontal.length!==4) throw Error(JSON.stringify({vertical,horizontal}));
    const spans=lines=>[[lines[0][0],lines[1][1]],[lines[2][0],lines[3][1]]];
    const sides={};
    for(const [along,limits,names] of [[true,horizontal,['norte','sur']],[false,vertical,['oeste','este']]]){
      spans(limits).forEach(([lo,hi],index)=>{
        const runs=line(along,lo,hi).filter(([i])=>along || (i>150 && i<630));
        const edges=runs.map(([a,b],n)=>n===0?a:n===runs.length-1?b:(a+b)/2);
        sides[names[index]]={edges,depth:hi-lo,steps:edges.slice(1).map((v,n)=>v-edges[n])};
      });
    }
    return sides;
  },png.toString('base64'));
  console.log(pixels);
  await writeFile(dir+'/pixeles.json',JSON.stringify(pixels,null,2));
  for(const side of Object.values(pixels)){
    assert.equal(side.depth,35);
    assert.deepEqual(side.steps,Array(11).fill(35));
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
