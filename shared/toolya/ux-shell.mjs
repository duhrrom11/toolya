// Shared presentation only: no account, cloud, or tool-data changes.
import {mountToolSections} from './section-navigation.mjs';
export const THEME_KEY='toolya_ui_appearance_v2';
export function normalizeTheme(value){return ['light','dark','system'].includes(value)?value:'light'}
export function resolveTheme(value,systemDark){const mode=normalizeTheme(value);return mode==='dark'||(mode==='system'&&systemDark)?'dark':'light'}
export function readUxRoute(path,tools){
 const home=/^\/(?:index\.html|en\/(?:index\.html)?)?$/.test(path);
 const dashboard=/^\/dashboard\/(?:index\.html)?$/.test(path);
 const slug=path.match(/^\/tools\/([^/]+)\/(?:index\.html|public\.html)?$/)?.[1];
 if(!home&&!dashboard&&(!slug||!Object.hasOwn(tools,slug)))return null;
 return {home,dashboard,slug};
}
export function mountUxShell({locale,tools}){
 const route=readUxRoute(location.pathname,tools);
 if(!route)return;
 const {home,dashboard,slug}=route;
 if(document.body.dataset.tyUxMounted)return;
 document.body.dataset.tyUxMounted='true';
 if(slug)document.body.dataset.tyUxTool=slug;
 if(dashboard)document.body.classList.add('ty-ux-dashboard');
 const media=window.matchMedia('(prefers-color-scheme: dark)');
 let mode='light';try{mode=normalizeTheme(localStorage.getItem(THEME_KEY))}catch{}
 const tr=(de,en)=>locale()==='en'?en:de;
 const url=(p,hash='')=>{const target=new URL(p,location.origin);if(locale()==='en'&&!target.pathname.startsWith('/en/'))target.searchParams.set('lang','en');target.hash=hash;return target.pathname+target.search+target.hash};
 const apply=()=>{const theme=home&&document.body.classList.contains('ty-cyber-home')?'dark':resolveTheme(mode,media.matches);document.body.classList.toggle('b3-dark',theme==='dark');document.documentElement.dataset.tyUxTheme=theme;const select=document.getElementById('ty-ux-theme');if(select)select.value=mode};
 const change=v=>{mode=normalizeTheme(v);try{localStorage.setItem(THEME_KEY,mode)}catch{}apply()};
 const opener=()=>document.querySelector('#settingsBtn,.ty-tool-hero .ty-tool-hero-settings,.ty-tool-hero .b3-settings-trigger,.toolya-settings-trigger');
 const mountAppearance=()=>{
  const root=document.querySelector('#settingsModal .toolya-appearance .ty-settings-content,#settings-modal .toolya-appearance .ty-settings-content,.toolya-appearance .ty-settings-content');
  if(!root)return;
  let label=document.getElementById('ty-ux-theme-label');
  if(!label){label=document.createElement('label');label.id='ty-ux-theme-label';label.className='ty-ux-theme-label';const title=document.createElement('span');title.id='ty-ux-theme-title';const select=document.createElement('select');select.id='ty-ux-theme';select.setAttribute('aria-labelledby',title.id);select.addEventListener('change',()=>change(select.value));label.append(title,select);root.prepend(label)}
  label.firstElementChild.textContent=home&&document.body.classList.contains('ty-cyber-home')?tr('Farbschema der Tools','Tool colour scheme'):tr('Farbschema','Colour scheme');
  const select=label.querySelector('select');select.replaceChildren(...[['light',tr('Hell','Light')],['dark',tr('Dunkel','Dark')],['system',tr('System','System')]].map(([v,n])=>new Option(n,v)));select.value=mode;
 };
 const element=(tag,text,className)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(className)el.className=className;return el};
 const mountWidgets=quick=>{
  const details=element('details',null,'ty-ux-widget-settings');details.append(element('summary',tr('Dashboard anpassen','Customise dashboard')));
  let hidden=[];try{const v=JSON.parse(localStorage.getItem('toolya_dashboard_widget_visibility_v1')||'[]');if(Array.isArray(v))hidden=v.filter(k=>['favorites','recent','wish-profiles','wish-cards'].includes(k))}catch{}
  const controls=[['favorites','Favoriten','Favourites'],['recent','Zuletzt verwendet','Recently used'],['wish-profiles','Wunschprofile','Wish profiles'],['wish-cards','Wunschkarten','Wish cards']].filter(([id])=>document.getElementById(id));
  const applyVisibility=()=>{for(const [id] of controls){const panel=document.getElementById(id)?.closest('section');if(panel)panel.classList.toggle('ty-ux-widget-hidden',hidden.includes(id)&&location.hash!=='#'+id)}};
  for(const [id,de,en] of controls){const label=element('label');const check=element('input');check.type='checkbox';check.checked=!hidden.includes(id);check.value=id;label.append(check,element('span',tr(de,en)));check.addEventListener('change',()=>{hidden=hidden.filter(k=>k!==id);if(!check.checked)hidden.push(id);if(location.hash==='#'+id&&!check.checked)history.replaceState(null,'',location.pathname+location.search);try{localStorage.setItem('toolya_dashboard_widget_visibility_v1',JSON.stringify(hidden))}catch{}applyVisibility()});details.append(label)}
  quick.append(details);applyVisibility();
 };
 const nav=document.createElement('nav');nav.className='ty-ux-mobile-nav';document.body.append(nav);
 const makeLink=(de,en,icon,href,active)=>{const a=document.createElement('a');a.href=href;if(active)a.setAttribute('aria-current','page');const mark=document.createElement('span');mark.setAttribute('aria-hidden','true');mark.textContent=icon;const title=document.createElement('span');title.textContent=tr(de,en);a.append(mark,title);return a};
 const render=()=>{
  nav.setAttribute('aria-label',tr('Mobile Hauptnavigation','Mobile main navigation'));
  const dash=makeLink('Heute','Today','⌂',url('/dashboard/'),dashboard&&!location.hash.startsWith('#calendar'));
  const finder=makeLink('Tools','Tools','▦',url(locale()==='en'?'/en/':'/','toolDiscovery'),home);
  const calendar=makeLink('Kalender','Calendar','▣',dashboard?'#calendar-heading':url('/dashboard/','calendar-heading'),dashboard&&location.hash.startsWith('#calendar'));
  nav.replaceChildren(dash,finder,calendar);
  const target=opener();
  if(target){const button=document.createElement('button');button.type='button';button.setAttribute('aria-haspopup','dialog');button.setAttribute('data-toolya-guest-allow','');const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent='⚙';const title=document.createElement('span');title.textContent=tr('Profil','Profile');button.append(icon,title);button.addEventListener('click',()=>opener()?.click());nav.append(button)}
  if(dashboard){let quick=document.getElementById('ty-ux-quick');if(!quick){quick=document.createElement('section');quick.id='ty-ux-quick';quick.className='ty-ux-quick';const sync=document.querySelector('.sync-panel');sync?.after(quick)}
   const heading=document.createElement('h2');heading.textContent=tr('Schnellzugriffe','Quick access');const links=document.createElement('div');links.className='ty-ux-quick-grid';
   links.append(makeLink('Termin hinzufügen','Add event','+','#calendar-create',false),makeLink('Aufgabe hinzufügen','Add task','✓','#task-text',false),makeLink('Buchung erfassen','Add transaction','+',url('/tools/budget/','receiptTitle'),false),makeLink('Wunschliste hinzufügen','Add wish list','☆',url('/dashboard/?wishes=add','wish-profiles'),false),makeLink('Pflanzen pflegen','Plant care','♧',url('/tools/plants/','plant-care-calendar-title'),false),makeLink('Zählerstand erfassen','Add meter reading','◷',url('/tools/meters/','meterValue'),false));quick.replaceChildren(heading,links);mountWidgets(quick);
   const sections=element('nav',null,'ty-dashboard-sections');const sectionTitle=element('h3',tr('Im Dashboard springen','Jump to dashboard section'));sectionTitle.id='ty-dashboard-sections-title';sections.setAttribute('aria-labelledby',sectionTitle.id);const sectionLinks=element('div');for(const [id,de,en] of [['tasks-heading','Aufgaben','Tasks'],['reminders-heading','Termine','Appointments'],['watering-connect-heading','Pflanzenpflege','Plant care'],['fav-heading','Favoriten','Favourites'],['recent-heading','Zuletzt verwendet','Recently used']]){const destination=document.getElementById(id);if(!destination)continue;const a=makeLink(de,en,'','#'+id,false);a.firstElementChild?.remove();sectionLinks.append(a)}if(sectionLinks.children.length){sections.append(sectionTitle,sectionLinks);quick.append(sections)}
   const connect=element('a',tr('Kalender verbinden: Abonnement & Push','Connect calendar: subscription & push'),'ty-ux-connect-link');connect.href='#calendar-delivery';quick.append(connect);
  }
  mountAppearance();apply();
  if(slug)mountToolSections(document,locale());
 };
 // Retain the fixed home design after legacy initialisation.
 if(home&&document.body.classList.contains('ty-cyber-home')&&document.readyState!=='complete')document.addEventListener('DOMContentLoaded',apply,{once:true});
 media.addEventListener?.('change',apply);
 window.addEventListener('storage',e=>{if(e.key===THEME_KEY||e.key===null){mode=normalizeTheme(e.key===null?null:e.newValue);apply()}});
 for(const name of ['toolya:locale-change','toolya:wishes-locale-change','toolya:estate-locale-change','toolya:dashboard-locale-change'])document.addEventListener(name,render);
 document.addEventListener('toolya:pwa-settings-mounted',mountAppearance);
 const revealHash=()=>{if(!dashboard)return;const id=location.hash.slice(1);if(!['calendar-create','calendar-delivery','task-text','wish-profiles','wish-cards','tasks-heading','reminders-heading','watering-connect-heading','fav-heading','recent-heading'].includes(id))return;const target=document.getElementById(id);if(!target)return;for(let parent=target;parent&&parent!==document.body;parent=parent.parentElement){if(parent.tagName==='DETAILS')parent.open=true;if(parent.classList.contains('ty-ux-widget-hidden'))parent.classList.remove('ty-ux-widget-hidden')}target.scrollIntoView({block:'start'});if(id==='task-text'&&!target.disabled)target.focus({preventScroll:true});};
 window.addEventListener('hashchange',()=>{revealHash();if(dashboard){const active=location.hash.startsWith('#calendar');const links=nav.querySelectorAll('a');for(const [index,on] of [[0,!active],[2,active]]){if(on)links[index]?.setAttribute('aria-current','page');else links[index]?.removeAttribute('aria-current')}}});render();revealHash();window.addEventListener('load',()=>{apply();revealHash()},{once:true});
}
