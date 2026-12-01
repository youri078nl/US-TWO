const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
test('complete 258-card deck and original image assets are present',()=>{
 const catalog=JSON.parse(read('catalog/quest-full-258.json'));
 assert.equal(catalog.ordinary.length,240);assert.equal(catalog.superdates.length,18);
 assert.equal(new Set(catalog.ordinary.map(x=>x.id)).size,240);
 assert.equal(fs.readdirSync(path.join(dir,'assets/cards')).filter(x=>/\.(jpg|png|webp)$/i.test(x)).length,258);
 for(const f of ['assets/us-two-user-pawn.png','assets/us-two-user-board.png','assets/approved-youri-kim.webp','assets/approved-pepsi.webp'])assert.ok(fs.statSync(path.join(dir,f)).size>100);
});
test('manifest is installable and points to the same release scope',()=>{
 const m=JSON.parse(read('manifest.webmanifest'));
 assert.equal(m.display,'standalone');assert.equal(m.start_url,'./');assert.equal(m.scope,'./');
 assert.ok(m.icons.some(x=>x.sizes==='192x192'));assert.ok(m.icons.some(x=>x.sizes==='512x512'));
 for(const icon of m.icons)assert.ok(fs.existsSync(path.join(dir,icon.src)));
});
test('every versioned shell asset exists and is precached under exact URL',()=>{
 const html=read('index.html'),worker=read('service-worker.js');
 const shell=JSON.parse(worker.match(/const SHELL=(\[[^\n]+\]);/)[1]);
 const assets=[...html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css)\?v=100rc3)"/g)].map(m=>m[1]);
 assert.ok(assets.length>=15);
 for(const asset of assets){assert.ok(shell.includes(asset),asset);assert.ok(fs.existsSync(path.join(dir,asset.split('?')[0])),asset);}
 for(const asset of shell)assert.ok(fs.existsSync(path.join(dir,asset.split('?')[0])),asset);
 assert.ok(read('app.js').includes("version: '1.0.0-rc.3'"));assert.ok(worker.includes('v1.0.0-rc.3'));
});
test('shared board uses server revision, no per-device pawn replacement, and four location shortcuts',()=>{
 const board=read('quest-board.js'),world=read('quest-world-images.js'),html=read('index.html');
 assert.ok(board.includes('serverRevision<lastServerRevision'));
 assert.ok(board.includes('renderedStep,renderedWorld'));
 assert.ok(!board.includes('const file=await stored(key);'));
 assert.ok(world.includes("return pair+'/world-'+n;"));
 assert.ok(world.includes('memory.set(key,blob)'));
 assert.ok(world.includes('await access(key,blob).catch(()=>{})'));
 for(const x of ['living','beach','airport','forest'])assert.ok(html.includes('data-quick-location="'+x+'"'));
});

test('custom dates use the existing invitation path, without sending on selection',()=>{
 const html=read('index.html'),app=read('app.js');
 const panel=html.slice(html.indexOf('id="discover-panel"'),html.indexOf('id="dates-panel"'));
 assert.ok(panel.includes('id="custom-date-form"'));
 assert.ok(panel.includes('id="custom-date-title" type="text" maxlength="120" required'));
 assert.ok(app.includes("addEventListener('submit',chooseCustomDate)"));
 const calls=[],notices=[];
 const field={value:'  Samen naar de bioscoop  '};
 const state={working:false};
 let prevented=0;
 const ctx={state,$:()=>field,toast:x=>notices.push(x),window:{USTwoDateBridge:{choose:x=>calls.push(x)}}};
 vm.runInNewContext(app.slice(app.indexOf('function chooseCustomDate('),app.indexOf('// Read-only date discovery routes;')),ctx);
 const submit=()=>ctx.chooseCustomDate({preventDefault:()=>prevented++});
 submit();
 assert.equal(calls.length,1);assert.equal(calls[0].title,'Samen naar de bioscoop');assert.equal(calls[0].minutes,60);assert.equal(calls[0].source,'custom');
 field.value='   ';submit();assert.equal(calls.length,1);assert.equal(notices.length,1);
 field.value='a'.repeat(121);submit();assert.equal(calls.length,1);
 field.value='Eigen date';state.working=true;submit();assert.equal(calls.length,1);assert.equal(prevented,4);
 const bridge=app.slice(app.indexOf('window.USTwoDateBridge=Object.freeze'),app.indexOf('async function syncAll'));
 assert.ok(bridge.includes("if(!paired())"));assert.ok(bridge.includes("setTab('dates')"));assert.ok(!bridge.includes('rpc('));
 assert.ok(app.includes("rpc('us_propose_date'"));
 assert.ok(app.includes('clearDateDrafts();updateDateConflictWarning()'));
});

test('rc3 card selection uses canonical ID and question submission checks displayed revision',()=>{
 const pilot=read('quest-pilot.js'),deck=read('quest-full-deck.js'),questions=read('quest-questions.js'),html=read('index.html');
 assert.ok(pilot.includes('artFor?.(c.id)'));assert.ok(deck.includes('c.id===id'));assert.ok(pilot.includes('dateId:c.id,mode'));
 assert.ok(questions.includes("$('quest-question-answer').hidden=!canAnswer"));assert.ok(questions.includes("phase!=='question_review'||!question.can_review"));assert.ok(pilot.includes('server.revision!==displayedRevision'));
 assert.ok(html.includes('id="quest-question-answer-label"'));assert.ok(html.indexOf('id="quest-pilot-instructions"')<html.indexOf('id="quest-schedule-heading"'));
});
