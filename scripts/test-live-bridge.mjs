import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const nodes=new Map(),events={},sent=[];
const origin='https://grafana.service.re8ch.com';
const popup={postMessage:(q,o)=>{assert.equal(o,origin);sent.push(q);},close(){}};
function node(){
  return {value:'',append(){},replaceChildren(){},querySelector:()=>({}),add(){this.length++},length:0};
}
function get(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);}
get('hours').value='6h';get('limit').value='8';
const ctx=vm.createContext({URL,URLSearchParams,location:{search:'?view=charts',href:'https://srn.observer/?view=charts'},
  window:{open:()=>popup,addEventListener:(k,f)=>events[k]=f},
  document:{getElementById:get,querySelectorAll:()=>[],addEventListener(){},createElement:node},
  fetch:async()=>({ok:true,json:async()=>({id:'a',email:'a@example.org',name:'A'})}),
  fetchView:async()=>{throw Error('503')},setTimeout(){},clearTimeout(){},setInterval(){},
  disposeDesk(){},resetDesk(){},Option:function(){},localStorage:{getItem:()=>null}});
const src=readFileSync(new URL('../src/live.mjs',import.meta.url),'utf8').replace(/^import .*$/gm,'');
const test=await vm.runInContext('(async()=>{'+src+'\nreturn {samples:()=>samples,ready:()=>waiting};})()',ctx);
const tick=()=>new Promise(r=>setImmediate(r));
await tick();
get('connect').onclick();
const send=(data,o=origin)=>events.message({origin:o,source:popup,data});
await send('siren.ready.v1','https://wrong.example');
assert.equal(sent.length,0);
await send('siren.ready.v1');
await tick();
await send({type:'siren.live.v1',org:3,request:sent[0].request,boards:[{uid:'re8ch-kubernetes',title:'Kubernetes'}]});
await tick();
assert.equal(sent[1].hours,6);assert.equal(sent[1].uid,'re8ch-kubernetes');
get('filter').value='nonmatching';
const reply={...sent[1],panels:[{}],failed:[],series:[{id:1,title:'Ready',labels:'',values:[[100,1]]}]};
await send({...reply,request:0});
assert.equal(test.samples().length,0);
await send(reply);
assert.equal(test.samples().length,1);
assert.match(get('status').textContent,/Grafana/);
await send({type:'siren.live.error',reason:'profile'});
assert.equal(test.samples().length,0);
