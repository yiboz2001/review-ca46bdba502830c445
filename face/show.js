const $=id=>document.getElementById(id)
const make=(parent,tag,text='',cls='')=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el}
function link(p,t,url){let a=make(p,'a',t);a.href=url;a.rel='noopener';a.target='_blank';return a}
let toast
function copy(p,txt,value){make(p,'button',txt,'mini').onclick=async()=>{try{await navigator.clipboard.writeText(value);$('notice').textContent='已复制';$('notice').hidden=false;clearTimeout(toast);toast=setTimeout(()=>$('notice').hidden=true,1300)}catch{prompt('请复制下方内容',value)}}}
const degrees=['仅复核','轻度修复','中度修复','深度修复']
function connect(card){
 const r=rows[+card.dataset.i],bar=card.querySelector('.player'),toggle=bar.querySelector('[data-action=toggle]'),seek=bar.querySelector('input'),clock=bar.querySelector('.clock'),rate=bar.querySelector('select')
 let alive=true,playing=false,visible=false,raf=0
 const videos=Array.from(card.querySelectorAll('.frame[data-src]'),frame=>{
  const v=make(frame,'video');v.playsInline=true;v.muted=v.defaultMuted=true;v.preload='metadata';v.setAttribute('aria-label',r.code+' '+frame.dataset.title)
  let retries=0;v.onerror=()=>{if(!alive)return;if(++retries<=2){setTimeout(()=>{if(alive){v.src=frame.dataset.src+'?attempt='+retries;sync()}},1100*retries)}else make(frame,'span','视频加载失败，请单独打开','error')}
  v.src=frame.dataset.src;v.playbackRate=+rate.value
  v.onclick=()=>toggle.click();v.ondblclick=()=>v.requestFullscreen?.().catch(()=>{})
  return v
 })
 const length=()=>Math.max(...videos.map(v=>v.duration||0))
 function show(t){clock.textContent=t.toFixed(2)+' / '+length().toFixed(2)+' s';seek.max=length()||1;seek.value=t}
 function at(t){t=Math.min(length(),Math.max(0,t));for(const v of videos)if(v.readyState)v.currentTime=Math.min(t,v.duration);else v.pendingSeek=t;show(t)}
 function pause(){playing=false;cancelAnimationFrame(raf);videos.forEach(v=>v.pause());toggle.textContent='播放'}
 function tick(){
  if(!playing||!alive)return
  let lead=videos.reduce((a,b)=>(a.duration||0)>(b.duration||0)?a:b)
  if(videos.every(v=>v.ended)){at(0);run();return}
  for(let v of videos)if(v!==lead&&!v.seeking&&v.readyState>=2&&lead.currentTime<v.duration&&Math.abs(lead.currentTime-v.currentTime)>.11)v.currentTime=lead.currentTime
  show(lead.currentTime);raf=requestAnimationFrame(tick)
 }
 function run(){
  if(!alive||document.hidden)return
  cancelAnimationFrame(raf);playing=true;toggle.textContent='暂停'
  for(let v of videos)if(!v.ended)v.play().catch(e=>{if(alive&&playing&&e.name==='NotAllowedError')pause()})
  raf=requestAnimationFrame(tick)
 }
 function sync(){if(visible&&!card.dataset.paused&&!document.hidden&&(!document.fullscreenElement||card.contains(document.fullscreenElement)))run();else pause()}
 for(let v of videos)v.onloadedmetadata=()=>{if(v.pendingSeek!=null){v.currentTime=Math.min(v.duration,v.pendingSeek);delete v.pendingSeek}if(!playing)show(+seek.value)}
 rate.onchange=()=>videos.forEach(v=>v.playbackRate=+rate.value)
 seek.oninput=()=>{card.dataset.paused='1';pause();at(+seek.value)}
 bar.onclick=e=>{
  let a=e.target.dataset.action;if(!a)return
  if(a==='toggle'&&playing){card.dataset.paused='1';pause();return}
  if(a==='back'||a==='next'){card.dataset.paused='1';pause();at(+seek.value+(a==='back'?-1:1)/r.fps);return}
  delete card.dataset.paused;if(a==='start'||+seek.value>=length()-.001)at(0);run()
 }
 return {sync,view(on){visible=on;sync()},destroy(){alive=false;pause();bar.onclick=seek.oninput=rate.onchange=null;for(let v of videos){v.onerror=v.onloadedmetadata=null;v.removeAttribute('src');v.load();v.parentElement?.replaceChildren()}}}
}
const observer=new IntersectionObserver(entries=>{
 for(let e of entries){
  const card=e.target.closest('article');if(!card?.isConnected||!card.querySelector(".frame[data-src]"))continue
  if(e.isIntersecting&&e.intersectionRatio>.03){
   if(!loaded.has(card))loaded.set(card,connect(card))
   loaded.get(card).view(true)
  }else if(loaded.has(card)&&!card.contains(document.fullscreenElement)){
   loaded.get(card).destroy();loaded.delete(card)
  }
 }
},{threshold:[0,.04]})
for(let t of ['visibilitychange','fullscreenchange'])document.addEventListener(t,()=>loaded.forEach(v=>v.sync()))
const local=document.body.dataset.local==='1',params=new URLSearchParams(location.search);
let tab=params.get('tab')==='library'?'library':'current',rows=[],cards=[],loaded=new Map(),data=[],stamp='',active=0,first=true
const phase=r=>r.movie?'成片已核验':!r.changes.length?'沿用原件':({queued:'排队中',preparing:'等待导入',running:'沙盒渲染中',checking:'校验中',error:'出片异常',failed:'出片异常',importing:'导入中',imported:'已导入',blocked:'导入等待'})[r.state]||'等待回执'
const archive=()=>false
const pageURL=(t,id)=>'?tab='+t+(id?'&id='+encodeURIComponent(id):'')
function label(p,title,txt,cls=''){if(!txt)return;make(p,'b',title,cls);make(p,'p',txt)}
function pane(box,title,url,after=false){
 const div=make(box,'div','',after?'pane after':'pane'),h=make(div,'div','','labels')
 make(h,'b',title);if(url)link(h,'单独看 ↗',url)
 const frame=make(div,'div','','frame')
 if(url&&/\.mp4$/i.test(url)){frame.dataset.src=url;frame.dataset.title=title}
 else if(url){const im=make(frame,'img');im.loading='lazy';im.alt=title;im.src=url}
 return frame
}
function cardFor(r,i){
 const card=document.createElement('article');card.id='repair-'+r.code;card.dataset.i=i
 const head=make(card,'div','','head'),title=make(head,'div','','row')
 const a=make(title,'a',r.code);a.href=pageURL(tab,r.code);a.title='本条链接'
 make(title,'h2',[r.name,r.coat].filter(Boolean).join(' · '));make(title,'code',r.act)
 const tags=make(head,'div','','row');make(tags,'span',r.group,'pill')
 make(tags,'span',degrees[r.grade],'pill grade')
 make(tags,'span',phase(r),'pill phase '+(r.movie?'ok':''))
 if(r.changes.length)make(tags,'span',r.changes.map(c=>c[0]).join(' + '),'pill warn')
 make(tags,'small',(i+1)+' / '+rows.length)
 const layout=make(card,'div','','layout'),pair=make(layout,'div','','pair'),films=make(pair,'div','','films')
 pane(films,(r.changes.length?'修复前 · ':'')+r.label,r.old)
 const right=pane(films,r.changes.length?'本轮修复后 · 16 采样':'本轮核查',r.movie?.url,true)
 if(!r.movie)right.textContent=r.changes.length?phase(r)+' · 校验后自动显示':'眼口核对通过，沿用左侧原件'
 addBar(pair,r)
 const note=make(layout,'div','','notes')
 if(r.changes.length){
  make(note,'b','检测出的问题与复核重点','problem')
  for(const [p,issue]of r.changes)make(note,'p',p+' · '+issue)
  make(note,'b','本轮实际改动','what')
  for(const [p,,fix]of r.changes)make(note,'p',fix)
  if(r.movie)make(note,'p',r.movie.review?'动作画面仍需复核。':'成片已通过全片解码与帧数校验，画面细节请结合视频复核。','hint')
 }else label(note,'本轮复核','眼部和口部均通过数据核验，保留原工程。','what')
 if(r.orig)link(note,'另看最初原片 ↗',r.orig)
 if(local){
  const d=make(note,'details','','files');make(d,'summary','推荐工程与沙盒任务');make(d,'code',r.path);copy(d,'复制工程路径',r.path);copy(d,'复制哈希',r.sha)
  if(r.job){make(d,'code',r.job);copy(d,'复制任务号',r.job)}
  if(r.movie?.nas){make(d,'code',r.movie.nas);copy(d,'复制成片路径',r.movie.nas)}
  if(r.code==='Bt1-35')link(note,'白模和牙弓修订对照 ↗','mouth/index.html')
 }
 return card
}
function addBar(pair,r){
 if(!pair.querySelector('.frame[data-src]'))return
 const bar=make(pair,'div','','player')
 for(const [action,txt] of [['toggle','播放'],['back','−1 帧'],['next','+1 帧'],['start','从头播放']])make(bar,'button',txt).dataset.action=action
 const seek=make(bar,'input');seek.type='range';seek.step='any';seek.value=0;seek.setAttribute('aria-label','播放进度')
 make(bar,'span','0.00 s','clock')
 let rate=make(bar,'select');rate.setAttribute('aria-label','播放速度');for(let n of [.25,.5,1])rate.add(new Option(n+'×',n,n===1,n===1))

 if(r.movie)make(pair,'small',r.movie.size.join(' × ')+' · '+r.movie.frames+' 帧 · '+r.movie.fps.toFixed(2)+' fps · 已校验工程与视频哈希')
 else if(r.changes.length)make(pair,'small','本轮成片核验通过后自动显示。')
}
function baseRows(){return data.filter(r=>tab==='library'||r.changes.length)}
function menus(){
 const prev=$('degree').value
 $('degree').replaceChildren(new Option('全部修复程度',''));$('grades').replaceChildren()
 let group=baseRows().filter(r=>!$('family').value||r.group===$('family').value)
 for(const i of [3,2,1,0]){
  const n=group.filter(r=>r.grade===i).length;if(!n)continue
  $('degree').add(new Option(degrees[i]+' · '+n,i));make($('grades'),'span',degrees[i]+' '+n)
 }
 if([...$('degree').options].some(o=>o.value===prev))$('degree').value=prev
}
function matches(r){
 const q=$('search').value.toLowerCase().trim(),family=$('family').value,tag=$('filter').value
 return (!$('degree').value||String(r.grade)===$('degree').value)&&(!family||r.group===family)&&(!q||r.search.includes(q))&&(!tag||({ready:r.movie,waiting:r.changes.length&&!r.movie,eye:r.changes.some(x=>x[0]==='眼部'),mouth:r.changes.some(x=>x[0]==='口部'),both:r.changes.length===2,failed:['failed','error','blocked'].includes(r.state),same:!r.changes.length})[tag])
}
function go(i){if(!cards[i])return;cards[active]?.classList.remove('focused');active=i;cards[i].classList.add('focused');cards[i].scrollIntoView({block:'start'});history.replaceState(null,'',pageURL(tab,rows[i].code))}
function render(id){
 observer.disconnect();loaded.forEach(x=>x.destroy());loaded.clear()
 rows=baseRows().filter(matches)
 if(first){rows.sort((a,b)=>Number(!!b.movie)-Number(!!a.movie));first=false}
 $('stats').textContent=rows.length+' / '+baseRows().length+' 项'
 cards=rows.map(cardFor);$('main').className='current';$('main').replaceChildren(...cards)
 if(!rows.length)make($('main'),'div','没有匹配的记录，请更换关键词或重置筛选。','soft').id='empty'
 cards.forEach(c=>observer.observe(c.querySelector('.films')))
 const idx=rows.findIndex(r=>r.code===id)
 if(idx>=0)go(idx);else{history.replaceState(null,'',pageURL(tab)+($('filter').value?'&filter='+$('filter').value:''));scrollTo(0,0)}
}
const read=async f=>{const res=await fetch(f,{cache:'no-store'});if(!res.ok)throw Error(f);return res.json()}
async function refresh(){
 const info=await read(local?'mouth/live394.json':'live.json?u='+Math.floor(Date.now()/120000))
 let time=info.updated||info.time
 if(time===stamp)return;stamp=time
 for(const r of data){
  const item=local?info.items[r.code]:info.clips[r.code]
  const movie=local?(item?.state==='verified'&&item.source_sha256===r.sha?item:null):(item?{...item,url:item.src}:null)
  const prev=r.movie
  r.state=local?item?.state:info.states[r.code];r.movie=movie;r.job=item?.job;r.fps=movie?.fps||r.refFPS
  const card=$('repair-'+r.code);if(!card)continue
  if(!prev&&movie){
   const i=+card.dataset.i
   observer.unobserve(card.querySelector('.films'));loaded.get(card)?.destroy();loaded.delete(card)
   const next=cardFor(r,i);if(card.classList.contains('focused'))next.classList.add('focused')
   card.replaceWith(next);cards[i]=next;observer.observe(next.querySelector('.films'))
  }else if(!movie&&r.changes.length){
   card.querySelector('.phase').textContent=phase(r);card.querySelector('.after .frame').textContent=phase(r)+' · 校验后自动显示'
  }
 }
 const n=data.filter(r=>r.movie).length
 $('live').textContent='本轮成片 '+n+' / 394 · 16 采样 · '+time.slice(-8)
 if(['waiting','ready','failed'].includes($('filter').value)&&rows.length!==baseRows().filter(matches).length)render(rows.find(r=>loaded.has($('repair-'+r.code)))?.code)
}
async function init(){
 data=await read(local?'mouth/face-catalog.json':'catalog.json')
 for(const v of data){v.code=v.id;v.search=[v.code,v.name,v.coat,v.group,v.act,...v.changes.flat()].join(' ').toLowerCase();v.fps=v.refFPS}
 if(params.get('id')&&data.some(v=>v.code===params.get('id')&&!v.changes.length))tab='library'
 const update=()=>refresh().catch(()=>{$('live').textContent='暂时无法更新沙盒状态，正在重连'})
 await update()
 for(const id of ['current','library']){$(id).classList.toggle('active',id===tab);$(id).onclick=()=>location.search='?tab='+id}
 $('family').replaceChildren(new Option('全部分类',''));for(const f of new Set(baseRows().map(x=>x.group)))$('family').add(new Option(f,f))
 menus()
 $('filter').replaceChildren(new Option('全部状态',''))
 for(const [k,v] of [['ready','只看已有成片'],['waiting','尚未出片'],['eye','眼部修复'],['mouth','口部修复'],['both','眼口合并'],['failed','出片异常'],['same','沿用原件']])if(k!=='same'||tab==='library')$('filter').add(new Option(v,k))
 $('filter').value=params.get('filter')||(params.get('ready')==='1'?'ready':'')
 $('family').onchange=()=>{menus();render()}
 $('search').oninput=$('degree').onchange=$('filter').onchange=()=>render()
 $('reset').onclick=()=>location.search='?tab='+tab
 $('up').onclick=()=>{history.replaceState(null,'',pageURL(tab));scrollTo(0,0)}
 addEventListener('scroll',()=>{$('up').hidden=scrollY<600},{passive:true})
 new ResizeObserver(()=>document.documentElement.style.setProperty('--bar',($('filters').offsetHeight+10)+'px')).observe($('filters'))
 document.addEventListener('keydown',e=>{if(/INPUT|SELECT|BUTTON|SUMMARY/.test(e.target.tagName))return;const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d)go(Math.max(0,cards.findIndex(c=>c.getBoundingClientRect().bottom>$('filters').offsetHeight+90))+d)})
 history.scrollRestoration='manual';render(params.get('id'));setInterval(update,local?20000:90000)
}
init().catch(e=>{$('main').textContent='读取失败，请刷新页面。';console.error(e)})
