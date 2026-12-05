'use strict';
const $=id=>document.getElementById(id);
const shapes={
settings:'<path d="m9 3 1-2h4l1 2 2 1 2-1 3 4-2 2v4l2 1-2 5-3-1-2 2-1 2h-4l-1-3-2-1-3 1-2-4 2-2v-3L2 8l3-4 2 1z"/><circle cx="12" cy="11.5" r="3.2"/>',
play:'<path fill="currentColor" stroke="none" d="M6 3v18l15-9z"/>',pause:'<path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/>',next:'<path fill="currentColor" stroke="none" d="M3 4v16l13-8zm14 0h4v16h-4z"/>',
bolt:'<path fill="currentColor" stroke="none" d="M12 1h7l-6 8h6L6 23l3-10H4z"/>',star:'<path fill="currentColor" stroke="none" d="m12 1 3.2 6.8 7.4 1-5.4 5.4 1.2 7.6-6.4-3.6-6.4 3.6 1.2-7.6-5.4-5.4 7.4-1z"/>',
spark:'<path d="m10 3 1.7 5.3L17 10l-5.3 1.7L10 17l-1.7-5.3L3 10l5.3-1.7zM19 2v4m-2-2h4m-2 12v5m-2.5-2.5h5"/>',
wave:'<path d="M1 12h4l3-7 4 14 4-15 3 8h4"/>',spring:'<path d="m4 17 3-3 2 3 2-7 3 5 3-9 3 2M4 5l2 2m12 11 2 2"/>',
drum:'<ellipse cx="12" cy="8" rx="9" ry="3"/><path d="M3 8v9c4 4 14 4 18 0V8M5 10l3 8 3-7 4 8 3-9"/>',
album:'<path d="M3 5h14v14H3zM7 2h14v13"/><circle cx="10" cy="12" r="4"/><path d="M10 12h.1"/>',records:'<path d="M3 6h14v15H3zM7 3h14v14"/><circle cx="10" cy="13.5" r="3.5"/>',
speaker:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',left:'<path d="m14.5 5-7 7 7 7"/>',right:'<path d="m9.5 5 7 7-7 7"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',queue:'<path d="M3 5h16M3 11h11M3 17h8m6-4 5 3-5 4z"/>',
photo:'<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="9" r="1.4"/><path d="m3 17 5-5 3 3 4-6 6 8"/>',plus:'<path d="M12 4v16M4 12h16"/>',note:'<path d="M9 16V5l11-2v11M9 8l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2"/><ellipse cx="17" cy="15" rx="3" ry="2"/>',
trash:'<path d="M3 6h18M9 6V3h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7"/>'};
function icon(name){return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+shapes[name]+'</svg>'}
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i));
const glyphs={D:['11110','11011','11011','11011','11011','11011','11110'],J:['00111','00011','00011','00011','11011','11011','01110'],A:['01110','11011','11011','11111','11011','11011','11011'],V:['11011','11011','11011','11011','11011','01010','00100'],I:['11111','01110','01110','01110','01110','01110','11111']};
let logo='',lx=0;for(const ch of 'DJ DAVI'){if(ch===' '){lx+=3;continue}glyphs[ch].forEach((row,y)=>[...row].forEach((pixel,x)=>{if(pixel==='1')logo+='<rect x="'+(lx+x)+'" y="'+y+'" width="1" height="1"/>'}));lx+=6}
$('wordmark').innerHTML='<svg viewBox="0 0 '+lx+' 8" shape-rendering="crispEdges"><g fill="#695082" transform="translate(0 1)">'+logo+'</g><g fill="#ece5ff">'+logo+'</g></svg>';
let custom=[],selected=null,current=null,queue=[],deck=1,state='idle',player=null;
let level=70,db=null,noticeTimer,fxCtx,photoData=null,photoVersion=0;
let order=[];
function songs(){
  const records=[...custom,...initialRecords], byId=new Map(records.map(s=>[s.id,s]));
  return [...new Set([...order,...byId.keys()])].map(id=>byId.get(id)).filter(Boolean);
}
const find=id=>songs().find(song=>song.id===id);
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el}
function img(src,alt=''){const e=new Image();e.src=src;e.alt=alt;e.draggable=false;return e}
function note(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,3700)}
function renderCards(){const list=$('albums');list.replaceChildren();for(const s of songs()){const btn=node('button','card');btn.dataset.id=s.id;btn.setAttribute('aria-label','Selecionar '+s.title);const cover=node('span','cover');cover.append(img(s.cover));if(s.symbol){const mark=node('span','song-mark',s.symbol);mark.setAttribute('aria-hidden','true');cover.append(mark)}const caption=node('span','caption'),glyph=node('i');glyph.innerHTML=icon('note');caption.append(glyph,node('span','',s.title));btn.append(cover,caption);list.append(btn)}render();arrows()}
function render(){document.querySelectorAll('.card').forEach(b=>{b.classList.toggle('selected',b.dataset.id===selected?.id);b.setAttribute('aria-pressed',String(b.dataset.id===selected?.id))});const drop=$('drop');drop.replaceChildren();const slot=node('span','slot-icon'),s=selected||current;if(s){slot.append(img(s.cover))}else{const i=node('i');i.innerHTML=icon('album');slot.append(i)}drop.append(slot,node('strong','',s?s.title:'Solte a capa aqui'),node('small','',selected?(current?'Toque para pôr na fila':'Toque para tocar'):(current?'Arraste a próxima capa':'para tocar')));
const status={idle:'EM ESPERA',loading:'CARREGANDO',playing:'TOCANDO',paused:'PAUSADO',blocked:'TOQUE PARA TOCAR',error:'SEM SINAL'};$('status').lastElementChild.textContent=status[state];$('status').classList.toggle('live',state==='playing');$('play').innerHTML=icon(state==='playing'?'pause':'play');['deckA','deckB'].forEach((id,i)=>{$(id).classList.toggle('playing',state==='playing'&&deck===i);const label=$(id).querySelector('.label');label.replaceChildren();if(current&&i===deck)label.append(img(current.cover));else if(queue.length&&i!==deck)label.append(img(queue[0].cover));else {const mark=node('i');mark.innerHTML=icon(i?'star':'bolt');label.append(mark)}});
$('queuePanel').hidden=!queue.length;$('queue').replaceChildren();queue.forEach((s,i)=>{const item=node('div','queued'),remove=node('button');remove.innerHTML=icon('close');remove.setAttribute('aria-label','Tirar '+s.title+' da fila');remove.onclick=()=>{queue.splice(i,1);render()};item.append(img(s.cover),node('span','',s.title),remove);$('queue').append(item)})}
function arrows(){const l=$('albums');$('prevCards').disabled=l.scrollLeft<2;$('nextCards').disabled=l.scrollLeft>=l.scrollWidth-l.clientWidth-2}
$('albums').onscroll=arrows;window.addEventListener('resize',arrows);
for(const [id,dir] of [['prevCards',-1],['nextCards',1]])$(id).onclick=()=>{const l=$('albums');l.scrollBy({left:dir*(l.firstElementChild.offsetWidth+parseFloat(getComputedStyle(l).gap)),behavior:'smooth'})};
function select(s){selected=s;render()}
function submit(s){if(!s)return;selected=null;if(!current||state==='error'){start(s)}else{queue.push(s);note(s.title+' entrou na fila');render()}}
$('drop').onclick=()=>{if(selected)submit(selected);else if(current)toggle();else{note('Escolha uma capa na caixa de discos');$('albums').firstElementChild?.focus()}};
let gesture=null,suppress=0;const shelf=$('albums');
shelf.onpointerdown=e=>{const card=e.target.closest('.card');if(!card||e.button!==0)return;gesture={pointer:e.pointerId,card,s:find(card.dataset.id),x:e.clientX,y:e.clientY,left:shelf.scrollLeft,mode:'tap'};card.setPointerCapture(e.pointerId)};
shelf.onpointermove=e=>{const g=gesture;if(!g||e.pointerId!==g.pointer)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if((g.mode==='tap'&&Math.max(Math.abs(dx),Math.abs(dy))>7)||(g.mode==='scroll'&&dy < -26)){g.mode=dy < -26||Math.abs(dx)<=Math.abs(dy)*1.25?'drag':'scroll';shelf.style.scrollSnapType='none';if(g.mode==='drag'){g.ghost=node('div','ghost');g.ghost.append(img(g.s.cover));document.body.append(g.ghost);$('machine').classList.add('dragging')}}
if(g.mode==='scroll'){shelf.scrollLeft=g.left-dx}else if(g.mode==='drag'){g.ghost.style.left=e.clientX+'px';g.ghost.style.top=e.clientY+'px';if(e.clientY<60)window.scrollBy(0,-12)}};
function endGesture(e,cancel){const g=gesture;if(!g||e.pointerId!==g.pointer)return;gesture=null;g.ghost?.remove();$('machine').classList.remove('dragging');shelf.style.scrollSnapType='';if(g.mode!=='tap'){suppress=performance.now()+450;if(g.mode==='drag'&&!cancel){const r=$('machine').getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)submit(g.s)}}}
shelf.onpointerup=e=>endGesture(e,false);shelf.onpointercancel=e=>endGesture(e,true);shelf.onclick=e=>{const card=e.target.closest('.card');if(card&&(e.detail===0||performance.now()>suppress))select(find(card.dataset.id))};
let projector = null, projectionReady = false, playbackWindow = window, offset = 0;
let wantsPlay = true, currentEpoch = 0;
function setProjectionButton() {
  $('projectText').textContent = projector && !projector.closed ? 'Encerrar projeção' : 'Projetar clipe';
}
function readPosition() {
  try { return Number.isFinite(player?.getCurrentTime?.()) ? player.getCurrentTime() : offset; }
  catch { return offset; }
}
function stopOutput() {
  currentEpoch++;
  try { playbackWindow.clearStage(); } catch {}
  player = null;
  $('videoPanel').hidden = true;
}
function standby() {
  if(!projectionReady || !projector || projector.closed) return;
  projector.document.getElementById('standby').hidden = false;
  projector.document.getElementById('title').textContent = 'DJ Davi';
}
function mount(position, play) {
  stopOutput();
  if (!current) { standby(); return; }
  const song = current, epoch = currentEpoch;
  playbackWindow = projectionReady && projector && !projector.closed ? projector : window;
  offset = position; wantsPlay = play; state = 'loading';
  $('videoPanel').hidden = playbackWindow !== window;
  $('externalClip').href = 'https://www.youtube.com/watch?v=' + song.video;
  if (playbackWindow !== window) {
    playbackWindow.document.getElementById('standby').hidden = true;
    playbackWindow.document.getElementById('title').textContent = song.title;
  }
  render();
  playbackWindow.mountClip(song, position, play, level, (event, value) => {
    if (epoch !== currentEpoch) return;
    if (event === 'ready') { player = value; player.setVolume(level); return; }
    if (event === 'state') {
      if (value === 0) { advance(); return; }
      if (value === 1) { state='playing'; wantsPlay=true; }
      else if (value === 2) { state='paused'; wantsPlay=false; }
      else if (value === 3) state='loading';
    } else if (event === 'blocked') {
      state='blocked'; note('Toque em ▶ no player para liberar o som.');
      if (playbackWindow === window) $('videoPanel').scrollIntoView({block:'nearest'});
    } else if (event === 'error') {
      state='error'; note('O YouTube não reproduziu este clipe aqui. Você pode abri-lo no YouTube.');
    } else if (event === 'offline') {
      state='blocked'; note('Use o controle do próprio vídeo para tocar.');
    }
    render();
  });
}
function start(song) {
  if (!song) return;
  current=song; selected=null; deck=1-deck; mount(0,true);
}
function advance() {
  if (queue.length) { start(queue.shift()); return; }
  stopOutput(); current=null; state='idle'; standby(); render();
}
function toggle() {
  if (!current) { start(selected||songs()[0]); return; }
  if (state==='error') { mount(0,true); return; }
  if(!player) { if(playbackWindow===window)$('videoPanel').scrollIntoView({block:'center'});else projector?.focus(); return; }
  if (state==='playing') player.pauseVideo(); else player.playVideo();
}
window.djProjectionReady = win => {
  if (win !== projector) return;
  projectionReady = true;
  if (current) mount(readPosition(),wantsPlay); else standby();
  setProjectionButton();
};
function returnToDesk(position,play) {
  projector=null; projectionReady=false;
  if (current) mount(position,play); else stopOutput();
  setProjectionButton();
}
window.djProjectionClosing = win => {
  if (win===projector) returnToDesk(readPosition(),wantsPlay);
};
$('project').onclick = async()=>{
  if(projector&&!projector.closed) {
    const win=projector; returnToDesk(readPosition(),wantsPlay); win.close(); return;
  }
  projector=window.open('projetor.html','dj_davi_'+window.djWindowId,'popup=yes,width=960,height=600');
  if(projector) { setProjectionButton(); projector.focus(); return; }
  if(current) {
    try { await $('youtubeBox').requestFullscreen(); } catch { note('Permita janelas para projetar ou use a tela cheia do player.'); }
  } else note('Permita janelas neste site para abrir o projetor.');
};
window.djWindowId=Math.random().toString(36).slice(2);
setInterval(()=>{if(projector?.closed) returnToDesk(offset,wantsPlay);else if(current && player) offset=readPosition();},600);
window.addEventListener('pagehide',()=>{if(projector&&!projector.closed){const win=projector;projector=null;win.close()}});
$('play').onclick=toggle;$('next').onclick=()=>{if(queue.length)advance();else if(selected)start(selected);else if(current){const list=songs(),i=list.findIndex(s=>s.id===current.id);start(list[(i+1)%list.length])}else start(songs()[0])};
$('volume').oninput=e=>{level=Number(e.target.value);e.target.style.setProperty('--vol',level+'%');player?.setVolume?.(level)};
function effect(type){try{fxCtx=fxCtx||new (window.AudioContext||window.webkitAudioContext)();fxCtx.resume();const tones={spark:[780,1040,1320],zap:[720,340,110],bounce:[185,420,210],drum:[130,83,54]}[type];tones.forEach((f,i)=>{const o=fxCtx.createOscillator(),g=fxCtx.createGain(),t=fxCtx.currentTime+i*.075;o.type=type==='zap'?'sawtooth':'sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(type==='drum'?36:f*.87,t+.14);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,.15*level/100),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+.17);o.connect(g).connect(fxCtx.destination);o.start(t);o.stop(t+.18)})}catch{}}
document.querySelectorAll('[data-sound]').forEach(b=>b.onclick=()=>effect(b.dataset.sound));
const canvas=$('wave'),ctx=canvas.getContext('2d');function draw(time=0){const w=canvas.width=280,h=canvas.height=60;ctx.fillStyle='#0c1c21';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#173336';ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<w;x+=13){ctx.moveTo(x,0);ctx.lineTo(x,h)}for(let y=0;y<h;y+=10){ctx.moveTo(0,y);ctx.lineTo(w,y)}ctx.stroke();const phase=state==='playing'?time/180:0;for(let x=3;x<w;x+=4){const env=(.14+.86*Math.pow(Math.sin(x*.025+.3),2))*(.35+.65*Math.abs(Math.sin(x*.059+.6)));const a=(3+env*45*(.4+.6*Math.abs(Math.sin(x*.53+phase))))/2;ctx.fillStyle='#5aeac0';ctx.fillRect(x,Math.floor(h/2-a),2,Math.ceil(2*a))}}
draw();setInterval(()=>{if(!document.hidden&&state==='playing'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)draw(performance.now())},90);
function openLibrary(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('dj-davi-discos',2);
    request.onupgradeneeded=()=>{
      const database=request.result;
      if(!database.objectStoreNames.contains('discos')) database.createObjectStore('discos',{keyPath:'id'});
      if(!database.objectStoreNames.contains('settings')) database.createObjectStore('settings');
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function readLibrary(store,key){
  return new Promise((resolve,reject)=>{
    const table=db.transaction(store).objectStore(store);
    const req=key?table.get(key):table.getAll();
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
function saveLibrary(nextOrder,song,remove=false){
  return new Promise((resolve,reject)=>{
    if(!db){reject(new Error('storage'));return}
    const tx=db.transaction(['settings','discos'],'readwrite');
    tx.objectStore('settings').put(nextOrder,'order');
    if(song) {
      const table=tx.objectStore('discos');
      if(remove)table.delete(song.id);else table.put(song);
    }
    tx.oncomplete=()=>{order=nextOrder;resolve()};
    tx.onabort=()=>reject(tx.error);
  });
}
let changingOrder=false;
async function moveSong(id,step){
  if(changingOrder) return;
  const ids=songs().map(s=>s.id),index=ids.indexOf(id),target=index+step;
  if(index<0||target<0||target>=ids.length) return;
  changingOrder=true;
  try{
    [ids[index],ids[target]]=[ids[target],ids[index]];
    await saveLibrary(ids);
    renderCards();renderSaved();
    const row=document.getElementById('row-'+id);
    (row.querySelector('[data-step="'+step+'"]:not(:disabled)')||row.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
    row.scrollIntoView({block:'nearest'});
  } catch {note('Não foi possível salvar a ordem dos discos.')}
  finally {changingOrder=false}
}
function renderSaved(){
  const list=$('saved');list.replaceChildren();const records=songs();
  records.forEach((s,i)=>{
    const row=node('div','saved-row');row.id='row-'+s.id;
    const count=node('small','rank',String(i+1)),name=node('span','track-name',s.title);
    if(s.artist)name.append(node('small','artist',s.artist));
    row.append(count,img(s.cover),name);
    for(const [step,direction] of [[-1,'antes'],[1,'depois']]){
      const btn=node('button','reorder',step===-1?'↑':'↓');
      btn.dataset.step=step;btn.disabled=(i+step<0||i+step>=records.length);
      btn.setAttribute('aria-label','Mover '+s.title+' para '+direction);
      btn.onclick=()=>moveSong(s.id,step);row.append(btn);
    }
    if(custom.some(track=>track.id===s.id)){
      const btn=node('button');btn.innerHTML=icon('trash');btn.setAttribute('aria-label','Remover '+s.title);
      btn.onclick=async()=>{
        if(!confirm('Remover “'+s.title+'” da caixa de discos?'))return;
        try{
          await saveLibrary(songs().filter(x=>x.id!==s.id).map(x=>x.id),s,true);
          custom=custom.filter(x=>x.id!==s.id);queue=queue.filter(x=>x.id!==s.id);
          if(selected?.id===s.id)selected=null;renderSaved();renderCards();
        }catch{note('Não foi possível remover o disco.')}
      };row.append(btn);
    }
    list.append(row);
  });
}
function videoId(value){try{let input=value.trim();if(!input.includes('://'))input='https://'+input;const u=new URL(input),host=u.hostname.toLowerCase().replace(/^www\./,'');if(!['https:','http:'].includes(u.protocol))return null;let id=null;const path=u.pathname.split('/').filter(Boolean);if(host==='youtu.be')id=path[0];else if(['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)){if(path[0]==='watch')id=u.searchParams.get('v');else if(['embed','shorts','live','v'].includes(path[0]))id=path[1]}return /^[a-zA-Z0-9_-]{11}$/.test(id||'')?id:null}catch{return null}}
async function coverData(file){
const sig=new Uint8Array(await file.slice(0,8).arrayBuffer());
const jpg=sig[0]===255&&sig[1]===216&&sig[2]===255;
const png=[137,80,78,71,13,10,26,10].every((n,i)=>n===sig[i]);
if(!jpg&&!png)throw new Error('format');
const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const size=Math.min(image.naturalWidth,image.naturalHeight);const ctx=canvas.getContext('2d');ctx.fillStyle='#282337';ctx.fillRect(0,0,512,512);ctx.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,512,512);return canvas.toDataURL('image/jpeg',.85)}finally{URL.revokeObjectURL(url)}}
$('photo').onchange=async()=>{const v=++photoVersion,file=$('photo').files[0];photoData=null;$('photoPreview').hidden=true;$('formError').textContent='';if(!file)return;$('save').disabled=true;try{const data=await coverData(file);if(v!==photoVersion)return;photoData=data;$('photoPreview').src=data;$('photoPreview').hidden=false}catch{if(v===photoVersion)$('formError').textContent='Não consegui abrir essa foto. Use uma imagem JPG ou PNG.'}finally{if(v===photoVersion)$('save').disabled=false}};
$('form').onsubmit=async e=>{e.preventDefault();const video=videoId($('url').value);if(!video){$('formError').textContent='Cole o link de um vídeo do YouTube.';$('url').focus();return}if(!photoData){$('formError').textContent='Escolha uma foto para a capa do disco.';$('photo').focus();return}
const song={id:crypto.randomUUID(),created:Date.now(),video,cover:photoData,title:$('songTitle').value.trim()||'Disco do Davi '+(custom.length+1)};$('save').disabled=true;try{await saveLibrary([song.id,...songs().map(s=>s.id)],song);custom.unshift(song);renderCards();shelf.scrollLeft=0;renderSaved();$('form').reset();photoData=null;photoVersion++;$('photoPreview').hidden=true;$('formError').textContent='Disco adicionado à caixa.'}catch{$('formError').textContent='Não consegui salvar neste navegador. Verifique o espaço disponível e tente novamente.'}finally{$('save').disabled=false}};
$('parents').onclick=()=>{$('admin').showModal();$('closeAdmin').focus()};$('closeAdmin').onclick=()=>$('admin').close();$('admin').onclick=e=>{if(e.target===$('admin')){const r=$('admin').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('admin').close()}};
renderCards();renderSaved();(async()=>{try{db=await openLibrary();const [records,storedOrder]=await Promise.all([readLibrary('discos'),readLibrary('settings','order')]);custom=records.sort((a,b)=>b.created-a.created);order=Array.isArray(storedOrder)?storedOrder:[];renderCards();renderSaved()}catch{$('formError').textContent='O armazenamento está indisponível neste navegador.'}})();
