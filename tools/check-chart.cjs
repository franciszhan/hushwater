// Run from the repository root with Playwright Chromium installed. No game saves or WebGL required.
const {chromium} = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
async function check() {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    const css = fs.readFileSync('src/chart.css','utf8');
    const symbols = fs.readFileSync('src/hud.html','utf8').split('<div id="hush-hud"')[0];
    // Supply a local origin for the same route storage used by the real game.
    await page.route('http://chart.test/',r=>r.fulfill({contentType:'text/html',body:'<style>'+css+'</style>'+symbols}));
    const open = async () => {
      await page.goto('http://chart.test/');
      for (const f of [...require('./simulation-files.cjs'),'cartography.js','chart.js']) {
        await page.addScriptTag({path:'src/'+f});
      }
      await page.evaluate(()=>{
        const w = HushWorld.create({seed:4});
        w.update(.05);
        const map = HushChart({world:()=>w,blocked:()=>false,reset(){},travel:p=>w.travel(p),arrived(){}});
        Object.assign(window,{w,map});
        map.update();
        map.show();
      });
    };
    await open();
    const waypoint = ()=>page.evaluate(()=>map.waypoint());
    const inspect = async (x,y)=>{
      await page.mouse.click(x,y);
      const rows = await page.locator('aside .catch-list div').allTextContents();
      assert.equal(rows.length,3);
      assert.equal(await waypoint(),null);
      await page.click('#pin');
      const pin = await waypoint();
      assert.ok(pin);
      assert.deepEqual(rows,await page.evaluate(p=>w.rodPool(p.x,p.y).slice(0,3).map(e=>HushWorld.species[e.id].name),pin));
      await page.click('#clear');
    };
    await inspect(765,360);
    await page.mouse.click(954,386); // Uncharted water can be marked but reveals no species.
    assert.equal(await page.isVisible('aside'),false);
    const first = await waypoint();
    assert.ok(first);
    await open();
    assert.deepEqual(await waypoint(),first);
    await page.mouse.click(820,420,{button:'right'});
    assert.equal(await waypoint(),null);
    await page.click('#layer-fish');
    assert.equal(await page.getAttribute('#layer-fish','aria-pressed'),'false');
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      for(let i=0;i<72;i++){
        w.travel({x:i*110,y:Math.sin(i/8)*520});
        w.update(.05);
        w.state.time+=1;
        map.update();
      }
      map.show();
    });
    await page.click('#wide');
    await page.click('#return');
    assert.deepEqual(await page.evaluate(()=>[w.state.boat.x,w.state.boat.y,map.open()]),[-157,105,false]);
    assert.deepEqual(errors,[]);
    console.log('Passed habitat inspection, fog, bearings, persistence, layers and recall.');
  } finally {
    await browser.close();
  }
}
check().catch(error=>{console.error(error);process.exitCode=1});
