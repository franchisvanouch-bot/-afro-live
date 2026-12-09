/* AFRO LIVE — publicités web (Google Ad Manager / GPT)
 * Aucun revenu n'est comptabilisé côté créateur ici.
 * Le partage 70/30 doit être calculé côté serveur sur les sommes nettes réellement encaissées.
 */
(function(){
 "use strict";
 const config=window.AFRO_AD_CONFIG||{
  enabled:false,
  adUnitPath:"",
  insertEvery:5
 };
 const state={slots:[],counter:0,observer:null,viewability:new Map(),gptLoaded:false};
 const canServe=!!(config.enabled&&typeof config.adUnitPath==="string"&&config.adUnitPath.trim());
 const style=`
 .af-ad-item{position:relative;height:100%;width:100%;min-height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:#080808;color:#fff;display:flex;align-items:center;justify-content:center}
 .af-ad-inner{width:100%;max-width:100%;padding:24px 14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center}
 .af-ad-label{position:absolute;top:max(18px,env(safe-area-inset-top));left:14px;padding:4px 8px;border:1px solid rgba(255,255,255,.35);border-radius:5px;color:#ddd;font-size:11px;letter-spacing:.04em}
 .af-ad-slot{width:100%;min-height:100px;display:flex;align-items:center;justify-content:center;overflow:hidden}
 .af-ad-slot>div{max-width:100%}
 .af-ad-caption{font-size:12px;color:#aaa}
 `;
 const styleEl=document.createElement("style");styleEl.id="afro-live-ads-style";styleEl.textContent=style;document.head.appendChild(styleEl);
 function loadGPT(){
  if(!canServe||state.gptLoaded)return;
  state.gptLoaded=true;
  window.googletag=window.googletag||{cmd:[]};
  const script=document.createElement("script");
  script.async=true;script.src="https://securepubads.g.doubleclick.net/tag/js/gpt.js";
  script.onerror=()=>{state.gptLoaded=false;};
  document.head.appendChild(script);
 }
 function renderFeed(posts,renderPost){
  state.viewability.forEach(item=>{if(item.timer)clearTimeout(item.timer);});
  if(state.observer){state.observer.disconnect();state.observer=null;}
  if(state.slots.length&&window.googletag?.cmd){
   const oldSlots=state.slots.slice();state.slots=[];
   window.googletag.cmd.push(()=>window.googletag.destroySlots(oldSlots));
  }
  state.viewability.clear();
  if(!canServe)return posts.map(renderPost).join("");
  const every=Math.max(1,Math.min(20,Number(config.insertEvery)||5));
  const out=[];
  posts.forEach((post,index)=>{
   out.push(renderPost(post));
   if((index+1)%every===0&&index<posts.length-1){
    const id="afro-gpt-slot-"+(++state.counter);
    out.push(`<section class="af-ad-item" data-afro-ad-card="1" aria-label="Publicité">
      <span class="af-ad-label">Publicité</span>
      <div class="af-ad-inner">
       <div class="af-ad-slot" id="${id}"></div>
       <div class="af-ad-caption">Annonce proposée par AFRO LIVE</div>
      </div>
     </section>`);
   }
  });
  return out.join("");
 }
 function startEligibility(slotId){
  const item=state.viewability.get(slotId);
  if(!item||item.eligible||!item.visible||!item.viewable||item.timer)return;
  item.timer=setTimeout(()=>{
   item.timer=null;
   if(!item.visible||!item.viewable||item.eligible)return;
   item.eligible=true;
   const slot=document.getElementById(slotId);
   if(slot)slot.dataset.afroAdEligible="true";
   window.dispatchEvent(new CustomEvent("afro:ad-eligible-view",{detail:{slotId,minimumVisibleSeconds:5}}));
  },5000);
 }
 function mount(root){
  if(!canServe)return;
  loadGPT();
  if(state.observer)state.observer.disconnect();
  state.observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    const slotId=entry.target.id,item=state.viewability.get(slotId);
    if(!item)return;
    item.visible=entry.isIntersecting&&entry.intersectionRatio>=0.6;
    if(!item.visible&&item.timer){clearTimeout(item.timer);item.timer=null;}
    else startEligibility(slotId);
   });
  },{root,threshold:[0,0.6,1]});
  window.googletag.cmd.push(()=>{
   const pubads=window.googletag.pubads();
   if(!state.eventsBound){
    pubads.addEventListener("slotRenderEnded",event=>{\n     if(event.isEmpty){const id=event.slot.getSlotElementId();document.getElementById(id)?.closest(".af-ad-item")?.remove();state.viewability.delete(id);}\n    });\n    pubads.addEventListener("impressionViewable",event=>{
     const id=event.slot.getSlotElementId(),item=state.viewability.get(id);
     if(item){item.viewable=true;startEligibility(id);}
    });
    state.eventsBound=true;
    pubads.enableSingleRequest();
    window.googletag.enableServices();
   }
   root.querySelectorAll(".af-ad-slot").forEach(node=>{
    if(node.dataset.afroGptReady)return;
    node.dataset.afroGptReady="1";
    const slot=window.googletag.defineSlot(config.adUnitPath,[[320,50],[320,100],[300,250],[336,280]],node.id);
    if(!slot){node.closest(".af-ad-item")?.remove();return;}
    slot.addService(pubads);
    state.slots.push(slot);
    state.viewability.set(node.id,{visible:false,viewable:false,eligible:false,timer:null});
    state.observer.observe(node);
    window.googletag.display(node.id);
   });
  });
 }
 window.AFRO_ADS={renderFeed,mount,isConfigured:()=>canServe};
})();