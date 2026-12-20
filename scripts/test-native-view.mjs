import assert from 'node:assert/strict';
import worker from '../src/_worker.js';
const path='/grafana/d/re8ch-kubernetes/re8ch-kubernetes?orgId=1&from=now-6h';
const env={ASSETS:{fetch:req=>new Response(req.url)}};
const view=await worker.fetch(new Request('https://srn.observer'+path),env);
assert.equal(await view.text(),'https://srn.observer/native-view');
assert.equal(view.headers.get('cache-control'),'private, no-store');
assert.match(view.headers.get('content-security-policy'),/frame-ancestors 'none'/);
for(const url of ['https://srn.observer/grafana/api/user','https://other.test'+path]){
  assert.equal(await (await worker.fetch(new Request(url),env)).text(),url);
}
const alias=await worker.fetch(new Request('https://observable.re8ch.com'+path,{headers:{accept:'text/html'}}),env);
assert.equal(alias.headers.get('location'),'https://srn.observer'+path);
