'use strict';
(()=>{
 const $=s=>document.querySelector(s);
 let page=0,busy=false,noteQuery='',latestPhotos=[],settingsDirty=false;
 const notice=text=>$('#admin-status').textContent=text;
 async function request(route,method='GET',body){const r=await fetch('/api/admin'+route,{method,credentials:'same-origin',headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(25000)});const data=await r.json();if(r.status===401&&route!=='/login'){showLogin();throw Error('登录已过期，请重新登录')}if(!r.ok)throw Error(data.error||'操作失败');return data}
 const say18=s=>$('#notice18').textContent=s;
 async function desk18(body){
  try{
   const d=await request('/desk18',body?'PUT':'GET',body);
   $('#stats18').textContent='近 30 秒 · 聊天 / 小世界在线 '+d.online+' 人 · 游戏互动 '+d.playing+' 人 · 已运行 '+d.up+' 分钟'+(d.to>Date.now()?' · 维护 '+new Date(d.from).toLocaleTimeString()+' 至 '+new Date(d.to).toLocaleTimeString():'');
   if(body)say18('操作已完成')
  }catch(e){say18(e.message)}
 }
 const buttons18={};
 function update18(s){for(const k in buttons18)buttons18[k].textContent=buttons18[k].title+' · '+(s.locks?.[k]?'已暂停':'已开放')}
 async function event18(kind,params={}){
  try{const s=await request('/chat?mode=member','POST',{action:'world',op:'event',kind,...params});update18(s);say18(s.msg)}catch(e){say18(e.message)}
 }
 function add18(id,label,fn){const b=document.createElement('button');b.textContent=b.title=label;b.type='button';b.className='club-quiet';b.onclick=fn;$(id).append(b);return b}
 for(const [k,label] of Object.entries({all:'课堂模式：小世界',tug:'键盘拔河',chase:'抓鸡大逃杀',chess:'五子棋',hunt:'抓鸡',paint:'绘画',spy:'卧底',fight:'对战',board:'大富翁',race:'打字',coop:'鸡窝',quiz:'抢答'})){
  buttons18[k]=add18('#locks18',label,()=>event18('lockGame',{game:k,enabled:!buttons18[k].textContent.includes('已暂停')}))
 }
 for(const [kind,label] of Object.entries({chat:'主群消息',rank:'抓鸡榜',games:'小世界房间'}))for(const op of ['clear','undo']){
  const title=(op==='clear'?'清空':'恢复')+label;
  add18('#data18',title,()=>{if(confirm(title+'？这将替换当前记录。'))desk18({op,kind})})
 }
 $('#start18').onclick=()=>event18('quiz',{question:$('#ask18').value,answer:$('#ans18').value});
 $('#vote18').onclick=()=>event18('poll',{text:$('#poll18').value});
 $('#stop18').onclick=()=>event18('endPoll');
 $('#schedule18').onclick=()=>desk18({op:'timer',delay:+$('#delay18').value,duration:+$('#duration18').value});
 $('#cancel18').onclick=()=>desk18({op:'timer',delay:0,duration:0});
 function stats18(){if(!document.hidden&&!$('#admin-panel').hidden){desk18();request('/chat?mode=member&action=world').then(update18).catch(e=>say18(e.message))}}
 new MutationObserver(stats18).observe($('#admin-panel'),{attributes:true,attributeFilter:['hidden']});
 setInterval(stats18,10000);

 function showLogin(){
  const panel=$('#admin-panel'), wasSignedIn=!panel.hidden;
  panel.hidden=true;
  $('#admin-login').hidden=false;
  if(wasSignedIn){
   page=0; noteQuery=''; latestPhotos=[];settingsDirty=false;
   $('#admin-note-search').value='';
   $('#admin-photo-search').value='';
   window.dispatchEvent(new Event('class-admin-logout'));
  }
 }
 function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
 function action(text,handler){const button=el('button',text,'button secondary');button.addEventListener('click',async()=>{button.disabled=true;try{await handler()}catch(e){notice(e.message)}finally{button.disabled=false}});return button}
 const date=text=>new Date(text).toLocaleString('zh-CN');
 async function load(){if(busy)return;busy=true;try{
  let data=await request('/dashboard?page='+page+'&q='+encodeURIComponent(noteQuery));
  if(page>0&&!data.notes.length){
   page=Math.max(0,Math.ceil(data.matchedNotes/50)-1);
   data=await request('/dashboard?page='+page+'&q='+encodeURIComponent(noteQuery));
  }
  $('#admin-panel').hidden=false;$('#admin-login').hidden=true;
  $('#admin-stats').replaceChildren(...Object.entries({notes:'班级留言',photos:'共享照片',likes:'收到的点赞',checkins:'累计签到'}).map(([key,label])=>{const card=el('article',undefined,'stat-card');card.append(el('strong',data.stats[key]),el('span',label));return card}));
  $('#notes-total').textContent=data.stats.notes+' 条';$('#photos-total').textContent=data.stats.photos+' 张';
  if(!settingsDirty){$('#announcement').value=data.fun.announcement;$('#roster').value=data.fun.roster.join('\n')}
  $('#manage-polls').replaceChildren(...data.fun.polls.map(p=>{const row=el('article',undefined,'manage-row');const info=el('div');info.append(el('strong',p.title),el('p',(p.is_open?'进行中':'已结束')+' · 共 '+p.counts.reduce((a,b)=>a+b,0)+' 票','small-note'));info.append(el('p',p.options.map((o,i)=>o+' '+p.counts[i]+'票').join(' / '),'small-note'));const controls=el('div',undefined,'row-actions');controls.append(action(p.is_open?'结束投票':'重新开放',async()=>{await request('/polls/'+p.id,'PUT',{open:!p.is_open});await load()}),action('删除',async()=>{if(!confirm('确定删除这个投票？'))return;await request('/polls/'+p.id,'DELETE');await load()}));row.append(info,controls);return row}));
  $('#manage-notes').replaceChildren(...data.notes.map(n=>{const row=el('article',undefined,'manage-row');const info=el('div');info.append(el('strong',n.name),el('p',n.text),el('small',date(n.date)));row.append(info,action('删除留言',async()=>{if(!confirm('确定删除这条留言？'))return;await request('/notes/'+n.id,'DELETE');await load()}));return row}));
  if(!data.notes.length)$('#manage-notes').append(el('p',noteQuery?'没有找到符合关键词的留言。':'现在还没有留言。','club-empty'));
  $('#prev-page').disabled=page===0;$('#next-page').disabled=(page+1)*50>=data.matchedNotes;
  $('#page-label').textContent=`第 ${page+1} 页 · ${noteQuery?'匹配':'共'} ${data.matchedNotes} 条`;
  latestPhotos=data.photos;
  renderPhotos();
  if(data.people)renderSpotlights(data.people);
  window.renderSocialAdmin(data,request,load,notice);
  window.dispatchEvent(new Event('class-admin-ready'));
  $('#manage-audit').replaceChildren(...data.audit.map(a=>el('p',date(a.date)+' · '+a.action,'small-note')));notice('已登录 · 内容已更新');
 }finally{busy=false}}
 function renderPhotos(){
  const key=$('#admin-photo-search').value.trim().toLowerCase();
  const photos=latestPhotos.filter(photo=>photo.name.toLowerCase().includes(key));
  const list=$('#manage-photos');
  list.replaceChildren(...photos.map(photo=>{
   const item=el('article',undefined,'shared-photo');
   const link=el('a');
   link.href='/api/photos/'+photo.id;
   link.target='_blank';
   link.rel='noopener';
   const img=el('img'); img.src=link.href; img.alt=photo.name; img.loading='lazy';
   link.append(img);
   item.append(link,el('p',photo.name,'small-note'),action('删除照片',async()=>{
    if(!confirm('确定删除这张照片？'))return;
    await request('/photos/'+photo.id,'DELETE'); await load();
   }));
   return item;
  }));
  if(!photos.length)list.append(el('p',key?'没有找到匹配的照片。':'现在还没有共享照片。','club-empty'));
 }
 function renderSpotlights(people){
  const container=$('#manage-spotlights');
  if(!container)return;
  container.replaceChildren(...(people||[]).map(p=>{
   const card=el('article',undefined,'spotlight-admin-card');
   card.append(el('h3',`${p.id.toUpperCase()} · ${p.title}`));
   const thumbWrap=el('div',undefined,'spotlight-thumb-wrap');
   const img=el('img',undefined,'spotlight-thumb');
   img.src=p.imageUrl;
   img.alt=p.title;
   thumbWrap.append(img,el('span',p.hasCustomImage?'已使用自定义上传照片':'正在使用系统预设照片','small-note'));
   const form=el('form');
   const labelTag=el('label','身份标识（如 CLASS SPOTLIGHT）');
   const inputTag=el('input');inputTag.type='text';inputTag.maxLength=30;inputTag.value=p.tag||'';
   labelTag.append(inputTag);
   const labelTitle=el('label','称号 / 姓名（如 班花 · 人气担当）');
   const inputTitle=el('input');inputTitle.type='text';inputTitle.maxLength=40;inputTitle.value=p.title||'';inputTitle.required=true;
   labelTitle.append(inputTitle);
   const labelBadge=el('label','特别徽章文字（选填，如 ✿ 班花）');
   const inputBadge=el('input');inputBadge.type='text';inputBadge.maxLength=20;inputBadge.value=p.badge||'';
   labelBadge.append(inputBadge);
   const labelBadgeClass=el('label','徽章配色风格');
   const selectBadgeClass=el('select');
   const optDefault=el('option','粉紫浪漫徽章（默认 / 班花风格）');optDefault.value='';if(p.badgeClass!=='lime')optDefault.selected=true;
   const optLime=el('option','清新果绿徽章（班草风格）');optLime.value='lime';if(p.badgeClass==='lime')optLime.selected=true;
   selectBadgeClass.append(optDefault,optLime);
   labelBadgeClass.append(selectBadgeClass);
   const labelDesc=el('label','风采寄语 / 介绍（最多 200 字）');
   const textDesc=el('textarea');textDesc.rows=3;textDesc.maxLength=200;textDesc.value=p.description||'';
   labelDesc.append(textDesc);
   const labelFile=el('label','上传替换照片（JPG / PNG / WebP，自动高质量优化）');
   const inputFile=el('input');inputFile.type='file';inputFile.accept='image/jpeg,image/png,image/webp';
   labelFile.append(inputFile);
   const actions=el('div',undefined,'spotlight-card-actions');
   const saveBtn=el('button','保存修改 ↗','button');
   const resetPhotoBtn=el('button','恢复预设照片','button secondary');
   resetPhotoBtn.type='button';if(!p.hasCustomImage)resetPhotoBtn.disabled=true;
   const resetAllBtn=el('button','重置为初始设置','button secondary');
   resetAllBtn.type='button';resetAllBtn.style.color='#d9635b';
   actions.append(saveBtn,resetPhotoBtn,resetAllBtn);
   form.append(labelTag,labelTitle,labelBadge,labelBadgeClass,labelDesc,labelFile,actions);
   form.addEventListener('submit',async e=>{
    e.preventDefault();saveBtn.disabled=true;
    try{
     if(inputFile.files?.[0]){
      const file=inputFile.files[0];
      if(file.size>8*1024*1024)throw Error('上传图片过大，请在 8MB 以内');
      const photoRes=await fetch('/api/admin/people/'+p.id+'/photo',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':file.type},body:file});
      const photoData=await photoRes.json().catch(()=>({}));
      if(!photoRes.ok)throw Error(photoData.error||'照片上传失败');
     }
     await request('/people/'+p.id,'PUT',{tag:inputTag.value.trim()||'CLASS SPOTLIGHT',title:inputTitle.value.trim(),badge:inputBadge.value.trim(),badgeClass:selectBadgeClass.value,description:textDesc.value.trim()});
     notice(`已保存 ${inputTitle.value.trim()} 的主页风采设置！`);await load();
    }catch(err){notice(err.message)}finally{saveBtn.disabled=false}
   });
   resetPhotoBtn.addEventListener('click',async()=>{
    if(!confirm(`确定将 ${p.title} 的照片恢复为预设照片？`))return;
    resetPhotoBtn.disabled=true;
    try{await request('/people/'+p.id,'PUT',{tag:inputTag.value.trim()||'CLASS SPOTLIGHT',title:inputTitle.value.trim(),badge:inputBadge.value.trim(),badgeClass:selectBadgeClass.value,description:textDesc.value.trim(),resetImage:true});notice(`已恢复 ${p.title} 的预设照片！`);await load()}catch(err){notice(err.message)}finally{resetPhotoBtn.disabled=false}
   });
   resetAllBtn.addEventListener('click',async()=>{
    if(!confirm(`确定将 ${p.title} 的全部设置与照片重置为系统初始预设？`))return;
    resetAllBtn.disabled=true;
    try{await request('/people/'+p.id+'/reset','POST');notice(`已将 ${p.title} 重置为系统初始预设！`);await load()}catch(err){notice(err.message)}finally{resetAllBtn.disabled=false}
   });
   card.append(thumbWrap,form);
   return card;
  }));
 }
 async function submit(event,task){
  event.preventDefault();
  const button=event.submitter;
  if(button)button.disabled=true;
  try{await task()}catch(e){notice(e.message)}finally{if(button)button.disabled=false}
 }
 $('#admin-login').addEventListener('submit',e=>submit(e,async()=>{await request('/login','POST',{password:$('#admin-password').value});$('#admin-password').value='';await load()}));
 $('#logout').addEventListener('click',async()=>{try{await request('/logout','POST');showLogin();notice('已安全退出')}catch(e){notice(e.message)}});
 $('#settings-form').addEventListener('input',()=>{settingsDirty=true});
 $('#settings-form').addEventListener('submit',e=>submit(e,async()=>{await request('/settings','PUT',{announcement:$('#announcement').value,roster:$('#roster').value});settingsDirty=false;notice('公告与点名名单已保存')}));
 $('#poll-form').addEventListener('submit',e=>submit(e,async()=>{await request('/polls','POST',{title:$('#poll-title').value,options:$('#poll-options').value.split('\n').map(s=>s.trim()).filter(Boolean)});$('#poll-form').reset();await load()}));
 $('#password-form').addEventListener('submit',e=>submit(e,async()=>{await request('/password','PUT',{currentPassword:$('#old-password').value,password:$('#new-password').value});$('#password-form').reset();showLogin();notice('密码已修改，所有旧会话已失效，请使用新密码登录')}));
 $('#refresh-admin').addEventListener('click',()=>load().catch(e=>notice(e.message)));
 $('#prev-page').addEventListener('click',()=>{if(busy)return;page=Math.max(0,page-1);load().catch(e=>notice(e.message))});
 $('#next-page').addEventListener('click',()=>{if(busy)return;page++;load().catch(e=>notice(e.message))});
 function findNotes(value){
  if(busy){notice('正在同步内容，请稍后再搜索。');return}
  noteQuery=value.trim();page=0;load().catch(e=>notice(e.message));
 }
 $('#admin-note-search-form').addEventListener('submit',event=>{event.preventDefault();findNotes($('#admin-note-search').value)});
 $('#admin-note-reset').addEventListener('click',()=>{if(busy)return;$('#admin-note-search').value='';findNotes('')});
 $('#admin-photo-search').addEventListener('input',renderPhotos);
 window.addEventListener('class-admin-session-ended',()=>{showLogin();notice('登录已过期，请重新登录')});
 request('/session').then(s=>s.authenticated?load():(showLogin(),notice(s.configured?'请输入管理员密码':'管理密码尚未配置，请联系网站维护者'))).catch(e=>notice(e.message));
})();
