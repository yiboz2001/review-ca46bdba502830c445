'use strict';
const $=s=>document.getElementById(s),make=(p,t,s='',c='')=>{const e=document.createElement(t);e.className=c;e.textContent=s;p.append(e);return e},link=(p,s,url)=>{const a=make(p,'a',s);a.href=url;a.target='_blank';a.rel='noopener';return a};
let rows=[],live={clips:{},states:{}},results=[],cursor=0,focusId='',waiting=false;
const url=new URL(location),query=url.searchParams,filters={new:'本轮修复',ready:'新片已回',eye:'眼部',mouth:'口部',both:'眼口同修',pending:'待回片',same:'沿用原件',all:'全部'};
let mode=Object.hasOwn(filters,query.get('view'))?query.get('view'):'new';
const stateName={running:'沙盒渲染中',queued:'已排队',imported:'已导入',importing:'正在导入',preparing:'待提交',checking:'回片校验中',error:'需复核',blocked:'提交受阻',failed:'需复核',cancelled:'已取消'};
function jumpUrl(k){return location.pathname+'?id='+encodeURIComponent(k)}
function card(v){
 const a=make($('list'),'article');a.id=v.id;
 const clip=live.clips[v.id],changed=v.changes.length>0;
 const header=make(a,'div','','top row end'),name=make(header,'div','','row');
 const anchor=make(name,'a',v.id,'id');anchor.href=jumpUrl(v.id);
 make(name,'h2',v.name);if(v.coat)make(name,'span',v.coat,'meta');make(name,'code',v.act);
 const badges=make(header,'div','','row');make(badges,'span',v.group,'pill');
 make(badges,'span',clip?'已回片 · '+clip.frames+' 帧':changed?(stateName[live.states[v.id]]||'等待回片'):'沿用原件','state'+(clip?' done':''));
 const layout=make(a,'div','','layout'),play=make(layout,'div'),panels=make(play,'div','','panels');
 const movies=[];let manual=false,inView=false,rate=1,armed=false,frame=0;
 function panel(text,src,accent){
  const box=make(panels,'div'),label=make(box,'div','','label row end');
  make(label,'span',text,accent?'hot':'');link(label,'单独看 ↗',src);
  const stage=make(box,'div','','stage'),vid=/\.mp4$/.test(src);
  const e=make(stage,vid?'video':'img');e.dataset.url=src;e.setAttribute('aria-label',v.name+' '+text);
  let failures=0;
  e.onerror=()=>{if(!e.getAttribute('src')||!a.isConnected)return;
   if(++failures<=2){setTimeout(()=>{if(!a.isConnected||!e.getAttribute('src')||!e.error&&vid)return;e.src=src+'?load='+failures;if(vid&&inView&&!manual)e.play().catch(()=>{})},1200*failures);return}
   e.hidden=true;const notice=make(stage,'span','媒体未载入');const retry=make(notice,'button','重新加载');
   retry.onclick=ev=>{ev.stopPropagation();failures=0;notice.remove();e.hidden=false;e.src=src;if(vid)start()}
  };
  if(vid){e.defaultMuted=e.muted=true;e.playsInline=true;e.preload='none';e.loop=true;movies.push(e);stage.onclick=()=>toggle()}
  else {e.alt=v.name;e.loading='lazy'}
 }
 if(clip){panel('修复前 · '+v.label,v.old);panel('本轮修复后',clip.src,true)}
 else if(v.orig){panel('原片',v.orig);panel(v.label+' · 历史',v.old,false)}
 else{panel(v.label,v.old);panels.classList.add('single')}
 const side=make(layout,'aside');
 if(changed){
  make(side,'h3','检测到的问题');for(const [p,issue] of v.changes){const x=make(side,'p');make(x,'b',p);x.append(issue||'见工程改动')}
  make(side,'h3','本轮修复','hot');for(const [p,,fix]of v.changes){const x=make(side,'p');make(x,'b',p);x.append(fix)}
  if(!clip)make(side,'small','本轮新片尚未上线，当前展示历史素材。')
  else{make(side,'small',clip.size.join(' × ')+'　'+Number(clip.fps.toFixed(2))+' fps　16 采样'+(clip.review?'　需复看':''));if(v.orig)link(side,'　原片 ↗',v.orig)}
 }else{make(side,'h3','口眼核验','hot');make(side,'p','眼部与口部工程检查通过，沿用原件。');make(side,'small','本轮未重新渲染。')}
 let seek,clock,button;
 const master=movies.at(-1);
 const duration=()=>master&&Number.isFinite(master.duration)?master.duration:0;
 function position(m,t){
  if(m.readyState&&Number.isFinite(m.duration)){m.currentTime=Math.min(m.duration-.001,Math.max(0,t*m.duration));delete m.queuedSeek}
  else m.queuedSeek=t
 }
 function scrub(t){for(const m of movies)position(m,t);paint()}
 function paint(){
  if(!duration())return;
  const t=master.currentTime/duration();seek.value=String(t);
  clock.textContent=master.currentTime.toFixed(2)+' / '+duration().toFixed(2)+' s';
  if(!master.paused)for(const m of movies)if(m!==master&&m.duration>0&&isFinite(m.duration)){
    const ratio=m.duration/duration();m.playbackRate=Math.max(.1,Math.min(8,rate*ratio));
    if(Math.abs(m.currentTime-t*m.duration)>.085)m.currentTime=t*m.duration
  }
 }
 function start(){if(!inView||manual||!master)return;for(const m of movies){m.playbackRate=rate;m.play().catch(()=>{if(inView&&m===master&&master.paused)button.textContent='播放'})}button.textContent='暂停'}
 function stop(){movies.forEach(m=>m.pause());if(button)button.textContent='播放'}
 function toggle(){manual=!master.paused;if(manual)stop();else{inView=true;start()}}
 if(master){
  const c=make(play,'div','','controls');button=make(c,'button','播放');button.onclick=toggle;
  for(const delta of [-1,1]){const b=make(c,'button',delta<0?'−1 帧':'+1 帧');b.onclick=()=>{manual=true;stop();if(duration()){const n=clip?.frames||v.sourceFrames||Math.round(duration()*30),i=Math.floor(n*master.currentTime/duration());scrub((Math.max(0,Math.min(n-1,i+delta))+.5)/n)}}}
  make(c,'button','重播').onclick=()=>{manual=false;scrub(0);start()};
  seek=make(c,'input','','seek');seek.type='range';seek.min=0;seek.max=1;seek.step='any';seek.value=0;seek.setAttribute('aria-label','同步播放进度');seek.oninput=()=>{manual=true;stop();scrub(+seek.value)};
  clock=make(c,'span','0.00 s','time');
  const select=make(c,'select');select.setAttribute('aria-label','播放速度');for(const r of [.25,.5,1,1.5,2])select.add(new Option(r+'×',r,false,r===1));
  select.onchange=()=>{rate=+select.value;movies.forEach(m=>m.playbackRate=rate);paint()};
  master.ontimeupdate=paint;
  for(const m of movies)m.onloadedmetadata=()=>{
   if(m.queuedSeek!=null)position(m,m.queuedSeek);
   else if(m!==master&&duration())position(m,master.currentTime/duration());
   paint()
  };
 }
 a._show=on=>{inView=on;if(on){
  if(!armed){for(const e of a.querySelectorAll('[data-url]'))e.src=e.dataset.url;armed=true}
  start()
 }else stop()};
 a._dispose=()=>{a._show(false);for(const e of movies){e.removeAttribute('src');e.load()}armed=false};
 observer.observe(a);unload.observe(a);
 return a
}
const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.target.isConnected)e.target._show(e.isIntersecting&&e.intersectionRatio>.10)},{threshold:[0,.10,.15]});
const unload=new IntersectionObserver(entries=>{for(const e of entries)if(!e.isIntersecting)e.target._dispose()},{rootMargin:'1500px'});
function more(){const limit=Math.min(cursor+18,results.length);while(cursor<limit)card(results[cursor++]);$('foot').textContent=cursor===results.length?(cursor?'已显示全部 '+cursor+' 项':'没有匹配的条目，请更改筛选条件。'):'继续下滑加载更多'}
new IntersectionObserver(entries=>{if(entries[0].isIntersecting&&cursor<results.length)more()},{rootMargin:'1400px'}).observe($('foot'));
function draw(reset=true){
 const q=$('q').value.trim().toLowerCase(),g=$('group').value;
 const fits=(v,m)=>({all:true,new:v.changes.length,ready:live.clips[v.id],eye:v.changes.some(r=>r[0]==='眼部'),mouth:v.changes.some(r=>r[0]==='口部'),both:v.changes.length===2,pending:v.changes.length&&!live.clips[v.id],same:!v.changes.length})[m];
 results=rows.filter(v=>(!g||v.group===g)&&(!q||[v.id,v.name,v.group,v.act,v.coat,...v.changes.flat()].join(' ').toLowerCase().includes(q))&&fits(v,mode));
 results.sort((a,b)=>Number(b.id===focusId)-Number(a.id===focusId)||Number(!!live.clips[b.id])-Number(!!live.clips[a.id]));
 for(const btn of $('filters').children){btn.classList.toggle('on',btn.value===mode);btn.setAttribute('aria-pressed',btn.value===mode)}
 $('total').textContent=filters[mode]+'　'+results.length+' 项';
 observer.disconnect();unload.disconnect();for(const a of $('list').children)a._dispose();
 $('list').replaceChildren();cursor=0;more();
 if(reset){scrollTo(0,0);const p=new URLSearchParams({view:mode});if(g)p.set('group',g);if(q)p.set('q',q);history.replaceState(null,'','?'+p)}
}
const request=async name=>{const r=await fetch(name,{cache:'no-store'});if(!r.ok)throw Error(name);return r.json()};
function stamp(){ $('finished').textContent=Object.keys(live.clips).length+' / 394';$('stamp').textContent='更新于 '+live.time+' · 北京时间'}
async function boot(){
 [rows,live]=await Promise.all([request('catalog.json'),request('live.json')]);stamp();
 for(const [k,s]of Object.entries(filters)){const b=make($('filters'),'button',s);b.value=k;b.onclick=()=>{focusId='';mode=k;draw()}}
 for(const g of new Set(rows.map(r=>r.group)))$('group').add(new Option(g,g));
 $('group').value=query.get('group')||'';$('q').value=query.get('q')||'';
 focusId=query.get('id')||'';if(focusId)mode='all';
 $('group').onchange=$('q').oninput=()=>{focusId='';draw()};
 $('clear').onclick=()=>{focusId='';mode='new';$('group').value=$('q').value='';draw()};
 $('layout').onclick=()=>{$('layout').textContent=document.body.classList.toggle('stack')?'并排看':'上下看'};
 draw(false);
 setInterval(async()=>{try{const next=await request('live.json?t='+Math.floor(Date.now()/180000));if(next.time>live.time){live=next;stamp();const btn=make($('stamp'),'button','查看更新');btn.onclick=()=>{const a=[...$('list').children].find(el=>el.getBoundingClientRect().bottom>120);const y=a?.getBoundingClientRect().top;draw(false);stamp();if(a&&results.some(r=>r.id===a.id)){while(!$(a.id)&&cursor<results.length)more();scrollBy(0,$(a.id).getBoundingClientRect().top-y)}}}}catch{}},180000)
}
$('back').onclick=()=>scrollTo({top:0,behavior:'smooth'});addEventListener('scroll',()=>{$('back').hidden=scrollY<700},{passive:true});
boot().catch(e=>{$('total').textContent='暂时无法加载，请刷新页面。';console.error(e)});
