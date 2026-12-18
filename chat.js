import {world} from './world.js';
import {isIP} from 'node:net';
import {promisify} from 'node:util';
import {scrypt,timingSafeEqual,createHash,randomInt,randomUUID} from 'node:crypto';

const idFor=owner=>createHash('sha256').update('study:'+owner).digest('hex').slice(0,24);
const validId=id=>typeof id==='string' && /^[a-f0-9]{24}$/.test(id);
const clean=value=>typeof value==='string'?value.trim():'';
const main={id:'main',name:'学霸聊天室'};
const derive=promisify(scrypt);
function blocked(value){
  if(typeof value!=='string')return false;
  if(value.length>1024)return true;
  const normalized=clean(value).normalize('NFKC').replace(/[\s\p{Cf}\p{M}\p{P}\p{S}]/gu,'');
  for(let i=0;i+3<=normalized.length;i++){
    if(createHash('sha256').update(normalized.slice(i,i+3)).digest('hex')==='22939699b980dd3773357f3bd785eeab7c13110f7d96404d81437de56e01e9f7')return true;
  }
  return false;
}
const reserved=n=>clean(n).normalize('NFKC').replace(/[\s\p{Cf}\p{M}]/gu,'')==='网管';
function address(req){
 const peer=req.socket.remoteAddress||'';
 if(process.env.RENDER){
  const ips=String(req.headers['x-forwarded-for']||'').split(',').map(v=>v.trim()).filter(v=>isIP(v));
  if(ips.length)return ips[0]+'（代理上报）';
 }
 return peer.replace(/^::ffff:/,'');
}
const services=new WeakMap();

export function createChat(db,readJson){
  if(services.has(db))return services.get(db);
  const clients=new Map(), addresses=new WeakMap(), grants=new Map(), attempts=new Map();
  const allowed=id=>grants.get(id)>Date.now();
  function display(user){
    return {id:user.id,name:reserved(user.name)&&!allowed(user.id)?'同学':user.name};
  }
  const rooms=async()=>[main,...JSON.parse(await db.setting('study_rooms','[]'))];
  const roomKey=id=>id==='main'?'study_chat_v1':'study_room_'+id;
  const muted=async()=>JSON.parse(await db.setting('study_mutes','{}'));
  function event(type,data,audience){
    for(const [res,user] of clients){
      if(audience&&!audience.includes(user.id))continue;
      if(res.writableLength>1048576){res.destroy();continue}
      res.write('event: '+type+'\ndata: '+JSON.stringify(data)+'\n\n');
    }
  }
  function presence(){
    event('presence',[...new Map([...clients.values()].map(u=>[u.id,display(u)])).values()]);
  }
  function visible(m,me){
    const {owner,...rest}=m;
    const author=owner?idFor(owner):m.author;
    return {...rest,author,mine:author===me};
  }
  let queue=Promise.resolve();
  function serialize(fn){
    const task=queue.then(fn);
    queue=task.catch(()=>{});
    return task;
  }
  async function chat(req,res,owner,send){
    const me=idFor(owner);
    const url=new URL(req.url,'http://localhost');
    // admin.js verifies the admin cookie before dispatching this route.
    const authenticated=url.pathname==='/api/admin/chat';
    const admin=authenticated&&url.searchParams.get('mode')!=='member';
    const get=req.method==='GET';
    if(!get&&req.method!=='POST')return send(405,{error:'请求方式错误'});
    const b=get?Object.fromEntries(url.searchParams):await readJson(req,7000000);
    if(!b)return send(400,{error:'缺少参数'});
    const fail=error=>send(400,{error});
    async function download(id,roomId){
      const messages=JSON.parse(await db.setting(roomKey(roomId),'[]'));
      const file=messages.find(m=>m.id===id)?.file;
      if(!file)return send(404,{error:'文件已移除'});
      const data=await db.setting('chatfile:'+id,'');
      if(!data)return send(404,{error:'文件已失效'});
      const encoded=encodeURIComponent(file.name).replace(/'/g,'%27');
      res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encoded,'Cache-Control':'private, no-store'});
      res.end(Buffer.from(data,'base64'));
    }
    if(!authenticated){
      if(get&&b.action==='live'&&blocked(clean(b.name).slice(0,16)))b.name='同学';
      if(!get&&[b.name,clean(b.name).slice(0,16),b.text,b.file?.name].some(blocked))
        return send(403,{error:'昵称或内容含有受限词，请修改后再试'});
    }
    if(!admin&&!get&&b.action==='verifyName'){
      const now=Date.now(),key=process.env.RENDER?me:req.socket.remoteAddress;
      for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
      for(const [k,v] of grants)if(v<=now)grants.delete(k);
      const entry=attempts.get(key)||{count:0,until:now+60000};
      attempts.set(key,entry);
      if(++entry.count>8)return send(429,{error:'尝试过多，请稍候再试'});
      if(typeof b.password!=='string'||b.password.length>128)return fail('请输入密码');
      const encoded=await db.setting('study_keeper_hash',process.env.CHAT_KEEPER_HASH||'');
      if(!/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(encoded))return send(503,{error:'网管昵称尚未配置'});
      const [salt,digest]=encoded.split(':');
      const result=await derive(b.password,salt,32);
      if(!timingSafeEqual(result,Buffer.from(digest,'hex')))return send(403,{error:'昵称密码错误'});
      grants.set(me,now+3600000);
      return send(200,{ok:true});
    }
    if(!admin&&reserved(clean(b.name).slice(0,16))&&!allowed(me)&&!get)return send(403,{error:'请重新输入网管昵称密码'});
    const live=db.live18||={};
    const now18=Date.now();
    for(const k of Object.keys(live))if(now18-live[k].at>90000)delete live[k];
    if(!admin)live[me]={at:now18,game:b.action==='world'&&!get&&b.op!=='event'?now18:live[me]?.game};
    if(b.action==='world'){
      if(!get&&!authenticated&&(await muted())[me]?.until>Date.now())return send(403,{error:'禁言期间暂不能参加互动'});
      if(!get&&JSON.stringify(b).length>6000)return fail('操作过长');
      return world(db,owner,me,b,authenticated,get,send);
    }
    if(admin){
      if(!get&&b.action==='setKeeper'){
        if(typeof b.digest!=='string'||!/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(b.digest))return fail('无效的昵称密码配置');
        await db.saveSetting('study_keeper_hash',b.digest);
        grants.clear();
        presence();
        return send(200,{ok:true});
      }
      if(get&&b.action==='online'){
        const online=Array.from(clients,([socket,user])=>({...display(user),ip:addresses.get(socket)}));
        return send(200,{online:[...new Map(online.map(u=>[u.id+':'+u.ip,u])).values()]});
      }
      if(get&&b.action==='download'&&/^[a-f0-9]{24}\.[a-f0-9]{24}$/.test(b.room||''))return download(b.id,b.room);
      if(get&&b.action==='conversations'){
        const pairs=new Map();
        for(const row of await db.chatInboxes()){
          const ownerId=row.key.slice(12);
          for(const contact of JSON.parse(row.value)){
            const participants=contact.id.split('.');
            if(participants.length!==2||!participants.every(validId)||!participants.includes(ownerId))continue;
            const names=pairs.get(contact.id)||{};
            names[participants.find(id=>id!==ownerId)]=contact.name.replace(/^私聊 · /,'');
            pairs.set(contact.id,names);
          }
        }
        const list=Array.from(pairs,([id,names])=>({id,title:id.split('.').map(user=>names[user]||user.slice(-4)).join(' ↔ ')}));
        return send(200,{list});
      }
      if(get&&b.action==='records'){
        if(!/^[a-f0-9]{24}\.[a-f0-9]{24}$/.test(b.room||''))return fail('请选择私聊会话');
        const records=JSON.parse(await db.setting(roomKey(b.room),'[]'));
        return send(200,{records:records.map(m=>visible(m,me))});
      }
      if(get){
        const {announcements,...active}=await muted();
        return send(200,{muted:active});
      }
      if(b.action==='mute'&&validId(b.target)){
        return serialize(async()=>{
          const list=await muted();
          const now=Date.now();
          const previous=list[b.target];
          if(Boolean(previous?.until>now)===Boolean(b.enable))return send(200,{ok:true});
          const room=previous?.until>now ? previous.room||'main' : b.room||'main';
          if(!(await rooms()).some(group=>group.id===room))return fail('请选择公开群聊');
          const name=b.enable ? clean(b.name).slice(0,16)||'同学' : previous.name;
          const until=now+3600000;
          const endTime=new Date(until).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
          const text=b.enable ? '管理员已将「'+name+'」禁言 1 小时，至 '+endTime+'（北京时间）' : '管理员已解除「'+name+'」的禁言';
          if(b.enable)list[b.target]={name,until,room};
          else delete list[b.target];
          const notice={id:randomUUID(),system:true,name:'群公告',text,time:now,room};
          list.announcements=[...(list.announcements||[]),notice].slice(-200);
          await db.saveSetting('study_mutes',JSON.stringify(list));
          event('moderation',{},[b.target]);
          event('change',{room,name:'群公告'});
          send(200,{ok:true});
        });
      }
      if(b.action!=='delete'&&b.action!=='announce')return fail('请选择管理操作');
    }
    if(get&&b.action==='init'){
      const inbox=JSON.parse(await db.setting('study_inbox_'+me,'[]'));
      return send(200,{me,rooms:[...await rooms(),...inbox]});
    }
    if(get&&b.action==='live'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'});
      addresses.set(res,address(req));
      clients.set(res,display({id:me,name:clean(b.name).slice(0,16)||'同学'}));
      const timer=setInterval(()=>res.write(': alive\n\n'),15000);
      res.on('close',()=>{clearInterval(timer);clients.delete(res);presence()});
      presence();return;
    }
    const room=b.room||'main';
    const members=typeof room==='string'?room.split('.'):[];
    const dm=members.length===2&&members.every(validId)&&members[0]<members[1]&&members.includes(me);
    if(!dm&&!(await rooms()).some(r=>r.id===room))return send(403,{error:'无法进入此会话'});
    if(admin&&dm)return send(403,{error:'仅可管理群消息'});
    const key=roomKey(room);
    if(get&&b.action==='download')return download(b.id,room);
    if(get){
      const messages=JSON.parse(await db.setting(key,'[]'));
      const list=await muted();
      const notices=dm?[]:(list.announcements||[]).filter(item=>item.room===room);
      const history=messages.map(m=>visible(m,me)).concat(notices).sort((a,b)=>a.time-b.time).slice(-200);
      if(!dm&&room==='main'){
       const reads=db.reads18||=new Map();
       if(b.seen==='1'&&history.length)reads.set(me,history[history.length-1].time);
       if(reads.size>200)reads.delete(reads.keys().next().value);
       for(const m of history)if(m.mine)m.readCount=Array.from(reads).filter(([k,time])=>k!==me&&time>=m.time).length;
      }
      const pinned=dm?null:messages.slice().reverse().find(m=>m.system);
      return send(200,{pinned:pinned?{id:pinned.id,text:pinned.text}:null,messages:history,until:list[me]?.until||0});
    }
    const name=clean(b.name),text=clean(b.text);
    const audience=dm?members:undefined;
    return serialize(async()=>{
      if(!admin&&b.action!=='recall'&&(await muted())[me]?.until>Date.now())return send(403,{error:'禁言期间无法发言'});
      if(b.action==='create'){
        const list=await rooms();
        if(!text||text.length>20||list.length>=31||list.some(r=>r.name===text))return fail('群名须为 1–20 字且不能重复，最多新建 30 个群');
        const group={id:randomUUID(),name:text};
        await db.saveSetting('study_rooms',JSON.stringify([...list.slice(1),group]));
        event('group',group);return send(201,group);
      }
      if(b.action==='typing'){
        event('typing',{room,author:me,name:name.slice(0,16)},audience);
        return send(200,{ok:true});
      }
      const raw=await db.setting(key,null);
      const messages=JSON.parse(raw||'[]');
      const previousPin=dm?null:messages.slice().reverse().find(m=>m.system);
      const previousFiles=messages.filter(m=>m.file).map(m=>m.id);
      let message;
      if(admin&&b.action==='announce'){
        if(!text||text.length>500)return fail('公告须为 1–500 字');
        message={id:randomUUID(),system:true,name:'群公告',room,text,time:Date.now()};
        messages.push(message);
        if(messages.length>200)messages.splice(0,messages.length-200);
      }else if(b.action==='recall'||admin){
        const index=messages.findIndex(m=>m.id===b.id);
        if(index<0)return fail('消息已经移除');
        const old=visible(messages[index],me);
        if(!admin&&(!old.mine||Date.now()-old.time>120000))return send(403,{error:'只能撤回两分钟内自己的消息'});
        messages.splice(index,1);
      }else{
        const media=clean(b.media);
        let file;
        if(b.file){
          const filename=clean(b.file.name),data=b.file.data;
          if(media||!filename||filename.length>160||/[\\/:*?"<>|\x00-\x1f\u202e]/.test(filename)||!(/\.(docx?|xlsx?|pptx?|pdf|txt|csv|zip|rar|7z|py|java|cpp|c|js|html|css|json|md|png|jpe?g|webp|gif|mp3|mp4)$/i.test(filename)))return fail('请选择常用文档、压缩包、图片、音视频或代码文件');
          if(typeof data!=='string'||!data.length||data.length%4||/[^A-Za-z0-9+/=]/.test(data))return fail('文件内容无效');
          const bytes=Buffer.from(data,'base64');
          if(!bytes.length||bytes.length>5242880||bytes.toString('base64')!==data)return fail('文件不能为空，最大 5 MB');
          file={name:filename,size:bytes.length};
        }
        if(!name||name.length>16||text.length>500||(!text&&!media&&!file))return fail('请填写昵称和消息，消息最多 500 字');
        if(media&&(media.length>820000||!/^data:(image\/(jpeg|png|webp|gif)|audio\/(webm|ogg|mpeg|wav|mp4|x-wav));base64,[a-z0-9+/]+=*$/i.test(media)))return fail('文件格式不支持或超过 600 KB');
        message={id:randomUUID(),author:me,name,face:typeof b.face==='string'&&b.face.length<=12000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(b.face)?b.face:['🐼','🐥','🐧','🐸','🦊','🐱'].includes(b.face)?b.face:'',...(text==='/猜拳'&&!media&&!file?{hand18:randomInt(1,4),text:''}:text==='/掷骰子'&&!media&&!file?{die:randomInt(1,7),text:''}:{text}),time:Date.now(),media,file,
          reply:messages.find(m=>m.id===b.reply)?.id,mention:validId(b.mention)?b.mention:null};
        if(dm){
          for(const id of members){
            const inboxKey='study_inbox_'+id;
            const inbox=JSON.parse(await db.setting(inboxKey,'[]'));
            const peer=members.find(x=>x!==id);
            const label=peer===me?name:[...clients.values()].find(u=>u.id===peer)?.name;
            const previous=inbox.find(r=>r.id===room);
            const title=label?'私聊 · '+label+' '+peer.slice(-4):previous?.name||'私聊 · '+peer.slice(-4);
            await db.saveSetting(inboxKey,JSON.stringify([{id:room,name:title},...inbox.filter(r=>r.id!==room)].slice(0,100)));
          }
        }
        messages.push(message);
        let bytes=0;
        for(let i=messages.length-1;i>=0;i--){
          bytes+=messages[i].media?.length||0;
          if(bytes>4000000||messages.length-i>200){messages.splice(0,i+1);break}
        }
      }
      // Keep the latest manual notice when ordinary messages roll off.
      if(previousPin && message && !message.system && !messages.includes(previousPin)){
        if(messages.length>=200)messages.shift();
        messages.unshift(previousPin);
      }
      if(message?.file&&!await db.saveChatFile(message.id,b.file.data))return fail('聊天文件空间已满，请先清理旧文件');
      if(!await db.compareSetting(key,raw,JSON.stringify(messages))){
        if(message?.file)await db.removeChatFile(message.id);
        return send(409,{error:'消息已更新，请重试'});
      }
      for(const id of previousFiles){
        if(!messages.some(m=>m.id===id))await db.removeChatFile(id).catch(()=>console.error('附件清理失败'));
      }
      event('change',{room,author:me,name:message?.name,mention:message?.mention},audience);
      send(200,{ok:true});
    });
  }
  services.set(db,chat);
  return chat;
}
