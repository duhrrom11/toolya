// Explicit app-owned heading markers only. No account/storage/backend access.
export function sectionTargets(doc){
 const main=doc.querySelector('main');
 if(!main)return [];
 return [...main.querySelectorAll('[data-ty-jump][id]')].filter(el=>!el.closest('dialog,[role="dialog"],.b3-tool-dialog')).sort((a,b)=>Number(a.dataset.tyJumpOrder)-Number(b.dataset.tyJumpOrder));
}
export function mountToolSections(doc,lang){
 const targets=sectionTargets(doc),main=doc.querySelector('main');
 if(!main||!targets.length)return;
 const en=lang==='en';
 let nav=doc.getElementById('ty-section-nav');
 if(!nav){nav=doc.createElement('nav');nav.id='ty-section-nav';nav.className='ty-section-nav';main.prepend(nav)}
 const make=(tag,text,cls)=>{const node=doc.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node};
 const oldOpen=nav.querySelector('details')?.open===true;
 const previous=doc.activeElement;
 const focusedLink=nav.contains(previous)&&previous?.tagName==='A'?previous.getAttribute('href'):null;
 const focusedSummary=nav.contains(previous)&&previous?.tagName==='SUMMARY';
 const heading=make('h2',en?'Quick access':'Schnellzugriff');heading.id='ty-section-nav-title';nav.setAttribute('aria-labelledby',heading.id);
 const links=make('div',null,'ty-section-links'),extra=make('div',null,'ty-section-links');
 const status=make('p',null,'ty-section-status');status.setAttribute('role','status');
 const unavailable=()=>{status.textContent=en?'This section is currently hidden. Check your tool layout or account status.':'Dieser Bereich ist derzeit ausgeblendet. Prüfe deine Tool-Ansicht oder deinen Kontostatus.'};
 for(const [index,target] of targets.entries()){
  const a=make('a',en?target.dataset.tyJumpEn:target.dataset.tyJumpDe,index===0?'ty-section-primary':null);a.href='#'+encodeURIComponent(target.id);
  a.addEventListener('click',event=>{
   // Never unhide protected panels or open custom dialogs. Native disclosure only.
   if(target.closest('[hidden],.hidden,[inert],[data-b3-hidden="true"],dialog,[role="dialog"]')){event.preventDefault();unavailable();return}
   for(let p=target.parentElement;p&&p!==main;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
   if(!target.getClientRects().length){event.preventDefault();unavailable();return}
   status.textContent='';target.tabIndex=-1;target.focus({preventScroll:true});
  });
  (index<4?links:extra).append(a);
 }
 nav.replaceChildren(heading,links,status);
 if(extra.children.length){const more=make('details');more.open=oldOpen;more.append(make('summary',en?'More sections':'Weitere Bereiche'),extra);nav.append(more)}
 // Locale updates must not strand keyboard focus on the document body.
 if(focusedLink)[...nav.querySelectorAll('a')].find(a=>a.getAttribute('href')===focusedLink)?.focus({preventScroll:true});
 else if(focusedSummary)nav.querySelector('summary')?.focus({preventScroll:true});
}
