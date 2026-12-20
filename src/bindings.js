document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
$('#brief').value=briefs[3];
$('#brief').oninput=()=>{
  $('#counter').textContent=$('#brief').value.length+' / 1600';
  document.querySelectorAll('[data-sample]').forEach(el=>el.classList.toggle('active',briefs[+el.dataset.sample]===$('#brief').value));
};
$('#brief').oninput();
$('#compose').onclick=()=>switchTab(false);
$('#design').onclick=()=>switchTab(true);
$('#project-name').onclick=()=>{
  if(presenting)return;
  switchTab(true);$('#title').focus();$('#title').select();
};
$('#dismiss').onclick=()=>dismissAction?.();
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.isComposing){
    if(!$('#modal').hidden)dismissAction?.();
    else if(presenting)$('#present').click();
  }
});
$('#undo').onclick=()=>travel(true);$('#redo').onclick=()=>travel(false);
$('#routes').onclick=e=>{
  const k=e.target.closest('button')?.dataset.page;
  if(k)instance.go(k,k==='detail'?Math.max(0,activeIdx):-1);
};
$('.chips').onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  const i=+btn.dataset.sample;
  $('#brief').value=briefs[i];$('#brief').oninput();
  apply(sample(i),'本地示例');message('已载入'+samples[i]+'示例 · 可撤销');
};
$('#inspector').onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  if(btn.dataset.color){const next=clone(doc);next.accent=btn.dataset.color;updateDesign(next);inspector()}
  if(btn.dataset.field!==undefined)editField(+btn.dataset.field);
  if(btn.id==='workflow')editWorkflow();
  if(btn.id==='add-field')editField(doc.fields.length);
};
$('#present').onclick=()=>{
  presenting=!presenting;
  document.body.classList.toggle('show',presenting);
  $('#present span').textContent=presenting?'退出演示':'演示';
  $('#present i').innerHTML=icon(presenting?'x':'play');
  $('#project-name').disabled=presenting;
  activePage=doc.system?.landing||'list';activeIdx=-1;refresh();
};
$('#reset').onclick=()=>{
  if(presenting){activePage=doc.system?.landing||'list';activeIdx=-1;refresh()}
  else{
    const next=clone(doc);next.rows=clone(base.rows);
    if(next.system)for(const key of ['people','owners','history'])next.system[key]=clone(base.system[key]);
    apply(next,null);
  }
  message('已重置模拟记录和筛选条件');
};
for(const mode of ['wide','narrow'])$('#'+mode).onclick=()=>{
  $('.stage').classList.toggle('mobile',mode==='narrow');
  $('#wide').classList.toggle('selected',mode==='wide');$('#narrow').classList.toggle('selected',mode==='narrow');
};
new ResizeObserver(([e])=>{$('#dimensions').textContent=Math.round(e.contentRect.width)+' × '+Math.round(e.contentRect.height)}).observe($('#viewer'));
$('#setup').onclick=setup;$('#generate').onclick=generate;
$('#open').onclick=openProject;$('#export').onclick=exportDialog;
function theme(t){document.documentElement.dataset.mode=t==='dark'?'dark':'light'}
async function connect(){
  theme(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  if(!dbx){config.message='离线编辑模式。运行 DBX 开发宿主后，才能直接调用已配置的模型。';return}
  try{
    await dbx.ready;
    theme(dbx.theme?.appearance);
    window.addEventListener('dbx-plugin-env',e=>theme(e.detail?.theme?.appearance));
    config=await dbx.invoke('studio/config',{},{timeoutMs:6000});
  }catch{config.message='未连接到模型后端，请检查 Sidecar 并重启工作台。示例和编辑功能仍可使用。'}
}
configDisplay();refresh();connect().then(configDisplay);
