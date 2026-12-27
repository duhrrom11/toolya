/* Keyboard support for audited dialogs. Does not read or write account/tool data. */
(() => {
  'use strict';
  function init() {
    const ids = ['settingsModal', 'settings-modal', 'helpModal', 'budgetModal', 'savingsModal', 'cook-modal', 'energyTipsModal'];
    // Garden utilities have the same IDs as some unrelated WG editors.
    if (document.getElementById('plantName')) ids.push('inventoryModal', 'seedsModal', 'roiModal', 'cisternModal', 'beetModal');
    // These dialogs use Tailwind's .hidden utility. In isolated/offline views the CDN
    // may be unavailable: keep closed dialogs truly hidden before the modal manager
    // decides whether to make the rest of the tool inert.
    if (!document.getElementById('helferlein-dialog-visibility-fallback')) {
      const fallback = document.createElement('style');
      fallback.id = 'helferlein-dialog-visibility-fallback';
      fallback.textContent = ids.map(id => '#' + id + '.hidden').join(',') + '{display:none!important}';
      (document.head || document.documentElement).append(fallback);
    }
    const visible = node => {
      if (!node?.isConnected || node.hidden || node.classList?.contains('hidden') ||
          getComputedStyle(node).visibility === 'hidden' || !node.getClientRects().length) return false;
      const closed = node.closest('details:not([open])');
      return !closed || closed.querySelector('summary')?.contains(node);
    };
    const records = [];
    const labels = [];
    const english = () => { const active=window.__toolyaUILocale||window.__toolyaWishesLocale||window.__toolyaEstateLocale||window.__toolyaDashboardLocale; if(active)return active==='en'; if(document.documentElement.lang==='en')return true; if(!/^\/(tools|dashboard|admin-stats-dashboard)\//.test(location.pathname))return false; try{return (new URLSearchParams(location.search).get('lang')||localStorage.getItem('toolya-locale-v1'))==='en'}catch{return false} };
    function label(node,de,en){labels.push({node,de,en});node.setAttribute('aria-label',english()?en:de);}
    function refreshLabels(){for(const {node,de,en} of labels){const old=node.getAttribute('aria-label');if(old===de||old===en)node.setAttribute('aria-label',english()?en:de);}}
    for(const event of ['toolya:locale-change','toolya:wishes-locale-change','toolya:estate-locale-change','toolya:dashboard-locale-change'])document.addEventListener(event,refreshLabels);
    for (const id of ids) {
      const dialog = document.getElementById(id);
      if (!dialog) continue; // Nachlass settings remain an ordinary page section.
      const close = Array.from(dialog.querySelectorAll('button')).find(button =>
        /^(?:close\w*|toggleSettingsModal|toggleHelpModal)\(\)/.test(button.getAttribute('onclick') || ''));
      if (!close) continue; // Never invent dismissal for security or busy overlays.
      const settings = id === 'settingsModal' || id === 'settings-modal';
      const title = dialog.querySelector('h2, h3');
      dialog.setAttribute('role', 'dialog');
      if (title) {
        if (!title.id) title.id = 'helferlein-' + id + '-title';
        dialog.setAttribute('aria-labelledby', title.id);
      } else label(dialog,settings?'Einstellungen':'Dialog',settings?'Settings':'Dialog');
      dialog.tabIndex = -1;
      if (!settings) dialog.classList.add('helferlein-tool-dialog');
      // Keep existing labels and ARIA names authoritative.
      for (const input of dialog.querySelectorAll('input[type="email"], input[type="password"]')) {
        if (!input.labels.length && !input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
          label(input,input.type==='email'?'E-Mail-Adresse':'Passwort',input.type==='email'?'Email address':'Password');
        }
      }
      for (const button of dialog.querySelectorAll('button')) {
        if (/^[×✕✖]$/.test(button.textContent.trim()) && !button.hasAttribute('aria-label')) {
          label(button,settings?'Einstellungen schließen':'Dialog schließen',settings?'Close settings':'Close dialog');
          button.classList.add('helferlein-dialog-close');
        }
      }
      // Keep native editing shortcuts (including Swiss-French AltGr+2 and Ctrl+V)
      // inside the account form instead of passing them to page-level shortcuts.
      if (settings) dialog.addEventListener('keydown', event => {
        if (!event.target.closest('input,textarea,[contenteditable="true"]')) return;
        if (event.ctrlKey || event.altKey || event.metaKey) {
          if (event.key !== 'Tab' && event.key !== 'Escape') event.stopPropagation();
        }
      });
      records.push({dialog, close, open:false, returns:[]});
    }
    if (!records.length) return;
    let stack = [], lastFocus = document.activeElement, syncing = false, noticeReturns = [];
    const managedInert = new Map();
    const top = () => stack[stack.length - 1];
    const controls = dialog => Array.from(dialog.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]'))
      .filter(node => !node.disabled && node.tabIndex >= 0 && !node.closest('[inert]') && visible(node));
    function restoreBackground() {
      for (const [node, original] of managedInert) node.inert = original;
      managedInert.clear();
    }
    // The shared notice is appended above an already open settings dialog.
    // Its own keyboard handler owns Tab, Escape and Enter until dismissal.
    function noticeButton() {
      const button = document.querySelector('body > .hl-alert-overlay > .hl-alert-panel[role="alertdialog"][aria-modal="true"] > button[type="button"]');
      return visible(button) && !button.disabled && !button.closest('[inert]') ? button : null;
    }
    function blockBackground(dialog) {
      const notice = noticeButton()?.parentElement.parentElement;
      for (let branch = dialog; branch && branch !== document.body; branch = branch.parentElement) {
        for (const sibling of branch.parentElement.children) {
          if (sibling === branch || sibling === notice || /^(SCRIPT|STYLE|LINK|META)$/.test(sibling.tagName)) continue;
          managedInert.set(sibling, sibling.inert);
          sibling.inert = true;
        }
      }
    }
    function returnTarget(node) {
      if (visible(node) && !node.closest('[inert]') && !node.disabled && node !== document.body) return node;
      // More-tools actions close their <details> before opening the dialog.
      const summary = node?.closest?.('details:not([open])')?.querySelector('summary');
      return visible(summary) && !summary.closest('[inert]') ? summary : null;
    }
    // A dialog that closes below an open notice must not take the focus away from it.
    // Its opener gets the focus once the last queued notice is gone.
    const noticeObserver = new MutationObserver(() => {
      if (noticeButton()) return;
      noticeObserver.disconnect();
      const returns = noticeReturns;
      noticeReturns = [];
      if (!top() && !returnTarget(document.activeElement)) returns.map(returnTarget).find(Boolean)?.focus();
    });
    function focusInside(record) { (controls(record.dialog)[0] || record.dialog).focus(); }
    function sync() {
      syncing = true;
      const before = top();
      const origins = [document.activeElement, lastFocus, ...(before?.returns || [])];
      const closed = stack.filter(record => !visible(record.dialog)).reverse();
      restoreBackground();
      stack = stack.filter(record => visible(record.dialog));
      for (const record of records) {
        const next = visible(record.dialog);
        if (next && !record.open) {
          record.returns = origins.filter(node => node && !record.dialog.contains(node));
          stack.push(record);
        }
        record.open = next;
      }
      const current = top();
      for (const record of records) record.dialog.setAttribute('aria-modal', String(record === current));
      if (current) {
        blockBackground(current.dialog);
        if (!noticeButton() && (current !== before || !current.dialog.contains(document.activeElement))) {
          const previous = closed.flatMap(record => record.returns).map(returnTarget)
            .find(node => node && current.dialog.contains(node));
          if (previous) previous.focus();
          else focusInside(current);
        }
      } else if (closed.length) {
        const returns = closed.flatMap(record => record.returns);
        if (noticeButton()) {
          noticeReturns = returns;
          noticeObserver.observe(document.body, {childList:true});
        } else returns.map(returnTarget).find(Boolean)?.focus();
      }
      syncing = false;
    }
    const observer = new MutationObserver(sync);
    for (const {dialog} of records) observer.observe(dialog, {attributes:true, attributeFilter:['class','hidden','style']});
    // A native modal dialog above this overlay (for example a Premium plan)
    // owns the keyboard: everything below it is inert until it closes.
    const nativeModal = () => [...document.querySelectorAll('dialog[open]')]
      .some(dialog => dialog.matches(':modal') && !dialog.contains(top()?.dialog));
    document.addEventListener('focusin', event => {
      if (!syncing && top() && visible(top().dialog) && !nativeModal()) {
        const button = noticeButton();
        if (button && event.target !== button) button.focus();
        else if (!button && !top().dialog.contains(event.target)) focusInside(top());
      }
      lastFocus = document.activeElement;
    });
    document.addEventListener('keydown', event => {
      const current = top();
      if (!current || !visible(current.dialog) || noticeButton() || nativeModal()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        current.close.click(); // Preserve the existing close/cleanup handler.
        sync();
      } else if (event.key === 'Tab') {
        const items = controls(current.dialog);
        const first = items[0] || current.dialog, last = items[items.length - 1] || current.dialog;
        if (!items.length || !current.dialog.contains(document.activeElement) ||
            (event.shiftKey && document.activeElement === first) ||
            (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }, true);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
