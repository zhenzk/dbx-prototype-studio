'use strict';
const accents={indigo:'#6052e8',teal:'#098274',blue:'#2868d8',rose:'#ca4975',amber:'#ab6015'};
const fieldTypes={text:'单行文本',select:'下拉选项',date:'日期',number:'数字',textarea:'多行文本'};
const designOptions={
  style:['视觉风格',{clean:'明亮商务',paper:'暖白书刊',console:'深蓝工业'}],
  nav:['导航位置',{side:'左侧导航',top:'顶部导航'}],
  home:['首页布局',{overview:'快捷办理',gallery:'内容展柜',board:'流程看板',analytics:'数据分析'}],
  list:['记录展示',{table:'数据表格',cards:'信息卡片'}]
};
function designPlan(spec){
  return Object.fromEntries(Object.entries(designOptions).map(([key,[,values]])=>{
    const choice=spec?.[key];
    return [key,typeof choice==='string'&&Object.hasOwn(values,choice)?choice:Object.keys(values)[0]];
  }));
}
const pageKeys=['list','detail','form'];
const clone=value=>JSON.parse(JSON.stringify(value));
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function invariant(ok,message){if(!ok)throw new Error(message)}
function word(value,name,n){
  invariant(typeof value==='string' && value.trim() && value.trim().length<=n && !/[\x00-\x1f\x7f]/.test(value),name+'请填写 1 至 '+n+' 个字符');
  return value.trim();
}
function validCell(field,value) {
  if(!value)return !field.required;
  if(field.type==='select')return field.options.includes(value);
  if(field.type==='date'){
    const d=new Date(value+'T00:00:00Z');
    return /^(?!0000)\d{4}-\d\d-\d\d$/.test(value)&&!isNaN(d)&&d.toISOString().slice(0,10)===value;
  }
  if(field.type==='number')return /^-?\d{1,20}(\.\d{1,12})?$/.test(value);
  return field.type==='textarea'||!value.includes('\n');
}
function normalize(value,generated=false){
  invariant(value?.version===1,'需要 version 为 1 的原型项目');
  const title=word(value.title,'原型名称',24),entity=word(value.entity,'对象名称',10);
  const accent=value.accent??'indigo';
  invariant(typeof accent==='string'&&Object.hasOwn(accents,accent),'不支持的主题色');
  const pages=Object.fromEntries(pageKeys.map(k=>[k,word(value.pages?.[k],'页面名称',24)]));
  invariant(Array.isArray(value.fields)&&value.fields.length>=1&&value.fields.length<=10,'原型需要 1 至 10 个字段');
  const fields=value.fields.map((f,i)=>{
    const label=word(f?.label,'字段 '+(i+1),12);
    const type=f.type;
    invariant(typeof type==='string' && Object.hasOwn(fieldTypes,type),label+' 的字段类型不受支持');
    invariant(i||type==='text','第一列必须为单行文本，用作记录名称');
    invariant(f.required===undefined||typeof f.required==='boolean',label+' 的必填设置无效');
    const out={label,type,required:!i||!!f.required};
    if(type==='select'){
      invariant(Array.isArray(f.options)&&f.options.length>=2&&f.options.length<=10,label+' 需要 2 至 10 个选项');
      out.options=f.options.map(v=>word(v,label+' 的选项',12));
      invariant(new Set(out.options).size===out.options.length,label+' 的选项不能重复');
    }
    return out;
  });
  invariant(new Set(fields.map(f=>f.label)).size===fields.length,'字段名不能重复');
  invariant(Array.isArray(value.rows)&&value.rows.length<=100&&(!generated||value.rows.length>0),'需要模拟记录，最多 100 条');
  const rows=value.rows.map((row,i)=>{
    invariant(Array.isArray(row)&&row.length===fields.length,'第 '+(i+1)+' 行与字段数量不符');
    return row.map((v,j)=>{
      const f=fields[j],prefix='第 '+(i+1)+' 行「'+f.label+'」';
      if(f.type==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER)v=String(v);
      invariant(typeof v==='string'&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(v)&&v.length<=(f.type==='textarea'?500:120),prefix+'需要合法的短文本');
      v=v.trim();
      invariant(validCell(f,v),prefix+(v?'格式或选项不匹配':'不能为空'));
      return v;
    });
  });
  const navigation={row:value.navigation?.row??'detail',save:value.navigation?.save??'detail'};
  invariant(['detail','form'].includes(navigation.row)&&['detail','list'].includes(navigation.save),'页面跳转目标不受支持');
  const output={version:1,title,entity,accent,pages,navigation,fields,rows};
  if(value.system||generated){
    invariant(!value.system||typeof value.system==='object'&&!Array.isArray(value.system),'系统配置格式错误');
    output.design=designPlan(value.design);
    output.system=systemPlan(value.system||{},output);
  }
  invariant(new TextEncoder().encode(JSON.stringify(output)).length<=180*1024,'项目超过 180 KiB，请减少模拟记录');
  return output;
}
const paths={
  stack:'M3 8l9-5 9 5-9 5z M3 12l9 5 9-5M3 16l9 5 9-5',
  list:'M4 5h16v14H4z M4 10h16M9 10v9M4 14.5h16',
  form:'M14 3H5v18h14v-8M10 11l-1 4 4-1 8-8-3-3zM16 5l3 3',
  detail:'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6M9 16h5',
  arrow:'M9 5l7 7-7 7',back:'M19 12H5M11 5l-7 7 7 7',
  down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',plus:'M12 5v14M5 12h14',
  x:'M6 6l12 12M18 6L6 18',search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  check:'M4 12l5 5 11-11',done:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  pie:'M10 3a9 9 0 1 0 11 11H10z M14 2v8h8a9 9 0 0 0-8-8',
  edit:'M4 16l-1 5 5-1L21 7l-4-4zM14 6l4 4',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  spark:'M10 5c1 6 2 7 8 8-6 1-7 2-8 8-1-6-2-7-8-8 6-1 7-2 8-8zM19 2v6M16 5h6',
  tune:'M4 6h7M15 6h5M4 12h2M10 12h10M4 18h10M18 18h2M11 4v4h4V4zM6 10v4h4v-4zM14 16v4h4v-4z',
  export:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
  folder:'M3 6a2 2 0 0 1 2-2h5l3 3h7v4H6L3 20zM3 20h16l3-9h-2',
  play:'M6 4v16l14-8z',desktop:'M3 4h18v13H3z M12 17v3M8 20h8',
  phone:'M7 2h10v20H7z M11 19h2',
  undo:'M9 5L3 11l6 6M3 11h10c6 0 8 3 8 8',redo:'M15 5l6 6-6 6M21 11H11c-6 0-8 3-8 8',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  link:'M10 14l4-4M13 6l2-2a4 4 0 0 1 6 6l-3 3a4 4 0 0 1-6 0M11 18l-2 2a4 4 0 0 1-6-6l3-3a4 4 0 0 1 6 0',
  shield:'M12 2L4 5v7q0 6 8 10 8-4 8-10V5zM8 12l3 3 5-6',
  windows:'M4 3h12v12H4z M9 15v6h11V9h-4',code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  bolt:'M14 2L4 14h7l-1 8 10-13h-7z',
  home:'M3 10l9-7 9 7v10h-7v-6h-4v6H3z',
  photo:'M3 4h18v16H3zM3 16l5-5 4 4 4-4 5 5M14 8h.1',
  box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5',
  ring:'M8 16a6 6 0 1 1 8-8 6 6 0 1 1-8 8zM8 8a6 6 0 1 1 8 8',
  chart:'M4 20V9M10 20V4M16 20v-7M22 20V7',
  more:'M5 12h.3M12 12h.3M19 12h.3'
};
function icon(name,size=16){
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
if(typeof module!=='undefined')module.exports={normalize,esc,validCell};

function systemPlan(spec,doc){
  const book=/图书|书籍|馆藏|桌游|借阅/.test(doc.entity+doc.title);
  const text=(v,d)=>word(v??d,'模块名称',16);
  const state=doc.fields.find(f=>f.type==='select'&&f.label===spec.state)
    ||doc.fields.find(f=>f.type==='select'&&/状态|阶段|进度/.test(f.label))
    ||doc.fields.find(f=>f.type==='select');
  const opts=state?.options||[];
  const people=spec.people??['苏云','陈冬','陆洲','章青','许禾'];
  invariant(Array.isArray(people)&&people.length>0&&people.length<=80,'关联人员需要 1 至 80 人');
  const names=people.map(p=>word(p,'人员名称',16));
  invariant(new Set(names).size===names.length,'关联人员名称不能重复');
  const free=opts.find(x=>/可借|在馆|空闲|可用/.test(x));
  const borrowed=opts.find(x=>/借出|在借|借阅中/.test(x));
  const lending=book&&free&&borrowed;
  const fallback=lending?[[free,borrowed,'登记借出','pick'],[borrowed,free,'确认归还','clear']]:
    opts.map((o,i)=>[o,opts[(i+1)%opts.length],'转为'+opts[(i+1)%opts.length],'pick']);
  const moves=spec.moves??fallback;
  invariant(Array.isArray(moves)&&moves.length<=20,'业务操作格式错误');
  const actions=moves.map(m=>{
    invariant(Array.isArray(m)&&opts.includes(m[0])&&opts.includes(m[1])&&m[0]!==m[1]&&['pick','keep','clear'].includes(m[3]),'业务操作需对应状态选项及人员规则');
    return [m[0],m[1],word(m[2],'操作名称',16),m[3]];
  });
  const col=doc.fields.indexOf(state);
  const owners=spec.owners??doc.rows.map((row,i)=>{
    const active=actions.some(m=>m[1]===row[col]&&m[3]==='pick')&&!actions.some(m=>m[1]===row[col]&&m[3]==='clear');
    return active?names[i%names.length]:'';
  });
  invariant(Array.isArray(owners)&&owners.length===doc.rows.length&&owners.every(x=>x===''||names.includes(x)),'关联人员与主记录不匹配');
  const history=spec.history??[];
  invariant(Array.isArray(history)&&history.length<=60,'操作记录最多 60 条');
  return {home:text(spec.home,'工作台首页'),role:text(spec.role,book?'读者':'成员'),desk:text(spec.desk,book?'借阅归还':'业务办理'),
    report:text(spec.report,'统计报表'),landing:spec.landing==='list'?'list':'home',state:state?.label||'',
    people:names,owners:[...owners],moves:actions,history:history.map(r=>{
      invariant(Array.isArray(r)&&r.length===4,'操作记录无效');
      return r.map((v,i)=>word(v,'操作记录',[120,24,16,16][i]));
    })};
}
function sectionNames(d){
  const s=d.system;
  return s?{home:s.home,list:d.pages.list,people:s.role+'管理',desk:s.desk,report:s.report}: {list:d.pages.list};
}
