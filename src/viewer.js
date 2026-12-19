function mountViewer(root,source,hooks={}){
  let data=normalize(source),page='list',idx=-1,from='list',query='',filter='',offset=0,askDelete=false;
  const size=5;
  const $=s=>root.querySelector(s);
  const action=(id,text,cls='',extra='')=>'<button type="button" class="'+cls+'" data-action="'+id+'" '+extra+'>'+text+'</button>';
  function statusColumn(){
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
    $('#v-rows').innerHTML=(total?'<div class="v-scroll"><table><thead><tr>'+labels+'<th class="v-actions">操作</th></tr></thead><tbody>'+body+'</tbody></table></div>':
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
      '<div class="v-info"><small>'+esc(f.label)+'</small><div>'+(k?showCell(row[k],k,idx):esc(row[k]))+'</div></div>').join('')+'</div><div class="v-foot">'+
      (askDelete?'<strong>确认移除此条模拟记录？</strong>'+action('keep','取消','v-btn')+action('remove','确认删除','v-btn danger'):action('delete',icon('trash',15)+'删除','v-btn danger')+action('list','返回列表','v-btn'))+'</div></div>';
    }
    const fields=data.fields.map((f,k)=>{
      const v=esc(row[k]||''),attrs='id="v-input-'+k+'" '+(f.required?'required':'');
      const input=f.type==='select'?'<select '+attrs+'><option value="">请选择</option>'+f.options.map(x=>'<option '+(x===row[k]?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>':
        f.type==='textarea'?'<textarea '+attrs+' maxlength="500" rows="3">'+v+'</textarea>':'<input '+attrs+' type="'+(f.type==='number'?'text':f.type)+'" '+(f.type==='number'?'inputmode="decimal"':'')+' maxlength="120" value="'+v+'" placeholder="请输入'+esc(f.label)+'">';
      return '<label class="'+(f.type==='textarea'?'v-wide':'')+'"><span>'+esc(f.label)+(f.required?'<em> *</em>':'')+'</span>'+input+'</label>';
    }).join('');
    return header+'<div class="v-panel"><div class="v-grid">'+fields+'</div><div id="v-error" role="alert"></div><div class="v-foot">'+action('back','取消','v-btn')+action('save',icon('check')+(editing?'保存修改':'确认创建'),'v-btn solid')+'</div></div>';
  }
  function render(){
    root.classList.add('viewer');
    root.style.setProperty('--a',accents[data.accent]);
    root.innerHTML='<div class="v-content">'+(page==='list'?list():inner())+'</div>';
    if(page==='list')renderTable();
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
        try{commit(next,data.navigation.save,data.navigation.save==='list'?-1:pos)}catch(err){$('#v-error').textContent=err.message}
        break;
      }
      case 'delete':askDelete=true;render();break;
      case 'keep':askDelete=false;render();break;
      case 'remove':{const next=clone(data);next.rows.splice(idx,1);commit(next,'list');break}
    }
  };
  render();
  function updateTitles(next){
    data={...data,title:next.title,entity:next.entity,pages:next.pages,accent:next.accent,navigation:next.navigation};
    const draft=page==='form'?data.fields.map((_,k)=>$('#v-input-'+k).value):null;
    const scroll=root.scrollTop;
    render();
    if(draft)draft.forEach((value,k)=>$('#v-input-'+k).value=value);
    root.scrollTop=scroll;
  }
  return {go,updateTitles};
}
