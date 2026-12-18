import {randomInt as roll} from 'node:crypto';
import {mascots} from './arcade-database.js';

const pick=a=>a[roll(a.length)];
const pets=mascots.map(({id,baseName,emoji})=>({id,name:baseName,icon:emoji}));
const goods=['薄荷气泡','流光头像框','摸鱼专家','星光皮肤','云朵鸡窝','彩带特效','限定金冠'];
const land=['起点','靠窗座位','粉笔盒','黑板','小卖部','机房','讲台','后门'];
const pairs=[['粉笔','白板笔'],['键盘','打字机'],['机房','网吧'],['班长','组长'],['可乐','雪碧'],['奶茶','咖啡'],['早读','自习'],['鸡蛋','鸭蛋']];
const sentences=['while (chicken) { chicken.run(); }','console.log("hello class 25");','const score = Math.max(25, 100);','if (egg.ready) return "gg";'];
const epics=['金鸡','机械鸡','暴走鸡','程序员鸡'];
const cache=new WeakMap();
const storeKey='world_25_v1';
const day=t=>new Date(t+28800000).toISOString().slice(0,10);
const valid=(x,max)=>Number.isInteger(x)&&x>=0&&x<max;
const text=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const initial=()=>({people:{},rooms:{},log:[],bag:[],reactions:{},weather:'晴'});
function requireIt(ok,msg='操作已过期，请刷新'){if(!ok)throw new Error(msg)}
function fresh(id){return {id,name:'同学'+id.slice(-4),coins:60,xp:0,pet:'panda',owned:[],chicks:[],suffix:'的键盘',pos:0}}
function nextDay(w,d){
 if(w.day===d)return;
 Object.assign(w,{day:d,land:{},rooms:{},riot:[],log:[],hatches:[],round:0});
 for(const p of Object.values(w.people))Object.assign(p,{pos:0,checked:false,egg:false,stolen:false,games:0,tasks:false,wins:0});
}
function users(w){return Object.fromEntries(Object.entries(w.people).map(([id,p])=>[id,{id,name:p.name,level:1+Math.floor(p.xp/40),pet:p.pet,owned:p.owned,suffix:p.suffix,pos:p.pos,chicks:p.chicks.slice(-1),wins:p.wins}]))}
function state(w,id,t,full){
 const {secret,...rooms}=w.rooms;
 const spy=rooms.spy;
 const hand=spy?.active&&spy.ids.includes(id)?secret.words[+(secret.who===id)]:'';
 const paint=rooms.paint;
 const hint=paint?.painter===id?secret?.draw:'';if(paint&&t>=paint.ends&&!paint.result)rooms.paint={...paint,result:'时间到 · 答案是 '+secret?.draw};
 const common={serverTime:Date.now(),me:w.people[id]||fresh(id),people:users(w),weather:w.weather,boost:w.boost,broadcast:w.broadcast,riotAt:w.riotAt,hatches:w.hatches||[],packets:w.bag.filter(x=>x.until>t),poll:w.poll,merchant:w.merchant,fx:w.fx};
 if(!full)return {...common,reactions:w.reactions};
 return {...common,rooms,hand,hint,pets,goods,land,owned:w.land,log:w.log,day:w.day,riot:w.riot,boss:w.boss,locks:w.locks,quiz:w.quiz,hunt:w.hunt,practice:w.practice||{}};
}
const playgrounds=new WeakMap();
function field(db,w,id,b,get,send,t){
 const type=b.mode;
 if(!['tug','chase'].includes(type))return send(400,{error:'请选择比赛'});
 let all=playgrounds.get(db);
 if(!all){all={};playgrounds.set(db,all)}
 if(w.locks?.all||w.locks?.[type]){delete all[type];return send(403,{error:'管理员已暂停这场活动'})}
 const tug=type==='tug',reset=()=>all[type]={key:t,players:[],start:0,end:0,result:''};
 let g=all[type]||reset(),a=g.players;
 if(!g.start)a=g.players=a.filter(p=>t-p.seen<20000);
 let me=a.find(p=>p.id===id);
 if(me)me.seen=t;
 if(g.start&&!g.result&&t>=g.start){
  if(!tug){
   const hunter=a[0];
   while(g.at+50<=Math.min(t,g.end)){
    g.at+=50;
    for(const p of a){
     if(p.out)continue;
     const dx=p.tx-p.x,dy=p.ty-p.y,d=Math.hypot(dx,dy),f=Math.min(1,(p===hunter?10:7.5)/(d||1));
     p.x+=dx*f;p.y+=dy*f;
     if(p!==hunter&&Math.hypot(p.x-hunter.x,p.y-hunter.y)<38)p.out=true
    }
   }
   if(a.slice(1).every(p=>p.out))g.result='抓手获胜 · 全部抓到！';
   else if(t>=g.end)g.result='小鸡获胜 · '+a.slice(1).filter(p=>!p.out).length+' 只逃脱'
  }else if(t>=g.end)g.result=g.diff===0?'平局':g.diff>0?'红队获胜':'蓝队获胜'
 }
 if(!get){
  if(!w.people[id]?.card)return send(400,{error:'请先填写名片'});
  if(b.cmd==='join'){
   if(g.result){g=reset();a=g.players;me=null}
   if(g.start||a.length>=24)return send(400,{error:'已开赛或已满，请旁观'});
   if(!me)a.push({id,name:w.people[id].name,seen:t,score:0})
  }else if(!me||g.result)return send(400,{error:'请先报名新一局'});
  else if(!g.start&&b.cmd==='leave')a.splice(a.indexOf(me),1);
  else if(!g.start&&b.cmd==='start'&&a.length>=2){
   g.start=g.at=t+3500;g.end=g.start+(tug?20000:35000);g.diff=0;
   if(!tug){const j=roll(a.length);[a[0],a[j]]=[a[j],a[0]]}
   a.forEach((p,i)=>{
    const angle=2*Math.PI*i/(a.length-1);
    p.x=p.tx=400+(i?310*Math.cos(angle):0);p.y=p.ty=210+(i?155*Math.sin(angle):0);
    p.last=g.start-700
   })
  }else if(b.cmd==='move'&&g.start&&t>=g.start&&b.key===g.key&&!me.out){
   if(t-me.last<450)return send(429,{error:'稍等一下'});
   if(tug){
    me.score+=Math.min(9,Math.floor((t-me.last)/70),Number.isInteger(b.n)?Math.max(b.n,0):0);
    const avg=k=>a.filter((_,i)=>i%2===k).reduce((s,p)=>s+p.score,0)/(k?Math.floor(a.length/2):Math.ceil(a.length/2));
    g.diff=Math.round((avg(0)-avg(1))*100)/100;
    if(Math.abs(g.diff)>=30)g.result=g.diff>0?'红队获胜':'蓝队获胜'
   }else if(Number.isFinite(b.x)&&Number.isFinite(b.y)){
    me.tx=Math.max(25,Math.min(775,b.x));me.ty=Math.max(32,Math.min(388,b.y))
   }
   me.last=t
  }else return send(400,{error:'请等待至少两人报名或检查比赛状态'})
 }
 return send(200,{...g,now:t})
}

export async function world(db,owner,id,b,admin,get,send){
 const op=b.op;
 const t=Date.now(),d=day(t);if(!get&&typeof op!=='string')return send(400,{error:'无效操作'});
 const hatched=op==='egg'&&(await db.henFlock(d,owner)).hatched;
 for(let attempt=0;attempt<8;attempt++){
  const hit=cache.get(db);
  const raw=get&&hit&&hit.expires>t?hit.raw:await db.setting(storeKey,null),w=raw?JSON.parse(raw):initial();
  if(get&&(!hit||hit.expires<=t))cache.set(db,{raw,expires:t+900});
  nextDay(w,d);if(op==='field')return field(db,w,id,b,get,send,t);
  if(get)return send(200,state(w,id,t,b.view!=='chat'));
  const p=w.people[id]||(w.people[id]=fresh(id));
  const r=w.rooms,secret=r.secret||(r.secret={}),other=Object.prototype.hasOwnProperty.call(w.people,b.target)?w.people[b.target]:null;
  let msg='已完成';
  const log=s=>{w.log.unshift(s);w.log.length=Math.min(18,w.log.length);msg=s};
  const earn=(person,n)=>{person.coins+=n;person.xp+=n*(w.boost>t?2:1)};
  const pay=n=>{requireIt(p.coins>=n,'学分币不足');p.coins-=n};
  const cool=(ms=1200)=>{requireIt(t>=(p['last_'+op]||0)+ms,'休息一下再来');p['last_'+op]=t};
  const game=()=>{p.games++;if(p.games>=3&&!p.tasks){earn(p,15);p.tasks=true;msg+=' · 三次挑战奖励 +15'}};
  const reward=(x,n)=>{earn(x,n);x.wins++;};
  const packet=(amount,count,by)=>{requireIt(w.bag.filter(x=>x.until>t&&x.left).length<10,'请先领完几个红包');w.bag=[{key:id+t,by,amount,left:count,claims:{},until:t+3600000},...w.bag.filter(x=>x.until>t)].slice(0,15)};
  try{
   const category=Object.entries({chess:'roomNew sit stone leaveTable',spy:'spyStart spyJoin spyVote clue',paint:'paint stroke clear undo guess',race:'race type',hunt:'practiceScore huntScore',board:'move',fight:'fight boss arena',coop:'egg riot steal',quiz:'buzz'}).find(([k,v])=>v.split(' ').includes(op))?.[0];
   if(w.locks?.all&&!['join','vote','react','event'].includes(op))requireIt(false,'课堂模式已开启');if(category)requireIt(!w.locks?.all&&!w.locks?.[category],'该活动已暂停');
   switch(op){
        case 'roomNew':{
     const tables=r.tables||={};
     for(const [k,g] of Object.entries(tables))if(t-g.time>1800000||g.black===id)delete tables[k];
     requireIt(Object.keys(tables).length<20,'棋桌已满');
     let k;do{k=String(roll(9000)+1000)}while(tables[k]);
     tables[k]={black:id,time:t,moves:[]};msg='房号 '+k;break}
    case 'sit':case 'stone':case 'leaveTable':{
     const g=r.tables?.[b.table];requireIt(g?.moves&&t-g.time<1800000,'房间已结束');
     if(op==='leaveTable'){requireIt([g.black,g.white].includes(id));delete r.tables[b.table];break}
     if(op==='sit'){requireIt(!g.white&&g.black!==id,'座位已满');g.white=id;g.time=t;break}
     const i=b.i,side=g.moves.length%2;
     requireIt(g.white&&!g.win&&id===(side?g.white:g.black)&&valid(i,225)&&!g.moves.includes(i),'还未轮到你或该位置已有棋子');
     g.moves.push(i);g.time=t;
     const has=(x,y)=>x>=0&&x<15&&y>=0&&y<15&&g.moves.indexOf(y*15+x)%2===side;
     for(const [x,y] of [[1,0],[0,1],[1,1],[1,-1]]){
      let n=1;for(const dir of [-1,1])for(let j=dir;has(i%15+x*j,Math.floor(i/15)+y*j);j+=dir)n++;
      if(n>=5){g.win=id;log(p.name+' 五子连珠！');game();break}
     }break}
    case 'buzz':{
     const g=w.quiz;requireIt(g&&g.key===b.key&&g.until>t&&!g.win,'抢答已结束');
     cool(650);requireIt(text(b.text,50).toLowerCase()===secret.answer,'再想一想');
     g.win=id;reward(p,10);log(p.name+' 抢答成功！');break}
    case 'undo':{
     const g=r.paint;requireIt(g?.painter===id&&g.ends===b.key&&t<g.ends&&!g.result);
     const last=g.lines.pop();while(last?.pen&&g.lines.length&&g.lines[g.lines.length-1].pen===last.pen)g.lines.pop();break}
    case 'join':{

     const name=text(b.name,16);requireIt(name&&pets.some(x=>x.id===b.pet),'填写昵称并选择吉祥物');
     p.card=true;p.name=name;p.pet=b.pet;p.suffix=text(b.text,15)||'的键盘';msg='资料已保存';break}
    case 'sign':requireIt(!p.checked,'今天已经签到');p.checked=true;earn(p,20);msg='签到成功 +20';break;
    case 'buy':{
     const i=b.i;requireIt(valid(i,7)&&!p.owned.includes(i)&&(i!==6||w.merchant>t),'商品不可购买');
     pay((i+1)*10);p.owned.push(i);msg='已装备'+goods[i];break}
    case 'egg':{
     requireIt(!p.egg,'今天已开过盲盒');
     if(!hatched)requireIt(await db.hatchHenChick(d,owner)|| (await db.henFlock(d,owner)).hatched,'孵化失败');
     p.egg=true;const chick=roll(100)<24?pick(epics):'小黄鸡';w.hatches=[...(w.hatches||[]),chick].slice(-60);
     p.chicks=[...p.chicks,chick].slice(-20);
     const bonus=roll(4);if(bonus===1||bonus===2)earn(p,10);
     const gift=goods.findIndex((g,i)=>i<6&&!p.owned.includes(i));
     if(bonus===3&&gift>=0)p.owned.push(gift);
     log(p.name+' 孵出了'+chick+' · '+(!bonus?'滚木':bonus===3?(gift<0?'全套装扮已集齐':goods[gift]):'学分币 +10'));break}
    case 'steal':requireIt(other&&other!==p&&other.chicks.length&&!p.stolen,'每天只能借一只鸡');p.stolen=true;p.borrow=pick(other.chicks);log(p.name+' 从 '+other.name+' 的鸡窝借来一只'+p.borrow+'，明天归还');break;
    case 'riot':requireIt(!w.riot.includes(id),'已加入');w.riot.push(id);if(w.riot.length>=3){w.riotAt=t;w.riot=[];log('鸡群暴动！三名同学打开了鸡窝大门')}else msg='已召集 '+w.riot.length+'/3';break;

    case 'gift':requireIt(valid(b.amount,201)&&valid(b.count,21)&&b.count>0&&b.amount>=b.count,'红包限 1–200 币，最多 20 份');pay(b.amount);packet(b.amount,b.count,p.name);msg='已发到全班，1 小时内可领';break;
    case 'claim':{
     const x=w.bag.find(v=>v.key===b.key);requireIt(x&&x.until>t&&x.left&&!x.claims[id],'已经领过或抢光啦');
     const n=x.left===1?x.amount:1+roll(Math.min(x.amount-x.left+1,Math.ceil(x.amount*2/x.left)));
     x.left--;x.amount-=n;x.claims[id]=n;p.coins+=n;msg='抢到了 '+n+' 学分币';break}
    case 'react':{
     requireIt(/^[a-f0-9-]{36}$/.test(b.key)&&valid(b.i,4));
     const history=JSON.parse(await db.setting('study_chat_v1','[]'));
     requireIt(history.some(m=>m.id===b.key&&!m.system),'仅支持主群消息');
     const group=w.reactions[b.key]||(w.reactions[b.key]={});
     if(group[id]===b.i)delete group[id];else group[id]=b.i;
     w.reactions=Object.fromEntries(Object.entries(w.reactions).slice(-80));msg='已更新回应';break}
    case 'vote':requireIt(w.poll&&b.key===w.poll.key&&valid(b.i,2));w.poll.votes[id]=b.i;msg='已投票';break;
    case 'effect':requireIt(p.owned.includes(5),'先在商店购买彩带');cool(30000);w.fx=t;msg='彩带发射！';break;
    case 'boss':{
     requireIt(w.boss?.hp>0,'等待管理员召唤');cool(1200);
     w.boss.hp=Math.max(0,w.boss.hp-5-roll(12)-Math.min(10,Math.floor(p.xp/40)));
     w.boss.ids[id]=true;msg='命中！剩余 '+w.boss.hp+' HP';
     if(!w.boss.hp){for(const who of Object.keys(w.boss.ids))reward(w.people[who],30);log('全班击败了巨型鸡王，参战同学各得 30 币')}game();break}
    case 'practiceScore':{
     requireIt(p.card,'请先提交名片');
     requireIt(Number.isInteger(b.n)&&b.n>=0&&b.n<=300,'成绩无效');
     requireIt(!p.practiceAt||t-p.practiceAt>=14000,'请完整练习一轮');
     p.practiceAt=t;w.practice||={};w.practice[id]=Math.max(w.practice[id]||0,b.n);
     msg='已上榜 · 个人最佳 '+w.practice[id]+' 分';break}
    case 'huntScore':{
     const h=w.hunt;
     requireIt(h&&h.key===b.key&&t<h.until,'比赛已结束，本成绩仅计入练习');
     requireIt(t-h.key>=14000&&Number.isInteger(b.n)&&b.n>=0&&b.n<=300,'成绩无效');
     h.scores[id]=Math.max(h.scores[id]||0,b.n);
     msg='已上榜 · 本轮最佳 '+h.scores[id]+' 分';break}
    case 'event':{
     requireIt(admin,'仅管理员可用');
     switch(b.kind){
            case 'quiz':{
       const q=text(b.question,80),a=text(b.answer,50);requireIt(q&&a,'请填写题目和答案');
       w.quiz={key:t,q,until:t+60000};secret.answer=a.toLowerCase();break}
      case 'lockGame':requireIt(['all','tug','chase','chess','paint','spy','race','fight','hunt','board','coop','quiz'].includes(b.game));if(b.enabled){if(b.game==='all')playgrounds.delete(db);else if(playgrounds.has(db))delete playgrounds.get(db)[b.game]}(w.locks||={})[b.game]=!!b.enabled;break;
      case 'resetRanks':w.practice={};delete w.hunt;for(const u of Object.values(w.people))u.wins=0;break;
      case 'resetRooms':w.rooms={};w.land={};delete w.quiz;delete w.boss;for(const u of Object.values(w.people))u.pos=0;break;
      case 'hunt':
requireIt(!(w.hunt?.until>t),'抓鸡赛进行中');w.hunt={key:t,until:t+60000,scores:{}};break;
      case 'endHunt':if(w.hunt)w.hunt.until=t;break;
      case 'endBoss':w.boss=null;break;
      case 'endPoll':w.poll=null;break;
      case 'endBoost':w.boost=0;break;
      case 'endMerchant':w.merchant=0;break;
      case 'clearBroadcast':w.broadcast=null;break;
      case 'boss':requireIt(!w.boss?.hp,'鸡王还在场上');w.boss={hp:300,ids:{}};break;
      case 'merchant':w.merchant=t+900000;break;
      case 'boost':w.boost=t+900000;break;
      case 'drop':packet(150,15,'全服空投');break;
      case 'weather':requireIt(['晴','雨','雪','樱花','炎热'].includes(b.text));w.weather=b.text;break;
      case 'broadcast':requireIt(text(b.text,100));w.broadcast={text:text(b.text,100),until:t+600000};break;
      case 'poll':requireIt(text(b.text,70));w.poll={key:t,question:text(b.text,70),votes:{}};break;
      default:requireIt(false);
     }
     msg='全班活动已更新';break}
    case 'arena':{
     cool(2500);
     const ids=Object.keys(w.people);requireIt(ids.length>=2,'至少需要两人进入小世界');
     const highlights=[];
     while(ids.length>1){
      const [loser]=ids.splice(roll(ids.length),1);
      if(ids.length<=6)highlights.push(w.people[loser].name+pick([' 被粉笔打中',' 掉进回收站',' 被鸡群带走',' 忘记保存存档',' 滑进了操场']));
     }
     const winner=w.people[ids[0]];r.arena=highlights.concat(winner.name+' 笑到最后！');
     reward(winner,6);log('大逃杀冠军 · '+winner.name);game();break}
    case 'fight':{
     requireIt(other&&other!==p,'请选择对手');cool(3000);
     const won=roll(100)<50+Math.max(-20,Math.min(20,Math.floor((p.xp-other.xp)/40)));
     const winner=won?p:other;reward(winner,4);
     log(p.name+' 挑战 '+other.name+'，'+winner.name+' 获胜！'+(won?'这把高端局':'红温了'));game();break}
    case 'move':{
     cool(3500);const steps=1+roll(6);
     if(p.pos+steps>=8)earn(p,6);p.pos=(p.pos+steps)%8;
     const landlord=w.people[w.land[p.pos]];
     msg='掷出 '+steps+' · '+land[p.pos];
     if(landlord&&landlord!==p){const rent=Math.min(3,p.coins);pay(rent);landlord.coins+=rent;msg+=' · 租金 '+rent}
     game();break}
    case 'land':requireIt(p.pos&&!w.land[p.pos],'这里不能购买');pay(12);w.land[p.pos]=id;log(p.name+' 买下了'+land[p.pos]);break;
    case 'spyJoin':
     if(!r.spy||r.spy.result||t>r.spy.ends)r.spy={ids:[],votes:{},clues:{},ends:t+600000};
     requireIt(!r.spy.active&&r.spy.ids.length<12&&!r.spy.ids.includes(id),'已加入或游戏已开始');
     r.spy.ids.push(id);break;
    case 'spyStart':{
     const s=r.spy;requireIt(s&&!s.active&&s.ids.includes(id)&&s.ids.length>=3,'至少 3 人加入才能开始');
     s.active=true;s.ends=t+600000;s.speak=t+90000;secret.words=pick(pairs);secret.who=pick(s.ids);break}
    case 'clue':{
     const s=r.spy;requireIt(s?.active&&s.ids.includes(id)&&text(b.text,50),'请输入线索');requireIt(t<=s.speak,'发言时间已到');s.clues[id]=text(b.text,50);break}
    case 'spyVote':{
     const s=r.spy;requireIt(s?.active&&s.ids.includes(id)&&s.ids.includes(b.target)&&b.target!==id,'请选择其他玩家');
     requireIt(t<s.ends,'本局已结束');s.votes[id]=b.target;
     if(Object.keys(s.votes).length===s.ids.length){
      const count=x=>Object.values(s.votes).filter(y=>y===x).length;
      const caught=s.ids.every(x=>x===secret.who||count(x)<count(secret.who));
      s.active=false;s.result=(caught?'平民获胜':'卧底逃脱')+' · 卧底是 '+w.people[secret.who].name+' · '+secret.words.join(' / ');
      for(const x of s.ids)if((x!==secret.who)===caught)reward(w.people[x],10);
      log(s.result);game()
     }break}
    case 'paint':requireIt(!b.text||typeof b.text==='string'&&b.text.trim().length<=20,'题目限 20 字');requireIt(!r.paint||r.paint.ends<t||r.paint.result,'本轮还未结束');r.paint={painter:id,ends:t+90000,lines:[]};secret.draw=text(b.text,20)||pick(['台式电脑','恐龙','书包','雨伞','向日葵','大熊猫','小鸡','篮球','企鹅','猫头鹰','西瓜']);break;
    case 'stroke':{
     const g=r.paint;requireIt(g?.painter===id&&!g.result&&t<g.ends&&(!b.key||b.key===g.ends),'本轮绘画已结束');
     requireIt(Array.isArray(b.points)&&b.points.length<=240&&b.points.length%2===0&&b.points.every(v=>valid(v,501))&&g.lines.length<600,'画板已满，请清空后继续');
     g.lines.push({points:b.points,color:/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#144939',size:[2,4,8,14,24].includes(b.size)?b.size:4,pen:text(b.pen,40)});break}
    case 'clear':requireIt(r.paint?.painter===id&&(!b.key||b.key===r.paint.ends)&&!r.paint.result&&t<r.paint.ends,'本轮绘画已结束');r.paint.lines=[];break;
    case 'guess':{
     const g=r.paint;requireIt(g&&!g.result&&t<g.ends&&(!b.key||b.key===g.ends),'本轮已结束，请等待下一题');
     requireIt(g.painter!==id,'画手不能抢答，请让同学猜');
     const normalize=s=>s.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
     requireIt(normalize(text(b.text,60))===normalize(secret.draw),'没猜中，再试试');
     reward(p,10);reward(w.people[g.painter],6);g.result=p.name+' 猜中了 '+secret.draw;log(g.result);game();break}
    case 'race':{
     if(!r.race||r.race.ends<t)r.race={start:t+6000,ends:t+66000,phrase:pick(sentences),progress:{}};
     requireIt(t<r.race.start,'请等下一轮');r.race.progress[id]=0;break}
    case 'type':{
     const g=r.race;requireIt(g&&t>=g.start&&t<g.ends&&typeof g.progress[id]==='number'&&g.progress[id]<100);
     requireIt(typeof b.text==='string'&&g.phrase.startsWith(b.text),'有错字，检查一下');
     g.progress[id]=Math.floor(b.text.length*100/g.phrase.length);
     if(b.text===g.phrase){if(!g.first){g.first=id;log(p.name+' 拿下打字冠军')}reward(p,g.first===id?12:5);game()}break}
    default:requireIt(false,'未识别的操作')
   }
  }catch(e){return send(400,{error:e.message})}
  if(await db.compareSetting(storeKey,raw,JSON.stringify(w))){cache.delete(db);return send(200,{...state(w,id,t,b.view!=='chat'),msg})}
 }
 return send(409,{error:'同学们同时操作，请重试'})
}
