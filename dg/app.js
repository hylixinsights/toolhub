/* Local interface and Bluetooth session. In duo, only the room owner advances the simulation. */
(function(){
'use strict';
const $=q=>document.querySelector(q), menu=$('#menu'),sound=$('#soundKey'),arena=$('#arena'),pad=$('#pad');
const Mar=window.Mar,Art=window.MareDraw,SE=window.SFX;
let mode='',screen='',paired=false,peer='',game=null,view=null,prev=null;
let loaded=false,muted=false,paused=false,hidden=false,active=false;
let scale=1,clock=0,step=0,sync=0,frames=0,input=0,keys=0,latest=0,lastInput=0,music=-2,addr=[];
let remoteMask=0,pendingEvents=[],best=0,pairSettings=false;
const safe=s=>String(s).replace(/[<>&"']/g,a=>'&#'+a.charCodeAt(0)+';');
const icon=(k,c='')=>'<svg class="'+c+'" aria-hidden="true"><use href="#'+k+'"/></svg>';
const btn=(act,label,style='',ico='')=>'<button data-go="'+act+'" class="cta '+style+'">'+(ico?icon(ico,'lead'):'')+'<span>'+label+'</span>'+icon('arrow','chev')+'</button>';
const link=(act,label,ico='')=>'<button class="textButton" data-go="'+act+'">'+(ico?icon(ico):'')+label+'</button>';
const back='<button class="square back" aria-label="Voltar" data-go="back">'+icon('back')+'</button>';
const panel=(k,title,html,cl='',canBack=true)=>'<div class="shade">'+(canBack?back:'')+'<section class="panel '+cl+'"><div class="kicker">'+k+'</div><h1>'+title+'</h1>'+html+'</section></div>';
const settings=link('settings','Abrir Bluetooth do Android','bt');
function size(){
 scale=Math.min(innerWidth/480,innerHeight/270);
 $('#shell').style.transform='scale('+scale+') translate(-50%,-50%)';
 document.documentElement.style.setProperty('--extra',Math.max(0,Math.min(53,(innerWidth/scale-480)/2-5))+'px');
}
size();window.addEventListener('resize',size);
function save(key,val){try{localStorage.setItem('mare_'+key,String(val))}catch(e){}}
function restore(key){try{return Number(localStorage.getItem('mare_'+key))||0}catch(e){return 0}}
function setMuted(on){muted=on;SE.mute(on);sound.innerHTML=icon(on?'mute':'sound');sound.setAttribute('aria-pressed',String(!muted));save('mute',on?1:0)}
function track(n){if(n!==music){music=n;SE.music(n)}}
function setScreen(key,html){
 screen=key;menu.innerHTML=html;menu.hidden=!html;
 arena.hidden=!active;$('#cover').hidden=active;
 $('#edge').classList.toggle('playing',active);
 sound.hidden=active&&!html;
 $('#fullKey').hidden=!document.fullscreenEnabled||sound.hidden||!!Mar;
 pad.hidden=!!html;
 if(!active)track(0);
}
function waiting(key,title,detail){setScreen(key,panel('BLUETOOTH',title,icon('bt','wifi')+'<p>'+detail+'</p>'))}
function leave(){
 if(Mar&&mode)Mar.leave();
 mode='';paired=false;active=false;paused=false;game=null;view=null;prev=null;peer='';remoteMask=0;pendingEvents=[];latest=0;
 clearInput();SE.pause(hidden);
}
function home(){
 leave();
 const actions=(Mar?btn('duo','Dupla Bluetooth','sun','bt')+btn('solo','Jogar solo','','solo'):
    btn('solo','Jogar solo','sun','solo')+btn('duo','Dupla Bluetooth','','bt'))+link('help','Como jogar','gamepad');
 setScreen('home','<img class="homeLogo" src="logo.svg" alt="Maré de Aço"><div class="homeActions">'+actions+'</div>');
}
function solo(){
 let cards='<div class="fighters"><button data-go="lia"><canvas class="pix" width="74" height="73"></canvas>Lia<small>Mais velocidade</small></button><button data-go="caio"><canvas class="pix" width="74" height="73"></canvas>Caio<small>Mais força</small></button></div>';
 setScreen('solo',panel('MODO SOLO','Escolha seu lutador',cards));
 const ports=menu.querySelectorAll('canvas');
 Art.ready.then(()=>ports.forEach((el,i)=>{
   const c=el.getContext('2d');if(i){c.translate(74,0);c.scale(-1,1)}
   Art.portrait(c,i?'p2':'p1',0,0,0,74,73);
 }));
}
function help(){
 const keys=[['hand','Soco','#ffcb5b'],['boot','Chute','#ff8985'],['leap','Pulo','#80ebff'],['bolt','Especial','#dbbcff']];
 setScreen('help',panel('CONTROLES','Como jogar',
 '<div class="keys">'+keys.map(a=>'<div style="color:'+a[2]+'">'+icon(a[0])+a[1]+'</div>').join('')+'</div>'+
 '<p>Use o direcional para andar e alinhar o golpe. Segure <strong>soco</strong> para emendar um combo. Pule e ataque para dar uma voadora.</p>'+
 '<p>Acerte golpes para encher a barra roxa. Quando o raio acender, toque nele para atingir os inimigos ao redor.</p>'+
 '<p>Em dupla, fique perto do parceiro caído para <strong>reanimá-lo</strong>. Pise nos kits de cura e siga a seta para a próxima luta.</p>'+
 (!Mar?'<p class="tip"><strong>Teclado</strong> &nbsp; Setas ou WASD para andar &nbsp;·&nbsp; J soco &nbsp;·&nbsp; K chute<br>Espaço pula &nbsp;·&nbsp; L especial &nbsp;·&nbsp; Esc pausa</p>':'')+
 btn('back','Entendi','sun'),'help'))
}
function duo(){
 leave();
 if(!Mar){
   setScreen('duo',panel('2 ANDROIDS  •  SEM INTERNET','Dupla por Bluetooth',
    '<p>Instale o APK nos dois celulares. Faça o pareamento nas configurações de Bluetooth do Android.</p>'+
    '<p>Abra <strong>Dupla Bluetooth</strong> no aplicativo. No primeiro celular, escolha <strong>Criar sala</strong>. No outro, toque em <strong>Entrar na sala</strong> e selecione o primeiro aparelho.</p>'+
    '<a class="cta sun apk" href="./Mare-de-Aco.apk" download="Mare-de-Aco.apk">'+icon('bt','lead')+'<span>Baixar APK para Android</span></a>'+
    '<small class="tip">Android 8 ou superior &nbsp; · &nbsp; 3 MB</small>'+link('solo','Jogar solo no navegador','solo')));return;
 }
 setScreen('duo',panel('2 ANDROIDS  •  SEM INTERNET','Dupla Bluetooth',
  '<p>Primeiro, pareie os celulares nas configurações de Bluetooth do Android. Depois, escolha uma opção em cada aparelho.</p>'+
  '<div class="pairRow"><button class="cta sea" data-go="host"><small>1P  /  LIA</small><span>Criar sala</span></button>'+
  '<button class="cta sun" data-go="list"><small>2P  /  CAIO</small><span>Entrar na sala</span></button></div>'+settings));
}
function error(msg){
 leave();
 setScreen('error',panel('BLUETOOTH','Conexão interrompida','<p>'+safe(msg)+'</p>'+btn('duo','Voltar à dupla','sun')+settings));
}
function list(){
 mode='guest';waiting('list','Aparelhos pareados','Carregando a lista…');Mar.devices()
}
function peers(data){
 addr=data;
 let rows=data.map((a,i)=>'<button data-go="peer'+i+'"><span>'+safe(a.name)+'</span><small>'+safe(a.address.slice(-5))+'</small>'+icon('arrow')+'</button>').join('');
 setScreen('peers',panel('2P  •  CAIO','Entre na sala',
  '<p>'+(rows?'Toque no celular que criou a sala.':'Nenhum aparelho pareado. Abra o Bluetooth e faça o pareamento.')+'</p>'+
  '<div id="peers">'+rows+'</div><div class="options">'+link('list','Atualizar')+settings+'</div>'));
}
function lobby(name){
 paired=true;peer=name;
 setScreen('lobby',panel('BLUETOOTH CONECTADO','Dupla pronta',
  '<p><strong>1P &nbsp; LIA</strong> &nbsp; + &nbsp; <strong>2P &nbsp; CAIO</strong></p><p>Conectado a '+safe(name)+'</p>'+
  (mode==='host'?btn('begin','Iniciar partida','sun'):'<p>Aguarde o primeiro jogador iniciar.</p>')));
}
function backAction(){
 if(screen==='home'){if(Mar)Mar.quit();return}
 if(active){
   if(screen==='help'){pauseMenu();return}
   if(screen==='over'){home();return}
   if(screen==='exit'){pauseMenu();return}
   setPause(!paused);return
 }
 if(['duo','solo','help'].includes(screen))home();else duo();
}
function command(go){
 SE.unlock();if(go!=='audio')SE.play('tap');
 switch(go){
   case 'duo':duo();break;
   case 'solo':solo();break;
   case 'full':
     if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
     else if(document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{});
     break;
   case 'audio':setMuted(!muted);break;
   case 'help':help();break;
   case 'back':backAction();break;
   case 'home':home();break;
   case 'host':mode='host';waiting('host','Criando sala','Ative o Bluetooth se solicitado.');Mar.host();break;
   case 'list':list();break;
   case 'settings':pairSettings=screen==='peers';Mar.settings();break;
   case 'begin':if(paired&&mode==='host'&&loaded)begin(0,0,0);break;
   case 'lia':case 'caio':mode='solo';if(loaded)begin(go==='caio'?1:0,0,0);else Art.ready.then(()=>{if(screen==='solo'&&mode==='solo')begin(go==='caio'?1:0,0,0)});break;
   case 'pause':setPause(true);break;
   case 'resume':setPause(false);break;
   case 'retry':if(game)begin(game.choice,game.stage,game.base,game.baseTotal);break;
   case 'again':if(game)begin(game.choice,0,0);break;
   case 'exit':setScreen('exit',panel('ENCERRAR PARTIDA','Sair da luta?','<p>O progresso desta partida será perdido.</p>'+btn('resume','Continuar','sun')+link('home','Sair para o menu'),'compact'));break;
   default:if(go.startsWith('peer')){
     let a=addr[Number(go.slice(4))];if(a){
       mode='guest';waiting('join','Conectando','Procurando a sala em '+safe(a.name)+'…');Mar.join(a.address)
     }
   }
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(b&&!b.disabled)command(b.dataset.go);
});
document.addEventListener('contextmenu',e=>e.preventDefault());
function transmit(s){if(Mar&&paired)Mar.send(s)}
function resetSession(){
 paused=false;active=true;prev=null;view=null;remoteMask=0;step=0;sync=0;clock=0;frames=0;
 clearInput();pendingEvents=[];Art.reset();setScreen('play','');SE.pause(hidden);
}
function begin(choice,stage,base,baseTotal=0){
 resetSession();game=new MareGame.Game(mode==='host',choice,stage,base);
 game.total=game.baseTotal=baseTotal;
 if(mode==='host')transmit('B');
 publish(true);Art.draw(view,0,0)
}
function pauseMenu(){
 setScreen('pause',panel(mode==='solo'?'MODO SOLO':'DUPLA BLUETOOTH','Jogo pausado',
 btn('resume','Continuar','sun')+btn('help','Como jogar')+link('exit','Sair da partida'),'compact',false));
}
function setPause(on,fromPeer=false){
 if(!active||screen==='over'||on===paused)return;
 if(mode==='guest'&&!fromPeer){transmit(on?'P':'R');if(!on)return}
 if(hidden&&!on){transmit('P');return}
 if(!on&&mode==='guest')latest=performance.now();
 paused=on;clearInput();remoteMask=0;if(game&&game.two)game.press(1,0);
 if(mode==='host')transmit(on?'P':'R');
 SE.pause(on||hidden);clock=0;
 if(on)pauseMenu();else setScreen('play','');
}
function finish(){
 if(screen==='over')return;
 let win=view[3]==='won';clearInput();track(-1);if(!win)SE.play('lose');
 let key=mode==='solo'?'solo':'duo';best=Math.max(view[6],restore(key));save(key,best);
 setScreen('over',panel(win?'TRÊS FASES CONCLUÍDAS':'FASE 0'+(view[1]+1)+'  •  '+MareGame.levels[view[1]],
   win?(mode==='solo'?'A cidade é sua!':'A cidade é de vocês!'):'Fim de jogo',
   '<p><strong>'+view[6]+' PONTOS</strong> &nbsp; • &nbsp; '+view[7]+' NOCAUTES<br>Recorde neste celular &nbsp; '+best+'</p>'+
   (mode==='guest'?'<p>Aguarde a decisão do primeiro jogador.</p>':win?btn('again','Jogar de novo','sun'):btn('retry','Repetir fase','sun'))+
   link('home','Voltar ao menu'),'compact',false))
}
function publish(force){
 view=game.snapshot();track(view[1]+1);
 if(game.events.length){
   Art.effect(game.events);
   if(paired)pendingEvents.push(...game.events);
   game.events=[];
 }
 let over=view[3]==='lost'||view[3]==='won';
 if(mode==='host'&&(sync>=40||force||over)){
   transmit('S'+JSON.stringify([view,pendingEvents.slice(-24)]));sync=sync%40;pendingEvents=[];
 }
 if(over)finish();
}
function valid(s,ev){
 const nums=a=>a.every(n=>Number.isFinite(n)&&Math.abs(n)<1e8);
 const unit=a=>Array.isArray(a)&&a.length===17&&['p1','p2','e1','e2','e3','boss'].includes(a[1])&&Number.isInteger(a[0])&&nums(a.slice(2))&&a[8]>0;
 return Array.isArray(s)&&s.length===12&&[0,1,2].includes(s[1])&&['intro','fight','fall','go','clear','lost','won'].includes(s[3])
   &&nums([s[0],s[2],...s.slice(4,9)])&&Array.isArray(s[9])&&s[9].length===2&&s[9].every(unit)
   &&Array.isArray(s[10])&&s[10].length<=10&&s[10].every(unit)
   &&Array.isArray(s[11])&&s[11].length<10&&s[11].every(a=>Array.isArray(a)&&a.length===3&&nums(a))
   &&Array.isArray(ev)&&ev.length<=24&&ev.every(a=>Array.isArray(a)&&a.length===4&&typeof a[0]==='string'&&nums(a.slice(1)));
}
function receive(s){
 if(!paired||typeof s!=='string')return;
 if(s==='P'||s==='R'){setPause(s==='P',true);return}
 if(mode==='host'){
   if(s[0]==='I'&&active&&game&&!paused&&screen==='play'){
     let m=Number(s.slice(1));if(!Number.isInteger(m)||m<0||m>255)return;
     remoteMask=m;lastInput=performance.now();game.press(1,m)
   }
   return
 }
 if(mode!=='guest')return;
 if(s==='B'){resetSession();latest=performance.now();if(hidden)setPause(true);return}
 if(s[0]!=='S'||!active)return;
 let state,ev;
 try{[state,ev]=JSON.parse(s.slice(1));if(!valid(state,ev))throw Error()}catch(e){error('Dados incompatíveis. Confira a versão do jogo nos dois celulares.');return}
 prev=view&&view[1]===state[1]?view:null;view=state;latest=performance.now();
 track(view[1]+1);Art.effect(ev);
 if(view[3]==='won'||view[3]==='lost'){Art.draw(view,1,0);finish()}
}
function smooth(now){
 if(!prev||!view)return view;
 const f=Math.max(0,Math.min(1,(now-latest)/40));if(f>=1)return view;
 let snap=view.slice();snap[5]=Math.round(prev[5]+f*(view[5]-prev[5]));
 for(let j of [9,10])snap[j]=view[j].map(p=>{
    let from=prev[j].find(a=>a[0]===p[0]);if(!from)return p;
    let out=p.slice();for(let k=2;k<=4;k++)out[k]=Math.round(from[k]+(p[k]-from[k])*f);return out;
 });
 return snap
}
function lifecycle(on){
 hidden=on;clearInput();clock=0;
 if(on&&active&&!paused&&screen==='play')setPause(true);
 SE.pause(hidden||paused);
 if(!on&&pairSettings){pairSettings=false;if(screen==='peers')list()}
}
window.fromAndroid=(type,arg)=>{
 if(type==='pause'||type==='resume'){lifecycle(type==='pause');return}
 if(type==='back'){backAction();return}
 if(type==='error'){
   if(screen==='over'){paired=false;mode='solo';setScreen('disconnected',panel('FIM DA PARTIDA','Dupla encerrada','<p>O outro celular saiu da sala. Placar da dupla &nbsp; <strong>'+view[6]+' pontos</strong></p>'+btn('home','Voltar ao menu','sun'),'compact',false));active=false;return}
   if(mode||screen==='duo'||screen==='error')error(arg);return
 }
 if(type==='data'){receive(arg);return}
 if(type==='connected'&&(screen==='host'||screen==='join')){lobby(arg);return}
 if(type==='list'&&screen==='list')peers(arg);
 if(type==='listening'&&screen==='host')waiting('host','Sala aberta','No outro celular, toque em <strong>Entrar na sala</strong> e escolha <strong>'+safe(arg)+'</strong>. Mantenha esta tela aberta.');
};
document.addEventListener('visibilitychange',()=>lifecycle(document.hidden));
/* Multitouch: each action has an independent pointer. Keyboard controls also work offline. */
const pointers=new Map(),joy=$('#joy'),stick=$('#joy b');
let joyId=null,axis=0,origin=null;
function updateInput(){
 let m=axis|keys;
 for(const val of pointers.values())m|=val;
 if(m===input)return;input=m;
 document.querySelectorAll('.action').forEach(b=>b.classList.toggle('active',!!(input&Number(b.dataset.bit))));
 if(active&&mode==='guest')transmit('I'+input);
 if(active&&game)game.press(0,input)
}
function clearInput(){
 joyId=null;axis=keys=0;pointers.clear();stick.style.transform='';updateInput();
 if(game)for(let p of game.heroes){p.buffer=0;p.buttons=0}
}
function moveStick(e){
 let dx=(e.clientX-origin.x)/scale,dy=(e.clientY-origin.y)/scale,r=Math.hypot(dx,dy);
 let k=r>18?18/r:1;
 stick.style.transform='translate('+dx*k+'px,'+dy*k+'px)';
 axis=0;if(r>4){
   if(Math.abs(dx)/r>.39)axis|=dx>0?2:1;
   if(Math.abs(dy)/r>.39)axis|=dy>0?8:4;
 }
 updateInput()
}
document.addEventListener('pointerdown',e=>{
 SE.unlock();
 if(screen!=='play'||!active||e.button>0)return;
 const b=e.target.closest('.action'),rect=joy.getBoundingClientRect();
 if(b){
   e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,Number(b.dataset.bit));updateInput()
 }else if(joyId===null&&e.clientX<innerWidth*.42&&e.clientY>innerHeight*.42){
   e.preventDefault();joyId=e.pointerId;joy.setPointerCapture(e.pointerId);
   origin={x:rect.left+rect.width*.5,y:rect.top+rect.height*.5};
   if(Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>39*scale)origin={x:e.clientX,y:e.clientY};
   moveStick(e)
 }
},{passive:false});
document.addEventListener('pointermove',e=>{if(e.pointerId===joyId)moveStick(e)});
function release(e){
 if(joyId===e.pointerId){joyId=null;axis=0;stick.style.transform=''}
 pointers.delete(e.pointerId);updateInput()
}
for(let name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,release);
const keyMap={ArrowLeft:1,ArrowRight:2,ArrowUp:4,ArrowDown:8,KeyA:1,KeyD:2,KeyW:4,KeyS:8,KeyJ:16,KeyK:32,Space:64,KeyL:128};
document.addEventListener('keydown',e=>{
 SE.unlock();
 if(e.code==='Escape'&&!e.repeat){backAction();return}
 if(screen==='play'&&keyMap[e.code]){e.preventDefault();keys|=keyMap[e.code];updateInput()}
});
document.addEventListener('keyup',e=>{keys&=~(keyMap[e.code]||0);updateInput()});
window.addEventListener('blur',clearInput);
function run(now){
 requestAnimationFrame(run);
 let dt=clock?Math.min(76,Math.max(0,now-clock)):16;clock=now;
 if(hidden||screen!=='play'||!active||paused||!loaded)return;
 sync+=dt;
 if(mode==='guest'){
   if(sync>=60){transmit('I'+input);sync=0}
   if(view)Art.draw(smooth(now),1,dt*.06);
   if(now-latest>4500)setPause(true);
 }else if(game){
   if(remoteMask&&now-lastInput>500){remoteMask=0;game.press(1,0)}
   step+=dt;
   let moved=false;
   while(step>=1000/60){
     game.press(0,input);if(game.two)game.press(1,remoteMask);
     game.step();step-=1000/60;moved=true;
   }
   if(moved||!frames){publish(false);Art.draw(view,0,dt*.06)}
 }
 frames++;
}
setMuted(!!restore('mute'));home();
Art.ready.then(()=>{loaded=true}).catch(e=>{setScreen('missing',panel('MARÉ DE AÇO','Falha ao carregar','<p>Reinstale o jogo e tente de novo.</p>'))});
window.addEventListener('resize',()=>{
 if(!Mar&&innerHeight>=innerWidth&&active&&screen==='play')setPause(true);
});
document.addEventListener('fullscreenchange',()=>{
 $('#fullKey').setAttribute('aria-label',document.fullscreenElement?'Sair da tela cheia':'Tela cheia');size();
});
requestAnimationFrame(run);
})();
