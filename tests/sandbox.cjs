const {chromium}=require(process.env.STUDIO_PLAYWRIGHT+'/playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {serve}=require('../tools/mock.cjs');
const output=path.resolve('output/playwright');
fs.mkdirSync(output,{recursive:true});
const report=[];
function pass(name){report.push(name);console.log('PASS',name)}
let browser,host,mock,page;
(async()=>{
  const project=path.resolve('output/verified');
  const manifest=JSON.parse(fs.readFileSync(path.join(project,'manifest.json')));
  const {startDevelopment}=await import(pathToFileURL(path.resolve(process.env.DBX_PLUGIN_SDK_ROOT,'../dev-runtime/runtime.mjs')));
  mock=await serve();
  delete process.env.DBX_PROTOTYPE_API_KEY;
  process.env.DBX_PROTOTYPE_MODEL='studio-mock';
  process.env.DBX_PROTOTYPE_BASE_URL='http://127.0.0.1:'+mock.port+'/v1';
  process.env.DBX_PROTOTYPE_EXPORT_DIR=path.join(output,'exports');
  host=await startDevelopment({project,backend:manifest.entrypoints.backend.executable,port:0,dataDir:path.resolve('.dbx-dev-test')});
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1600,height:1060},locale:'zh-CN',acceptDownloads:true});
  const errors=[],nonLocal=[];
  context.setDefaultTimeout(4800);
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await context.route('**/*',route=>{
    const url=route.request().url();
    if(url.startsWith(host.origin+'/')||url.startsWith('file:'))return route.continue();
    nonLocal.push(url.split('?')[0]);return route.abort();
  });
  page=await context.newPage();
  await page.goto(host.origin);
  await page.getByRole('button',{name:'原型工作室',exact:true}).click();
  const el=page.locator('iframe[title="原型工作室"]');
  const f=el.contentFrame(),q=s=>f.locator(s),click=s=>q(s).first().click();
  const button=name=>f.getByRole('button',{name,exact:true}).click();
  const visible=async s=>q(s).first().waitFor({state:'visible'});
  const has=async(s,t)=>q(s).filter({hasText:t}).first().waitFor({state:'visible'});
  await has('#service','模拟接口');
  await click('#setup');
  await q('#api-base').fill('http://example.invalid/v1');
  await button('保存设置');await has('#modal-error','HTTPS');
  await q('#api-base').fill('http://127.0.0.1:'+mock.port+'/v1/chat/completions');
  await q('#api-model').fill('studio-mock');
  await button('保存设置');await q('#modal').waitFor({state:'hidden'});
  await click('#setup');assert.equal(await q('#api-key').inputValue(),'');
  assert.equal(await q('#api-base').inputValue(),'http://127.0.0.1:'+mock.port+'/v1');
  await click('#dismiss');
  pass('Encrypted in-workbench settings, URL validation, no inherited credential or network on save');
  assert.equal(await el.getAttribute('sandbox'),'allow-scripts');
  assert.equal(await q('body').evaluate(()=>{try{void window.localStorage;return false}catch{return true}}),true);
  assert.equal(mock.requests.length,0);
  pass('DBX Dev Host sandbox, no localStorage, no background generation');
  await el.screenshot({path:path.join(output,'studio.png')});
  await click('#narrow');await visible('.mobile');assert.ok((await q('#viewer').boundingBox()).width<=390);
  await click('#wide');await click('[data-action=next]');await has('#viewer','新品发布会');
  await click('[data-action=prev]');
  await q('input[type=search]').fill('移动端');assert.equal(await q('tbody tr').count(),1);
  await q('input[type=search]').fill('');await q('#v-filter').selectOption('已完成');
  assert.equal(await q('tbody tr').count(),2);await click('[data-option="0"]');
  pass('mobile width, pagination, search and status filtering');
  await click('[data-page=form]');await click('[data-action=save]');await has('#v-error','项目名称');
  await q('#v-input-0').fill('虚构体验项目');await q('#v-input-1').fill('成员甲');
  await q('#v-input-2').selectOption('待开始');await q('#v-input-3').fill('2026-11-09');
  await click('[data-action=save]');await has('.v-panel','虚构体验项目');
  await click('[data-action=edit]');await q('#v-input-0').fill('模拟评审');await click('[data-action=save]');
  await has('.v-panel','模拟评审');await click('[data-action=delete]');await click('[data-action=remove]');
  await has('.v-pager','共 8 条');await click('#undo');await has('.v-pager','共 9 条');
  await click('#redo');await has('.v-pager','共 8 条');
  pass('required field, create, detail, edit, delete, undo and redo');
  await click('#present');await click('[data-action=view]');await click('[data-action=delete]');await click('[data-action=remove]');
  await has('.v-pager','共 7 条');await click('#reset');await has('.v-pager','共 8 条');
  await click('[data-action=view]');await click('[data-action=delete]');await click('[data-action=remove]');await click('#present');await has('.v-pager','共 8 条');
  pass('presentation edits discarded on reset and exit');
  await click('#design');await q('#page-list').fill('创意看板');await q('#page-list').press('Enter');await has('#viewer h1','创意看板');
  await click('[data-color=rose]');await click('#add-field');await q('#label').fill('排序');await q('#type').selectOption('number');
  await q('#position').selectOption('1');await button('应用字段');await has('thead','排序');assert.equal(await q('th').nth(1).textContent(),'排序');
  await click('[data-field="1"]');await button('删除字段');await button('确认删除');assert.equal(await q('th').count(),5);
  await q('#nav-row').selectOption('form');await q('#nav-save').selectOption('list');
  await click('[data-action=open]');await q('#v-input-0').fill('虚构草稿');
  await click('[data-color=teal]');assert.equal(await q('#v-input-0').inputValue(),'虚构草稿');
  await click('[data-action=save]');await has('tbody','虚构草稿');
  pass('custom row and post-save routes, draft survives switching colors');
  await click('#compose');await click('[data-sample="1"]');await has('#viewer','客户列表');
  pass('page title, accent, field add, reorder, delete and local examples');
  async function go(brief){
    await q('#brief').fill(brief);await click('#generate');await has('#dialog-title','确认生成');
    await button('确认发送');
  }
  await q('#brief').fill('图书借阅虚构示例');await click('#generate');await button('取消');
  assert.equal(mock.requests.length,0);
  await go('生成虚构图书登记列表，含状态、馆区和入馆日期');
  await has('#viewer h1','图书列表');await has('#origin','模拟接口');
  assert.equal(mock.requests.length,1);assert.ok(mock.requests[0].onlyPrompt&&mock.requests[0].fixture);
  pass('UI confirmation → packaged Go Sidecar → no-key loopback mock → validated generated pages');
  await go('异常结构');await has('#dialog-title','生成未完成');await button('返回修改');await has('#viewer h1','图书列表');
  await go('返回错误');await has('#body','429');await button('返回修改');
  await go('慢响应');await button('取消生成');await has('#viewer h1','图书列表');
  pass('invalid model schema, HTTP errors and cancellation preserve the current project');
  await click('#design');await q('#title').fill('图书原型');await q('#title').press('Enter');await click('#compose');
  await click('[data-action=edit]');await q('#v-input-0').fill('虚构图书 </script><b>文本</b>');await click('[data-action=save]');
  await has('.v-panel','</script><b>文本</b>');await click('[data-action=list]');
  async function save(kind){
    await click('#export');await button(kind==='html'?'导出 HTML':'保存 JSON');
    await visible('#output-path');
    const file=await q('#output-path').innerText();
    assert.equal(path.dirname(file),process.env.DBX_PROTOTYPE_EXPORT_DIR);assert.ok(file.endsWith('.'+kind));
    const data=fs.readFileSync(file,'utf8');
    assert.doesNotMatch(data,/DBX_PROTOTYPE_|studio-mock|慢响应|入馆日期和馆区|<\/script><b>文本/);
    await button('完成');return file;
  }
  const html=await save('html'),json=await save('json');
  assert.equal(JSON.parse(fs.readFileSync(json,'utf8')).title,'图书原型');
  const standalone=await context.newPage();
  await standalone.goto(pathToFileURL(html).href);
  await standalone.getByText('虚构图书 </script><b>文本</b>',{exact:true}).first().click();
  await standalone.locator('[data-action=edit]').click();await standalone.locator('#v-input-0').fill('已编辑图书');await standalone.locator('[data-action=save]').click();
  assert.ok((await standalone.locator('.v-panel').innerText()).includes('已编辑图书'));
  await standalone.locator('#reset').click();assert.ok(!(await standalone.locator('#viewer').innerText()).includes('已编辑图书'));
  pass('Sidecar HTML and JSON exports, escaped untrusted text, offline interaction and reset');
  await click('[data-sample="2"]');await click('#open');await q('#file').setInputFiles(json);await q('#source').evaluate(el=>new Promise((resolve,reject)=>{let i=0;const poll=()=>el.value?resolve():++i===50?reject(Error('JSON read timed out')):setTimeout(poll,20);poll()}));
  await button('打开项目');await has('#viewer','图书列表');await has('#project-name','图书原型');
  await click('#compose');await click('#setup');await button('查看提示词');
  assert.match(await q('#prompt-output').inputValue(),/JSON/);
  await button('导入 JSON');await q('#source').fill('{"version":2}');await button('打开项目');await has('#modal-error','version');await click('#dismiss');
  pass('JSON file re-import, manual prompt and invalid import handling');
  await click('[data-sample="0"]');await click('#narrow');await click('[data-page=detail]');
  await page.getByRole('button',{name:'深色主题'}).click();await visible('html[data-mode=dark]');
  await el.screenshot({path:path.join(output,'dark-mobile.png')});
  await page.setViewportSize({width:1280,height:800});await click('#wide');await click('[data-page=form]');await click('#design');
  await el.screenshot({path:path.join(output,'form.png')});
  pass('host dark theme, narrow device display and smaller workbench');
  const studio=await context.newPage();await studio.goto(pathToFileURL(path.resolve('output/原型工作室.html')).href);
  const direct=async (kind,label='项目管理示例')=>{
    await studio.locator('#export').click();const download=studio.waitForEvent('download');
    await studio.getByRole('button',{name:kind==='html'?'导出 HTML':'保存 JSON'}).click();
    const result=await download;const file=path.resolve('output',label+'.'+kind);
    await result.saveAs(file);return file;
  };
  const preview=await direct('html');await direct('json');
  await studio.goto(pathToFileURL(preview).href);await studio.locator('[data-action=create]').click();
  assert.ok(await studio.locator('#v-input-0').isVisible());
  pass('standalone editor saves interactive HTML and JSON via browser download');
  const offline=pathToFileURL(path.resolve('output/原型工作室.html')).href;
  await studio.goto(offline);
  await studio.locator('#brief').fill('搭建虚构工作坊预约，列表点击直接编辑，保存后返回列表。');
  await studio.locator('#generate').click();
  assert.ok((await studio.locator('#prompt-output').inputValue()).includes('虚构工作坊'));
  await studio.getByRole('button',{name:'导入 JSON'}).click();
  const fence=String.fromCharCode(96).repeat(3);
  await studio.locator('#source').fill(fence+'json\n'+fs.readFileSync('tests/booking.json','utf8')+'\n'+fence);
  await studio.getByRole('button',{name:'打开项目'}).click();
  const custom=await direct('html','工作坊预约示例');
  await direct('json','工作坊预约示例');
  await studio.goto(pathToFileURL(custom).href);
  await studio.locator('[data-action=open]').first().click();
  await studio.locator('#v-input-2').fill('11');await studio.locator('[data-action=save]').click();
  assert.equal(await studio.locator('tbody tr').first().locator('td').nth(2).textContent(),'11');
  pass('offline manual prompt, fenced JSON fixture, custom routes in exported HTML');
  const bridge=await context.newPage();
  await bridge.addInitScript(()=>{
    window.capture={parts:[],closed:false};
    window.dbxPlugin={ready:Promise.resolve({}),capabilities:{fileTransfer:{beginSave:true}},
      invoke:async()=>({enabled:false}),
      fileTransfer:{
        beginSave:async spec=>{window.capture.size=spec.size;return {handleId:'local',chunkBytes:2100}},
        write:async(id,offset,bytes)=>{
          if(offset!==window.capture.parts.length||bytes.length>2100)throw Error('bad offset');
          window.capture.parts.push(...bytes);return {written:bytes.length,nextOffset:offset+bytes.length};
        },
        finish:async()=>{window.capture.closed=true}
      }
    };
  });
  await bridge.goto(offline);
  await bridge.locator('#export').click();await bridge.getByRole('button',{name:'导出 HTML'}).click();
  await bridge.waitForFunction(()=>window.capture.closed);
  const saved=await bridge.evaluate(()=>window.capture);
  assert.equal(saved.size,saved.parts.length);assert.deepEqual(Buffer.from(saved.parts),fs.readFileSync(preview));
  pass('fileTransfer capability stub receives byte-identical HTML in 2100-byte chunks');
  assert.deepEqual(errors,[]);assert.deepEqual(nonLocal,[]);pass('no page errors or external browser requests');
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({passed:report,fixtureRequests:mock.requests.length},null,2));
})().catch(async e=>{
  console.error(e);process.exitCode=1;
  if(page)await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});
}).finally(async()=>{
  await browser?.close();await host?.close();mock?.server.close();
});
