export function createChat(db,readJson){
  const clients=new Map();
  const key='study_chat_v1';
  function publish(event,payload){
    for(const [response,owner] of clients){
      const data=event==='message'?visible(payload,owner):payload;
      if(response.writableLength>1048576){response.destroy();continue}
      response.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n');
    }
  }
  function visible({owner,...message},viewer){
    return {...message,mine:viewer===owner};
  }
  function presence(){publish('presence',new Set(clients.values()).size)}
  let queue=Promise.resolve();
  return async function chat(req,res,owner,send){
    if(req.method==='GET'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});
      clients.set(res,owner);
      const timer=setInterval(()=>res.write(': alive\n\n'),15000);
      res.on('close',()=>{clearInterval(timer);clients.delete(res);presence()});
      presence();
      try{
        const history=JSON.parse(await db.setting(key,'[]'));
        res.write('event: history\ndata: '+JSON.stringify(history.map(m=>visible(m,owner)))+'\n\n');
      }catch{res.destroy()}
      return;
    }
    if(req.method!=='POST')return send(405,{error:'请求方式有误'});
    const body=await readJson(req,8192);
    const name=String(body?.name||'').trim(),text=String(body?.text||'').trim();
    if(!name||name.length>16||!text||text.length>500)return send(400,{error:'昵称限 1–16 字，消息限 1–500 字'});
    const task=queue.then(async()=>{
      const raw=await db.setting(key,null);
      const messages=JSON.parse(raw||'[]');
      const message={owner,name,text,id:(messages.at(-1)?.id||0)+1,time:Date.now()};
      messages.push(message);
      if(!await db.compareSetting(key,raw,JSON.stringify(messages.slice(-200))))return send(409,{error:'群消息已更新，请重新发送'});
      publish('message',message);
      send(201,visible(message,owner));
    });
    queue=task.catch(()=>{});
    await task;
  };
}
