// Separate diagnostic runner; do not modify the existing gate configuration.
const base=require('./playwright.config.cjs');
module.exports={...base,use:{...base.use,serviceWorkers:'block'},retries:0,repeatEach:1,workers:1,forbidOnly:true};
