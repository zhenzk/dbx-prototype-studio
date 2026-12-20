function mountViewer(root,source,hooks={}){
  let data=normalize(source),page=data.system?.landing||'list',idx=-1,from='list',query='',filter='',offset=0,askDelete=false;
  const size=5;
  const $=s=>root.querySelector(s);
  const action=(id,text,cls='',extra='')=>'<button type="button" class="'+cls+'" data-action="'+id+'" '+extra+'>'+text+'</button>';
  function log(next,i,label,person){
    const s=next.system;
    if(!s)return;
    s.history.unshift([next.rows[i][0],label,person||'未分配',next.rows[i][statusColumn()]||'已记录']);
    s.history.length=Math.min(60,s.history.length);
  }
  const head=(label,extra='')=>'<div class="v-heading"><h1>'+esc(label)+'</h1>'+extra+'</div>';
  const strip=(label,html)=>'<section class="sys-panel"><h2>'+esc(label)+'</h2>'+html+'</section>';
  const jump=(k,text,cls='')=>action('section',text,cls,'data-section="'+k+'"');
  const sectionIcon={home:'home',list:'list',people:'ring',desk:'link',report:'chart'};
  function layout(body){
    if(!data.system)return '<div class="v-content">'+body+'</div>';
    const section=page==='form'||page==='detail'?'list':page;
    const nav=Object.entries(sectionNames(data)).map(([k,v])=>jump(k,icon(sectionIcon[k],17)+esc(v),k===section?'here':'')).join('');
    return '<div class="sys-shell skin-'+data.design.style+' nav-'+data.design.nav+'"><nav class="sys-nav"><strong>'+icon('stack',23)+esc(data.title)+'</strong>'+nav+
      '<small>'+icon('shield',14)+'模拟工作区</small></nav><div class="sys-main"><div class="v-content">'+body+'</div></div></div>';
  }
  function metrics(){
    const s=data.system,k=statusColumn(),opts=data.fields[k]?.options||[];
    const box=(name,n,g,index,attrs)=>action('metric','<i class="tone t'+index+'">'+icon(g,19)+'</i><div><small>'+esc(name)+'</small><strong>'+n+'</strong></div>','v-stat',attrs);
    return '<div class="v-stats">'+box('全部'+data.entity,data.rows.length,'stack',0,'data-k="-1"')+
      opts.slice(0,2).map((v,j)=>box(v,data.rows.filter(r=>r[k]===v).length,j?'clock':'done',j?1:2,'data-k="'+j+'"')).join('')+
      box(s.role+'人数',s.people.length,'ring',4,'data-k="-2"')+'</div>';
  }
  function distribution(k){
    const f=data.fields[k],sizes=f.options.map(o=>data.rows.filter(r=>r[k]===o).length);
    const total=data.rows.length;
    const parts=f.options.map((o,i)=>'<div class="sys-bar"><div><span>'+esc(o)+'</span><b>'+sizes[i]+' · '+Math.round(100*sizes[i]/(total||1))+'%</b></div><div><i style="width:'+100*sizes[i]/(total||1)+'%;background:'+['var(--a)','#e6a348','#6883cd','#b270ac','#84b7ae'][i%5]+'"></i></div></div>').join('');
    return strip(f.label+'分布',parts+(sizes.reduce((a,b)=>a+b,0)<total?'<small>未填写的记录计入总数</small>':''));
  }
  function activity(){
    return strip('最近动态',data.system.history.slice(0,8).map(([title,op,person,state])=>'<div class="sys-row"><i class="tone t2">'+icon('check')+'</i><div><b>'+esc(title)+'</b><small>'+esc(person)+' · '+esc(op)+'</small></div><span>'+esc(state)+'</span></div>').join('')||'<p class="muted">办理一次业务后，这里将显示最新变化。</p>');
  }
  function tile({r,i}){
    const k=statusColumn(),owner=data.system.owners[i];
    const note=r.filter((v,j)=>j&&j!==k&&v).slice(0,2).map(esc).join(' · ');
    return action('open','<span class="cover t'+i%5+'">'+String(i+1).padStart(2,'0')+'</span><span><b>'+esc(r[0])+'</b><small>'+note+'</small>'+
      (k>=0?showCell(r[k],k,i):'')+' '+esc(owner)+'</span>','record-tile','data-i="'+i+'"');
  }
  function showcase(k){
    const entries=data.rows.map((r,i)=>({r,i}));
    if(data.design.home==='board'&&k>=0){
      const states=[...data.fields[k].options];
      if(entries.some(({r})=>!r[k]))states.push('');
      return '<div class="flow-board">'+states.map(state=>{
        const group=entries.filter(({r})=>r[k]===state);
        return strip((state||'未填写')+' · '+group.length,group.slice(0,6).map(tile).join('')+
          (group.length>6?jump('list','查看全部记录','v-btn'):group.length?'':'<small>暂无记录</small>'));
      }).join('')+'</div>';
    }
    return head(data.pages.list,jump('list','全部记录 '+icon('arrow'),'v-btn'))+
      '<div class="record-grid">'+(entries.slice(0,6).map(tile).join('')||action('create',esc(data.pages.form),'v-btn'))+'</div>';
  }
  function home(){
    const s=data.system,k=statusColumn();
    const queue=data.rows.map((row,i)=>({row,i})).filter(({row})=>s.moves.some(m=>m[0]===row[k])).slice(0,5);
    const banner='<section class="sys-banner"><div><small>'+esc(data.title)+'　/　总览</small><h1>'+esc(s.home)+'</h1></div>'+jump('desk',esc(s.desk)+icon('arrow'),'v-btn')+'</section>'+
      metrics();
    if(['board','gallery'].includes(data.design.home))return banner+showcase(k)+activity();
    if(data.design.home==='analytics')return banner+charts()+activity();
    return banner+'<div class="sys-grid">'+strip('快捷办理',queue.map(({row,i})=>'<div class="sys-row"><div><b>'+esc(row[0])+'</b><small>'+esc(row[k])+'</small></div>'+action('process',esc(s.moves.find(m=>m[0]===row[k])[2])+icon('arrow',13),'v-btn','data-i="'+i+'"')+'</div>').join('')||jump('list','查看'+esc(data.pages.list),'v-btn'))+
      '<div>'+(k>=0?distribution(k):'')+activity()+'</div></div>';
  }
  function people(){
    const s=data.system;
    return head(s.role+'管理')+strip('新增'+s.role,'<div class="sys-row"><input id="sys-new" aria-label="新增人员姓名" maxlength="16" placeholder="填写虚构姓名">'+action('add-person','添加','v-btn solid')+'</div><div id="sys-error" role="alert"></div>')+
      '<div class="sys-grid">'+s.people.map((name,j)=>{
        const linked=data.rows.map((r,i)=>s.owners[i]===name?action('view',esc(r[0])+icon('arrow',12),'v-btn','data-i="'+i+'"'):'').filter(Boolean);
        return '<section class="sys-panel"><div class="sys-row"><i class="tone t'+j%5+'">'+esc(Array.from(name)[0])+'</i><div><b>'+esc(name)+'</b><small>关联'+esc(data.entity)+' · '+linked.length+'</small></div>'+action('rename','编辑','v-btn','data-i="'+j+'"')+'</div>'+
          (j===idx?'<div class="sys-row"><input id="sys-person" aria-label="修改姓名" value="'+esc(name)+'" maxlength="16">'+action('save-person','保存','v-btn solid','data-i="'+j+'"')+'</div>':'')+'<div class="sys-tags">'+linked.join('')+'</div></section>';
      }).join('')+'</div>';
  }
  function desk(){
    const s=data.system,k=statusColumn();
    const items=data.rows.map((r,i)=>{
      const controls=s.moves.map(([a,b,label,mode],j)=>a===r[k]?action('move',esc(label),'v-btn '+(mode==='clear'?'':'solid'),'data-i="'+i+'" data-move="'+j+'"'):'').join('');
      const picked=s.owners[i];
      const pickable=s.moves.some(([a,b,l,mode])=>a===r[k]&&mode==='pick');
      return '<div class="sys-row sys-task" data-task="'+i+'"><div>'+action('view',esc(r[0]),'sys-title','data-i="'+i+'"')+'<small>'+esc(r[k]||data.entity)+' · '+esc(picked||'未关联'+s.role)+'</small></div>'+
        (pickable||!s.moves.length?'<select id="sys-pick-'+i+'" aria-label="选择'+esc(s.role)+'"><option value="">选择'+esc(s.role)+'</option>'+s.people.map(p=>'<option '+(picked===p?'selected':'')+'>'+esc(p)+'</option>').join('')+'</select>':'')+
        (controls||(!s.moves.length?action('assign','关联','v-btn solid','data-i="'+i+'"'):'<small>流程结束</small>'))+'<small role="alert"></small></div>';
    });
    return head(s.desk,jump('list','查看全部','v-btn'))+metrics()+
      strip(idx>=0?'当前办理':'业务清单',(idx>=0&&items[idx]?items[idx]+jump('desk','返回办理清单','v-btn'):items.join(''))||'暂无记录')+activity();
  }
  function report(){
    const s=data.system;
    return head(s.report)+metrics()+charts();
  }
  function charts(){
    const s=data.system;
    return '<div class="sys-grid"><div>'+data.fields.map((f,k)=>f.type==='select'?distribution(k):'').join('')+
      strip(s.role+'关联排行',s.people.map(p=>[p,s.owners.filter(v=>v===p).length]).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([n,c])=>'<div class="sys-row"><div>'+esc(n)+'</div><b>'+c+'</b></div>').join(''))+'</div>'+activity()+'</div>';
  }
  function systemAction(btn,i){
    const op=btn.dataset.action;
    if(op==='section'){query=filter='';offset=0;go(btn.dataset.section);return true}
    if(op==='metric'){
      const n=+btn.dataset.k;
      filter=data.fields[statusColumn()]?.options[n]||'';query='';offset=0;go(n===-2?'people':'list');return true;
    }
    if(op==='process'||op==='rename'){go(op==='rename'?'people':'desk',i);return true}
    if(!['move','assign','save-person','add-person'].includes(op))return false;
    const next=clone(data),s=next.system;
    try{
      if(op==='save-person'||op==='add-person'){
        const edit=op==='save-person',name=word($(edit?'#sys-person':'#sys-new').value,'姓名',16);
        if(edit){s.owners=s.owners.map(n=>n===s.people[i]?name:n);s.people[i]=name}
        else s.people.push(name);
        commit(next,'people');
      }else{
        const move=s.moves[+btn.dataset.move],person=$('#sys-pick-'+i)?.value||'';
        const mode=move?.[3]||'pick',actor=mode==='pick'?person:s.owners[i];
        invariant(mode!=='pick'||person,'请先选择'+s.role);
        if(move)next.rows[i][statusColumn()]=move[1];
        s.owners[i]=mode==='clear'?'':actor;
        log(next,i,move?.[2]||'关联',actor);commit(next,'desk',idx);
      }
    }catch(err){
      const msg=btn.closest('.sys-task')?.querySelector('[role=alert]')||$('#sys-error');
      msg.textContent=err.message;msg.scrollIntoView({block:'nearest'});
    }
    return true;
  }

  function statusColumn(){
    if(data.system)return data.fields.findIndex(f=>f.label===data.system.state);
    const s=data.fields.findIndex(f=>f.type==='select'&&/状态|阶段|进度/.test(f.label));
    return s<0?data.fields.findIndex(f=>f.type==='select'):s;
  }
  function showCell(value,k,i){
    const f=data.fields[k],v=esc(value);
    if(!value)return '<span class="muted">—</span>';
    if(!k)return '<span class="v-name"><i class="tone t'+(i%5)+'">'+icon(['stack','phone','windows','photo','box'][i%5],16)+'</i><b>'+v+'</b></span>';
    if(f.type==='select'){
      const color=/完成|通过|签约|成功|可借|结束|交付|确认完/.test(value)?2:/拒绝|驳回|失败|取消/.test(value)?3:/待|未开始|暂停/.test(value)?1:f.options.indexOf(value)%5;
      return '<span class="v-badge t'+color+'">'+v+'</span>';
    }
    if(/负责人|姓名|联系人|申请人|成员|经办人|设计师/.test(f.label))return '<span class="v-name"><i class="v-person t'+([4,0,1,2,3][i%5])+'">'+esc(Array.from(value)[0])+'</i>'+v+'</span>';
    return v;
  }
  function rows(){
    const s=statusColumn();
    return data.rows.map((r,i)=>({r,i})).filter(({r})=>(!filter||r[s]===filter)&&(!query||r.some(v=>v.toLowerCase().includes(query.trim().toLowerCase()))));
  }
  function renderTable(){
    const found=rows(),total=found.length;
    offset=Math.min(offset,Math.max(0,Math.floor((total-1)/size)*size));
    const group=found.slice(offset,offset+size);
    const labels=data.fields.map(f=>'<th>'+esc(f.label)+'</th>').join('');
    const body=group.map(({r,i})=>'<tr data-row="'+i+'">'+r.map((v,k)=>'<td title="'+esc(v)+'" data-label="'+esc(data.fields[k].label)+'">'+(k?showCell(v,k,i):action('open',showCell(v,0,i),'v-link','data-i="'+i+'"'))+'</td>').join('')+
      '<td class="v-actions">'+action('edit',icon('edit',15),'v-icon','aria-label="编辑第 '+(i+1)+' 条" title="编辑" data-i="'+i+'"')+action('view',icon('arrow',15),'v-icon','aria-label="查看第 '+(i+1)+' 条详情" title="查看详情" data-i="'+i+'"')+'</td></tr>').join('');
    $('#v-rows').innerHTML=(total&&data.design?.list==='cards'?'<div class="record-grid">'+group.map(tile).join('')+'</div>':total?'<div class="v-scroll"><table><thead><tr>'+labels+'<th class="v-actions">操作</th></tr></thead><tbody>'+body+'</tbody></table></div>':
      '<div class="v-empty">'+icon('search',26)+(data.rows.length?'未找到匹配记录'+action('clear','清除筛选','v-btn'):'暂无记录，请点击右上方新建')+'</div>')+
      '<div class="v-pager"><span>共 '+total+' 条记录</span><div>'+action('prev',icon('back',14),'v-icon','aria-label="上一页" '+(!offset?'disabled':''))+'<span>'+(offset/size+1)+' / '+Math.max(1,Math.ceil(total/size))+'</span>'+action('next',icon('arrow',14),'v-icon','aria-label="下一页" '+(offset+size>=total?'disabled':''))+'</div></div>';
  }
  function list(){
    const s=statusColumn(),options=data.fields[s]?.options||[];
    const stats=options.length?['',...options.slice(0,3)]:[''];
    const counts=stats.map((v,j)=>{
      const count=j?data.rows.filter(row=>row[s]===v).length:data.rows.length;
      return action('filter','<i class="tone t'+[0,4,1,2][j]+'">'+icon(['stack','pie','clock','done'][j],19)+'</i><div><small>'+esc(v||'全部'+data.entity)+'</small><strong>'+count+'</strong></div>','v-stat','data-option="'+j+'" aria-pressed="'+(v===filter)+'"');
    }).join('');
    return '<div class="v-heading"><h1>'+esc(data.pages.list)+'</h1>'+action('create',icon('plus')+esc(data.pages.form),'v-btn solid')+'</div>'+
      (s>=0?'<div class="v-stats">'+counts+'</div>':'')+
      '<div class="v-table"><div class="v-tools"><label>'+icon('search')+'<input type="search" aria-label="搜索记录" placeholder="搜索'+esc(data.entity)+'…" value="'+esc(query)+'" maxlength="120"></label>'+
      (s<0?'':'<select id="v-filter" aria-label="按'+esc(data.fields[s].label)+'筛选"><option value="">全部'+esc(data.fields[s].label)+'</option>'+options.map(v=>'<option '+(v===filter?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>')+'</div><div id="v-rows"></div></div>';
  }
  function inner(){
    const detail=page==='detail',row=data.rows[idx]||[],editing=idx>=0;
    const header='<div class="v-heading"><div>'+action('back',icon('back',18),'v-icon','title="返回" aria-label="返回"')+'<h1>'+esc(detail?data.pages.detail:editing?'编辑'+data.entity:data.pages.form)+'</h1></div>'+
        (detail?action('edit',icon('edit')+'编辑','v-btn solid','data-i="'+idx+'"'):'')+'</div>';
    if(detail){
      return header+'<div class="v-panel"><h2>'+showCell(row[0],0,idx)+'</h2><div class="v-grid">'+data.fields.map((f,k)=>
      '<div class="v-info"><small>'+esc(f.label)+'</small><div>'+(k?showCell(row[k],k,idx):esc(row[k]))+'</div></div>').join('')+(data.system?'<div class="v-info"><small>关联'+esc(data.system.role)+'</small><div>'+esc(data.system.owners[idx]||'—')+'</div></div>':'')+'</div><div class="v-foot">'+
      (data.system?action('process',esc(data.system.desk),'v-btn','data-i="'+idx+'"'):'')+(askDelete?'<strong>确认移除此条模拟记录？</strong>'+action('keep','取消','v-btn')+action('remove','确认删除','v-btn danger'):action('delete',icon('trash',15)+'删除','v-btn danger')+action('list','返回列表','v-btn'))+'</div></div>';
    }
    const fields=data.fields.map((f,k)=>{
      const v=esc(row[k]||''),attrs='id="v-input-'+k+'" '+(f.required?'required':'');
      const input=f.type==='select'?'<select '+attrs+'><option value="">请选择</option>'+f.options.map(x=>'<option '+(x===row[k]?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>':
        f.type==='textarea'?'<textarea '+attrs+' maxlength="500" rows="3">'+v+'</textarea>':'<input '+attrs+' type="'+(f.type==='number'?'text':f.type)+'" '+(f.type==='number'?'inputmode="decimal"':'')+' maxlength="120" value="'+v+'" placeholder="请输入'+esc(f.label)+'">';
      return '<label class="'+(f.type==='textarea'?'v-wide':'')+'"><span>'+esc(f.label)+(f.required?'<em> *</em>':'')+'</span>'+input+'</label>';
    }).join('');
    return header+'<div class="v-panel"><div class="v-grid">'+fields+(data.system?'<label><span>关联'+esc(data.system.role)+'</span><select id="sys-owner"><option value="">未关联</option>'+data.system.people.map(n=>'<option '+(data.system.owners[idx]===n?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>':'')+'</div><div id="v-error" role="alert"></div><div class="v-foot">'+action('back','取消','v-btn')+action('save',icon('check')+(editing?'保存修改':'确认创建'),'v-btn solid')+'</div></div>';
  }
  function render(){
    root.classList.add('viewer');
    root.style.setProperty('--a',accents[data.accent]);
    const screens={home,desk,people,report,list,form:inner,detail:inner};
    root.innerHTML=layout(screens[page]());
    if(page==='list')renderTable();
    if(page==='form'&&data.system){
      const s=data.system,k=statusColumn(),select=$('#v-input-'+k),owner=$('#sys-owner');
      if(select){
        const sync=()=>{
          owner.disabled=s.moves.some(m=>m[1]===select.value&&m[3]==='clear');
          if(owner.disabled)owner.value='';
        };
        select.onchange=sync;sync();
      }
    }
    root.scrollTop=0;
    hooks.route?.(page,idx);
  }
  function go(target,i=-1){
    if(target==='detail'&&!data.rows[i]){
      if(!data.rows.length){hooks.message?.('暂无记录，请先新建一条模拟数据');target='form'}else i=0;
    }
    from=page;page=target;idx=i;askDelete=false;render();
  }
  function commit(next,target,index=-1){
    const safe=normalize(next);
    data=safe;query='';filter='';offset=0;
    go(target,index);
    hooks.change?.(clone(data));
  }
  root.oninput=e=>{if(e.target.type==='search'){query=e.target.value;offset=0;renderTable()}};
  root.onchange=e=>{if(e.target.id==='v-filter'){filter=e.target.value;offset=0;render()}};
  root.onclick=e=>{
    const btn=e.target.closest('[data-action]'),tr=e.target.closest('tr[data-row]');
    if(!btn&&!tr)return;
    const i=Number(btn?.dataset.i??tr?.dataset.row);
    if(btn&&data.system&&systemAction(btn,i))return;
    switch(btn?.dataset.action||'open'){
      case 'open':go(data.navigation.row,i);break;
      case 'create':go('form');break;
      case 'view':go('detail',i);break;
      case 'edit':go('form',i);break;
      case 'list':go('list');break;
      case 'back':page==='form'&&from==='detail'&&idx>=0?go('detail',idx):go('list');break;
      case 'prev':offset=Math.max(0,offset-size);renderTable();break;
      case 'next':offset+=size;renderTable();break;
      case 'filter':filter=data.fields[statusColumn()]?.options[+btn.dataset.option-1]||'';offset=0;render();break;
      case 'clear':filter='';query='';offset=0;render();break;
      case 'save':{
        const next=clone(data);
        let invalid;
        const row=data.fields.map((f,k)=>{
          const el=$('#v-input-'+k),v=el.value.trim();
          if(!invalid&&!validCell(f,v))invalid={el,msg:'请'+(v?'检查':'填写')+'「'+f.label+'」'+(v&&f.type==='number'?'，需要十进制数字':'')};
          return v;
        });
        if(invalid){$('#v-error').textContent=invalid.msg;invalid.el.focus();return}
        const pos=idx<0?next.rows.length:idx;next.rows[pos]=row;
        if(next.system){
          const s=next.system,k=statusColumn();
          s.owners[pos]=$('#sys-owner').value;
          if(k>=0){
            const clear=s.moves.some(m=>m[1]===row[k]&&m[3]==='clear');
            if(clear&&row[k]!==data.rows[idx]?.[k])s.owners[pos]='';
            const loan=/图书|书籍|馆藏|桌游|借阅/.test(data.entity+data.title)&&s.moves.some(m=>m[0]===row[k]&&m[3]==='clear'&&s.moves.some(t=>t[0]===m[1]&&t[1]===row[k]&&t[3]==='pick'));
            if(loan&&!s.owners[pos]){$('#v-error').textContent='请选择'+s.role;return}
          }
          log(next,pos,idx<0?'新增':'编辑',s.owners[pos]);
        }
        try{commit(next,data.navigation.save,data.navigation.save==='list'?-1:pos)}catch(err){$('#v-error').textContent=err.message}
        break;
      }
      case 'delete':askDelete=true;render();break;
      case 'keep':askDelete=false;render();break;
      case 'remove':{const next=clone(data);if(next.system){log(next,idx,'删除',next.system.owners[idx]);next.system.owners.splice(idx,1)}next.rows.splice(idx,1);commit(next,'list');break}
    }
  };
  render();
  function updateTitles(next){
    if(data.system&&next.system)for(const k of ['role','desk','home','report'])data.system[k]=next.system[k];
    data={...data,title:next.title,entity:next.entity,pages:next.pages,accent:next.accent,design:next.design,navigation:next.navigation};
    const draft=page==='form'?data.fields.map((_,k)=>$('#v-input-'+k).value):null;
    const owner=$('#sys-owner')?.value;const scroll=root.scrollTop;
    render();
    if(draft)draft.forEach((value,k)=>$('#v-input-'+k).value=value);
    if(owner&&$('#sys-owner'))$('#sys-owner').value=owner;
    if(page==='form')$('#v-input-'+statusColumn())?.onchange?.();
    root.scrollTop=scroll;
  }
  return {go,updateTitles};
}
