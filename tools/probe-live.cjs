// 브라우저 검사를 실제 시간으로 돌린다: node tools/probe-live.cjs [--force-prefers-reduced-motion]
const {spawn}=require('child_process');const flags=process.argv.slice(2), dir=require('path').resolve(__dirname,'..').replace(/\\/g,'/');const t0=Date.now();
const b=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required','--user-data-dir='+require('path').join(require('os').tmpdir(),'eau-probe'),'--remote-debugging-port=9379','--window-size=1400,900',...flags,'file:///'+dir+'/test/probe.html'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{let t;for(let i=0;i<40&&!t;i++){await wait(250);try{t=(await(await fetch('http://127.0.0.1:9379/json')).json()).find(x=>x.type==='page'&&x.url.includes('probe'))}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const p={};ws.onmessage=e=>{const m=JSON.parse(e.data);p[m.id]?.(m.result)};
const call=(method,params={})=>new Promise(r=>{p[++id]=r;ws.send(JSON.stringify({id,method,params}))});let o='';
while(Date.now()-t0<50000){await wait(1000);o=(await call('Runtime.evaluate',{expression:`document.getElementById('out').textContent`,returnByValue:true})).result.value;if(/DONE$/.test(o))break}
const l=o.split('\n');console.log(dir,flags.join(' '),((Date.now()-t0)/1000).toFixed(0)+'초',l.filter(x=>/: true/.test(x)).length+' true',/DONE$/.test(o)?'DONE':'미완: '+l.at(-1));l.filter(x=>/: false|ERR/i.test(x)).forEach(x=>console.log('  ',x));
await call('Browser.close');await wait(400);process.exit(0)})();
