// Check the account before exposing the private tool UI.
(() => {
  const root = document.documentElement;
  const scope = document.currentScript?.dataset?.scope || 'all';
  // Diese Seiten lassen sich ohne Konto ausprobieren.
  const trialPage = document.currentScript?.dataset?.trial === '1' && !!window.toolyaTrial;
  let verified = false;
  let guest = false, auth, dialog, reloading = false;
  let resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const finish = state => { resolveReady(state); window.dispatchEvent(new CustomEvent('toolya-auth-ready', { detail: { state } })); };
  const en = () => {
    const lang = new URLSearchParams(location.search).get('lang');
    if(lang === 'en' || lang === 'de') return lang === 'en';
    try {return (window.__toolyaUILocale || localStorage.getItem('toolya-locale-v1') || root.lang) === 'en';}
    catch {return root.lang === 'en';}
  };
  const t = (de, english) => en() ? english : de;
  const reload = () => {
    if(reloading)return;
    reloading=true; root.classList.add('toolya-auth-pending'); window.toolyaTrial?.leave(); location.reload();
  };
  // Keep the public, bilingual guest explanation above private tool content.
  // Never move the pending/unavailable account gate.
  function placeGuestDescription() {
    if (!guest) return;
    const panel = document.querySelector('body > .toolya-auth-status');
    if (!panel?.querySelector('.toolya-public-description')) return;
    const main = document.getElementById('main-content');
    if (!main || !document.body.contains(main)) return;
    // Keep the shared guest state before private tools so it is the first
    // useful screen and zero-valued account metrics cannot look like loaded data.
    main.before(panel);
    // The private main is intentionally hidden for guests. Keep the existing
    // skip link useful to keyboard users without exposing any private controls.
    if (!panel.id) panel.id = 'toolya-guest-description';
    panel.tabIndex = -1;
    document.querySelectorAll('a.sr-only[href="#main-content"],a.skip[href="#main-content"]').forEach(link => {
      link.setAttribute('href', '#' + panel.id);
    });
    let action=panel.querySelector('[data-toolya-guest-open-auth]');
    if(!action){
      action=document.createElement('button');
      action.type='button';
      action.dataset.toolyaGuestAllow='';
      action.dataset.toolyaGuestOpenAuth='';
      action.className='toolya-guest-auth-action';
      panel.append(action);
      action.addEventListener('click',open);
    }
    const updateActionLabel=()=>{action.textContent=t('Anmelden oder kostenlos registrieren','Sign in or register for free');};
    updateActionLabel();
    if(action.dataset.toolyaGuestLocaleListener!=='true'){
      document.addEventListener('toolya:locale-change',updateActionLabel);
      action.dataset.toolyaGuestLocaleListener='true';
    }
    panel.dataset.toolyaGuestDescriptionPlaced = 'true';
  }
  function startTrial() {
    window.toolyaTrial.start();
    root.classList.add('toolya-auth-trial');
    const show=()=>{
      if(reloading)return;
      // Die Beschreibung bleibt lesbar, steht aber unter dem Werkzeug.
      const panel=document.querySelector('body > .toolya-auth-status'),main=document.getElementById('main-content');
      if(panel?.querySelector('.toolya-public-description')&&main)main.after(panel);
      root.classList.remove('toolya-auth-pending','toolya-auth-unavailable');
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show,{once:true});else show();
    finish('guest');
  }
  const reject = () => {
    guest=true;
    if(trialPage){startTrial();return;}
    // Mark guests immediately so private content remains display:none and
    // cannot trigger lazy media merely because the pending page is laid out.
    root.classList.add('toolya-auth-guest');
    const revealGuest = () => {
      if (reloading) return;
      placeGuestDescription();
      root.classList.remove('toolya-auth-pending','toolya-auth-unavailable');
    };
    // A fast signed-out result can arrive while the tool is still being parsed.
    // Keep an already-pending private page gated until the guest description
    // and initial shared header are in place, rather than flashing the legacy
    // header and moving the description on a later frame. Preserve the existing
    // immediate public behavior for pages without the pending class.
    if (document.readyState === 'loading') {
      if (root.classList.contains('toolya-auth-pending')) {
        document.addEventListener('DOMContentLoaded', revealGuest, { once: true });
      } else {
        document.addEventListener('DOMContentLoaded', placeGuestDescription, { once: true });
        root.classList.remove('toolya-auth-unavailable');
      }
    } else {
      revealGuest();
    }
    document.getElementById('toolya-cloud-gate')?.remove();
    finish('guest');
  };
  function open(reason) {
    if(!guest || !document.body || dialog?.open)return;
    dialog?.remove();
    dialog=document.createElement('dialog');
    dialog.className='toolya-soft-auth-dialog';
    dialog.setAttribute('aria-labelledby','toolya-soft-auth-title');
    dialog.innerHTML='<form class="toolya-soft-auth-form"><button type="button" data-close>×</button><h2 id="toolya-soft-auth-title"></h2><p data-intro></p><label for="toolya-soft-email" data-email></label><input id="toolya-soft-email" type="email" autocomplete="email" required><label for="toolya-soft-password" data-password></label><input id="toolya-soft-password" type="password" autocomplete="current-password" required><p data-status role="status" aria-live="polite"></p><button type="submit" data-login></button><button type="button" data-register></button><a data-recovery></a><button type="button" data-browse></button></form>';
    const q=s=>dialog.querySelector(s);
    const mascot=document.createElement('img');
    let character='turquoise';
    try{if(JSON.parse(localStorage.getItem('helferlein-toolya-preferences-v1')||'{}').character==='purple')character='purple';}catch{}
    mascot.src='/assets/toolya/headers/toolya_wishlist_'+character+'_welcome_400.webp';
    mascot.alt='';mascot.className='toolya-soft-auth-mascot';
    q('h2').before(mascot);
    q('[data-close]').setAttribute('aria-label',t('Schließen','Close'));
    const trial=!!window.toolyaTrial?.active,feature=reason!=='save';
    q('h2').textContent=trial&&!feature?t('Deine Einträge speichern','Save your entries'):t('Bereit, loszuwerkeln?','Ready to get started?');
    q('[data-intro]').textContent=!trial?t('Für diese Funktion brauchst du ein kostenloses Toolya-Konto. Melde dich an oder registriere dich.','This feature needs a free Toolya account. Sign in or register.'):
      feature?t('Diese Funktion braucht ein kostenloses Konto. Was du schon eingetragen hast, übernehmen wir in dein Konto.','This feature needs a free account. We move what you have already entered into your account.'):
      t('Mit einem kostenlosen Konto bleiben deine Einträge erhalten. Was du schon eingetragen hast, übernehmen wir.','With a free account your entries are kept. We move what you have already entered.');
    q('[data-email]').textContent=t('E-Mail-Adresse','Email address');
    q('[data-password]').textContent=t('Passwort','Password');
    q('[data-login]').textContent=t('Anmelden','Sign in');
    q('[data-register]').textContent=t('Kostenlos registrieren','Register for free');
    q('[data-browse]').textContent=t('Ohne Konto weiter','Continue without an account');
    q('[data-recovery]').textContent=t('Passwort vergessen?','Forgot your password?');
    q('[data-recovery]').href=en()?'/en/?settings=1':'/?settings=1';
    const form=q('form'),email=q('#toolya-soft-email'),password=q('#toolya-soft-password'),status=q('[data-status]');
    let busy=false;
    async function submit(register) {
      if(busy||!form.reportValidity())return;
      if(register&&password.value.length<8){status.textContent=t('Mindestens 8 Zeichen verwenden.','Use at least 8 characters.');return;}
      const sent=password.value;
      busy=true;q('[data-login]').disabled=q('[data-register]').disabled=true;
      status.textContent=t('Bitte einen Moment …','Please wait …');
      try{
        const credentials={email:email.value.trim(),password:sent};
        const destination=new URL(location.pathname,location.origin);
        // Preserve the explicitly selected language on another device after email confirmation.
        destination.searchParams.set('lang',en()?'en':'de');
        const result=register?await auth.signUp({...credentials,options:{emailRedirectTo:destination.href}}):await auth.signInWithPassword(credentials);
        if(result.error)throw result.error;
        if(register)document.dispatchEvent(new CustomEvent('toolya:sign-up-completed'));
        if(register&&!result.data?.session){status.textContent=window.toolyaTrial?.active&&window.toolyaTrial.hasEntries()?t('Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach. Öffne ihn in diesem Browser, dann übernehmen wir deine Einträge. Sie warten sieben Tage.','Please confirm your email address using the link in your inbox. Open it in this browser and we will move your entries. They wait for seven days.'):t('Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach.','Please confirm your email address using the link in your inbox.');return;}
        const check=await auth.getUser();
        if(check.error||!check.data?.user?.id||check.data.user.is_anonymous)throw Error('unverified');
        reload();
      }catch{status.textContent=t('Das hat nicht geklappt. Prüfe deine Angaben und versuche es erneut.','That did not work. Check your details and try again.');}
      finally{busy=false;if(password.value===sent)password.value='';q('[data-login]').disabled=q('[data-register]').disabled=false;}
    }
    form.addEventListener('submit',e=>{e.preventDefault();void submit(false);});
    q('[data-register]').addEventListener('click',()=>void submit(true));
    q('[data-close]').addEventListener('click',()=>dialog.close());
    q('[data-browse]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{password.value='';});
    document.body.append(dialog);dialog.showModal();
  }
  window.toolyaGuestAccess=Object.freeze({isGuest:()=>guest,isVerified:()=>verified,open,ready});
  const controls='input,textarea,select,button,[contenteditable]:not([contenteditable="false"]),[role="button"],[role="switch"],[onclick],a[download],a[href^="javascript:"],form';
  function intercept(e){
    if(verified)return;
    if(window.toolyaTrial?.active&&!e.target?.closest?.('[data-toolya-auth-required]'))return;
    const target=e.target?.closest?.(controls);
    if(!target||target.closest('.toolya-soft-auth-dialog,#settingsModal,#settingsBtn,#userInfo,[data-toolya-guest-allow]'))return;
    // Consent is a public privacy preference, never a protected tool action.
    // Limit this exception to the two existing consent buttons; do not exempt
    // surrounding forms or any tool controls.
    if(target.matches('#toolya-consent-panel > .actions > button.reject, #toolya-consent-panel > .actions > button.accept'))return;
    // The existing notice has one dismiss-only control. Acknowledging a message
    // must not open another sign-in dialog or expose private tool controls.
    if(target.matches('body > .hl-alert-overlay > .hl-alert-panel[role="alertdialog"][aria-modal="true"] > button[type="button"]'))return;
    // Language selection is presentation-only, also before account verification.
    if(target.matches('.ty-tool-language button[data-tool-locale="de"],.ty-tool-language button[data-tool-locale="en"],.ty-wishes-language button[data-wishes-locale="de"],.ty-wishes-language button[data-wishes-locale="en"]'))return;
    if((scope==='selected'||window.toolyaTrial?.active)&&!target.closest('[data-toolya-auth-required]'))return;
    if(target.id==='toolya-auth-retry')return;
    // Block protected interactions while identity is unresolved as well as for guests.
    // Only confirmed guests receive the dialog; unavailable auth stays fail-closed.
    if(e.type==='keydown'&&['Tab','Escape','Shift','Control','Alt','Meta'].includes(e.key))return;
    e.preventDefault();e.stopImmediatePropagation();if(e.isTrusted&&guest)open();
  }
  for(const name of ['pointerdown','click','keydown','beforeinput','paste','drop','change','submit'])document.addEventListener(name,intercept,true);
  // Öffentliche Seiten warten nur kurz auf die Kontoprüfung. Fällt sie aus, öffnen sie sich trotzdem.
  const publicPage = document.currentScript?.dataset?.public === '1';
  const unavailable = () => {
    if (publicPage) {
      const show=()=>root.classList.remove('toolya-auth-pending');
      if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show,{once:true});else show();
    } else root.classList.add('toolya-auth-unavailable');
    finish('unavailable');
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('toolya-auth-retry')?.addEventListener('click', () => window.location.reload());
  }, { once: true });

  if (!window.supabase?.createClient) {
    unavailable();
    return;
  }

  let client;
  try{client=window.toolyaAuth?window.toolyaAuth.get():window.supabase.createClient('https://yheogmeaosuigyaxkwth.supabase.co','sb_publishable_PK20oOPzG3AB-bd95Ji9Tg_C-MIUgyv')}catch{unavailable();return}
  if(!client){unavailable();return}
  auth = globalThis.toolyaAuth?.forClient(client) || client.auth;
  let finished = false;
  const timeout = setTimeout(() => {
    finished = true;
    unavailable();
  }, publicPage ? 2500 : 8000);

  (globalThis.toolyaAuth?.forClient(client) || client.auth).getUser().then(({ data, error }) => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);

    if (error && error.name !== 'AuthSessionMissingError' && error.status !== 401 && error.status !== 403) {
      unavailable();
      return;
    }
    if (error || !data?.user?.id || data.user.is_anonymous) {
      reject();
      return;
    }

    verified=true;
    // Private tool pages already show a loading status. Keep it until parsing
    // and initial deferred rendering are complete, even on a fast verified
    // session. Do not delay identity readiness or selected/public scopes.
    const revealVerified = () => { if (verified && !reloading) root.classList.remove('toolya-auth-pending'); };
    if (scope === 'all' && root.classList.contains('toolya-auth-pending') && document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', revealVerified, { once: true });
    } else {
      revealVerified();
    }
    window.dispatchEvent(new Event('toolya-auth-verified'));
    finish('verified');
  }).catch(() => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    unavailable();
  });

  (globalThis.toolyaAuth?.forClient(client) || client.auth).onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && guest && session?.user?.id && !session.user.is_anonymous) {
      setTimeout(async () => { try { const result=await auth.getUser(); if(!result.error&&result.data?.user?.id&&!result.data.user.is_anonymous){
        // Öffentliche Seiten zeigen schon alles. Hier genügt der neue Kontostand ohne Neuladen.
        if(publicPage){guest=false;verified=true;root.classList.remove('toolya-auth-guest');return;}
        window.toolyaTrial?.stash(result.data.user.email);reload();
      } } catch {} },0);
    }
    if (event === 'SIGNED_OUT') {
      // Never expose previously authenticated DOM to a guest.
      if (verified) { verified=false; reload(); }
    }
  });
})();
