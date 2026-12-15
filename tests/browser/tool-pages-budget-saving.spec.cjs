const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',timezoneId:'UTC'});

test('Smart saving translates all tabs, keeps custom text and switches back without writes',async({page})=>{
 const today=new Date();
 const month=offset=>new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth()+offset,1)).toISOString().slice(0,10);
 await isolated(page,true,true,{
  budgets:{},goals:[],entries:[0,-1].map(offset=>({id:2+offset,entryType:'ausgabe',photos:[],date:month(offset),title:'Markt',price:offset?8:12,category:'Lebensmittel'})),
  cleverSparen:{shopping:[{id:'a',name:'Milch',quantity:1,price:null}],
   meals:[{id:'b',name:'Privates Gericht',servings:1,items:[{name:'Reis',quantity:1,unit:'Stück'}]}]}
 });
 await page.addInitScript(()=>localStorage.setItem('toolya.analytics.consent.v2','no'));
 await page.goto(origin+'/tools/budget/index.html?lang=en');
 const panel=page.locator('#cs-panel');
 const nav=page.locator('.b3-nav-links a[href="#cs-root"]');
 const tab=key=>page.locator('.cs-tab[data-page="'+key+'"]').click();
 const language=key=>page.locator('[data-tool-locale="'+key+'"]').click();
 await expect(nav).toContainText('Smart saving');
 await expect(panel).toContainText('more on Groceries');
 await tab('shopping');
 await expect(panel.getByText('Item',{exact:true})).toBeVisible();
 await expect(panel.getByText('My ingredients',{exact:true})).toBeVisible();
 await expect(panel.getByText('Delete',{exact:true})).toBeVisible();
 await expect(panel).toContainText('1 person · 1 price missing');
 const draft=panel.getByPlaceholder('e.g. milk 1 L');
 await draft.fill('Artikel');
 await language('de');
 await expect(nav).toContainText('Clever sparen');
 await expect(panel.getByText('Meine Zutaten',{exact:true})).toBeVisible();
 await language('en');
 await expect(draft).toHaveValue('Artikel');
 await expect(panel).toContainText('Privates Gericht');
 await tab('planning');
 await expect(panel.getByRole('button',{name:'Save',exact:true})).toBeVisible();
 await tab('checking');
 await expect(panel.locator('.cs-change-row strong')).toHaveText('Groceries');
 await expect(panel).toContainText('Spending on Groceries');
 await language('de');
 await expect(panel.locator('.cs-change-row strong')).toHaveText('Lebensmittel');
 expect(await page.evaluate(()=>window.__toolyaMock.writes)).toEqual([]);
});
