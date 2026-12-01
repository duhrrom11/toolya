#!/usr/bin/env bash
# Install the Chromium version pinned by package-lock.json. Hosted Ubuntu images
# already provide the browser libraries; avoid failing otherwise healthy jobs on
# transient apt mirror errors for optional font packages.
set -euo pipefail
npx playwright install chromium
probe() {
  node - <<'JS'
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage();
  await page.setContent('<title>Isolated Chromium startup probe</title>');
  if(await page.title()!=='Isolated Chromium startup probe')throw Error('Chromium startup probe failed');
  console.log('PLAYWRIGHT_CHROMIUM_READY',browser.version());
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
JS
}
if ! probe; then
  echo 'Browser libraries missing or Chromium failed to start; installing required system dependencies.'
  npx playwright install --with-deps chromium
  probe
fi
