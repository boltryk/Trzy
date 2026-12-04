const { chromium } = require('playwright');
const S = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const shots = [['full','desktop',1280,800],['full','mobile',390,844],['empty','mobile',390,844]];
  for (const [f,n,w,h] of shots) {
    const p = await b.newPage({ viewport:{width:w,height:h}, deviceScaleFactor:2 });
    await p.goto('file://'+S+'/'+f+'.html'); await p.screenshot({ path: `${S}/before-${f}-${n}.png`, fullPage:true }); await p.close();
  }
  const p = await b.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:2 });
  await p.goto('file://'+S+'/full.html');
  for (let i=0;i<5;i++) await p.keyboard.press('Tab');
  const el = await p.evaluate(()=>document.activeElement.outerHTML.slice(0,80));
  console.log('focus on:', el);
  await p.screenshot({ path: `${S}/before-focus-mobile.png` });
  await b.close();
})();
