// Synthetic, local-only Chat Completions fixture. No credential is read or accepted.
const http = require('node:http');
function serve(port=0) {
  const requests=[];
  const server=http.createServer((req,res)=>{
    if(req.method!=='POST'||req.url!=='/v1/chat/completions'||req.headers.authorization) return res.writeHead(400).end();
    let body='';
    req.setEncoding('utf8');
    req.on('data',chunk=>{body+=chunk;if(body.length>24000)req.destroy()});
    req.on('end',()=>{
      try{
        const {model,messages,stream}=JSON.parse(body);
        if(model!=='studio-mock'||stream!==false||messages.length!==2||messages[0].role!=='system'||messages[1].role!=='user') throw Error();
        const brief=messages[1].content;
        requests.push({length:brief.length,fixture:brief.includes('图书'),onlyPrompt:!body.includes('春季品牌')});
        if(brief.includes('返回错误'))return res.writeHead(429).end('untrusted body');
        const entity=brief.includes('图书')?'图书':'预约';
        const book=entity==='图书';
        const project={version:1,title:entity+'管理',entity,accent:'teal',
          pages:{list:entity+'列表',detail:entity+'详情',form:'新增'+entity},
          fields:[{label:book?'书名':'事项',type:'text',required:true},{label:book?'馆区':'地点',type:'text'},{label:book?'入馆日期':'日期',type:'date'},{label:'状态',type:'select',required:true,options:book?['可借','借出']:['待确认','已确认']}],
          rows:Array.from({length:6},(_,i)=>[book?['月光档案','海风集','远山来信','纸上城市','星岛手记','云朵图鉴'][i]:'参观 '+(i+1),i%2?'北馆':'南馆','2026-10-1'+i,(book?['可借','借出']:['待确认','已确认'])[i%2]])};
        if(brief.includes('采购')){
          project.title='采购中心';project.entity='申请';
          project.pages={list:'采购清单',detail:'采购详情',form:'发起采购'};
          project.fields[0].label='物料';project.fields[1].label='部门';
          project.fields[3].options=['待提交','审核中','已批准'];
          project.rows=[['投影仪','设计部','2026-10-01','待提交'],['阅读灯','行政部','2026-10-02','审核中']];
          project.design={style:'console',nav:'top',home:'board',list:'cards'};
          project.system={home:'采购概览',role:'审批人',desk:'采购审批',report:'采购分析',state:'状态',people:['小澄','小海'],
            moves:[['待提交','审核中','提交审批','pick'],['审核中','已批准','批准','keep'],['审核中','待提交','退回','clear']]};
        }
        if(brief.includes('异常结构')) project.fields[0].type='script';
        const respond=()=>{if(!res.destroyed)res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({choices:[{message:{role:'assistant',content:JSON.stringify(project)},finish_reason:'stop'}]}))};
        if(brief.includes('慢响应'))setTimeout(respond,1600);else respond();
      }catch{res.writeHead(400).end()}
    });
  });
  return new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',()=>resolve({server,requests,port:server.address().port})));
}
module.exports={serve};
if(require.main===module)serve(Number(process.argv[2])||5189).then(({port})=>console.log('Local mock only: http://127.0.0.1:'+port+'/v1  (studio-mock)'));
