(()=>{
const chat=location.pathname.endsWith('chat.html');
let last='',previous=0,state=null,first=true;
const style=document.createElement('style');
style.textContent='.wandering-hen[data-weather]::after{content:attr(data-weather);position:absolute;left:30%;top:-23px;font-size:26px}.wfx{pointer-events:none;position:fixed;z-index:99999;top:-60px;animation:wfall 3s linear forwards;font-size:26px}@keyframes wfall{to{transform:translate(35px,115vh) rotate(310deg)}}#worldCast{display:block;position:fixed;z-index:101;bottom:12px;left:50%;transform:translateX(-50%);max-width:90vw;width:max-content;border-radius:14px;background:#12463b;color:#fff3b8;padding:9px 16px;pointer-events:none}#worldCast:empty{display:none}#play25{background:#ffda83;color:#19392f}.wcrown{box-shadow:0 0 0 3px #f0af32!important}.wring{animation:wring 1.6s infinite alternate}@keyframes wring{to{box-shadow:0 0 0 4px #74cdbc}}';
document.head.append(style);
const cast=document.createElement('div');cast.id='worldCast';document.body.append(cast);
let hide;
function flash(text,icon,count=16){
 if(text){cast.textContent=text;clearTimeout(hide);hide=setTimeout(()=>cast.textContent='',3600)}
 if(!icon||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(let i=0;i<count;i++){const n=document.createElement('span');n.className='wfx';n.textContent=icon;n.style.left=Math.random()*93+'vw';n.style.animationDelay=Math.random()+'s';document.body.append(n);setTimeout(()=>n.remove(),4300)}
}
let seen=new Set();
function accept(s){
 state=s;
 if(chat&&document.getElementById('pollBar18')){
  const bar=document.getElementById('pollBar18');bar.hidden=!s.poll;
  if(s.poll){bar.textContent=s.poll.question+'　';for(const [i,label] of ['赞成','反对'].entries()){
   const b=document.createElement('button');b.textContent=label+' '+Object.values(s.poll.votes).filter(v=>v===i).length;
   b.onclick=()=>sync('vote',{key:s.poll.key,i});bar.append(b)
  }}
 }
 if(chat){
  const btn=$('#play25');btn.textContent='🎮 '+s.me.coins+' 币'+(s.packets.some(x=>x.left&&!x.claims[s.me.id])?' 🧧':'');
  const cur=JSON.stringify([s.people,s.reactions]);
  if(cur!==last&&messages.length){last=cur;draw(false)}
 }
 const now=Date.now();
 function once(key,fn){if(!seen.has(key)){seen.add(key);fn()}}
 if(s.broadcast?.until>now)once(s.broadcast.until,()=>flash('📢 '+s.broadcast.text));
 if(s.riotAt>now-10000)once(s.riotAt,()=>flash('鸡窝开门啦！','🐔',30));
 if(s.fx>now-10000)once(s.fx,()=>flash('这把高端局','🎊',28));
 if(s.packets[0]&&!first)once(s.packets[0].key,()=>flash('🧧 '+s.packets[0].by+' 发了全班红包'));
 if(s.packets[0])seen.add(s.packets[0].key);
 first=false;
 if(!chat){
   const colors={'机械鸡':'grayscale(1)','金鸡':'saturate(3) drop-shadow(0 0 5px gold)','暴走鸡':'hue-rotate(-38deg) saturate(3)','程序员鸡':'hue-rotate(155deg)'};
   document.querySelectorAll('.hen-chick').forEach((n,i)=>{const breed=s.hatches[i]||'小黄鸡';n.style.filter=colors[breed]||'';n.title=breed});
   const hen=document.querySelector('.wandering-hen');
   if(hen)hen.setAttribute('data-weather',({雨:'☔',雪:'❄',炎热:'🌀',樱花:'🌸'})[s.weather]||'');
   const ic={雨:'💧',雪:'❄',樱花:'🌸'}[s.weather];if(ic)flash('',ic,7)}
}
async function sync(op,extra={}){
 const path=chat&&admin?'/api/admin/chat?mode=member':'/api/chat';
 const r=await fetch(path+(op?'':'?action=world&view=chat').replace('?',path.includes('?')?'&':'?'),{cache:'no-store',...(op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'world',view:'chat',op,...extra})}:{})});
 const s=await r.json();if(!r.ok)throw Error(s.error||'请求失败');accept(s);if(op)flash(s.msg);
}
function update(){if(!document.hidden)sync().catch(()=>{})}
if(chat){
 const emojis=['👍','😂','❤️','😭'];
 window.classPlay={
  command(text){
   const pick=a=>a[Math.floor(Math.random()*a.length)];
   if(text==='/掷骰子')return text;
   if(text==='/抽签')return '🎋 今日签 · '+pick(['编译一次过','今天宜摸鱼','下课铃提前响','Bug 自己离开了']);
   if(text==='/发疯')return pick(['我勒个豆，键盘离家出走了！','红温了！谁把我的分号偷了？','包的，老弟！今天我替电脑上课。']);
   return text;
  },
  person(user){action('拍一拍',()=>api('chat',{room,name:nick.value,text:'拍了拍 '+user.name+(state?.people[user.id]?.suffix||'的肩膀'),mention:user.id}).then(()=>refresh(true)))},
  menu(m){if(room==='main')emojis.forEach((em,i)=>action(em,()=>sync('react',{i,key:m.id})))},
  decorate(m,avatar,bubble,meta){
   const u=state?.people[m.author],owned=u?.owned||[];
   if(u)meta.textContent='Lv.'+u.level+(owned.includes(2)?' 摸鱼专家':'')+' · '+meta.textContent;
   if(owned.includes(0)){bubble.style.background='#cef4de';bubble.style.color='#143928'}
   if(owned.includes(1))avatar.classList.add('wring');
   if(owned.includes(6))avatar.classList.add('wcrown');
   const votes=Object.values(state?.reactions?.[m.id]||{});
   if(votes.length)bubble.append(make('small','　'+emojis.map((e,i)=>votes.includes(i)?e+votes.filter(v=>v===i).length:'').join(' ')));
   if(!seen.has(m.id)&&Date.now()-m.time<6000){
    seen.add(m.id);
    if(/我勒个豆|红温|包的，老弟|高端局/.test(m.text))flash('🐔 '+pickLine(),m.text.includes('红温')?'🔥':'✨')
   }
  }
 };
 $('#play25').onclick=async()=>{
  try{
   await sync();openMenu('课间小世界 · '+state.me.coins+' 学分币');
   action('谁是卧底 / 你画我猜',()=>location.href='/world.html#party');
   action('打字竞速 / 拳王 / 大富翁',()=>location.href='/world.html#games');
   action('进入游戏大厅',()=>location.href='/world.html');
   action('换名片 / 商店',()=>location.href='/world.html#hall');
   action('发全班红包',()=>location.href='/world.html#events');
   for(const x of state.packets)if(x.left&&!x.claims[state.me.id])action('🧧 '+x.by+' · 剩 '+x.left+' 份',()=>sync('claim',{key:x.key}));
   if(state.poll){menu.append(make('p',state.poll.question));['赞成','反对'].forEach((label,i)=>action(label,()=>sync('vote',{key:state.poll.key,i})))}
   if(admin)action('主持活动 / 发起投票',()=>location.href='/world.html#events');
   action('🎲 掷骰子',()=>{if(busy||recording||media||documentFile||box.value.trim()){say('请先发送输入框中的内容');return}box.value='/掷骰子';$('form').requestSubmit()});
   for(const cmd of ['/抽签','/发疯'])action(cmd,()=>{box.value=cmd;box.focus()});
  }catch(e){say(e.message)}
 };
}else{
 document.addEventListener('click',e=>{
  if(!e.target.closest('.hen-egg'))return;
  const at=Date.now();
  const timer=setInterval(()=>{
   if(Date.now()-at>15000){clearInterval(timer);return}
   if(!document.querySelector('.hen-egg')){
    clearInterval(timer);fetch('/api/arcade/chicks').then(r=>r.json()).then(x=>{if(x.hatched)sync('egg').catch(()=>{})}).catch(()=>{})
   }
  },400)
 });
}
setInterval(()=>{if(!document.hidden&&Math.random()<0.22)flash('🐔 '+pickLine())},90000);
function pickLine(){return ['包的，老弟','我勒个豆','这把高端局'][Math.floor(Math.random()*3)]}
if(location.protocol!=='file:'&&(chat||document.body.dataset.mode==='live')){update();setInterval(update,chat?5000:8500)}
})();
