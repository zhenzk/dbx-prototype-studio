const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {normalize,esc}=require('../src/model.js');
const sample=new Function(fs.readFileSync('src/model.js','utf8')+'\n'+fs.readFileSync('src/samples.js','utf8')+'\nreturn sample')();
test('all four editable examples round-trip without precision loss',()=>{
 for (let i=0;i<4;i++){const doc=sample(i);assert.deepEqual(normalize(JSON.parse(JSON.stringify(doc)),true),doc)}
});
test('only declared data properties pass normalization',()=>{
 const doc=sample(1),trusted=structuredClone(doc);
 doc.fn='do not run';doc.fields[0].url='test';doc.html='<i>discarded</i>';doc.pages.script='ignored';
 assert.deepEqual(normalize(doc),trusted);
 assert.equal(esc('</script>"&\''),'&lt;/script&gt;&quot;&amp;&#39;');
});
test('reject wrong versions, prototype keys, shapes and invalid values',()=>{
 for(const mutate of [
   p=>p.version=2,p=>p.accent='constructor',p=>p.fields[0].type='__proto__',p=>p.fields[0].type='number',p=>p.navigation.row='redirect',
   p=>p.rows[1].pop(),p=>p.fields[1].label=p.fields[0].label,p=>p.fields[1].type='html',p=>p.pages=null,
   p=>p.rows[0][2]='unknown',p=>p.rows[0][3]='2026-02-30',p=>p.rows[0][0]='  ',p=>p.rows[0][1]=null,
   p=>p.rows[0][0]='z'.repeat(121),p=>p.fields[2].options.push('已完成'),p=>p.rows=Array(101).fill(p.rows[0]),
 ]){
   const doc=sample(0);mutate(doc);assert.throws(()=>normalize(doc),String(mutate));
 }
});
test('numeric, empty and oversized projects are checked',()=>{
 const p=sample(2);delete p.system;p.rows[0][2]=123;assert.equal(normalize(p).rows[0][2],'123');
 p.rows[0][2]='00100000000000000001';assert.equal(normalize(p).rows[0][2],p.rows[0][2]);
 p.rows[0][2]='3e5';assert.throws(()=>normalize(p));
 p.rows=[];assert.equal(normalize(p).rows.length,0);assert.throws(()=>normalize(p,true));
 p.fields.push({label:'说明',type:'textarea'},{label:'内容',type:'textarea'});
 p.rows=Array(90).fill(['样例','成员','1','审批中','2026-12-01','字'.repeat(500),'字'.repeat(500)]);
 assert.throws(()=>normalize(p),/180 KiB/);
});
test('built views compile, are self-contained and expose no DB or iframe network API',()=>{
 const manifest=JSON.parse(fs.readFileSync('manifest.json'));assert.deepEqual(manifest.permissions,[]);
 assert.deepEqual(manifest.contributions.map(c=>c.type),['workbench']);
 for(const file of ['ui/index.html','backend/standalone.html']){
  const html=fs.readFileSync(file,'utf8');new Function(html.split('<script>')[1].split('</script>')[0]);
  assert.doesNotMatch(html,/localStorage|sessionStorage|openConversation|fetch\(|XMLHttpRequest|\.queryData\(|<script[^>]+src=/);
 }
 assert.doesNotMatch(fs.readFileSync('backend/standalone.html','utf8'),/dbxPlugin|DBX_PROTOTYPE_|studio\/generate/);
});
