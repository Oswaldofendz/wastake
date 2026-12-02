import test from 'node:test';
import assert from 'node:assert/strict';
import {readApiJson} from '../../frontend/src/utils/apiResponse.js';

test('verification pages are rejected before their content is read',async()=>{
  const response={status:403,headers:new Headers({'cf-mitigated':'challenge','content-type':'text/html'}),json:()=>{throw new Error('Verification contents must not be read');}};
  await assert.rejects(readApiJson(response),error=>error.code==='API_VERIFICATION_REQUIRED'&&error.status===403&&!error.message.includes('contents'));
});

test('HTML responses and malformed JSON cannot be treated as valid or empty market data',async()=>{
  for(const response of [new Response('<html>Verification</html>',{status:403,headers:{'content-type':'text/html'}}),new Response('<html>Maintenance</html>',{headers:{'content-type':'text/html'}}),new Response('{invalid',{headers:{'content-type':'application/json'}}),Response.json(null)]){
    await assert.rejects(readApiJson(response),error=>error.code==='API_INVALID_RESPONSE');
  }
});

test('a provider recovery returns real JSON and preserves ordinary API errors and status',async()=>{
  await assert.rejects(readApiJson(Response.json({error:'Temporarily unavailable'},{status:503})),error=>error.code==='API_REQUEST_FAILED'&&error.status===503&&error.message==='Temporarily unavailable');
  const payload={status:'ok',alerts:[{id:'report',publishedAt:'2026-12-02T15:00:00Z'}]};
  assert.deepEqual(await readApiJson(Response.json(payload)),payload);
  assert.deepEqual(await readApiJson(Response.json([])),[]);
});
