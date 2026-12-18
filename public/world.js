(()=>{
'use strict'
const $=q=>document.querySelector(q),all=q=>Array.from(document.querySelectorAll(q)),val=id=>$('#'+id).value;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const put=(id,s)=>{const node=$('#'+id);if(node.dataset.html!==s){node.innerHTML=s;node.dataset.html=s}};
const tile=s=>'<div class="tile">'+s+'</div>';
const btn=(op,label,i,key)=>'<button data-op="'+op+'" data-i="'+i+'" data-key="'+esc(key)+'">'+esc(label)+'</button>';
let w,admin=false,initialized=false,revision=0,timer,fx=0,riot=0,stroke=null,painting='',lastWeather=0;
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3400)}
const runner=$('#runner'),go=$('#playHunt'),park=$('#park'),meter=$('#meter');
let play=null,best=0;

let roundView=false;
function showHunt(){
 if(!w)return;
 const h=w.hunt,left=h?secs(h.until):0,me=w.me.id;
 const scores=roundView?h?.scores:w.practice;
 const rows=Object.entries(scores||{}).sort((a,b)=>b[1]-a[1]);
 const i=rows.findIndex(x=>x[0]===me);
 $('#huntTop').textContent=left?'全班赛剩 '+left+' 秒'+(left<17?' · 仅可练习':''):'练习最佳 · '+(w.practice?.[me]??'—')+' 分';
 $('#myPlace').textContent=i<0?'尚未上榜':'我的排名 #'+(i+1)+' · '+rows[i][1]+' 分';
 $('#roundTab').textContent=left?'全班赛 · '+left+'s':h?'上轮比赛':'全班赛';
 $('#roundTab').setAttribute('aria-pressed',String(roundView));
 $('#practiceTab').setAttribute('aria-pressed',String(!roundView));
 put('huntRows',rows.map(([id,n],index)=>{
  const u=w.people[id],icon=u?.pet==='liubang'?'liubang-1':u?.pet||'panda';
  return '<div class="place'+(id===me?' self':'')+'"><b>'+(index+1)+'</b><img alt="" src="/assets/mascots-v1/'+esc(icon)+'.svg"><span>'+esc(u?.name||'同学')+(id===me?' · 我':'')+'</span><strong>'+n+' 分</strong></div>'
 }).join('')||'<p>'+(roundView&&!h?'等待管理员开赛':'还没有成绩，来拿第一吧！')+'</p>');
 if(!play)go.textContent=left>=17?'参加全班赛':'练习抓鸡 · 15 秒';
}
$('#practiceTab').onclick=()=>{roundView=false;showHunt()};
$('#roundTab').onclick=()=>{roundView=true;showHunt()};
const gate=$('#entry');
function preview(){
 const id=val('pet');
 $('#portrait').src='/assets/mascots-v1/'+(id==='liubang'?'liubang-1':id)+'.svg'
}
$('#pet').onchange=preview;
$('#editCard').onclick=()=>{
 if(play){toast('请先完成这局抓鸡');return}
 $('#entry h1').textContent='修改名片';$('#enter').textContent='保存并返回';
 $('#nickname').value=w.me.name;$('#suffix').value=w.me.suffix;$('#pet').value=w.me.pet;preview();
 $('main').hidden=true;gate.hidden=false;$('#nickname').focus()
};
gate.onsubmit=async e=>{
 e.preventDefault();
 const name=val('nickname').trim();
 if(!name){toast('先填一个昵称吧');$('#nickname').focus();return}
 if(!w||$('#enter').disabled)return;
 $('#enter').disabled=true;
 await sync('join',{name,pet:val('pet'),text:val('suffix')});
 $('#enter').disabled=false
};

function jump(){
 const v=Math.random();variant=play.n===0?'':v<.15?'gold':v<.28?'bomb':v<.36?'star':'';
 runner.className=variant+'18';runner.dataset.bonus=({gold:'金 +3',bomb:'雷 −2',star:'★ 双倍'})[variant]||'';
 const x=park.clientWidth-runner.offsetWidth,y=park.clientHeight-runner.offsetHeight;
 runner.style.left=(5+Math.random()*90)*x/100+'px';
 runner.style.top=(.28+Math.random()*.68)*y+'px';
}
function stepHunt(){
 if(!play)return;
 const remain=play.end-performance.now();
 if(remain>0){
 meter.textContent=Math.ceil(remain/1000)+' 秒  /  '+play.n+' 分 · '+combo+' 连击';
 if(performance.now()>play.next){jump();play.next=performance.now()+1250}
 return
 }
 runner.className='';runner.dataset.bonus='';combo=bonus=0;const {key,n}=play;play=null;
 runner.disabled=true;runner.removeAttribute('style');go.disabled=false;
 best=Math.max(key?w.hunt?.scores?.[w.me.id]||0:w.practice?.[w.me.id]||0,n);
 meter.textContent='抓到 '+n+' 分 · 最佳 '+best;
 roundView=!!key;sync(key?'huntScore':'practiceScore',{key,n});
 showHunt()
}
go.onclick=()=>{
 if(play||!w||w.locks?.all||w.locks?.hunt)return;
 const h=w.hunt;
 play={key:h&&h.until-clock()>=16000?h.key:null,end:performance.now()+15000,n:0,next:0};
 go.disabled=true;go.textContent='快点操场上的鸡！';runner.disabled=false;stepHunt()
};
runner.onclick=()=>{
 if(!play||performance.now()>=play.end||performance.now()<play.lock)return;
 combo=variant==='bomb'?0:combo+1;if(variant==='star')bonus=performance.now()+2500;
 play.n=Math.min(300,Math.max(0,play.n+(variant==='bomb'?-2:variant==='gold'?3:bonus>performance.now()||combo%5===0?2:1)));play.lock=performance.now()+150;play.next=0;stepHunt()
};
setInterval(stepHunt,100);setInterval(showHunt,1000);

function options(id,items){
 const control=$('#'+id),old=control.value;
 put(id,items.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join(''));
 if(items.some(([k])=>k===old))control.value=old
}
function tab(){
 const id=all('section').some(s=>s.id===location.hash.slice(1))?location.hash.slice(1):'hall';
 all('section').forEach(s=>s.hidden=s.id!==id);
 all('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===id));
}
$('nav').innerHTML=all('section').map(s=>'<button data-page="'+s.id+'">'+s.dataset.tab+'</button>').join('');
window.addEventListener('hashchange',tab);tab();

let drift=0;
const clock=()=>Date.now()+drift;
const secs=n=>Math.max(0,Math.ceil((n-clock())/1000));
function rain(icon,count){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(let i=0;i<count;i++){const n=document.createElement('span');n.className='fall';n.textContent=icon;n.style.left=Math.random()*94+'vw';n.style.animationDelay=Math.random()*1.5+'s';document.body.append(n);setTimeout(()=>n.remove(),4800)}
}
let table='',variant='',combo=0,bonus=0;
const board=$('#stones');
for(let i=0;i<225;i++){
 const b=document.createElement('button');b.type='button';b.title=(i%15+1)+'列 '+(1+Math.floor(i/15))+'行';
 b.onclick=()=>sync('stone',{table,i});board.appendChild(b)
}
$('#tables').onclick=e=>{
 const b=e.target.closest('[data-table]');if(!b)return;
 table=b.dataset.table;
 if(b.dataset.sit)sync('sit',{table});else render()
};
$('#leaveTable').onclick=()=>{if(confirm('结束这局棋？'))sync('leaveTable',{table})};
$('#invite').onclick=()=>prompt('把房号发给同学，对方可在棋厅加入或旁观',table);
$('#answerQuiz').onclick=()=>sync('buzz',{key:w.quiz.key,text:val('buzzText')});
$('#undoPen').onclick=()=>{if(!stroke)enqueue('undo')};
$('#liteMode').onclick=()=>{document.body.classList.toggle('lite18');plusRender();try{localStorage.lite18=document.body.classList.contains('lite18')?'1':'0'}catch{}};
try{if(localStorage.lite18==='1')document.body.classList.add('lite18')}catch{}
function plusRender(){
 const id=w.me.id,n=k=>esc(w.people[k]?.name||'同学'),tables=w.rooms.tables||{},q=w.quiz;
 const locks=w.locks||{};
 $('#liteMode').textContent=document.body.classList.contains('lite18')?'恢复动效':'低配模式';
 const items=Object.entries(tables).filter(([k,g])=>clock()-g.time<1800000);
 if(!items.some(([k])=>k===table))table=items.find(([k,g])=>[g.black,g.white].includes(id))?.[0]||items[0]?.[0]||'';
 put('tables',items.map(([k,g])=>'<button data-table="'+k+'">#'+k+' · '+n(g.black)+(g.white?' 对 '+n(g.white):' 等待加入')+'</button>'+(!g.white&&g.black!==id?'<button data-table="'+k+'" data-sit="1">执白加入</button>':'')).join('')||'还没有棋桌，开一桌邀请同学吧。');
 const g=tables[table];
 $('#chessPlay').hidden=!g;
 if(g){
 const turn=g.moves.length%2?g.white:g.black,player=g.black===id||g.white===id;
 $('#leaveTable').hidden=!player;
 put('turn','房间 '+table+' · '+(player?'':'旁观 · ')+(g.win?n(g.win)+' 获胜':!g.white?'等待白方':g.moves.length===225?'平局':(turn===id?'轮到你':n(turn)+' 落子')+(turn===g.black?' · 黑棋':' · 白棋')));
 Array.from(board.children).forEach((b,i)=>{const j=g.moves.indexOf(i);b.className=j<0?'':(j%2?'white18':'black18')+(j===g.moves.length-1?' last18':'');b.disabled=!!(g.win||!g.white||turn!==id||j>=0)})
 }
 $('#quick').hidden=!q;
 if(q){put('quizTitle',esc(q.q)+' · '+(q.win?n(q.win)+' 答对了':secs(q.until)+' 秒'));$('#answerQuiz').disabled=!!q.win||!secs(q.until)}
 const awards=[w.me.checked&&'早鸟',w.me.wins&&'首胜',w.me.games>=3&&'全能选手',w.practice?.[id]>=10&&'捉鸡高手'].filter(Boolean);
 $('#badges').textContent=awards.length?'★ '+awards.join(' · '):'签到解锁早鸟称号';
 $('#wallet').classList.toggle('frame18',awards.length>=2);
 $('#tools18').hidden=$('#erase').hidden;
 $('#locked18').textContent=locks.all?'课堂模式 · 游戏暂停':Object.keys(locks).filter(k=>locks[k]).map(k=>({hunt:'抓鸡',spy:'卧底',fight:'对战',board:'大富翁',coop:'鸡窝',chess:'五子棋',race:'打字',paint:'绘画',quiz:'抢答'}[k])+'已暂停').join(' · ');
 go.disabled=!!(play||locks.all||locks.hunt);
 if(play&&(locks.all||locks.hunt)){play=null;runner.disabled=true;runner.className='';runner.dataset.bonus='';runner.removeAttribute('style');combo=bonus=0;meter.textContent='已暂停'}
}


function render(){
 const {me:p,people,rooms:r}=w,id=p.id,now=clock(),others=Object.values(people).filter(u=>u.id!==id);
 const name=k=>esc(people[k]?.name||'路人'),pet=u=>'<img class="sprite" src="/assets/mascots-v1/'+esc(u.pet==='liubang'?'liubang-1':u.pet||'panda')+'.svg" alt="'+esc(w.pets.find(a=>a.id===u.pet)?.name||'伙伴')+'">',pairs=arr=>arr.map(u=>[u.id,u.name+' · '+u.id.slice(-4)]);
 if(!initialized){
  options('pet',w.pets.map(x=>[x.id,x.icon+' '+x.name]));$('#pet').value=p.pet;
  $('#nickname').value=p.card?p.name:'';$('#enter').disabled=false;$('#enter').textContent='进入小世界';preview();$('#suffix').value=p.suffix;
  gate.hidden=!!p.card;
  $('main').hidden=!p.card;
  initialized=true
 }
 put('wallet',esc(p.name)+'　·　Lv.'+(1+Math.floor(p.xp/40))+'　·　'+p.coins+' 学分币　·　'+p.xp+' XP');
 if(!gate.hidden)return;plusRender();if(w.locks?.all){$('#locked18').textContent='课堂模式 · 小世界暂停'}
 showHunt();
 put('daily',tile((p.checked?'已签到':'待签到')+'　'+(p.egg?'盲盒已开':'盲盒待开'))+'参与三次挑战 '+Math.min(3,p.games)+'/3 · 奖励 15 币');
 put('banner',[w.broadcast?.until>now?'📢 '+esc(w.broadcast.text):'',w.boost>now?'双倍经验 '+secs(w.boost)+'s':'',w.merchant>now?'神秘商人营业中':''].filter(Boolean).join('　'));
 put('feed',(w.log.length?w.log.slice(0,6):['今日头条：鸡窝门口出现神秘脚印。来场大逃杀抢头条！']).map(s=>tile(esc(s))).join(''));
 let events=w.boss?'<div class="chief">'+pet({pet:'chicken'})+'<strong>鸡王血量<progress max="300" value="'+w.boss.hp+'"></progress></strong></div>'+tile('巨型鸡王 · '+w.boss.hp+'/300 HP　'+Object.keys(w.boss.ids).length+' 人参战'):'等待管理员召唤鸡王';
 if(w.poll){const v=Object.values(w.poll.votes);events+=tile(esc(w.poll.question)+'<br>'+[0,1].map(i=>btn('vote',['赞成','反对'][i]+' '+v.filter(n=>n===i).length,i,w.poll.key)).join(''))}
 events+=w.packets.map(x=>tile('🧧 '+esc(x.by)+'　'+(x.claims[id]?'已领 '+x.claims[id]:x.left?btn('claim','抢红包 · 剩 '+x.left,0,x.key):'已抢光'))).join('');
 all('[data-events]').forEach(n=>{if(n.dataset.prev!==events){n.innerHTML=events;n.dataset.prev=events}});
 options('rival',pairs(others));options('friend',pairs(others.filter(u=>u.chicks.length)));
 const versus=()=>put('duel','<div class="duel">'+pet(p)+'<b>VS</b>'+(people[val('rival')]?pet(people[val('rival')]):'等待对手')+'</div>');
 $('#rival').onchange=()=>{versus();$('#fightBars').textContent=''};versus();
 put('arena',(r.arena||[]).map(s=>tile(esc(s))).join(''));
 put('ranks',Object.values(people).sort((a,b)=>b.wins-a.wins).slice(0,5).map(u=>tile(pet(u)+' '+name(u.id)+' · Lv.'+u.level+' · '+u.wins+' 胜')).join(''));
 put('board',w.land.map((v,i)=>'<div class="'+(p.pos===i?'here':'')+'">'+(p.pos===i?'📍 ':'')+v+'<br>'+(w.owned[i]?name(w.owned[i]):i?'空地':'经过 +6')+'<br>'+Object.values(people).filter(u=>u.pos===i).map(pet).join('')+'</div>').join(''));
 const g=r.race;
 put('race',g&&g.ends>now?tile((g.start>now?'倒计时 '+secs(g.start):'剩余 '+secs(g.ends))+' 秒'+(g.first?' · 冠军 '+name(g.first):''))+'<code>'+esc(g.phrase)+'</code>':'等候新一轮');
 if(g?.start&&$('#typingCode').dataset.round!==String(g.start)){$('#typingCode').dataset.round=g.start;$('#typingCode').value=''}
 $('#typingCode').disabled=!(g&&g.start<=now&&g.ends>now&&g.progress[id]!=null&&g.progress[id]<100);
 put('progress',g?Object.entries(g.progress).map(([k,v])=>tile(pet(people[k]||{})+name(k)+' <progress value="'+v+'" max="100"></progress> '+v+'%')).join(''):'');
 const s=r.spy;
 options('suspect',pairs(others.filter(u=>s?.ids.includes(u.id))));
 put('spy',s?tile(esc(s.result|| (secs(s.ends)?w.hand?'你的词：'+w.hand+' · '+(secs(s.speak)?'发言剩 '+secs(s.speak)+' 秒':'请投票'):'已加入 '+s.ids.length+' 人':'本轮已超时')))+s.ids.map(k=>tile(name(k)+'　'+esc(s.clues[k]||'…')+(s.votes[k]?' ✓':''))).join(''):'');
 const a=r.paint;
 put('hint',a?tile(esc(a.result||(!secs(a.ends)?'本轮结束':(w.hint?'请画：'+w.hint:name(a.painter)+' 正在画')+' · '+secs(a.ends)+' 秒'))):'等待画手');
 if(stroke&&(!a||a.result||!w.hint||!secs(a.ends))){clearTimeout(chunkTimer);chunkTimer=null;penId=stroke=null;painting=''}
 const active=a&&!a.result&&secs(a.ends)>0;
 $('#topicRow').hidden=!!active;$('#erase').hidden=!(active&&w.hint);$('#answerRow').hidden=!(active&&!w.hint);
 canvas.style.cursor=active&&w.hint?'crosshair':'default';
 if(!stroke&&!queued&&painting!==JSON.stringify(a?.lines||[])){painting=JSON.stringify(a?.lines||[]);ctx.clearRect(0,0,500,300);(a?.lines||[]).forEach(line)}
 const icons={'小黄鸡':'🐥','金鸡':'🏆','机械鸡':'🤖','暴走鸡':'🔥','程序员鸡':'💻'};
 const hour=(new Date().getUTCHours()+8)%24;
 put('nest',tile((p.owned.includes(4)?'☁️ ':'')+(hour<7||hour>=22?'💤 归巢休息':({雨:'☔ 打伞巡逻',雪:'⛄ 围炉取暖',炎热:'🌀 吹风扇',樱花:'🌸 赏花',晴:'🌞 晒太阳'})[w.weather])+' · 召集 '+w.riot.length+'/3')+p.chicks.map(c=>icons[c]+c).join(' ')+(p.stolen?' · 借来的'+p.borrow:''));

 put('goods',w.goods.map((g,i)=>'<div>'+g+'<br>'+(p.owned.includes(i)?'已装备':i===6&&!(w.merchant>now)?'等待商人':btn('buy',(i+1)*10+' 币',i))+'</div>').join(''));
 if(w.riotAt>now-8000&&riot!==w.riotAt){riot=w.riotAt;rain('🐔',32)}
 if(w.fx>now-6000&&fx!==w.fx){fx=w.fx;rain('🎊',26)}
 if(now-lastWeather>6500){lastWeather=now;const ic={雨:'💧',雪:'❄',樱花:'🌸'}[w.weather];if(ic)rain(ic,6)}
}

let pending=0;
async function sync(op,args={}){
 if(!op&&(pending||document.hidden||(w&&!gate.hidden)))return;
 const version=++revision;pending++;
 try{
 const url=admin?'/api/admin/chat?mode=member':'/api/chat';
 const resp=await fetch(url+(op?'':(admin?'&':'?')+'action=world'),{cache:'no-store',...(op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'world',op,...args})}:{})});
 const data=await resp.json();if(!resp.ok)throw Error(data.error||'请求失败');
 if(version===revision){drift=(data.serverTime||Date.now())-Date.now();w=data;if(op==='join'){gate.hidden=true;$('main').hidden=false;tab();window.scrollTo(0,0)}render()}
 if(op&&!['stroke','type'].includes(op))toast(data.msg);
 if(op==='fight'){const bars=$('#fightBars'),loss=data.msg.includes('红温');
 bars.innerHTML='<div>我的体力 <progress max="100" value="100"></progress></div><div>对手体力 <progress max="100" value="100"></progress></div>';
 const hp=bars.querySelectorAll('progress');let round=0;
 const punches=setInterval(()=>{round++;hp[loss?0:1].value=Math.max(0,100-round*25);hp[loss?1:0].value=100-round*16;if(round===4)clearInterval(punches)},170);
 const v=$('.duel');if(v){v.classList.add('hit18');v.querySelector('b').textContent=data.msg.includes('红温')?'败':'胜';setTimeout(()=>{v.classList.remove('hit18');v.querySelector('b').textContent='VS'},1300)}}
   if(op==='paint')$('#topic').value='';if(op==='guess')$('#guess').value='';if(op==='fight'&&data.msg.includes('红温'))rain('🔥',16);if(op==='egg'&&/金鸡|机械鸡|程序员鸡|暴走鸡/.test(data.msg)){rain('🏆',24);toast('这把高端局！'+data.msg)}
 }catch(e){toast(e.message)}
 finally{pending--}
}
const canvas=$('canvas'),ctx=canvas.getContext('2d');
let brush={};
 function line(raw){const a=raw.points||raw,color=raw.color||'#144939',size=raw.size||4;ctx.lineJoin='round';if(a.length===4&&a[0]===a[2]&&a[1]===a[3]){ctx.beginPath();ctx.fillStyle=color;ctx.arc(a[0],a[1],size/2,0,Math.PI*2);ctx.fill();return}ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=size;ctx.lineCap='round';for(let n=0;n<a.length;n+=2)ctx.lineTo(a[n],a[n+1]);ctx.stroke()}
function point(e){const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(500,500*(e.clientX-r.left)/r.width))),Math.round(Math.max(0,Math.min(300,300*(e.clientY-r.top)/r.height)))]}
let penId=null,queued=0,chain=Promise.resolve(),chunkTimer;
function enqueue(op,params={}){
 const key=w.rooms.paint.ends;
 queued++;
 chain=chain.then(()=>sync(op,{...params,key})).finally(()=>{queued--;if(!queued&&!stroke){painting='';render()}});
}
function flush(end){
 clearTimeout(chunkTimer);chunkTimer=null;
 if(!stroke)return;
 if(stroke.length>=4)enqueue('stroke',{...brush,points:stroke});
 stroke=end?null:stroke.slice(-2);
 if(end)penId=null
}
function appendPoint(e){
 const xy=point(e);
 if(xy[0]===stroke[stroke.length-2]&&xy[1]===stroke[stroke.length-1])return;
 stroke.push(...xy);line({...brush,points:stroke.slice(-4)});
 if(stroke.length>=240)flush(false);
 if(!chunkTimer)chunkTimer=setTimeout(()=>flush(false),360)
}
canvas.onpointerdown=e=>{
 const a=w?.rooms.paint;
 if(stroke||!a||a.result||!w.hint||!secs(a.ends)||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);penId=e.pointerId;brush={pen:Date.now()+'-'+Math.random(),color:$('#rub18').checked?'#ffffff':val('ink18'),size:$('#rub18').checked?24:+val('size18')};stroke=point(e);
};
canvas.onpointermove=e=>{
 if(stroke&&penId===e.pointerId){
  const samples=e.getCoalescedEvents?.()||[];
  if(samples.length)samples.forEach(appendPoint);else appendPoint(e)
 }
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(!stroke||penId!==e.pointerId)return;
 if(e.type==='pointerup')appendPoint(e);
 if(stroke.length===2){stroke.push(...stroke);line({...brush,points:stroke})}
 flush(true)
};
$('#guess').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#guessBtn').click()};
$('#topic').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#paintBtn').click()};


$('#typingCode').onpaste=e=>e.preventDefault();
let typing;
$('#typingCode').oninput=e=>{const text=e.target.value;clearTimeout(typing);typing=setTimeout(()=>sync('type',{text}),170)};
$('#buttons').innerHTML=[['hunt','全班抓鸡赛 · 60 秒'],['endHunt','结束抓鸡赛'],['boss','召唤鸡王'],['endBoss','撤回鸡王'],['endPoll','结束投票'],['clearBroadcast','撤下广播'],['endBoost','结束双倍'],['endMerchant','商人离开'],['merchant','神秘商人'],['drop','全服空投'],['boost','双倍经验'],...['晴','雨','雪','樱花','炎热'].map(v=>['weather',v])].map(([k,v])=>'<button data-event="'+k+'">'+v+'</button>').join('');
document.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.page){location.hash=b.dataset.page;return}
 if(!w||!gate.hidden)return;
 if(b.dataset.event)return sync('event',{kind:b.dataset.event,text:b.dataset.event==='weather'?b.textContent:val('announcement')});
 const op=b.dataset.op;
 if(!op)return;
 if(op==='clear'){if(stroke)flush(true);ctx.clearRect(0,0,500,300);enqueue('clear');return}
 if(op==='guess'&&!val('guess').trim()){toast('请先输入答案');return}
 const params={paint:{text:val('topic').trim()},join:{name:val('nickname'),pet:val('pet'),text:val('suffix')},gift:{amount:+val('amount'),count:+val('count')},clue:{text:val('clue')},guess:{text:val('guess'),key:w.rooms.paint?.ends},fight:{target:val('rival')},steal:{target:val('friend')},spyVote:{target:val('suspect')}};
 sync(op,params[op]||{i:+b.dataset.i,key:op==='vote'?+b.dataset.key:b.dataset.key})
};
;
{
const yard=$('#yard'),pen=yard.getContext('2d'),bird=new Image(),fox=new Image();
bird.src='/assets/mascots-v1/chicken.svg';fox.src='/assets/mascots-v1/dog.svg';
let mode='tug',g=null,inflight=false,last=0,taps=0,aim=null,offset=0;
const visible=()=>w&&gate.hidden&&!$('#field').hidden&&!document.hidden;
const mine=()=>g?.players.find(p=>p.id===w.me.id);
const now=()=>Date.now()+offset;
const active=()=>visible()&&g?.start&&!g.result&&now()>=g.start&&now()<g.end&&mine()&&!mine().out;
function draw(){
 if(!visible()||!g)return;
 const tug=mode==='tug',a=g.players,self=mine(),wait=Math.ceil((g.start-now())/1000);
 function label(s,x,y,size=18,color='#173d35'){
  pen.textAlign='center';pen.font='bold '+size+'px Microsoft YaHei,sans-serif';pen.fillStyle=color;pen.fillText(s,x,y)
 }
 function disk(x,y,r,color){pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);pen.fillStyle=color;pen.fill()}
 function icon(img,x,y){if(img.naturalWidth)pen.drawImage(img,x-26,y-26,52,52)}
 pen.fillStyle='#abda91';pen.fillRect(0,0,800,420);
 for(let j=0;j<8;j++){pen.fillStyle='#bce59f';pen.fillRect(j*100,0,50,420)}
 pen.strokeStyle='#ffffffad';pen.lineWidth=4;pen.strokeRect(14,14,772,392);pen.strokeRect(400,14,0,392);
 const role=!self?'旁观':tug?(a.indexOf(self)%2?'蓝队':'红队'):!g.start?'已报名':self.out?'已被抓 · 旁观':self===a[0]?'你是抓手':'你是小鸡';
 $('#match18').textContent=(g.result||(!g.start?'等待报名 · '+a.length+'/24':wait>0?'倒计时 '+wait:Math.max(0,Math.ceil((g.end-now())/1000))+' 秒'))+'　'+role;
 $('#signup18').hidden=!!(g.start||self)&&!g.result;
 $('#startField').hidden=!self||!!g.start||a.length<2;
 $('#leave18').hidden=!self||!!g.start;
 $('#pull18').hidden=!tug||!active();
 if(tug){
  const dx=-(g.diff||0)*4;
  pen.fillStyle='#965126';pen.fillRect(32,205,736,13);
  for(const side of [-1,1]){
   const color=side<0?'#ba3634':'#225eac';
   pen.fillStyle=color;pen.fillRect(397+side*120,136,6,143);
   const team=a.filter((p,i)=>i%2===(side+1)/2);
   label((side<0?'红队 ':'蓝队 ')+(team.reduce((n,p)=>n+p.score,0)/(team.length||1)).toFixed(1),400+side*221,87,31,color);
   for(let i=0;i<3;i++){const x=400+side*(135+i*68)+dx*.7;disk(x,191,31,color);icon(side<0?bird:fox,x,189)}
  }
  pen.fillStyle='#ffcc38';pen.fillRect(390+dx,178,20,68);
  label(self?'我的发力 '+self.score+' 次':'空格键 / 点击发力',400,346,25)
 }else if(g.start){
  for(const [i,p] of a.entries()){
   if(p.out)continue;
   const x=p.x,y=p.y;
   if(p===self){disk(p.tx,p.ty,7,'#fff');disk(x,y,30,'#ffeb74')}
   if(!i)disk(x,y,25,'#ed7462');
   icon(i?bird:fox,x,y);label((p===self?'我 · ':'')+p.name.slice(0,6),Math.max(60,Math.min(740,x)),y>50?y-29:y+43,16)
  }
 }else{icon(fox,300,182);icon(bird,500,182);label('一人抓，其余人逃',400,270,26)}
 if(g.result||wait>0){pen.fillStyle='#123b34e8';pen.fillRect(155,162,490,92);label(g.result||String(wait),400,220,31,'white')}
}
async function ask(cmd){
 if(!visible())return;if(inflight){const old=mode;if(cmd&&cmd!=='move')setTimeout(()=>{if(old===mode)ask(cmd)},80);return}
 const m=mode,url=admin?'/api/admin/chat?mode=member':'/api/chat';
 inflight=true;
 const body={action:'world',op:'field',mode,cmd,n:taps,key:g?.key,...aim};
 if(cmd==='move'){last=Date.now();aim=null;taps=0}
 try{
 const res=await fetch(url+(cmd?'':(admin?'&':'?')+'action=world&op=field&mode='+mode),cmd?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const data=await res.json();if(m!==mode)return;
 if(!res.ok){if(cmd)toast(data.error);if(res.status===403){g=null;$('#match18').textContent=data.error;pen.clearRect(0,0,800,420);$('#controls18').hidden=true}return}
 $('#controls18').hidden=false;g=data;offset=g.now-Date.now();
 $('#roster18').textContent=g.players.map((p,i)=>(mode==='tug'?(i%2?'🔵 ':'🔴 '):g.start?(i?p.out?'出局 · ':'小鸡 · ':'抓手 · '):'')+p.name+(mode==='tug'?' '+p.score:'')).join('　')||'还没有人报名';
 draw()
 }catch{if(m===mode)$('#match18').textContent='连接中断，自动重试…'}finally{inflight=false}
}
function choose(m){
 mode=m;g=null;taps=0;aim=null;pen.clearRect(0,0,800,420);
 $('#controls18').hidden=true;$('#roster18').textContent='';
 $('#rules18').textContent=m==='tug'?'按报名顺序红蓝交替分队。连续敲空格或点发力，按人均次数计分。领先 30 次或 20 秒结束时领先即胜。':'随机一人当抓手（小狗），其余当小鸡。点击目的地移动，黄色圈是自己。35 秒内抓完所有鸡，抓手获胜；否则小鸡获胜。';
 for(const b of all('[data-mode]'))b.style.background=b.dataset.mode===m?'#105c4c':'#677c76';
 ask()
}
for(const b of all('[data-mode]'))b.onclick=()=>choose(b.dataset.mode);
$('#signup18').onclick=()=>ask('join');$('#startField').onclick=()=>ask('start');$('#leave18').onclick=()=>ask('leave');
$('#pull18').onclick=()=>{if(active())taps++};
window.addEventListener('keydown',e=>{if(active()&&mode==='tug'&&e.code==='Space'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();if(!e.repeat)taps++}});
yard.onpointerdown=e=>{if(mode!=='chase'||!active())return;const r=yard.getBoundingClientRect();aim={x:(e.clientX-r.left)*800/r.width,y:(e.clientY-r.top)*420/r.height};if(Date.now()-last>680)ask('move')};
choose('tug');
setInterval(()=>{if(!visible())return;ask(active()&&(aim||taps)&&Date.now()-last>=650?'move':null)},350);
}

fetch('/api/admin/session',{cache:'no-store'}).then(x=>x.json()).then(x=>{admin=x.authenticated;$('#ops').hidden=!admin;$('#login').hidden=admin}).catch(()=>{}).finally(()=>{sync();setInterval(()=>sync(),document.body.classList.contains('lite18')?3500:1800)});
})();
