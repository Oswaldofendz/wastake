// Provider verification pages are HTML, even when the requested resource is JSON.
// Reject them without reading or displaying the challenge document or its tokens.
export async function readApiJson(response) {
  const contentType=response.headers.get('content-type')??'';
  const fail=(code,message)=>Object.assign(new Error(message),{code,status:response.status});
  if(response.headers.get('cf-mitigated')==='challenge')throw fail('API_VERIFICATION_REQUIRED','The data provider requires temporary verification.');
  if(!/\bapplication\/(?:[\w.-]+\+)?json\b/i.test(contentType))throw fail('API_INVALID_RESPONSE','The data provider did not return usable data.');
  let data;
  try {data=await response.json();}
  catch {throw fail('API_INVALID_RESPONSE','The data provider did not return usable data.');}
  if(!response.ok)throw fail('API_REQUEST_FAILED',typeof data?.error==='string'?data.error:`HTTP ${response.status}`);
  if(data===null||typeof data!=='object')throw fail('API_INVALID_RESPONSE','The data provider did not return usable data.');
  return data;
}
