const briefs=[
  '做一个项目管理页面，展示项目名称、负责人、状态、截止日期。可以搜索、筛选状态，点击查看详情并编辑项目信息。',
  '设计一个客户跟进列表，记录客户名称、联系人、跟进阶段和下次联系日期。支持录入和修改。',
  '做一个采购申请台账，包含物品名称、申请人、数量、审批状态和申请日期。'
];
function sample(index){
  const [entity,title,label,person,state,date,names,options,accent]=[
    ['项目','项目管理','项目名称','负责人','状态','截止日期',['春季品牌视觉升级','移动端会员中心','官网首页改版','线下活动物料设计','产品使用手册','用户调研报告','新品发布会策划','订阅流程优化'],['进行中','待开始','已完成'],'indigo'],
    ['客户','客户跟进','客户名称','联系人','跟进阶段','下次联系',['栖木设计','初夏文创','远山科技','云栖家居','禾谷咖啡','一隅工作室'],['沟通中','待跟进','已签约'],'teal'],
    ['申请','采购管理','物品名称','申请人','审批状态','申请日期',['无线键盘','会议麦克风','显示器支架','文件收纳盒','热敏标签纸','扩展坞'],['审批中','待提交','已通过'],'blue']
  ][index];
  const fields=[{label,type:'text',required:true},{label:person,type:'text',required:true},{label:state,type:'select',options,required:true},{label:date,type:'date',required:true}];
  const rows=names.map((name,i)=>[name,['林晓','陈屿','周宁','顾言','宋然','叶青','方乐','何安'][i],options[[0,2,1,0,0,2,1,0][i]],'2026-12-'+[18,12,23,20,22,10,26,29][i]]);
  if(index===2){fields.splice(2,0,{label:'数量',type:'number',required:true});rows.forEach((r,i)=>r.splice(2,0,String(i+1)))}
  return normalize({version:1,title,entity,accent,pages:{list:entity+'列表',detail:entity+'详情',form:'新建'+entity},fields,rows});
}
if(typeof module!=='undefined')module.exports={sample,briefs};
