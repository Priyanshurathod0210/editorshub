/* Coded story snippets for case pages. Each is a short scripted loop in a phone frame that shows one moment,
   not a whole flow. They play while on screen, pause on hover, and "Try it" lets people tap through themselves.
   Content is generic on purpose (no internal UI or data). */
(function(){
const H=(s)=>{const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstElementChild};
const PROTOS=window.PROTOS={};
function runner(el,script){let tok=0,paused=false,on=false;const waitP=()=>new Promise(r=>{const c=()=>paused?setTimeout(c,120):r();c()});
 const ctl={sleep:async(ms,t)=>{let left=ms;while(left>0){if(t!==tok)throw 0;await new Promise(r=>setTimeout(r,Math.min(60,left)));if(!paused)left-=60}if(t!==tok)throw 0}};
 async function loop(){const t=++tok;try{while(t===tok){await waitP();await script(el,ms=>ctl.sleep(ms,t),t)}}catch(e){}}
 return{play(){if(!on){on=true;loop()}},stop(){on=false;tok++},pause(v){paused=v},restart(){tok++;on=false;this.play()}}}
const tap=(host,target)=>{const r=target.getBoundingClientRect(),h=host.getBoundingClientRect();const f=H('<i class="pt-tap"></i>');f.style.left=(r.left-h.left+r.width/2)+'px';f.style.top=(r.top-h.top+r.height/2)+'px';host.append(f);setTimeout(()=>f.remove(),900)};
const type=async(el,txt,sleep,sp=26)=>{el.textContent='';for(const ch of txt){el.textContent+=ch;await sleep(sp)}};

PROTOS.kit=el=>{el.innerHTML=`<div class="pt-kit"><div class="kt-parts">${['b1','b2','b3','c1','c2','t1','t2','x1'].map(k=>`<i class="kp ${k}"></i>`).join('')}</div>
 <div class="kt-lb"><span class="a">Picture</span><span class="b">Sound</span><span class="c">One finished film</span></div>
 <div class="kt-screens">${['16:9','9:16','1:1'].map(s=>`<div class="ks"><small>${s}</small><i></i><i></i><i class="btn"></i></div>`).join('')}</div>
 <div class="kt-dots">${'<i></i>'.repeat(92)}</div><div class="kt-n"><b>0</b> clips checked and ready</div></div>`;
 const k=el.querySelector('.pt-kit'),n=el.querySelector('.kt-n b'),dots=[...el.querySelectorAll('.kt-dots i')];
 return runner(el,async(el,sleep)=>{k.className='pt-kit';dots.forEach(d=>d.classList.remove('on'));n.textContent=0;await sleep(1400);k.classList.add('snap');await sleep(1600);k.classList.add('screens');await sleep(1400);
  k.classList.add('team');for(let i=0;i<92;i++){dots[i].classList.add('on');n.textContent=i+1;await sleep(22)}await sleep(2600)})};

/* mount: play when visible, pause on hover, Try it focuses the snippet */
window.mountProtos=root=>{root.querySelectorAll('[data-proto]').forEach(box=>{const f=PROTOS[box.dataset.proto];if(!f)return;const stage=box.querySelector('.pt-stage');const r=f(stage);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){r.play();setTimeout(()=>r.pause(true),5000)}
 new IntersectionObserver(([e])=>{e.isIntersecting?r.play():r.stop()},{threshold:.35}).observe(box);
 box.addEventListener('pointerenter',()=>{if(!box.classList.contains('try'))r.pause(true)});box.addEventListener('pointerleave',()=>r.pause(false));
 const t=box.querySelector('.pt-try');if(t)t.onclick=()=>{box.classList.toggle('try');t.textContent=box.classList.contains('try')?'Watch it play':'Try it yourself';r.pause(false);r.restart()}})};
})();
