(()=>{
'use strict'
const $=q=>document.querySelector(q),all=q=>Array.from(document.querySelectorAll(q)),val=id=>$('#'+id).value;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const put=(id,s)=>{const node=$('#'+id);if(node.dataset.html!==s){node.innerHTML=s;node.dataset.html=s}};
const tile=s=>'<div class="tile">'+s+'</div>';
const btn=(op,label,i,key)=>'<button data-op="'+op+'" data-i="'+i+'" data-key="'+esc(key)+'">'+esc(label)+'</button>';
let w,admin=false,initialized=false,revision=0,timer,fx=0,riot=0,stroke=null,painting='',lastWeather=0;
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3400)}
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
const episodes=[
 ['鸡窝收到一张迟到单','早八点名，公鸡还在睡觉。班长翻开签到表，发现公鸡昨天就签了今天的到。','查监控','审问闹钟'],
 ['监控里只有半颗蛋','回放里，一颗蛋滚进机房，在键盘上敲了三下。屏幕弹出一句：我在里面加班。','打开任务管理器','敲壳回信'],
 ['闹钟要求调休','闹钟说：“我喊了三遍，是它把我改成静音。”证物是一根沾了回车键印子的羽毛。','让机械鸡代班','请企鹅作证'],
 ['神秘进程','进程名叫 egg.exe，占用 99% 的脑子。结束任务后，整间教室的电脑一起打了个鸣。','重启鸡窝','投喂内存条'],
 ['证人只说了一句话','企鹅扶了扶眼镜：“那天我只负责按下保存。”话音刚落，时间倒回了早读前五分钟。','重新点名','翻开签到表']
];
const secs=n=>Math.max(0,Math.ceil((n-Date.now())/1000));
function rain(icon,count){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(let i=0;i<count;i++){const n=document.createElement('span');n.className='fall';n.textContent=icon;n.style.left=Math.random()*94+'vw';n.style.animationDelay=Math.random()*1.5+'s';document.body.append(n);setTimeout(()=>n.remove(),4800)}
}
function render(){
 const {me:p,people,rooms:r}=w,id=p.id,now=Date.now(),others=Object.values(people).filter(u=>u.id!==id);
 const name=k=>esc(people[k]?.name||'路人'),pet=u=>esc(w.pets.find(a=>a.id===u.pet)?.icon||'🐼'),pairs=arr=>arr.map(u=>[u.id,u.name+' · '+u.id.slice(-4)]);
 if(!initialized){
  options('pet',w.pets.map(x=>[x.id,x.icon+' '+x.name]));$('#pet').value=p.pet;
  $('#nickname').value=localStorage.studyNick||p.name;$('#suffix').value=p.suffix;
  initialized=true
 }
 put('wallet',esc(p.name)+'　·　Lv.'+(1+Math.floor(p.xp/40))+'　·　'+p.coins+' 学分币　·　'+p.xp+' XP');
 put('identity',tile(pet(p)+' '+esc(p.name)+'　'+p.owned.map(i=>w.goods[i]).join(' · ')));
 $('.sun').textContent=(p.owned.includes(3)?'✨':'')+pet(p);
 $('.sun').style.fontSize=p.owned.includes(3)?'42px':'66px';
 put('daily',tile((p.checked?'已签到':'待签到')+'　'+(p.egg?'盲盒已开':'盲盒待开'))+'参与三次挑战 '+Math.min(3,p.games)+'/3 · 奖励 15 币');
 put('banner',[w.broadcast?.until>now?'📢 '+esc(w.broadcast.text):'',w.boost>now?'双倍经验 '+secs(w.boost)+'s':'',w.merchant>now?'神秘商人营业中':''].filter(Boolean).join('　'));
 put('feed',(w.log.length?w.log.slice(0,6):['今日头条：鸡窝门口出现神秘脚印。来场大逃杀抢头条！']).map(s=>tile(esc(s))).join(''));
 let events=w.boss?tile('巨型鸡王 · '+w.boss.hp+'/300 HP　'+Object.keys(w.boss.ids).length+' 人参战'):'等待管理员召唤鸡王';
 if(w.poll){const v=Object.values(w.poll.votes);events+=tile(esc(w.poll.question)+'<br>'+[0,1].map(i=>btn('vote',['赞成','反对'][i]+' '+v.filter(n=>n===i).length,i,w.poll.key)).join(''))}
 events+=w.packets.map(x=>tile('🧧 '+esc(x.by)+'　'+(x.claims[id]?'已领 '+x.claims[id]:x.left?btn('claim','抢红包 · 剩 '+x.left,0,x.key):'已抢光'))).join('');
 all('[data-events]').forEach(n=>{if(n.dataset.prev!==events){n.innerHTML=events;n.dataset.prev=events}});
 options('rival',pairs(others));options('friend',pairs(others.filter(u=>u.chicks.length)));
 put('arena',(r.arena||[]).map(s=>tile(esc(s))).join(''));
 put('ranks',Object.values(people).sort((a,b)=>b.wins-a.wins).slice(0,5).map(u=>tile(pet(u)+' '+name(u.id)+' · Lv.'+u.level+' · '+u.wins+' 胜')).join(''));
 put('board',w.land.map((v,i)=>'<div class="'+(p.pos===i?'here':'')+'">'+(p.pos===i?'📍 ':'')+v+'<br>'+(w.owned[i]?name(w.owned[i]):i?'空地':'经过 +6')+'<br>'+Object.values(people).filter(u=>u.pos===i).map(pet).join('')+'</div>').join(''));
 const g=r.race;
 put('race',g&&g.ends>now?tile((g.start>now?'倒计时 '+secs(g.start):'剩余 '+secs(g.ends))+' 秒'+(g.first?' · 冠军 '+name(g.first):''))+'<code>'+esc(g.phrase)+'</code>':'等候新一轮');
 if(g?.start&&$('#typingCode').dataset.round!==String(g.start)){$('#typingCode').dataset.round=g.start;$('#typingCode').value=''}
 $('#typingCode').disabled=!(g&&g.start<=now&&g.ends>now&&g.progress[id]!=null&&g.progress[id]<100);
 put('progress',g?Object.entries(g.progress).map(([k,v])=>tile(name(k)+' <progress value="'+v+'" max="100"></progress> '+v+'%')).join(''):'');
 const s=r.spy;
 options('suspect',pairs(others.filter(u=>s?.ids.includes(u.id))));
 put('spy',s?tile(esc(s.result|| (secs(s.ends)?w.hand?'你的词：'+w.hand:'已加入 '+s.ids.length+' 人':'本轮已超时')))+s.ids.map(k=>tile(name(k)+'　'+esc(s.clues[k]||'…')+(s.votes[k]?' ✓':''))).join(''):'');
 const a=r.paint;
 put('hint',a?tile(esc(a.result||(!secs(a.ends)?'本轮结束':(w.hint?'请画：'+w.hint:name(a.painter)+' 正在画')+' · '+secs(a.ends)+' 秒'))):'等待画手');
 if(!stroke&&painting!==JSON.stringify(a?.lines||[])){painting=JSON.stringify(a?.lines||[]);ctx.clearRect(0,0,500,300);(a?.lines||[]).forEach(line)}
 const icons={'小黄鸡':'🐥','金鸡':'🏆','机械鸡':'🤖','暴走鸡':'🔥','程序员鸡':'💻'};
 const hour=(new Date().getUTCHours()+8)%24;
 put('nest',tile((p.owned.includes(4)?'☁️ ':'')+(hour<7||hour>=22?'💤 归巢休息':({雨:'☔ 打伞巡逻',雪:'⛄ 围炉取暖',炎热:'🌀 吹风扇',樱花:'🌸 赏花',晴:'🌞 晒太阳'})[w.weather])+' · 召集 '+w.riot.length+'/3')+p.chicks.map(c=>icons[c]+c).join(' ')+(p.stolen?' · 借来的'+p.borrow:''));
 const ep=episodes[w.story];put('story',tile(w.day+' · '+ep[0])+'<p>'+ep[1]+'</p>'+[0,1].map(i=>btn('story',ep[i+2]+' '+Object.values(w.votes).filter(v=>v===i).length+(w.votes[id]===i?' ✓':''),i)).join('')+'<p>明日按票数进入下一集，平票走第一条路线。</p>');
 put('goods',w.goods.map((g,i)=>'<div>'+g+'<br>'+(p.owned.includes(i)?'已装备':i===6&&!(w.merchant>now)?'等待商人':btn('buy',(i+1)*10+' 币',i))+'</div>').join(''));
 if(w.riotAt>now-8000&&riot!==w.riotAt){riot=w.riotAt;rain('🐔',32)}
 if(w.fx>now-6000&&fx!==w.fx){fx=w.fx;rain('🎊',26)}
 if(now-lastWeather>6500){lastWeather=now;const ic={雨:'💧',雪:'❄',樱花:'🌸'}[w.weather];if(ic)rain(ic,6)}
}

let pending=0;
async function sync(op,args={}){
 if(!op&&(pending||document.hidden))return;
 const version=++revision;pending++;
 try{
 const url=admin?'/api/admin/chat?mode=member':'/api/chat';
 const resp=await fetch(url+(op?'':(admin?'&':'?')+'action=world'),{cache:'no-store',...(op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'world',op,...args})}:{})});
 const data=await resp.json();if(!resp.ok)throw Error(data.error||'请求失败');
 if(version===revision){w=data;render()}
 if(op&&!['stroke','type'].includes(op))toast(data.msg);
 if(op==='fight'&&data.msg.includes('红温'))rain('🔥',16);if(op==='egg'&&/金鸡|机械鸡|程序员鸡|暴走鸡/.test(data.msg)){rain('🏆',24);toast('这把高端局！'+data.msg)}
 }catch(e){toast(e.message)}
 finally{pending--}
}
const canvas=$('canvas'),ctx=canvas.getContext('2d');
function line(a){ctx.beginPath();ctx.strokeStyle='#144939';ctx.lineWidth=4;ctx.lineCap='round';for(let n=0;n<a.length;n+=2)ctx.lineTo(a[n],a[n+1]);ctx.stroke()}
function point(e){const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(500,500*(e.clientX-r.left)/r.width))),Math.round(Math.max(0,Math.min(300,300*(e.clientY-r.top)/r.height)))]}
canvas.onpointerdown=e=>{if(!w?.hint||!secs(w.rooms.paint.ends))return;canvas.setPointerCapture(e.pointerId);stroke=point(e)};
canvas.onpointermove=e=>{if(stroke&&stroke.length<240){stroke.push(...point(e));line(stroke.slice(-4))}};
canvas.onpointerup=canvas.onpointercancel=()=>{if(stroke){const points=stroke;stroke=null;painting='';sync('stroke',{points})}};
$('#typingCode').onpaste=e=>e.preventDefault();
let typing;
$('#typingCode').oninput=e=>{const text=e.target.value;clearTimeout(typing);typing=setTimeout(()=>sync('type',{text}),170)};
$('#buttons').innerHTML=[['boss','召唤鸡王'],['merchant','神秘商人'],['drop','全服空投'],['boost','双倍经验'],...['晴','雨','雪','樱花','炎热'].map(v=>['weather',v])].map(([k,v])=>'<button data-event="'+k+'">'+v+'</button>').join('');
document.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.page){location.hash=b.dataset.page;return}
 if(!w)return;
 if(b.dataset.event)return sync('event',{kind:b.dataset.event,text:b.dataset.event==='weather'?b.textContent:val('announcement')});
 const op=b.dataset.op;
 if(!op)return;
 const params={join:{name:val('nickname'),pet:val('pet'),text:val('suffix')},gift:{amount:+val('amount'),count:+val('count')},clue:{text:val('clue')},guess:{text:val('guess')},fight:{target:val('rival')},steal:{target:val('friend')},spyVote:{target:val('suspect')}};
 sync(op,params[op]||{i:+b.dataset.i,key:op==='vote'?+b.dataset.key:b.dataset.key})
};
fetch('/api/admin/session',{cache:'no-store'}).then(x=>x.json()).then(x=>{admin=x.authenticated;$('#ops').hidden=!admin;$('#login').hidden=admin}).catch(()=>{}).finally(()=>{sync();setInterval(()=>sync(),1800)});
})();
