/* Profile binding, keyboard completion and accessible dialog behavior. */
(()=>{
 const P=window.PORTFOLIO;if(!P)return;
 if(!location.pathname.endsWith('case.html'))document.title=`${P.name} — ${P.role}`;
 document.querySelector('meta[property="og:site_name"]')?.setAttribute('content',P.name);
 document.querySelector('meta[property="og:title"]')?.setAttribute('content',document.title);
 document.querySelectorAll('.nav .me b').forEach(b=>{b.replaceChildren(document.createTextNode(P.firstName));const rest=document.createElement('span');rest.className='ln';rest.textContent=' '+P.lastName;b.append(rest)});
 const role=document.querySelector('.nav .me:not(.back-pill) small');if(role)role.textContent=P.role;
 document.querySelectorAll('a[href]').forEach(a=>{const href=a.getAttribute('href');if(href.startsWith('mailto:hello@example.com'))a.setAttribute('href',href.replace('hello@example.com',P.email));if(href==='https://vimeo.com/')a.href=P.social;if(a.textContent==='hello@example.com')a.textContent=P.email});
 const hireTitle=document.getElementById('hireTitle');if(hireTitle)hireTitle.textContent=P.name;
 const footer=document.querySelector('.gfoot');if(footer)footer.textContent=`${P.name} · ${P.role} · Sample projects & generated film studies. Psst, type hire.`;
 const identity=document.querySelector('.nav .me');if(identity){identity.dataset.cursor=P.name;identity.dataset.say=P.role}
 document.querySelectorAll('.pf-tag').forEach(el=>{el.tabIndex=0;el.setAttribute('role','button');el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click()}})});
 document.querySelectorAll('figure.md video').forEach(video=>{video.tabIndex=0;video.setAttribute('aria-label','Play or pause sample motion study');video.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();video.click()}})});
 document.querySelectorAll('[data-zoom]').forEach(img=>{img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Enlarge '+(img.alt||'project image'));img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}})});
 // Class-driven reference dialogs receive focus management without changing their animation.
 const dialogs=[...document.querySelectorAll('div.lb,.hire-pop,.kd-note,.gdone')];let active=null,previous=null;
 const overlays=[...dialogs,...document.querySelectorAll('.gnudge,.kd-done')];
 const visibleButtons=d=>[...d.querySelectorAll('button,a[href],input,video[controls],[tabindex="0"]')].filter(x=>x.getClientRects().length&&!x.disabled);
 function sync(){for(const d of overlays){const open=d.classList.contains('on');d.inert=!open;d.setAttribute('aria-hidden',String(!open))}const next=dialogs.find(d=>d.classList.contains('on'));if(next===active)return;if(next){previous=next._returnFocus||document.activeElement;active=next;next.setAttribute('role','dialog');next.setAttribute('aria-modal','true');if(!next.getAttribute('aria-label')&&!next.getAttribute('aria-labelledby'))next.setAttribute('aria-label',next.classList.contains('gdone')?'Paper plane delivered':'Project media viewer');const first=visibleButtons(next)[0];if(first)first.focus({preventScroll:true})}else{const restore=previous;active=null;previous=null;if(restore?.isConnected&&!restore.disabled)restore.focus({preventScroll:true})}}
 for(const d of overlays)new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['class']});sync();
 document.addEventListener('keydown',e=>{if(!active||e.key!=='Tab')return;const items=visibleButtons(active);if(!items.length){e.preventDefault();return}const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}},true);
 // Clipboard confirmation follows the actual result, including blocked permissions.
 const toast=document.createElement('div');toast.className='template-toast';toast.setAttribute('role','status');toast.hidden=true;document.body.append(toast);let toastTimer;
 window.copyPortfolioEmail=async({notify=true}={})=>{let copied=false;try{await navigator.clipboard.writeText(P.email);copied=true}catch{}if(notify){toast.textContent=copied?'Email copied: '+P.email:'Select and copy this address: '+P.email;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,3500)}return copied};
})();
