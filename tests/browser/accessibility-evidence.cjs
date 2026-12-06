// Read-only evidence helper for isolated Chromium. No live accounts or network calls.
// Contrast is conservative: only opaque text on a known flat opaque background.
async function inspectAccessibility(page){
 const dom=await page.evaluate(()=>{
  function visible(e){
   if(!e.getClientRects().length||e.closest('[inert],[hidden],[aria-hidden="true"]'))return false;
   for(let p=e;p;p=p.parentElement){
    const s=getComputedStyle(p);if(s.visibility!=='visible'||s.display==='none'||Number(s.opacity)===0)return false;
    if(p.tagName==='DETAILS'&&!p.open&&e!==p&&!p.querySelector(':scope > summary')?.contains(e))return false;
   }
   return true;
  }
  function locator(e){if(e.id)return '#'+e.id;const parts=[];for(let p=e;p&&p!==document.body;p=p.parentElement){let i=1;for(let n=p.previousElementSibling;n;n=n.previousElementSibling)if(n.tagName===p.tagName)i++;parts.unshift(p.tagName.toLowerCase()+':nth-of-type('+i+')')}return 'body > '+parts.join(' > ')}
  const identify=e=>({selector:locator(e),tag:e.tagName.toLowerCase(),type:e.getAttribute('type')||null,label:e.getAttribute('aria-label')||[...e.labels||[]].map(n=>n.textContent.trim()).join(' ').slice(0,100)||null});
  const rect=e=>{const r=e.getBoundingClientRect();return {width:Math.round(r.width*10)/10,height:Math.round(r.height*10)/10}};
  const controls=[...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary')].filter(visible);
  const clipped=e=>{const s=getComputedStyle(e),r=rect(e);return r.width<=2&&r.height<=2&&(/hidden|clip/.test(s.overflow)||s.clip!=='auto'||s.clipPath!=='none')};
  const small=controls.filter(e=>{const r=rect(e);return r.width<24||r.height<24}).map(e=>{
   const label=e.labels?.[0],clickable=label&&visible(label)?rect(label):null;
   return {...identify(e),...rect(e),labelTarget:clickable,clippedUntilFocus:clipped(e),inlineTextLink:e.tagName==='A'&&getComputedStyle(e).display==='inline'};
  });
  const color=s=>{const m=s.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/);return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null};
  const luminance=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
  const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const background=e=>{
   let bg=null;
   for(let p=e;p;p=p.parentElement){
    const s=getComputedStyle(p),c=color(s.backgroundColor);
    if(Number(s.opacity)!==1||s.filter!=='none'||s.mixBlendMode!=='normal'||s.backdropFilter&&s.backdropFilter!=='none')return null;
    if(!bg){if(s.backgroundImage!=='none'||!c)return null;if(c[3]===1)bg=c;else if(c[3]!==0)return null;}
   }
   return bg;
  };
  let measured=0,unmeasured=0;const low=[];
  for(const e of document.querySelectorAll('h1,h2,h3,h4,p,li,a,button,label,summary,span,small,strong,th,td')){
   if(!visible(e)||clipped(e)||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
   const s=getComputedStyle(e),fg=color(s.color),bg=background(e);
   if(!fg||fg[3]!==1||!bg||s.textShadow!=='none'){unmeasured++;continue}
   measured++;const size=parseFloat(s.fontSize),bold=Number(s.fontWeight)>=700,minimum=size>=24||(bold&&size>=18.67)?3:4.5;
   const value=ratio(fg,bg);if(value<minimum)low.push({...identify(e),foreground:s.color,background:bg.slice(0,3),ratio:Math.round(value*100)/100,minimum});
  }
  return {viewport:innerWidth,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),headingCount:[...document.querySelectorAll('h1')].filter(visible).length,controlCount:controls.length,smallTargets:small,contrast:{measured,unmeasured,low},effectiveScheme:getComputedStyle(document.documentElement).colorScheme,appTheme:document.documentElement.dataset.tyUxTheme||null};
 });
 // Browser accessibility tree: ignored nodes are not treated as exposed controls.
 const session=await page.context().newCDPSession(page);
 try{
  const {nodes}=await session.send('Accessibility.getFullAXTree');
  const roles=new Set(['button','link','checkbox','radio','textbox','searchbox','combobox','spinbutton','slider','switch','menuitem','tab','DisclosureTriangle']);
  const exposed=nodes.filter(n=>!n.ignored&&roles.has(n.role?.value));
  return {...dom,ax:{controls:exposed.length,unnamed:exposed.filter(n=>!String(n.name?.value||'').trim()).map(n=>({role:n.role.value,backendNodeId:n.backendDOMNodeId||null}))}};
 }finally{await session.detach()}
}
module.exports={inspectAccessibility};
