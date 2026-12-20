// The shared navigator replaces generic login actions with the User Hub home.
// Restore the relying-party callback after each desktop/mobile shell render.
(async()=>{
  const site='https://srn.observer';
  const zh=document.documentElement.lang.startsWith('zh');
  let active=false;
  function sync(){
    const href=site+(active?'/?view=charts':'/auth/login');
    const label=active?'Siren Live':(zh?'登录 Siren':'Sign in to Siren');
    const menu=document.querySelector('re8ch-navigator')?.shadowRoot;
    for(const a of [...(menu?.querySelectorAll('a[target="re8ch-user-hub"],a[data-siren-account]')||[]),...document.querySelectorAll('[data-siren-account]')]){
      a.dataset.sirenAccount='';
      a.removeAttribute('target');
      a.removeAttribute('data-auth-state');
      a.rel='noopener';
      a.href=href;
      a.title=label;
      if(a.textContent!==label)a.textContent=label;
    }
  }
  async function check(){
    if(location.origin!==site)return;
    try{active=(await fetch('/auth/session',{cache:'no-store'})).ok;}catch{active=false;}
    sync();
  }
  sync();
  window.addEventListener('pageshow',check);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  await customElements.whenDefined('re8ch-navigator');
  const root=document.querySelector('re8ch-navigator')?.shadowRoot;
  if(root)new MutationObserver(sync).observe(root,{childList:true,subtree:true});
  sync();
})();
