// Shared presentation only: no account, cloud, or tool-data changes.
export const THEME_KEY='toolya_ui_appearance_v2';
export function normalizeTheme(value){return ['light','dark','system'].includes(value)?value:'light'}
export function resolveTheme(value,systemDark){const mode=normalizeTheme(value);return mode==='dark'||(mode==='system'&&systemDark)?'dark':'light'}
export function mountUxShell({locale,tools}){
 const path=location.pathname;
 const home=/^\/(?:index\.html|en\/(?:index\.html)?)?$/.test(path);
 const dashboard=/^\/dashboard\/(?:index\.html)?$/.test(path);
 const slug=path.match(/^\/tools\/([^/]+)\/(?:index\.html)?$/)?.[1];
 if(!home&&!dashboard&&(!slug||!Object.hasOwn(tools,slug)))return;
 if(document.body.dataset.tyUxMounted)return;
 document.body.dataset.tyUxMounted='true';
 if(dashboard)document.body.classList.add('ty-ux-dashboard');
 const media=window.matchMedia('(prefers-color-scheme: dark)');
 let mode='light';try{mode=normalizeTheme(localStorage.getItem(THEME_KEY))}catch{}
 const tr=(de,en)=>locale()==='en'?en:de;
 const url=(p,hash='')=>{const target=new URL(p,location.origin);if(locale()==='en'&&!target.pathname.startsWith('/en/'))target.searchParams.set('lang','en');target.hash=hash;return target.pathname+target.search+target.hash};
 const apply=()=>{const theme=resolveTheme(mode,media.matches);document.body.classList.toggle('b3-dark',theme==='dark');document.documentElement.style.colorScheme=theme;const select=document.getElementById('ty-ux-theme');if(select)select.value=mode};
 const change=v=>{mode=normalizeTheme(v);try{localStorage.setItem(THEME_KEY,mode)}catch{}apply()};
 const opener=()=>document.querySelector('#settingsBtn,.ty-tool-hero .ty-tool-hero-settings,.ty-tool-hero .b3-settings-trigger,.toolya-settings-trigger');
 const mountAppearance=()=>{
  const root=document.querySelector('#settingsModal .toolya-appearance .ty-settings-content,#settings-modal .toolya-appearance .ty-settings-content,.toolya-appearance .ty-settings-content');
  if(!root)return;
  let label=document.getElementById('ty-ux-theme-label');
  if(!label){label=document.createElement('label');label.id='ty-ux-theme-label';label.className='ty-ux-theme-label';const title=document.createElement('span');const select=document.createElement('select');select.id='ty-ux-theme';select.addEventListener('change',()=>change(select.value));label.append(title,select);root.prepend(label)}
  label.firstElementChild.textContent=tr('Farbschema','Colour scheme');
  const select=label.querySelector('select');select.replaceChildren(...[['light',tr('Hell','Light')],['dark',tr('Dunkel','Dark')],['system',tr('System','System')]].map(([v,n])=>new Option(n,v)));select.value=mode;
 };
 const nav=document.createElement('nav');nav.className='ty-ux-mobile-nav';document.body.append(nav);
 const makeLink=(de,en,icon,href,active)=>{const a=document.createElement('a');a.href=href;if(active)a.setAttribute('aria-current','page');const mark=document.createElement('span');mark.setAttribute('aria-hidden','true');mark.textContent=icon;const title=document.createElement('span');title.textContent=tr(de,en);a.append(mark,title);return a};
 const render=()=>{
  nav.setAttribute('aria-label',tr('Mobile Hauptnavigation','Mobile main navigation'));
  const dash=makeLink('Heute','Today','⌂',url('/dashboard/'),dashboard);
  const finder=makeLink('Tools','Tools','▦',url(locale()==='en'?'/en/':'/','toolDiscovery'),home);
  const calendar=makeLink('Kalender','Calendar','▣',url('/dashboard/','calendar-heading'),false);
  nav.replaceChildren(dash,finder,calendar);
  const target=opener();
  if(target){const button=document.createElement('button');button.type='button';button.setAttribute('aria-haspopup','dialog');const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent='⚙';const title=document.createElement('span');title.textContent=tr('Profil','Profile');button.append(icon,title);button.addEventListener('click',()=>opener()?.click());nav.append(button)}
  if(dashboard){let quick=document.getElementById('ty-ux-quick');if(!quick){quick=document.createElement('section');quick.id='ty-ux-quick';quick.className='ty-ux-quick';const sync=document.querySelector('.sync-panel');sync?.after(quick)}
   const heading=document.createElement('h2');heading.textContent=tr('Schnellzugriffe','Quick access');const links=document.createElement('div');links.className='ty-ux-quick-grid';
   links.append(makeLink('Buchung erfassen','Add transaction','＋',url('/tools/budget/','receiptTitle'),false),makeLink('Wunschliste öffnen','Open wishlist','☆',url('/tools/wishes/'),false),makeLink('Pflanzenpflege','Plant care','♧',url('/tools/plants/','plant-care-calendar-title'),false),makeLink('Zählerstand erfassen','Add meter reading','◷',url('/tools/meters/','meterValue'),false));quick.replaceChildren(heading,links);
  }
  mountAppearance();apply();
 };
 media.addEventListener?.('change',apply);
 window.addEventListener('storage',e=>{if(e.key===THEME_KEY||e.key===null){mode=normalizeTheme(e.key===null?null:e.newValue);apply()}});
 for(const name of ['toolya:locale-change','toolya:wishes-locale-change','toolya:estate-locale-change','toolya:dashboard-locale-change'])document.addEventListener(name,render);
 document.addEventListener('toolya:pwa-settings-mounted',mountAppearance);
 render();window.addEventListener('load',apply,{once:true});
}
