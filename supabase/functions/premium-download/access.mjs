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
