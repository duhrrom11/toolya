const known = new Set(['estate','budget','moving','pet-health','baking','housemates','wishes',
  'meters','car','plants','loans','parking']);

export async function authorizedArchive({tool, format="zip", enabled, identity, status, read}) {
  if (format !== 'zip' && format !== 'html') return {status:404};
  if (format === 'html' && tool === 'estate') return {status:404};
  if (!known.has(tool) || !enabled.includes(tool)) return {status:404};
  const user = await identity();
  if (!user?.id || !user.email_confirmed_at || user.is_anonymous) return {status:401};
  const pass = await status();
  if (pass?.active !== true) return {status:403};
  const file = await read(tool + '.' + format);
  return file?.size ? {status:200,file} : {status:503};
}

const origin = 'https://toolya.app';
const maxBodyBytes = 999;
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

async function boundedBody(request) {
  const claimed = request.headers.get('content-length');
  if (claimed !== null && (!/^\d{1,3}$/.test(claimed) || Number(claimed)>maxBodyBytes))
    return {status:413};
  if (!request.body) return {status:400};
  const reader = request.body.getReader();
  const bytes = new Uint8Array(maxBodyBytes);
  let length=0;
  try {
    while (true) {
      const {value,done}=await reader.read();
      if (done) break;
      if (length+value.byteLength>maxBodyBytes) {
        void reader.cancel().catch(()=>{});
        return {status:413};
      }
      bytes.set(value,length);
      length+=value.byteLength;
    }
  } catch { return {status:400}; }
  finally { reader.releaseLock(); }
  if (claimed !== null && Number(claimed)!==length) return {status:400};
  try {
    const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
    if (!body || typeof body!=='object' || Array.isArray(body) ||
      !Object.hasOwn(body,'tool') || Object.keys(body).some(k=>k!=='tool' && k!=='format')) return {status:400};
    return {body};
  } catch { return {status:400}; }
}

// Same handler is exercised by isolated Fetch Request/Response tests.
// All dependencies are server-only. Never accept a recipient, object path or
// account identifier from the caller, nor return a signed Storage URL.
export function createDownloadHandler({released, connect, read}) {
  return async request => {
    const fail=status=>new Response(null,{status,headers});
    if (request.headers.get('origin')!==origin) return fail(403);
    if (request.method==='OPTIONS') return fail(204);
    if (request.method!=='POST') return fail(405);
    const token=request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return fail(401);
    try {
      const parsed=await boundedBody(request);
      if (!parsed.body) return fail(parsed.status);
      const {tool}=parsed.body;
      const format=Object.hasOwn(parsed.body,'format') ? parsed.body.format : 'zip';
      const enabled=released(format);
      let caller;
      const own=()=>caller ??=connect(token);
      const result=await authorizedArchive({
        tool,format,enabled,
        identity:()=>own().identity(),
        status:()=>own().status(),
        read,
      });
      if (!result.file) return fail(result.status);
      if (!(result.file instanceof Blob) || !result.file.size) return fail(503);
      return new Response(result.file,{headers:{...headers,'Content-Type':'application/octet-stream',
        'Content-Disposition':'attachment; filename="Toolya-'+tool+'.'+format+'"'}});
    } catch { return fail(503); }
  };
}
