/* Temporary two-person rooms. The signaling service matches the peers.
   Once connected, only the DataChannel carries inputs and game snapshots. */
(function () {
'use strict';
const prefix='immuno-dg-3-',label='mare-3';
const offline='Não foi possível abrir a conexão. Verifique a internet nos dois aparelhos e tente novamente.';
const lost='O outro jogador saiu ou perdeu a conexão. Crie outra sala para jogar novamente.';
const timeout='Os celulares não conseguiram se conectar. Tente a mesma rede Wi-Fi, sem isolamento entre dispositivos.';
const unavailable='Sala não encontrada. Confira os seis dígitos e se a sala ainda está aberta.';
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const digits=()=>String(random()%1000000).padStart(6,'0');
const guestID=()=>prefix+'g-'+random().toString(36)+'-'+random().toString(36);
let current=null;
function leave(){
 const old=current;current=null;
 if(!old)return;
 clearTimeout(old.deadline);
 clearInterval(old.heartbeat);
 if(old.channel?.open)try{old.channel.send('!bye')}catch(_){}
 if(old.peer)old.peer.destroy();
}
function send(msg){
 const s=current,c=s?.channel;
 if(!s?.online||!c?.open||typeof msg!=='string'||msg.length>4096)return;
 // Under congestion, the latest state makes old positions redundant.
 if(msg[0]==='S'&&c.dataChannel?.bufferedAmount>12000&&!msg.includes('"lost"')&&!msg.includes('"won"'))return;
 try{c.send(msg)}catch(_){s.fail(lost)}
}
function connect(role,number,handler,attempt=0){
 leave();
 const host=role==='host';
 const code=host?digits():String(number);
 const s=current={code,host,online:false,channel:null,peer:null,heartbeat:0,deadline:0};
 function fail(msg){
   if(current!==s)return;
   leave();handler('error',msg);
 }
 s.fail=fail;
 if(!window.Peer||!window.RTCPeerConnection){fail('Este navegador não conseguiu abrir o modo em dupla. Atualize a página ou use o Chrome ou Safari.');return}
 if(!/^\d{6}$/.test(code)){fail(unavailable);return}
 const arm=(ms,reason)=>{clearTimeout(s.deadline);s.deadline=setTimeout(()=>fail(reason),ms)};
 arm(27000,offline);
 let p;
 try{p=s.peer=new Peer(host?prefix+code:guestID(),{secure:true,debug:0})}catch(_){fail(offline);return}
 function online(c){
   if(current!==s||s.channel!==c||s.online)return;
   s.online=true;clearTimeout(s.deadline);
   s.last=performance.now();
   s.heartbeat=setInterval(()=>{
     if(current!==s)return;
     if(!document.hidden&&performance.now()-s.last>32000){fail(lost);return}
     send('!ping')
   },4000);
   handler('connected',code);
 }
 function bind(c){
   if(!c||current!==s){c?.close();return}
   if(c.label!==label||c.serialization!=='raw'){c.close();return}
   let timer;
   if(!host)s.channel=c;
   function closed(){
     clearTimeout(timer);
     if(current===s&&s.channel===c)fail(s.online?lost:timeout);
   }
   c.on('close',closed);c.on('error',closed);
   c.on('open',()=>{
     if(current!==s){c.close();return}
     if(!host)c.send('!join');
   });
   timer=setTimeout(()=>{if(current===s&&s.channel!==c)c.close()},18000);
   c.on('data',data=>{
     if(current!==s||typeof data!=='string'||data.length>4096)return;
     if(host&&data==='!join'){
       if(s.channel&&s.channel!==c){c.send('!full');setTimeout(()=>c.close(),250);return}
       s.channel=c;
       c.send('!ok');online(c);return;
     }
     if(s.channel!==c)return;
     if(!host&&data==='!ok'){online(c);return}
     if(data==='!full'){fail('Esta sala já tem dois jogadores. Peça ao parceiro para criar outra sala.');return}
     if(data==='!bye'){fail(lost);return}
     if(!s.online)return;
     s.last=performance.now();
     if(data==='!ping'){send('!pong');return}
     if(data.startsWith('!'))return;
     handler('data',data)
   })
 }
 p.on('open',()=>{
   if(current!==s)return;
   if(host){
      arm(600000,'O tempo de espera terminou. Crie uma nova sala para receber outro código.');
      handler('listening',code);
   }else{
     arm(22000,timeout);
     try{bind(p.connect(prefix+code,{label,serialization:'raw',reliable:true}))}catch(_){fail(timeout)}
   }
 });
 p.on('connection',c=>{if(host)bind(c);else c.close()});
 p.on('call',c=>c.close());
 p.on('error',err=>{
   if(current!==s||s.online)return;
   if(host&&err.type==='unavailable-id'&&attempt<4){connect(role,'',handler,attempt+1);return}
   if(host&&p.open&&err.type==='webrtc')return;
   fail(err.type==='peer-unavailable'?unavailable:err.type==='webrtc'?timeout:offline)
 });
 p.on('disconnected',()=>{if(current===s&&!s.online)fail(offline)});
 p.on('close',()=>{if(current===s)fail(s.online?lost:offline)});
}
function invite(code){
 const url=new URL('./',location.href);
 url.hash='sala='+code;return url.href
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
window.addEventListener('pagehide',leave);
window.MareRooms={connect,send,leave,invite,drawQR};
})();
