import { dashboardLocale } from '../../shared/toolya/i18n/dashboard-copy.mjs';

// This is a presentation preference, NOT an authorization mechanism.
// Only trusted, account-level app_metadata is considered; never user_metadata,
// localStorage, a query parameter or a general administrator role.
export function isOperatorDashboard(state) {
  const user=state?.user;
  return Boolean(state?.error===false && state?.recovery===false &&
    typeof user?.id==='string' && user.id && user.is_anonymous!==true &&
    user.email_confirmed_at && user.app_metadata?.toolya_dashboard_variant==='operator-v1');
}

const labels={
  de:{eyebrow:'TOOLYA · BETRIEB',title:'Admin-Dashboard',intro:'Deine Zentrale für Entwicklung, Betrieb und Sichtbarkeit. Alle persönlichen Tools und Termine bleiben darunter verfügbar.',
    product:'Entwicklung',productDetail:'Quellcode, offene Aufgaben und Releases',repo:'Repository',issues:'Aufgaben',actions:'CI & Deployments',
    infrastructure:'Betrieb',infrastructureDetail:'Backend und unabhängige Überwachung',supabase:'Supabase',health:'Healthchecks',
    growth:'Marketing & Wachstum',growthDetail:'Suchleistung und Social-Media-Planung',search:'Search Console',social:'Metricool',
    workspace:'Dein persönlicher Bereich',calendar:'Kalender',tasks:'Aufgaben & Termine',tools:'Favoriten',note:'Die externen Dienste verwenden ihre eigenen Anmeldungen und Berechtigungen. Es werden hier keine Live-Kennzahlen angezeigt.'},
  en:{eyebrow:'TOOLYA · OPERATIONS',title:'Admin dashboard',intro:'Your hub for development, operations and visibility. Your personal tools and appointments remain available below.',
    product:'Development',productDetail:'Source code, open issues and releases',repo:'Repository',issues:'Issues',actions:'CI & deployments',
    infrastructure:'Operations',infrastructureDetail:'Backend and independent monitoring',supabase:'Supabase',health:'Healthchecks',
    growth:'Marketing & growth',growthDetail:'Search performance and social planning',search:'Search Console',social:'Metricool',
    workspace:'Your personal workspace',calendar:'Calendar',tasks:'Tasks & appointments',tools:'Favourites',note:'External services use their own sign-ins and permissions. No live metrics are shown here.'}
};
const destinations=[
  ['product','productDetail',[['repo','https://github.com/duhrrom11/toolya'],['issues','https://github.com/duhrrom11/toolya/issues'],['actions','https://github.com/duhrrom11/toolya/actions']]],
  ['infrastructure','infrastructureDetail',[['supabase','https://supabase.com/dashboard'],['health','https://healthchecks.io/']]],
  ['growth','growthDetail',[['search','https://search.google.com/search-console/'],['social','https://app.metricool.com/']]]
];
function element(doc,tag,cls,content){
  const node=doc.createElement(tag);
  if(cls)node.className=cls;
  if(content)node.textContent=content;
  return node;
}
function link(doc,label,href){
  const a=element(doc,'a','operator-link',label);
  a.href=href;
  if(href.startsWith('https://'))a.rel='noopener noreferrer';
  return a;
}
export function syncOperatorDashboard(doc,state,language='de'){
  const main=doc.getElementById('main'),heading=doc.getElementById('welcome-heading');
  if(!main||!heading)return;
  const previous=doc.getElementById('toolya-operator-dashboard');
  if(!isOperatorDashboard(state)){
    previous?.remove();
    main.removeAttribute('data-toolya-operator-dashboard');
    return;
  }
  const lang=language==='en'?'en':'de',t=labels[lang];
  if(previous?.dataset.locale===lang)return;
  const root=element(doc,'section','operator-dashboard');
  root.id='toolya-operator-dashboard';
  root.dataset.locale=lang;
  root.setAttribute('aria-labelledby','operator-dashboard-heading');
  const hero=element(doc,'div','operator-hero');
  hero.append(element(doc,'p','operator-eyebrow',t.eyebrow));
  const title=element(doc,'h2','operator-heading',t.title);
  title.id='operator-dashboard-heading';
  hero.append(title,element(doc,'p','operator-intro',t.intro));
  root.append(hero);
  const grid=element(doc,'div','operator-grid');
  for(const [name,detail,links] of destinations){
    const card=element(doc,'section','operator-card');
    card.append(element(doc,'h3','operator-card-title',t[name]),element(doc,'p','operator-card-detail',t[detail]));
    const actions=element(doc,'div','operator-links');
    for(const [key,href] of links)actions.append(link(doc,t[key],href));
    card.append(actions);grid.append(card);
  }
  root.append(grid,element(doc,'p','operator-note',t.note));
  const nav=element(doc,'nav','operator-workspace');
  nav.setAttribute('aria-label',t.workspace);
  nav.append(element(doc,'strong','operator-workspace-title',t.workspace));
  for(const [key,href] of [['calendar','#calendar-heading'],['tasks','#calendar-legacy'],['tools','#fav-heading']])nav.append(link(doc,t[key],href));
  root.append(nav);
  if(previous)previous.replaceWith(root);else heading.after(root);
  main.setAttribute('data-toolya-operator-dashboard','active');
}
export function bindOperatorDashboard(win=window,doc=document){
  let state=null,sessionKnown=false,sessionId=null;
  const apply=()=>syncOperatorDashboard(doc,state,dashboardLocale());
  const accept=()=>{
    const candidate=win.toolyaAccountState||null;
    state=sessionKnown&&candidate?.user?.id!==sessionId?null:candidate;
    apply();
  };
  const clear=()=>{state=null;apply()};
  doc.addEventListener('toolya:account-state',accept);
  doc.addEventListener('toolya:dashboard-locale-change',apply);
  // Remove the previous view at account switch before the verified getUser
  // result arrives. Never derive entitlement from the auth event's session.
  const client=win.toolyaDashboardAuthClient;
  const auth=client?.auth?(win.toolyaAuth?.forClient(client)||client.auth):null;
  auth?.onAuthStateChange?.((event,session)=>{
    sessionKnown=true;
    sessionId=event==='PASSWORD_RECOVERY'?null:session?.user?.id||null;
    if(!sessionId||(state?.user?.id&&sessionId!==state.user.id))clear();
  });
  accept();
}
if(typeof window!=='undefined'&&typeof document!=='undefined')bindOperatorDashboard();
