/* Shared renderer for host and peer. The host sends game state, never bitmaps. */
(function(g){
'use strict';
const $=s=>document.querySelector(s);
const c=$('#scene').getContext('2d',{alpha:false}),u=$('#hud').getContext('2d');
c.imageSmoothingEnabled=false;
const assets={},kinds=['p1','p2','e1','e2','e3','boss'],stages=['far1','far2','far3','near1','near2','near3'];
const ready=Promise.all(kinds.concat(stages).map(key=>new Promise((ok,no)=>{
 const im=assets[key]=new Image();im.onload=ok;im.onerror=()=>no(new Error(key));
 im.src=(kinds.includes(key)?'fighters/':'bg/')+key+'.png';
})));
const color=k=>k==='p1'?'#65ffe6':'#ffcb54',name=k=>k==='p1'?'LIA':'CAIO';
const dark='#080c25',red='#ff5361',ice='#80f9ff',gold='#ffce56',tau=Math.PI*2;
const text=(s,x,y,size,col='#fff',align='center',font='Barlow',edge=0)=>{
 u.save();u.font='800 '+size+'px '+font+',sans-serif';u.textAlign=align;u.textBaseline='alphabetic';
 if(edge){u.strokeStyle=dark;u.lineWidth=edge;u.lineJoin='round';u.strokeText(s,x,y)}
 u.fillStyle=col;u.fillText(s,x,y);u.restore();
};
function rect(ctx,x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
function poly(ctx,col,...pts){
 ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(pts[0],pts[1]);
 for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);ctx.closePath();ctx.fill()
}
function ellipse(x,y,w,h,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill()}
function meter(x,y,w,h,n,col){
 rect(u,x,y,w,h,'#353454');rect(u,x,y,Math.max(0,w*n),h,col);
 if(n>0)rect(u,x,y,w*n,.8,'#ffffff72');
}
function portrait(ctx,kind,frame,x,y,w,h){
 let im=assets[kind];if(im&&im.naturalWidth)ctx.drawImage(im,112*frame+19,19,74,73,x,y,w,h);
}
// Keep player stats in CSS pixels, independent of the canvas backing store.
// Only write when a displayed value changes, including on the second phone.
const readout=$('#readout'),scoreEl=$('#points'),stageEl=$('#stageName');
function put(el,value){if(el.textContent!==value)el.textContent=value}
function fill(el,fraction){
 const width=Math.max(0,Math.min(100,100*fraction)).toFixed(2)+'%';
 if(el.dataset.fill!==width){el.dataset.fill=width;el.style.width=width}
}
function makePlayer(n){
 const box=document.createElement('div');
 box.className='stats';
 box.innerHTML='<div class="strip"><div class="mug"></div><div class="info">'+
   '<div class="identity"><span></span><b>Você</b></div>'+
   '<div class="line life"><span><svg aria-hidden="true" viewBox="0 0 16 16"><path fill="currentColor" d="M1 3h2V1h4v2h2V1h4v2h2v6h-2v2h-2v2H9v2H7v-2H5v-2H3V9H1z"/></svg>Vida</span><div><i></i></div><b></b></div>'+
   '<div class="line charge"><span><svg aria-hidden="true"><use href="#bolt"/></svg>Especial</span><div><i></i></div><b></b></div>'+
   '</div></div><span class="streak"></span>';
 readout.insertBefore(box,n===0?$('#pointsBox'):null);
 const [label,self,hFill,hValue,cFill,cValue,hits]=box.querySelectorAll('.identity span,.identity b,.line i,.line b,.streak');
 return (p,mine)=>{
   if(box.hidden===Boolean(p))box.hidden=!p;
   if(!p)return;
   const [,kind,,,,,,hp,max,meter,chain]=p;
   if(box.dataset.kind!==kind){
     box.dataset.kind=kind;
     put(label,(n+1)+'P  '+name(kind));
   }
   if(self.hidden===mine)self.hidden=!mine;
   box.classList.toggle('danger',hp/max<.25);
   box.classList.toggle('charged',meter>=100);
   put(hValue,hp+'/'+max);fill(hFill,hp/max);
   put(cValue,meter+'%');fill(cFill,meter/100);
   put(hits,chain>=3?chain+' HITS':'');
 }
}
const players=[makePlayer(0),makePlayer(1)];
function scoreboard(heroes,me,score,level,wave){
 players[0](heroes[0],heroes.length>1&&me===0);
 players[1](heroes[1],me===1);
 put(scoreEl,String(score).padStart(6,'0'));
 put(stageEl,level+'  ·  '+Math.min(3,wave+1)+'/3');
}
let effects=[];
function effect(ev){
 for(const [k,x,y,dir] of ev){
  SFX.play(k);
  if(['start','win','lose','wave'].includes(k))continue;
  effects.push({k,x,y,dir,t:0,life:k==='special'?19:k==='ko'||k==='pickup'||k==='revive'?34:10});
 }
 if(effects.length>40)effects=effects.slice(-40)
}
function fx(delta,cam){
 for(let a of effects){
   const k=a.k,x=Math.round(a.x-cam),y=a.y,d=a.dir,f=a.t/a.life;
   a.t+=delta;
   c.save();c.translate(x,y);c.globalAlpha=Math.min(1,1.5-f*1.5);
   if(k==='special'){
     const r=12+70*Math.sqrt(f),col=d<0?red:d===1?'#40fddd':gold;
     ellipse(0,0,r,r*.58,col+'38');
     c.lineWidth=4-f*3;c.strokeStyle=col;
     c.beginPath();c.ellipse(0,2,r,r*.42,0,0,tau);c.stroke();
     for(let i=0;i<12;i++){let t=i*tau/12+f*.55,b=Math.round(Math.cos(t)*r);
       let v=Math.sin(t)*r*.35;poly(c,i%3?'#fffdd2':col,b,v,b-4,v-5,b+2,v-14-26*f)}
   }else if(k==='pickup'||k==='revive'||k==='ko'){
     text(k==='pickup'?'+32':k==='ko'?'K.O.!':'DE VOLTA!',x,y-15*f,12,k==='ko'?gold:'#62ffe4','center','Barlow',2.5);
   }else if(k==='jump'){
     for(let i=0;i<6;i++)ellipse((i-2.5)*(3+7*f),-f*(i%2?4:9),4,2,'#fff1bf90');
   }else if(k==='swing'){
     c.scale(d||1,1);poly(c,'#fff4d4a0',-17+18*f,-2,12+12*f,-3,14+13*f,0);
   }else{
    const r=(k==='jab'?16:24)*(1-f*.4);
    c.rotate(.1+f*.2);
    for(let i=0;i<9;i++){c.rotate(tau/9);let l=r*(i%2?.7:1);
     poly(c,k==='hurt'?'#ff4343':'#ffb72a',4*f,3,l*(1+f),0,4*f,-3);
     poly(c,'#fffbea',0,2,l,0,0,-2);
     rect(c,Math.round(l*(1+f*1.8)),0,2,2,i%2?'#ffe465':'#fff');
    }
   }
   c.restore();
 }
 effects=effects.filter(a=>a.t<a.life)
}
function drawFighter(p,cam,t){
 let [id,kind,X,Y,h,dir,frame,hp,max,charge,chain,flash,inv,tell,revive,down,slam]=p;
 let x=Math.round(X-cam),y=Math.round(Y),hero=kind==='p1'||kind==='p2';
 if(!assets[kind]||x< -45||x>525)return;
 if(!hero&&down>19&&Math.floor(down/4)%2)return;
 let high=kind==='boss'?73:kind==='e3'?65:60,ty=y-h-high;
 c.save();c.translate(x,y-h);c.scale(dir,1);
 if(inv&&t%7<3&&flash===0)c.globalAlpha=.55;
 if(frame===18&&hero){
   for(let n=3;n>0;n--){c.globalAlpha=.15;c.drawImage(assets[kind],frame*112,0,112,96,-56-n*5,-86,112,96)}
   c.globalAlpha=1
 }
 if(flash>3)c.globalCompositeOperation='lighter';
 c.drawImage(assets[kind],frame*112,0,112,96,-56,-86,112,96);
 c.restore();
 if(hero){
   if(hp>0){
     const co=color(kind);
     poly(u,dark,x-5,ty-2,x,ty+3,x+5,ty-2);
     poly(u,co,x-4,ty-2,x,ty+1.7,x+4,ty-2);
     text(id+'P',x,ty-3,9,co,'center','Barlow',2.1);
   }else{
     rect(u,x-18,y-30,36,5,dark);meter(x-17,y-29,34,3,revive/60,'#62ffd6');
     text('AJUDE!',x,y-33,10,'#fff','center','Barlow',2.5)
   }
 }else if(hp>0){
   if(kind!=='boss'&&(hp<max||tell)){
     rect(c,x-12,ty,24,4,dark);rect(c,x-11,ty+1,Math.max(1,Math.round(22*hp/max)),2,red)
   }
   if(tell){
     const ty2=ty-(kind==='boss'?0:5);
     poly(u,'#ff3949',x,ty2-15,x+6,ty2-8,x,ty2-1,x-6,ty2-8);
     text('!',x,ty2-4.8,9,'white');
   }
 }
}
function item([a,b,r],cam,t){
 if(r<85&&r%10<4)return;
 let x=Math.round(a-cam),y=b-10+Math.round(2*Math.cos(t*.08));
 ellipse(x,b,10,3,'#13143275');rect(c,x-8,y-6,16,13,dark);rect(c,x-6,y-5,12,10,'#f7ffe3');
 rect(c,x-2,y-4,4,8,'#ff4c51');rect(c,x-4,y-2,8,4,'#ff4c51');
}
function banner(title,small,co){
 poly(u,'#080b28ec',98,80,390,80,377,129,85,129);
 poly(u,co,90,80,98,80,85,129,77,129);
 poly(u,co,390,80,398,80,385,129,377,129);
 text(small,240,94,8,co,'center','Ox');
 u.save();u.translate(240,120);u.transform(1,0,-.12,1,0,0);
 text(title,0,0,27);u.restore();
}
// Extend only the scenery. World coordinates and the HUD always use the middle 480 px.
// Keep a single stage cached, with four spare pixels all around for impact shake.
const bleed=204,vertical=4;
let backdrop;
function wideLayer(image,stage){
 const tile=document.createElement('canvas'),w=image.naturalWidth;
 tile.width=w+bleed*2;tile.height=270+vertical*2;
 const ctx=tile.getContext('2d');
 ctx.imageSmoothingEnabled=false;ctx.translate(bleed,vertical);
 ctx.drawImage(image,0,0);
 ctx.save();ctx.scale(-1,1);
 ctx.drawImage(image,0,0,bleed,270,0,0,bleed,270);
 ctx.drawImage(image,w-bleed,0,bleed,270,-w-bleed,0,bleed,270);
 ctx.restore();
 if(stage===1){
   // Continue the promenade between the palms, keeping the overhanging leaves.
   ctx.clearRect(-bleed,0,bleed,62);ctx.clearRect(-bleed,62,bleed-5,18);
   ctx.clearRect(-bleed,80,bleed,49);
   ctx.clearRect(w,0,bleed,74);ctx.clearRect(w+5,74,bleed-5,20);
   ctx.clearRect(w,94,bleed,35);
   ctx.drawImage(image,182,0,bleed,129,-bleed,0,bleed,129);
   ctx.drawImage(image,140,0,bleed,129,w,0,bleed,129);
 }else if(stage===2){
   // Continue from matching girders so all signs face forward.
   ctx.clearRect(-bleed,0,bleed,152);ctx.clearRect(w,0,bleed,152);
   ctx.drawImage(image,318-bleed,0,bleed,152,-bleed,0,bleed,152);
   ctx.drawImage(image,961,0,bleed,152,w,0,bleed,152);
 }else if(stage===3){
   // The two cut-off stacks at the port join at different horizontal offsets.
   ctx.clearRect(-bleed,0,bleed,153);ctx.clearRect(w,0,bleed,153);
   ctx.drawImage(image,1380-bleed,0,bleed,153,-bleed,0,bleed,153);
   ctx.drawImage(image,60,0,bleed,153,w,0,bleed,153);
   ctx.drawImage(image,1373,56,44,48,-44,56,44,48);
   ctx.drawImage(image,23,56,61,48,w,56,61,48);
 }
 ctx.setTransform(1,0,0,1,0,0);
 const span=tile.width;
 ctx.drawImage(tile,0,vertical,span,1,0,0,span,vertical);
 ctx.drawImage(tile,0,vertical+269,span,1,0,vertical+270,span,vertical);
 return tile;
}
function draw(s,me,delta){
 if(!s)return;
 const [tick,stage,wave,phase,timer,cam,score,total,shake,heroes,enemies,items]=s;
 const n=stage+1,level=MareGame.levels[stage];
 const x=Math.round(cam),t=tick,extra=(c.canvas.width-480)/2;
 // Android can reset the context when changing orientation or entering fullscreen.
 // Re-establish the logical 480 × 270 grid for all floating text and markers.
 u.setTransform(u.canvas.width/480,0,0,u.canvas.height/270,0,0);
 u.imageSmoothingEnabled=false;
 u.clearRect(0,0,480,270);
 c.imageSmoothingEnabled=false; // Resizing the canvas resets this flag.
 c.save();
 c.translate(extra,0);
 let jitter=Math.round(shake*.63);
 if(jitter)c.translate(t%2?-jitter:jitter,t%3?Math.ceil(jitter/2):-jitter);
 if(!backdrop||backdrop.stage!==n)backdrop={stage:n,
   far:wideLayer(assets['far'+n],0),near:wideLayer(assets['near'+n],n)};
 // Shorten distant travel on wide screens so landmarks don't repeat at the edges.
 const inset=Math.min(100,Math.round(extra/2));
 const farX=inset+Math.round(x*(320-2*inset)/960);
 c.drawImage(backdrop.far,-bleed-farX,-vertical);
 c.drawImage(backdrop.near,-bleed-x,-vertical);
 for(let i=0;i<26;i++){
   let sx=Math.floor((i*157+t*.29+4900-x*.2)%492),sy=Math.floor(172-(i*57+t*.17)%128);
   for(let dx=sx-492;dx<480+extra+vertical;dx+=492){
     if(dx>=-extra-vertical)rect(c,dx,sy,i%3===0?2:1,1,i%2?'#fff7c18c':'#ffc98280');
   }
 }
 // Keep waiting reinforcements and their shadows off the extended scenery.
 const active=enemies.filter(p=>{
   const px=p[2]-x;
   return px>=-45&&px<=525&&(p[6]>=2||(px>=0&&px<=480));
 });
 let units=heroes.concat(active).sort((a,b)=>a[3]-b[3]);
 for(let p of units){
    const px=p[2]-x;
    if(p[13]&&p[16]===1)ellipse(px,p[3],68,35,t%8>3?'#ff00386c':'#fa173344');
    if(p[13]&&p[16]===2){
      c.save();c.translate(Math.round(px),p[3]);c.scale(p[5],1);
      poly(c,t%8>3?'#ff003881':'#fa173353',0,-12,100,-12,122,0,100,12,0,12);
      for(let i=0;i<4;i++){
        let dx=10+23*i+Math.floor(t%12);
        poly(c,'#ffdfb385',dx,-6,dx+7,0,dx,6,dx+4,6,dx+11,0,dx+4,-6);
      }
      c.restore();
    }
    ellipse(px,p[3],p[1]==='boss'?26:19,4,'#07052280');
 }
 for(let a of items)item(a,x,t);
 for(let p of units)drawFighter(p,x,t);
 fx(delta,x);c.restore();
 let grad=c.createLinearGradient(0,0,0,48);grad.addColorStop(0,'#07072280');grad.addColorStop(1,'#08082400');rect(c,0,0,c.canvas.width,48,grad);
 scoreboard(heroes,me,score,level,wave);
 let boss=enemies.find(p=>p[1]==='boss');
 if(boss&&boss[7]){
   rect(u,159,55,162,12,dark);text('TITÃ',176,64.6,10,'#ffafad');
   meter(192,58,125,6,boss[7]/boss[8],red);
 }
 if(phase==='intro')banner(level,'FASE  0'+(stage+1)+'   /   03',gold);
 if(phase==='clear')banner(stage===2?'PORTO LIBERTADO!':'FASE CONCLUÍDA','+ 1.000  PONTOS','#60ffeb');
 if(phase==='go'){
    let j=3*Math.sin(timer*.13);
    poly(u,gold,369+j,88,436+j,88,436+j,81,457+j,100,436+j,119,436+j,112,363+j,112);
    text('AVANCE',403+j,105,15,dark);
 }
 if(phase==='fight'&&heroes.some(p=>p[7]===0))text('Fique perto do parceiro para reanimá-lo',240,253,8,'#fff','center','Ox',2.8);
 else if(phase==='fight'&&enemies.some(e=>e[13]&&e[16])&&stage<2)text('Pule ou saia da área vermelha!',240,253,8,'#fff','center','Ox',2.6);
 else if(phase==='fight'&&stage===0&&wave===0&&tick<367)text('Segure o soco para fazer um combo',240,253,8,'#fff','center','Ox',2.5);
 const mine=heroes[me]||heroes[0];
 $('.power').classList.toggle('full',mine[9]===100);
 if(phase==='fight'&&mine[9]===100&&mine[7]&&stage===0&&tick%130<82)
   text('ESPECIAL PRONTO',240,64,12,gold,'center','Barlow',2.6)
}
function reset(){
 effects=[];backdrop=null;
 for(const ctx of [c,u]){
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
 }
 players[0](null,false);players[1](null,false);
 put(scoreEl,'000000');put(stageEl,'');$('.power').classList.remove('full')
}
g.MareDraw={ready,draw,effect,reset,portrait};
})(window);
