import { dashboardLocale } from '../../shared/toolya/i18n/dashboard-copy.mjs';
import { mountControlCenter } from './operator-control-center.mjs';

// Presentation gate only. Existing protected Edge Functions independently verify
// the exact owner identity, email and trusted admin metadata on every request.
export function isOperatorDashboard(state) {
  const u=state?.user;
  return Boolean(state?.error===false && state?.recovery===false &&
    typeof u?.id==='string' && u.id && u.is_anonymous!==true &&
    u.email_confirmed_at && u.email?.toLowerCase()==='info@toolya.app' &&
    u.app_metadata?.toolya_stats_admin===true);
}
export function syncOperatorDashboard(doc,state,language='de'){
  const main=doc.getElementById('main'),heading=doc.getElementById('welcome-heading');
  if(!main||!heading)return;
  const previous=doc.getElementById('toolya-operator-dashboard');
  if(!isOperatorDashboard(state)){
    previous?.dispose?.();
    previous?.remove();
    main.removeAttribute('data-toolya-operator-dashboard');
    return;
  }
  const lang=language==='en'?'en':'de';
  if(previous?.owner===state.user.id&&(previous.dataset.locale===lang||previous.canRemount?.()===false))return;
  const root=doc.createElement('section');
  root.id='toolya-operator-dashboard';
  root.className='operator-dashboard';
  root.dataset.locale=lang;
  root.owner=state.user.id;
  root.setAttribute('aria-labelledby','operator-dashboard-heading');
  previous?.dispose?.();
  if(previous)previous.replaceWith(root);else heading.after(root);
  mountControlCenter(doc,root,state.user.id,lang,doc.defaultView);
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
