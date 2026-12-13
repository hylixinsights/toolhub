/* The room stays reserved while sharing. Only an explicit exit, expiry, or
   starting the match clears the tab's invitation. Never share the Peer token. */
(function () {
'use strict';
const prefix='immuno-dg-3-',label='mare-3',storageKey='mare.openRoom.1';
const offline='Não foi possível abrir a conexão. Verifique a internet nos dois aparelhos e tente novamente.';
const lost='O outro jogador saiu ou perdeu a conexão.';
const expired='A sala expirou. Crie outra para receber um novo código.';
const unavailable='A sala não respondeu. Confira o código e se o primeiro jogador voltou ao jogo.';
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const digits=()=>String(random()%1000000).padStart(6,'0');
const token=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
const guestID=()=>prefix+'g-'+random().toString(36)+'-'+random().toString(36);
const ROOM_MS=600000,JOIN_MS=120000;
let current=null;
function forget(){
 try{sessionStorage.removeItem(storageKey)}catch(_){}
}
function pending(){
 try{
   const r=JSON.parse(sessionStorage.getItem(storageKey));
   if(r&&['host','guest'].includes(r.role)&&/^\d{6}$/.test(r.code)&&/^[a-f0-9]{32}$/.test(r.key)&&
      [0,1,2].includes(r.level)&&r.until>Date.now()&&r.until<=Date.now()+ROOM_MS)return r;
 }catch(_){}
 forget();return null
}
function remember(level){
 const s=current;
 if(!s||s.started||!s.published)return;
 if(level!==undefined)s.level=level;
 const {role,code,key,until}=s;
 try{sessionStorage.setItem(storageKey,JSON.stringify({role,code,key,until,level:s.level}))}catch(_){}
}
function started(){
 if(current)current.started=true;
 forget()
}
function stopTimers(s){
 clearTimeout(s.retry);clearTimeout(s.watch);clearTimeout(s.expiry);clearInterval(s.heartbeat);
 s.retry=0;s.watch=0;
}
function leave(){
 const s=current;current=null;
 forget();
 if(!s)return;
 stopTimers(s);
 if(s.channel?.open)try{s.channel.send('!bye')}catch(_){}
 try{s.peer?.destroy()}catch(_){}
}
function send(msg){
 const s=current,c=s?.channel;
 if(!s?.online||!c?.open||typeof msg!=='string'||msg.length>4096)return;
 // The round prefix is @xxxxxxxx:. Always deliver the opening and final frames.
 if(c.dataChannel?.bufferedAmount>12000&&msg.startsWith('S',10)&&
    !msg.startsWith('S[[0,',10)&&!msg.includes('"lost"')&&!msg.includes('"won"'))return;
 try{c.send(msg)}catch(_){s.dropped()}
}
function connect(role,number,handler,saved=null){
 leave();
 const host=role==='host';
 const s=current={role,code:host?(saved?.code||digits()):String(number),key:saved?.key||token(),
   published:!!saved||!host,until:saved?.until||Date.now()+(host?ROOM_MS:JOIN_MS),
   level:saved?.level||0,peer:null,channel:null,online:false,started:false,retry:0,watch:0,attempts:0};
 function fail(msg){
   if(current!==s)return;
   leave();handler('error',msg);
 }
 if(!window.Peer||!window.RTCPeerConnection){fail('Este navegador não conseguiu abrir o modo em dupla. Atualize a página ou use o Chrome ou Safari.');return}
 if(!/^\d{6}$/.test(s.code)){fail(unavailable);return}
 function expiredNow(){
   if(s.online||Date.now()<s.until)return false;
   fail(host?expired:unavailable);return true
 }
 function limit(){
   clearTimeout(s.expiry);
   s.expiry=setTimeout(expiredNow,Math.max(1,s.until-Date.now()));
 }
 function releaseChannel(){
   const old=s.channel;s.channel=null;
   if(old)old.close()
 }
 function dropPeer(){
   const p=s.peer;s.peer=null;
   releaseChannel();p?.destroy()
 }
 function watch(ms,fn){
   clearTimeout(s.watch);
   s.watch=setTimeout(()=>{s.watch=0;if(current===s&&!s.online)fn()},ms)
 }
 // Network errors may arrive just before the PeerJS 'disconnected' event.
 // Serialize recovery and ignore callbacks from peers we have already retired.
 function retry(){
   if(current!==s||s.online||s.retry||expiredNow())return;
   clearTimeout(s.watch);s.watch=0;
   if(!s.published&&s.attempts>=3){fail(offline);return}
   if(s.published)handler('retrying',s.code);
   const delay=[900,1800,3200,5000][Math.min(3,s.attempts++)];
   s.retry=setTimeout(()=>{s.retry=0;start()},delay);
 }
 function dropped(){
   if(current!==s)return;
   if(s.started){fail(lost);return}
   if(s.online){
     s.online=false;clearInterval(s.heartbeat);
     if(s.until<Date.now())s.until=Date.now()+JOIN_MS;
     remember();limit()
   }
   releaseChannel();
   if(host&&s.peer?.open)handler('listening',s.code);
   else retry()
 }
 s.dropped=dropped;
 function online(c){
   if(current!==s||s.channel!==c||s.online)return;
   stopTimers(s);
   s.online=true;s.attempts=0;s.last=performance.now();
   if(!host)s.until=Date.now()+ROOM_MS;
   remember();
   s.heartbeat=setInterval(()=>{
     if(current!==s)return;
     if(!document.hidden&&performance.now()-s.last>32000){dropped();return}
     send('!ping')
   },4000);
   handler('connected',s.code);
 }
 function bind(p,c){
   if(!c||current!==s||s.peer!==p){c?.close();return}
   if(c.label!==label||c.serialization!=='raw'){c.close();return}
   if(!host)s.channel=c;
   const timer=setTimeout(()=>{if(s.channel!==c)c.close()},22000);
   function closed(){
     clearTimeout(timer);
     if(current===s&&s.peer===p&&s.channel===c)dropped();
   }
   c.on('close',closed);c.on('error',closed);
   c.on('open',()=>{
     if(current!==s||p!==s.peer||(!host&&s.channel!==c)){c.close();return}
     if(!host)c.send('!join');
   });
   c.on('data',data=>{
     if(current!==s||p!==s.peer||typeof data!=='string'||data.length>4096)return;
     if(host&&data==='!join'){
       if(s.channel&&s.channel!==c){c.send('!full');setTimeout(()=>c.close(),250);return}
       if(expiredNow())return;
       s.channel=c;
       c.send('!ok');online(c);return;
     }
     if(s.channel!==c)return;
     if(!host&&data==='!ok'){online(c);return}
     if(data==='!full'){fail('Esta sala já tem dois jogadores.');return}
     if(data==='!bye'){
       if(host&&!s.started)dropped();else fail(lost);
       return
     }
     if(!s.online)return;
     s.last=performance.now();
     if(data==='!ping'){send('!pong');return}
     if(data.startsWith('!'))return;
     handler('data',data)
   })
 }
 function ready(p){
   if(current!==s||p!==s.peer||s.online||expiredNow())return;
   clearTimeout(s.watch);s.watch=0;
   if(host){
     if(!s.published){s.published=true;s.until=Date.now()+ROOM_MS;limit()}
     s.attempts=0;remember();handler('listening',s.code);
   }else{
     if(s.channel)return;
     const redial=()=>{releaseChannel();retry()};
     watch(6500,()=>{
       // A sleeping host may never see the offer. Give ICE extra time
       // only when the host has already sent an answer.
       if(s.channel?.peerConnection?.remoteDescription)watch(13500,redial);
       else redial()
     });
     try{bind(p,p.connect(prefix+s.code,{label,serialization:'raw',reliable:true}))}
     catch(_){releaseChannel();retry()}
   }
 }
 let collisions=0;
 function start(){
   if(current!==s||s.online||s.watch||expiredNow())return;
   clearTimeout(s.retry);s.retry=0;
   if(navigator.onLine===false){retry();return}
   if(s.peer?.open){ready(s.peer);return}
   watch(27000,()=>{dropPeer();retry()});
   if(s.peer?.disconnected&&!s.peer.destroyed){
     try{s.peer.reconnect();return}catch(_){dropPeer()}
   }
   dropPeer();
   let p;
   try{p=s.peer=new Peer(host?prefix+s.code:guestID(),{secure:true,debug:0,token:s.key})}
   catch(_){retry();return}
   const live=()=>current===s&&p===s.peer;
   p.on('open',()=>ready(p));
   p.on('connection',c=>{if(host&&live())bind(p,c);else c.close()});
   p.on('call',c=>c.close());
   p.on('error',err=>{
     if(!live()||s.online)return;
     if(host&&err.type==='unavailable-id'&&!s.published){
       if(++collisions>4){fail(offline);return}
       dropPeer();s.code=digits();retry();return
     }
     if(host&&p.open&&['webrtc','peer-unavailable'].includes(err.type))return;
     if(!host)releaseChannel();
     retry()
   });
   p.on('disconnected',()=>{if(live()&&!s.online){if(!host)releaseChannel();retry()}});
   p.on('close',()=>{if(live()){s.peer=null;dropped()}});
 }
 s.wake=()=>{
   if(current!==s||document.hidden||expiredNow())return;
   if(s.online){s.last=performance.now();send('!ping');return}
   if(s.retry||!s.peer||s.peer.destroyed||s.peer.disconnected)start();
 };
 if(s.published)remember();
 limit();start();
}
function wake(){current?.wake()}
for(const event of ['pageshow','online','focus'])window.addEventListener(event,wake);
for(const event of ['visibilitychange','resume'])document.addEventListener(event,wake);
function invite(code){
 const url=new URL('./',location.href);
 url.searchParams.set('v','objetos7');url.hash='sala='+code;return url.href
}
function drawQR(el,code){
 if(!el||typeof qrcode!=='function')return;
 const qr=qrcode(0,'M');qr.addData(invite(code));qr.make();
 const n=qr.getModuleCount(),d=6;
 el.width=el.height=(n+8)*d;
 const ctx=el.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,el.width,el.height);
 ctx.fillStyle='#070b23';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*d,(y+4)*d,d,d)
}
window.MareRooms={connect,send,leave,invite,drawQR,pending,remember,started};
})();
