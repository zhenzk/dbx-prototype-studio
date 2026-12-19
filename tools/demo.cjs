const {serve}=require('./mock.cjs');
const {spawn}=require('node:child_process');
const path=require('node:path');
(async()=>{
 const mock=await serve();
 const env={...process.env,DBX_PROTOTYPE_MODEL:'studio-mock',DBX_PROTOTYPE_BASE_URL:'http://127.0.0.1:'+mock.port+'/v1'};
 delete env.DBX_PROTOTYPE_API_KEY;
 console.log('Local fixture only. Use a fictional brief containing 图书 or 预约.');
 const child=spawn(process.execPath,[path.resolve(env.DBX_PLUGIN_SDK_ROOT,'../bin/dbx-plugin.js'),'dev','--path','.','--port',process.argv[2]||'5190'],{stdio:'inherit',env,windowsHide:true});
 child.on('exit',code=>{mock.server.close();process.exitCode=code??0});
})();
