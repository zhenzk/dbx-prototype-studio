const $=s=>document.querySelector(s);
const dbx=window.dbxPlugin;
const samples=['项目管理','客户跟进','采购申请','图书馆'];
let doc=sample(3),base=clone(doc),activePage='home',activeIdx=-1,instance,origin='本地示例',presenting=false;
let saved='',stack=[],future=[],config={},busy=null,dismissAction,timer;
const current=()=>({doc,base,origin});
const dirty=()=>JSON.stringify(doc)!==saved;
let focusBefore;
function message(text){
  clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=text;
  timer=setTimeout(()=>$('#toast').hidden=true,3300);
}
function closeDialog(){
  $('#modal').hidden=true;$('.workspace').inert=false;$('.topbar').inert=false;
  $('#body').replaceChildren();$('#footer').replaceChildren();dismissAction=null;
  focusBefore?.focus?.();
}
function dialog(title,html,actions=[],dismiss=closeDialog){
  if($('#modal').hidden)focusBefore=document.activeElement;
  $('#modal').hidden=false;$('.workspace').inert=true;$('.topbar').inert=true;
  $('#dialog-title').textContent=title;$('#body').innerHTML=html;
  $('#modal-error').textContent='';$('#footer').replaceChildren();
  dismissAction=dismiss;
  for(const [label,fn,cls=''] of actions){
    const btn=document.createElement('button');btn.className='btn '+cls;btn.textContent=label;
    btn.onclick=async()=>{btn.disabled=true;try{await fn()}catch(err){$('#modal-error').textContent=err.message}finally{btn.disabled=false}};
    $('#footer').append(btn);
  }
  $('#dismiss').focus();
}
function refreshHeader(){
  $('#project-name').innerHTML='<span>'+esc(doc.title)+'</span>'+icon('edit',13);
  $('#undo').disabled=!stack.length;$('#redo').disabled=!future.length;
  $('#origin').textContent=presenting?'演示副本':origin;
  $('#dirty').textContent=presenting?'退出后放弃试用修改':dirty()?'未保存 · 导出 JSON 可继续编辑':'当前项目已保存';
  $('#hint').textContent=presenting?'演示中 · 试用数据与编辑器隔离':doc.navigation.row==='form'?'点击记录直接编辑，右侧箭头可查看详情':'点击记录查看详情，或新建一条模拟数据';
}
function remember(){
  stack.push(current());if(stack.length>25)stack.shift();future=[];
}
function apply(next,label,reset=true){
  const safe=normalize(next);
  remember();doc=safe;
  if(reset){base=clone(safe);activePage=doc.system?.landing||'list';activeIdx=-1}
  if(label)origin=label;
  refresh();
}
function travel(undo){
  const from=undo?stack:future,to=undo?future:stack;
  if(!from.length||presenting)return;
  to.push(current());({doc,base,origin}=from.pop());activePage=doc.system?.landing||'list';activeIdx=-1;refresh();
}
function routes(){
  const names={home:'首页',list:'列表',form:'表单',detail:'详情',people:'关联',desk:'流程',report:'统计'};
  const sections={...sectionNames(doc),form:doc.pages.form,detail:doc.pages.detail};
  $('#page-count').textContent=Object.keys(sections).length;
  $('#routes').innerHTML=Object.keys(sections).map(k=>'<button class="route '+(activePage===k?'active':'')+'" data-page="'+k+'">'+icon(({people:'ring',desk:'link',report:'chart'})[k]||k,17)+'<span>'+esc(sections[k])+'</span><small>'+names[k]+'</small></button>').join('');
}
function refresh(){
  refreshHeader();routes();
  const p=activePage,i=activeIdx;
  instance=mountViewer($('#viewer'),doc,{
    message,
    route(key,idx){
      activePage=key;activeIdx=idx;routes();
      $('#path').textContent='preview / '+doc.title+' / '+(key==='form'&&idx>=0?'编辑'+doc.entity:(sectionNames(doc)[key]||doc.pages[key]));
    },
    change(data){
      if(!presenting){remember();doc=data;refreshHeader()}
      message(presenting?'已更新演示副本':'已更新模拟数据');
    }
  });
  if(p!==(doc.system?.landing||'list')||i>=0)instance.go(p,i);
  if(!$('#inspector').hidden)inspector();
}
function switchTab(edit){
  $('#composer').hidden=edit;$('#inspector').hidden=!edit;
  $('#compose').classList.toggle('selected',!edit);$('#design').classList.toggle('selected',edit);
  if(edit)inspector();$('aside').scrollTop=0;
}
function labeled(key,label,value,max){
  return '<label>'+label+'<input id="'+key+'" maxlength="'+max+'" value="'+esc(value)+'"></label>';
}
function updateDesign(next){
  const safe=normalize(next);
  remember();doc=safe;
  instance.updateTitles(doc);refreshHeader();
}
function inspector(){
  const colorLabels=['靛紫','松绿','海蓝','玫瑰','琥珀'];
  $('#inspector').innerHTML=labeled('title','原型名称',doc.title,24)+labeled('entity','对象名称',doc.entity,10)+
    '<div class="cap">主题色</div><div class="swatches">'+Object.keys(accents).map((k,i)=>'<button aria-label="'+colorLabels[i]+'" title="'+colorLabels[i]+'" style="background:'+accents[k]+'" data-color="'+k+'" class="'+(doc.accent===k?'selected':'')+'">'+(doc.accent===k?icon('check',15):'')+'</button>').join('')+'</div>'+
    (doc.system?'<div class="nav-config">'+Object.entries(designOptions).map(([k,[label,opts]])=>
      '<label>'+label+'<select id="design-'+k+'">'+Object.entries(opts).map(([v,text])=>'<option value="'+v+'" '+(doc.design[k]===v?'selected':'')+'>'+text+'</option>').join('')+'</select></label>').join('')+'</div>':'')+
    pageKeys.map((k,i)=>labeled('page-'+k,['列表页标题','详情页标题','新建按钮与表单标题'][i],doc.pages[k],24)).join('')+
    (doc.system?['home','role','desk','report'].map((k,i)=>labeled('system-'+k,['首页标题','关联角色','业务模块','报表标题'][i],doc.system[k],16)).join(''):'')+
    '<button id="workflow" class="btn wide">'+icon('link')+(doc.system?'设计业务流程':'添加系统首页')+'</button>'+
    '<div class="nav-config"><label>点击记录<select id="nav-row"><option value="detail">查看详情</option><option value="form">直接编辑</option></select></label><label>保存后<select id="nav-save"><option value="detail">查看详情</option><option value="list">返回列表</option></select></label></div>'+
    '<div class="note">名称失焦或按回车即应用，编辑后可撤销。</div><div class="line"><strong class="cap">字段 · '+doc.fields.length+'</strong><button class="text-btn" id="add-field">'+icon('plus',14)+'添加字段</button></div>'+
    doc.fields.map((f,i)=>'<button data-field="'+i+'" class="field-link"><i>'+String(i+1).padStart(2,'0')+'</i><span>'+esc(f.label)+(f.required?' *':'')+'</span><small>'+fieldTypes[f.type]+'</small>'+icon('arrow',14)+'</button>').join('')+
    '<p class="note">点击字段可重命名、调整顺序和设置类型。点击预览内的编辑图标可修改模拟记录。</p>';
  if(doc.system)for(const key of Object.keys(designOptions)){
    $('#design-'+key).onchange=e=>{
      const next=clone(doc);next.design[key]=e.target.value;updateDesign(next);
    };
  }
  for(const key of ['row','save']){
    const el=$('#nav-'+key);el.value=doc.navigation[key];
    el.onchange=()=>{
      const next=clone(doc);next.navigation[key]=el.value;
      updateDesign(next);
    };
  }
  $('#add-field').disabled=doc.fields.length>=10;
  $('#inspector').querySelectorAll('input').forEach(el=>{
    el.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)el.blur()};
    el.onchange=()=>{
      const next=clone(doc);
      if(el.id.startsWith('system-'))next.system[el.id.slice(7)]=el.value;
      else if(el.id.startsWith('page-'))next.pages[el.id.slice(5)]=el.value;
      else next[el.id]=el.value;
      try{
        updateDesign(next);el.value=el.value.trim();el.defaultValue=el.value;
      }catch(err){message(err.message);el.value=el.defaultValue}
    };
  });
}
function editField(index){
  const adding=index===doc.fields.length;
  const old=doc.fields[index]||{type:'text',label:'',required:false};
  const types=Object.entries(fieldTypes).map(([id,name])=>'<option value="'+id+'" '+(old.type===id?'selected':'')+'>'+name+'</option>').join('');
  const html=labeled('label','字段名称',old.label,12)+'<label>类型<select id="type" '+(!index?'disabled':'')+'>'+types+'</select></label>'+
    labeled('options','下拉选项，用逗号分隔',(old.options||['待处理','已完成']).join('，'),150)+
    '<label class="check"><input id="required" type="checkbox" '+(old.required?'checked ':'')+(!index?'disabled':'')+'>必填字段</label>'+
    '<label>排列位置<select id="position" '+(!index?'disabled':'')+'>'+Array.from({length:doc.fields.length+(adding?1:0)},(_,i)=>'<option value="'+i+'" '+(index===i?'selected ':'')+(!i&&index?'disabled':'')+'>第 '+(i+1)+' 列</option>').join('')+'</select></label>'+
    '<div class="note">'+(!index?'首列用作名称，固定为必填文本。':'类型或选项不匹配的旧值会替换成示例值，可以撤销。')+'修改字段会以当前记录作为新的重置起点。</div>';
  function save(){
    const next=clone(doc),type=$('#type').value,to=Number($('#position').value);
    const f={label:$('#label').value.trim(),type,required:$('#required').checked};
    if(type==='select')f.options=$('#options').value.split(/[,，]/).map(s=>s.trim());
    if(next.system&&next.system.state===old.label&&old.label){
      invariant(type==='select','流程状态须保留下拉类型');
      next.system.state=f.label;
      if(JSON.stringify(f.options)!==JSON.stringify(old.options))delete next.system.moves;
    }
    next.fields.splice(index,1);next.fields.splice(to,0,f);
    next.rows.forEach((r,i)=>{
      let v=r.splice(index,1)[0]??'';
      if(adding||!validCell(f,v)||(type!=='textarea'&&v.length>120)){
        v=type==='select'?f.options[i%f.options.length]:type==='date'?'2026-12-18':type==='number'?String(i+1):f.label+' '+(i+1);
      }
      r.splice(to,0,v);
    });
    apply(next,null);closeDialog();
  }
  const actions=[['取消',closeDialog],['应用字段',save,'primary']];
  if(index&&!adding&&doc.system?.state!==old.label)actions.unshift(['删除字段',()=>dialog('删除字段','将从所有模拟记录中移除「'+esc(old.label)+'」。',[['取消',closeDialog],['确认删除',()=>{const n=clone(doc);n.fields.splice(index,1);n.rows.forEach(r=>r.splice(index,1));apply(n,null);closeDialog()},'warn']]),'warn']);
  dialog(adding?'添加字段':'编辑字段',html,actions);
  const update=()=>$('#options').parentElement.hidden=$('#type').value!=='select';
  $('#type').onchange=update;update();$('#label').focus();
}
function configDisplay(){
  const ok=config.enabled;
  $('#service').textContent=!ok?'模型未连接':config.mock?'模拟接口 · 无 AI':'已配置 '+config.model;
  $('#service').className=ok?(config.mock?'mock':'on'):'';
  $('#generate span').textContent=!ok?(dbx?'配置 AI 模型':'获取 AI 提示词'):config.mock?'测试模拟接口':'AI 生成原型';
  $('#service-note').textContent=!ok?'点击模型设置填写地址、模型名和密钥':config.mock?'本机固定响应 · 不调用真实模型':'确认后仅发送需求，请勿输入真实数据';
}
let session=null, defaults=null;
async function sealModel(base,model,key,recipient){
  const subtle=globalThis.crypto?.subtle;
  if(!subtle)throw Error('当前宿主未提供 Web Crypto，请改用手动提示词。');
  const algo={name:'ECDH',namedCurve:'P-256'};
  const peer=await subtle.importKey('raw',Uint8Array.from(atob(recipient),c=>c.charCodeAt(0)),algo,false,[]);
  const pair=await subtle.generateKey(algo,false,['deriveBits']);
  const secret=await subtle.deriveBits({name:'ECDH',public:peer},pair.privateKey,256);
  const aes=await subtle.importKey('raw',await subtle.digest('SHA-256',secret),'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const plain=new TextEncoder().encode(JSON.stringify({base,model,key}));
  const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
  try{
    const data=await subtle.encrypt({name:'AES-GCM',iv},aes,plain);
    return {public:b64(await subtle.exportKey('raw',pair.publicKey)),nonce:b64(iv),data:b64(data)};
  }finally{plain.fill(0);new Uint8Array(secret).fill(0)}
}
function setup(){
  if(!dbx)return manualPrompt();
  if(!config.recipient)return dialog('模型设置','<p>本机模型服务未就绪，请重新打开工作台或使用手动提示词。</p>',[['查看提示词',manualPrompt],['重试',async()=>{await connect();configDisplay();setup()},'primary']]);
  const base=(config.endpoint||'').replace(/\/chat\/completions$/,'');
  const actions=[['查看提示词',manualPrompt]];
  if(session)actions.push(['清除本次配置',()=>{session=null;config=defaults;configDisplay();closeDialog();message('已恢复启动时的模型设置')}]);
  actions.push(['保存设置',async()=>{
    const field=$('#api-base');
    const base=field.value.trim().replace(/\/+$/,'').replace(/\/chat\/completions$/,'');
    const model=$('#api-model').value.trim(),key=$('#api-key').value.trim();
    if(!base||!model)throw Error('请填写 Base URL 和模型名称。');
    if(/[\s]/.test(key))throw Error('App Key 不应包含空白或 Bearer 前缀。');
    const sealed=await sealModel(base,model,key,config.recipient);
    const check=await dbx.invoke('studio/validate',sealed,{timeoutMs:6000});
    if(!field.isConnected)return;
    if(!check.enabled)throw Error(check.message);
    defaults??=config;
    session=sealed;config={...check,recipient:defaults.recipient};
    closeDialog();configDisplay();message('配置已应用到本次工作台，尚未调用模型');$('#brief').focus();
  },'primary']);
  dialog('模型设置','<p>使用兼容 Chat Completions 的服务。保存只检查格式，生成时再连接。</p>'+
    '<label>Base URL · 接口地址<input id="api-base" type="url" autocomplete="off" spellcheck="false" maxlength="1024" placeholder="https://api.example.com/v1" value="'+esc(base)+'"></label>'+
    '<label>模型名称<input id="api-model" autocomplete="off" spellcheck="false" maxlength="160" placeholder="填写服务商提供的模型 ID" value="'+esc(config.model||'')+'"></label>'+
    '<label>App Key · 密钥（可选）<input type="password" id="api-key" autocomplete="new-password" maxlength="4096" placeholder="留空按无密钥请求，不沿用旧密钥"></label>'+
    '<div class="note">仅本次工作台有效。修改时请重新填写密钥。远端须用 HTTPS，本机可用 http://127.0.0.1。只向你信任的服务发送虚构需求。</div>',actions);
  $('#api-base').oninput=()=>{$('#api-key').value=''};
  $('#api-base').focus();
}
function manualPrompt(){
  const prompt=systemPrompt+'\n\n虚构需求：'+$('#brief').value.trim();
  dialog('手动生成','<p>尚未发送。请复制下方提示词给自己的 AI，仅使用虚构需求。获得回复后点击「导入 JSON」。</p><textarea readonly rows="9" id="prompt-output">'+esc(prompt)+'</textarea>',[...(dbx?[[ '模型设置',setup]]:[]),['导入 JSON',openProject],['全选提示词',()=>$('#prompt-output').select(),'primary']]);
  $('#prompt-output').select();
}
function generate(){
  if(!config.enabled)return dbx?setup():manualPrompt();
  const brief=$('#brief').value.trim();
  if(!brief){message('请先填写虚构需求');$('#brief').focus();return}
  const dest=config.mock?'本机模拟服务，无真实 AI 推理':config.loopback?'回环地址，服务本身可能转发请求':'将向以下远程模型发送虚构需求';
  dialog('确认生成','<p>'+dest+'</p><code>'+esc(config.endpoint)+'\n'+esc(config.model)+'</code><pre>'+esc(brief)+'</pre>'+
    '<p class="note">发送内容仅为上面的需求和固定格式说明。请确保没有真实数据、凭据或个人信息。生成后会替换当前原型，可撤销。</p>',
    [['取消',closeDialog],['确认发送',()=>runGeneration(brief),'primary']]);
}
async function runGeneration(brief){
  const id=Date.now()+'-'+Math.random().toString(36).slice(2);
  busy=id;
  function cancel(){
    busy=null;closeDialog();message('已取消，当前原型未改变');
    dbx.invoke('studio/cancel',{id}).catch(()=>{});
  }
  dialog(config.mock?'正在验证模拟接口':'正在生成原型','<p>等待结构化页面和模拟数据，最长约 60 秒。</p>',[['取消生成',cancel]],cancel);
  try{
    const reply=await dbx.invoke('studio/generate',{id,brief,confirmed:true,session},{timeoutMs:68000});
    if(busy!==id)return;
    const generated=normalize(reply.project,true);
    apply(generated,config.mock?'模拟接口':'AI 生成');
    closeDialog();message(config.mock?'已加载本机模拟响应，未使用真实 AI':'原型已生成，可点击试用');
    document.querySelectorAll('[data-sample]').forEach(el=>el.classList.remove('active'));
  }catch(err){
    if(busy===id)dialog('生成未完成','<p>'+esc(err.message||'请检查模型设置')+'</p><p class="note">原型保持不变，未自动切换到模拟数据。</p>',[['模型设置',setup],['返回修改',closeDialog,'primary']]);
  }finally{if(busy===id)busy=null}
}
function openProject(){
  dialog('打开原型项目','<label>选择本地 JSON 文件<input type="file" accept="application/json,.json" id="file"></label><label>或粘贴项目 JSON<textarea id="source" rows="7" placeholder="支持带 JSON 代码块的模型回复"></textarea></label><p class="note">只读取页面配置和模拟记录。当前项目会被替换，可撤销。</p>',
  [['取消',closeDialog],['打开项目',()=>{
    const raw=$('#source').value.trim().replace(/^~{3}(?:json)?\s*|\s*~{3}$/gi,'').replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,'');
    invariant(raw&&new TextEncoder().encode(raw).length<=1048576,'请提供 1 MiB 内的项目 JSON');
    let obj;try{obj=JSON.parse(raw)}catch{throw Error('JSON 格式错误，请检查括号、引号和逗号')}
    apply(obj,'导入项目');switchTab(true);
    closeDialog();message('项目已打开，可以继续编辑');
  },'primary']]);
  $('#file').onchange=async e=>{
    const file=e.target.files[0],source=$('#source');source.value='';
    try{if(file){invariant(file.size<=1048576,'请选择不超过 1 MiB 的文件');source.value=await file.text();$('#modal-error').textContent=''}}
    catch(err){$('#modal-error').textContent=err.message}
  };
}
function exportDialog(){
  dialog('分享网页与保存项目','<p><strong>分享给别人 · 离线网页</strong><br>点击「导出 HTML」，将单个文件发送给对方。用浏览器打开即可试用，无需安装 DBX。刷新后恢复初始记录。</p><p><strong>留给自己 · 可编辑项目</strong><br>下次用「打开」恢复页面、字段和模拟数据。</p><p class="note">仅包含当前设计和已提交的模拟记录，不包含需求、模型设置或凭据。请检查记录均为虚构数据。</p>',[['保存 JSON',()=>download('json')],['导出 HTML',()=>download('html'),'primary']]);
}
async function download(kind){
  const json=JSON.stringify(normalize(doc));
  const content=kind==='json'?json:viewerDocument.replace('__STUDIO_DATA__',()=>json.replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026'));
  const bytes=new TextEncoder().encode(content),name='prototype-'+Date.now()+'.'+kind,contentType=kind==='json'?'application/json':'text/html';
  let path='';
  const transfer=dbx?.fileTransfer;
  if(dbx?.capabilities?.fileTransfer?.beginSave&&transfer){
    const dest=await transfer.beginSave({name,contentType,size:bytes.length});
    if(!dest)return;
    try{
      const step=Math.max(1,Math.min(65536,dest.chunkBytes||65536));
      for(let i=0;i<bytes.length;i+=step){
        const chunk=bytes.slice(i,i+step);
        const r=await transfer.write(dest.handleId,i,chunk);
        if(r?.written!==undefined&&r.written!==chunk.length)throw Error('写入不完整');
      }
      await transfer.finish(dest.handleId);
    }catch(e){try{await transfer.cancel(dest.handleId)}catch{}throw e}
  }else if(dbx){
    const result=await dbx.invoke('studio/export',{kind,project:doc});
    path=result.path;
  }else{
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([bytes],{type:contentType}));
    link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),20000);
  }
  if(kind==='json')saved=json;
  refreshHeader();
  if(path)dialog('已保存到本机','<p>文件位置</p><code id="output-path">'+esc(path)+'</code><p class="note">点击路径全选，用 Ctrl+C 复制。</p>',[['完成',closeDialog,'primary']]);
  else{closeDialog();message('已请求保存 '+kind.toUpperCase()+' 文件')}
}
function editWorkflow(){
  const next=clone(doc),s=next.system;
  if(!s){next.system={};apply(next,null);message('已添加首页和关联模块，可撤销');return}
  const choices=next.fields.filter(f=>f.type==='select');
  if(!choices.length){message('先添加一个下拉字段作为业务状态');return}
  const options=(list,current)=>list.map(v=>'<option '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('');
  const modes=['选择人员','保留关联','解除关联'];
  const codes=['pick','keep','clear'];
  function draw(){
    const states=choices.find(f=>f.label===s.state).options;
    dialog('设计业务流程','<label>状态字段<select id="flow-state">'+options(choices.map(f=>f.label),s.state)+'</select></label>'+
      '<p class="note">每条操作定义一次状态变化。切换状态字段会清空当前操作，应用后才生效。</p>'+
      s.moves.map(([a,b,l,m],i)=>'<section class="flow-card"><div class="line"><strong>操作 '+(i+1)+'</strong><button class="text-btn" data-drop="'+i+'">移除</button></div>'+
      '<div class="nav-config"><label>当前状态<select>'+options(states,a)+'</select></label><label>目标状态<select>'+options(states,b)+'</select></label></div>'+
      '<div class="nav-config"><label>按钮文案<input maxlength="16" value="'+esc(l)+'"></label><label>人员规则<select>'+options(modes,modes[codes.indexOf(m)])+'</select></label></div></section>').join(''),
      [['取消',closeDialog],['增加操作',()=>{read();invariant(s.moves.length<20,'最多 20 个操作');s.moves.push([states[0],states[1],'办理','pick']);draw();$('#footer').scrollIntoView({block:'nearest'})}],['应用流程',()=>{
        read();invariant(new Set(s.moves.map(m=>JSON.stringify([m[0],m[2]]))).size===s.moves.length,'同一状态下的按钮名称应不同');
        apply(next,null);closeDialog();instance.go('desk');
      },'primary']]);
    function read(){
      s.moves=Array.from(document.querySelectorAll('.flow-card'),card=>{
        const [a,b,l,m]=card.querySelectorAll('select,input');
        return [a.value,b.value,l.value,codes[m.selectedIndex]];
      });
    }
    $('#flow-state').onchange=e=>{s.state=e.target.value;s.moves=[];draw()};
    document.querySelectorAll('[data-drop]').forEach(el=>el.onclick=()=>{read();s.moves.splice(+el.dataset.drop,1);draw()});
  }
  draw();
}
