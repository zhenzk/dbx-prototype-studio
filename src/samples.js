const briefs=[
  '做一个项目管理页面，展示项目名称、负责人、状态、截止日期。可以搜索、筛选状态，点击查看详情并编辑项目信息。',
  '设计一个客户跟进列表，记录客户名称、联系人、跟进阶段和下次联系日期。支持录入和修改。',
  '做一个采购申请台账，包含物品名称、申请人、数量、审批状态和申请日期。'
];
briefs.push('做一个图书馆管理系统，首页展示可借库存和借出数量，管理读者、办理借阅归还并查看统计报表。');
function sample(index){
  if(index===3)return normalize({
    version:1,title:'青屿图书馆',entity:'图书',accent:'teal',
    pages:{list:'馆藏管理',form:'新增图书',detail:'馆藏详情'},
    fields:[{type:'text',label:'书名'},{type:'text',label:'馆藏编号',required:true},
      {type:'select',label:'分类',options:['文学','艺术','科学','历史'],required:true},
      {type:'text',label:'馆区'},{type:'select',label:'借阅状态',options:['可借','借出'],required:true}],
    rows:['岛屿来信','纸上的城市','一颗星的旅行','古桥手记','山间日记','色彩档案','海岸线','旧城地图','月光书店','造物笔记','松林来客','漫游星河'].map((v,i)=>
      [v,'QY-'+(1001+i),['文学','艺术','科学','历史'][i%4],i%3?'一楼东区':'二楼西区',[1,3,4,7,10].includes(i)?'借出':'可借']),
    system:{home:'馆务首页',role:'读者',desk:'借阅归还',report:'馆藏分析',state:'借阅状态',
      people:['林晓','许禾','陆洲','程一','顾言','简宁'],history:[['旧城地图','登记借出','许禾','借出'],['古桥手记','登记借出','程一','借出'],['海岸线','确认归还','简宁','可借']]}
  });
  const [entity,title,label,person,state,date,names,options,accent]=[
    ['项目','项目管理','项目名称','负责人','状态','截止日期',['春季品牌视觉升级','移动端会员中心','官网首页改版','线下活动物料设计','产品使用手册','用户调研报告','新品发布会策划','订阅流程优化'],['进行中','待开始','已完成'],'indigo'],
    ['客户','客户跟进','客户名称','联系人','跟进阶段','下次联系',['栖木设计','初夏文创','远山科技','云栖家居','禾谷咖啡','一隅工作室'],['沟通中','待跟进','已签约'],'teal'],
    ['申请','采购管理','物品名称','申请人','审批状态','申请日期',['无线键盘','会议麦克风','显示器支架','文件收纳盒','热敏标签纸','扩展坞'],['审批中','待提交','已通过'],'blue']
  ][index];
  const fields=[{label,type:'text',required:true},{label:person,type:'text',required:true},{label:state,type:'select',options,required:true},{label:date,type:'date',required:true}];
  const rows=names.map((name,i)=>[name,['林晓','陈屿','周宁','顾言','宋然','叶青','方乐','何安'][i],options[[0,2,1,0,0,2,1,0][i]],'2026-12-'+[18,12,23,20,22,10,26,29][i]]);
  if(index===2){fields.splice(2,0,{label:'数量',type:'number',required:true});rows.forEach((r,i)=>r.splice(2,0,String(i+1)))}
  return normalize({version:1,title,entity,accent,system:{landing:'list',role:['团队成员','跟进人','审批人'][index],desk:['项目推进','客户跟进','采购审批'][index],moves:[[['待开始','进行中','启动项目','pick'],['进行中','已完成','交付项目','keep'],['已完成','待开始','重新立项','clear']],[['待跟进','沟通中','开始跟进','pick'],['沟通中','已签约','登记签约','keep']],[['待提交','审批中','提交审批','pick'],['审批中','已通过','批准','keep'],['审批中','待提交','退回修改','clear']]][index]},pages:{list:entity+'列表',detail:entity+'详情',form:'新建'+entity},fields,rows});
}
if(typeof module!=='undefined')module.exports={sample,briefs};
