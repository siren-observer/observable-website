const assert = require('node:assert/strict');
const vm = require('node:vm');
const src = require('node:fs').readFileSync('src/analytics.js','utf8');
for (const host of ['srn.observer', 'example.org']) for (const flags of [{enabled:false},{globalPrivacyControl:true},{doNotTrack:'1'},{}]) {
  const scripts=[], captures=[];
  let button, click;
  const document={
    head:{append:s=>scripts.push(s)},body:{append:b=>button=b},documentElement:{lang:'en'},
    createElement:()=>({dataset:{},addEventListener(name,fn){this[name]=fn}}),
    addEventListener:(name,fn)=>{if(name==='click')click=fn},
  };
  const window={};
  vm.runInNewContext(src,{window,document,crypto,navigator:flags,location:new URL('https://' + host + '/en/?secret=1#secret'),
    fetch:async(url,options)=>captures.push(JSON.parse(options.body)),
    __RE8CH_ANALYTICS_CONFIG__:{enabled:true,...flags,siteId:'test',ga4MeasurementId:'G-C567NVK2ZQ',cloudflareToken:'test',posthogToken:'test',posthogHost:'https://example.org'}});
  assert.equal(captures.length,0);
  assert.equal(window.dataLayer,undefined);
  if(Object.keys(flags).length){assert.equal(scripts.length,0);assert.equal(button,undefined);continue}
  assert.equal(scripts.length,1);
  assert.match(scripts[0].src,/cloudflareinsights/);
  button.click();
  assert.equal(scripts[1].src, host === 'srn.observer' ? '/ga4/' : 'https://www.googletagmanager.com/gtag/js?id=G-C567NVK2ZQ');
  for(const protocol of ['https:','mailto:'])click({target:{closest:()=>({protocol})}});
  assert.equal(window.dataLayer[0][2].analytics_storage,'denied');
  assert.equal(window.dataLayer[3][1],'contact_intent');
  assert.deepEqual(captures.map(x=>x.event),['$pageview','contact_intent']);
  assert.equal(captures[0].properties.$process_person_profile,false);
  assert.doesNotMatch(JSON.stringify([captures,window.dataLayer]),/secret/);
}
