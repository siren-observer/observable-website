const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { DatabaseSync } = require('node:sqlite');
const src=fs.readFileSync('src/analytics.js','utf8');
const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync('scripts/pricing-intents.sql','utf8'));
const env={SIREN_PRICING_INTENTS:{
  prepare(sql){return {bind(...args){return {run(){return {meta:db.prepare(sql).run(...args)}}}}}},
  batch(queries){return queries.map(q=>q.run())}
}};
const storage=new Map();
const sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const site='https://srn.observer',hub='https://auth.re8ch.com',plan='siren-monthly-v1';
const attrs='?utm_source=google&utm_medium=cpc&utm_campaign=siren_us_v1&utm_content=timeline_A&email=private';
const original=hub+'/?plan='+plan;
async function run(){
  const worker=(await import('../src/_worker.js')).default;
  const post=(path,body,origin=site)=>worker.fetch(new Request(site+'/api/siren/pricing-'+path,{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body))},body}),env);
  let target, request;
  function page(path,navigator={},measured=false) {
    let button,click;
    const location=Object.assign(new URL(site+path),{assign:url=>{target=url}});
    const captures=[],window={re8chPageMeasured:measured};
    const document={head:{append(){}},body:{append:b=>button=b},documentElement:{lang:'en'},
      createElement:()=>({addEventListener(name,fn){this[name]=fn}}),addEventListener:(name,fn)=>click=fn};
    vm.runInNewContext(src,{window,document,navigator,crypto,location,sessionStorage,AbortSignal,
      fetch:async(url,opts)=>{
        if(url==='/api/siren/pricing-intent')return post('intent',opts.body);
        assert.equal(url,'https://metrics.re8ch.com/capture/');
        captures.push(JSON.parse(opts.body));
      },__RE8CH_ANALYTICS_CONFIG__:{enabled:true,pricingHandoff:true,siteId:'fixture',ga4MeasurementId:'test',posthogToken:'test',posthogHost:'test'}});
    assert.equal(captures.length,0);
    if(!button)return null;
    button.click();
    return {captures,window,select:()=>click({target:{closest:()=>new URL(original)},button:0,cancelable:true,isTrusted:true,preventDefault(){}})};
  }
  assert.equal(page('/en/pricing/',{globalPrivacyControl:true}),null);
  assert.equal(page('/en/pricing/',{doNotTrack:'1'}),null);
  assert.deepEqual(page('/en/',{},true).captures,[]);
  const qa=page('/en/pricing/?re8ch_qa=1');
  qa.select();
  assert.equal(target,undefined);
  assert.equal(qa.window.dataLayer,undefined);
  assert.deepEqual(qa.captures.map(c=>c.event),['$pageview','pricing_viewed','plan_selected']);
  assert.ok(qa.captures.every(c=>c.properties.is_test===true));
  assert.doesNotMatch(JSON.stringify(qa.captures),/re8ch_qa/);
  page('/en/'+attrs);
  assert.doesNotMatch(JSON.stringify([...storage.values()]),/private/);
  const page2=page('/en/pricing/');
  page2.select();
  for(let i=0;!target&&i<100;i++)await new Promise(r=>setTimeout(r,5));
  assert.ok(target.startsWith(original+'#siren-intent='));
  assert.deepEqual(page2.captures.map(x=>x.event),['$pageview','pricing_viewed','plan_selected']);
  assert.ok(page2.captures.every(c=>c.properties.is_test===false && c.properties.measurement_version==='siren-page-v2'));
  assert.equal(new Set(page2.captures.map(c=>c.properties.$session_id)).size,1);
  assert.equal(page2.window.dataLayer.at(-1)[1],'plan_selected');
  assert.equal(page2.captures.at(-1).properties.plan,plan);
  assert.equal(page2.captures.at(-1).properties.creative,'timeline_A');
  assert.doesNotMatch(JSON.stringify(page2),/private|siren-intent/);
  const receipt=target.split('#siren-intent=')[1];
  const redeem=(token=receipt,label=plan,origin=hub)=>post('arrival',JSON.stringify({plan:label,receipt:token}),origin);
  assert.equal((await redeem(receipt,plan,site)).status,403);
  assert.equal((await redeem(receipt,'siren-usage-v1')).status,409);
  assert.equal((await post('intent',JSON.stringify({plan,who:'private'}))).status,400);
  if(process.argv[2]){
    const location=new URL(target);
    vm.runInNewContext(fs.readFileSync(process.argv[2],'utf8'),{location,navigator:{},history:{replaceState(a,b,path){location.href=new URL(path,location).href}},
      fetch:(url,opts)=>{assert.equal(url,site+'/api/siren/pricing-arrival');return request=post('arrival',opts.body,hub)}});
    assert.equal(location.href,original);
  } else request=redeem();
  assert.equal((await request).status,204);
  assert.equal((await redeem()).status,409);
  const row=db.prepare('SELECT * FROM pricing_intents').get();
  assert.equal(row.creative,'timeline_A');
  assert.equal(row.source,'google');
  assert.equal(row.campaign,'siren_us_v1');
  assert.ok(row.arrived && row.token_hash!==receipt);
  const stale=await (await post('intent',JSON.stringify({plan}))).json();
  db.exec('UPDATE pricing_intents SET expires=0');
  assert.equal((await redeem(stale.receipt)).status,409);
  assert.equal(page('/en/pricing/'+attrs+'&utm_source=reddit').captures[0].properties.source,undefined);
  console.log('PASS: consent, pricing_viewed, plan_selected, campaign, single-use arrival, wrong origin/plan, replay, expiry');
}
run().catch(e=>{console.error(e);process.exitCode=1});
