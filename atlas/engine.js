function createAtlas(P,layers,world,cv){const g=cv.getContext("2d"), N=P.length,STEP=5,intro=4,outro=5, END=intro+N*STEP,duration=END+outro;
const MINT='#75f3e1', ICE='#ebfaff', GOLD='#ffcb88', TAU=Math.PI*2,
 pad=x=>String(x).padStart(2,'0'), min=Math.min, max=Math.max, clamp=(v,a=0,b=1)=>max(a,min(v,b)),
 ease=x=>(x=clamp(x), x*x*(3-2*x)), mix=(a,b,p)=>a+(b-a)*p, norm=(x,a,b)=>ease((x-a)/(b-a)),
 fract=x=>x-Math.floor(x), random=n=>fract(Math.sin(n*78.233+12.9898)*43758.5453), 
 cityKey=p=>[p.country,p.city,p.lat,p.lon].join('|'),
 unit=(n,s,p)=>n===1?s:p;
function project(p){
 p.x=936+5.13*p.lon*(1-.205*Math.pow(Math.abs(p.lat)/90,2.2)); p.y=548-5.38*p.lat;return p;
}
function xy(p,cam){
 return {x:960+(p.x-cam.x)*cam.s,y:490+(p.y-cam.y)*cam.s};
}
const globalCam={x:960,y:490,s:1}, all=new Map(), pairs=new Map();
function autoCamera(a,domestic){
 if(!a.length)return globalCam;
 let lx=1920,rx=0,ty=1080,by=0;
 for(let p of a){lx=min(lx,p.x);rx=max(rx,p.x);ty=min(ty,p.y);by=max(by,p.y)}
 if(domestic){
   const s=clamp(min(1170/max(1,rx-lx),494/max(1,by-ty)),1.01,11.5);
   const x=clamp((lx+rx)/2+(a.length===1?102:0)/s,960/s,1920-960/s);
   const y=clamp((ty+by)/2+8/s,490/s,1080-590/s);
   return {x,y,s,country:a[0].country,local:s>2.15};
 }
 const d=Math.hypot(rx-lx,by-ty);
 let s=min(1+1.34*Math.exp(-d/390),1350/max(1,rx-lx),534/max(1,by-ty));
 s=clamp(s,1.005,2.32);
 const x=clamp((lx+rx)/2,960/s,1920-960/s),y=clamp((ty+by)/2-18/s,490/s,1080-590/s);
 return {x,y,s};
}
function build(){
 for(let p of P){
   p.countries=new Set(p.places.map(t=>t.country)).size;
   p.domestic=p.countries===1 && !p.missing.length;
   p.cam=autoCamera(p.places.map(project),p.domestic);
   p.links=[];let n=p.places.length;
   p.nlinks=n*(n-1)/2;
   p.places.forEach(q=>{
      const id=cityKey(q);
      if(!all.has(id))all.set(id,{...q,orgs:[...q.orgs],id:all.size,n:0});
      const a=all.get(id);a.n++;
      q.id=a.id;
      for(const org of q.orgs)if(!a.orgs.includes(org))a.orgs.push(org);
   });
   // Limit only the displayed arcs for very large consortia. Keep the full counts.
   for(let i=0;i<n;i++){
     let a=p.places[i];
     for(let j=i+1;j<n;j++){
       let b=p.places[j], k=min(a.id,b.id)+':'+max(a.id,b.id);
       if(!pairs.has(k))pairs.set(k,{a,b,n:0});
       pairs.get(k).n++;
       if(p.nlinks<=600||j===i+1||random(i*5001+j)<480/p.nlinks)p.links.push({a,b,n:1});
     }
   }
 }
}
build();
const A=[...all.values()], C=new Set(A.map(q=>q.country)).size, E=[...pairs.values()].sort((a,b)=>b.n-a.n);
const TOTAL=E.length, valid=P.filter(p=>p.source);
const period=p=>p.date.replace(/^\d{1,2} /,'');
const dates=[...new Set(valid.length?[period(valid[0]),period(valid.at(-1))]:['Undated'])].join('  —  ');
function sprite(rgb,power){
 let c=document.createElement('canvas');c.width=c.height=160;let x=c.getContext('2d'),r=x.createRadialGradient(80,80,0,80,80,80);
 for(const [at,v] of [[0,1],[.04,.98],[.09,.80],[.17,.53],[.34,.24],[.56,.098],[.78,.03],[1,0]])
    r.addColorStop(at,'rgba('+rgb+','+v*power+')');
 x.fillStyle=r;x.fillRect(0,0,160,160);return c;
}
const mintLight=sprite('48,246,230',.95),amberLight=sprite('255,155,57',.94),
 iceLight=sprite('107,204,255',.9);
const font=(size,bold=400,face='DM')=>g.font=bold+' '+size+'px '+face+',sans-serif';
function text(t,x,y,c,align='left'){g.fillStyle=c;g.textAlign=align;g.fillText(t,x,y)}
function disc(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function circle(x,y,r,c,width=1){g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke()}
function glow(l,x,y,r,a,h=r){
 g.globalAlpha=clamp(a);g.drawImage(l,x-r,y-h,r*2,h*2);
}
// For domestic records, render the coastline, state lines and city lights
// at the target camera scale, then blend that map into the moving world.
// A plate takes a while to paint, so paintScene() is a generator that yields
// whenever its time slice is used up: prepare() paints the next plate in the
// background and countryScene() finishes at once whatever is still missing.
const localMaps=new Map(), channel=new MessageChannel();
const LWIDTH=2920, LHEIGHT=1712, SLICE=4;
let job=null,timer=0,deadline=Infinity,closed=false,begun=0,rest=0,drawn=0;
const late=()=>performance.now()>deadline;
const sceneKey=v=>v.country+'|'+v.x+'|'+v.y+'|'+v.s;
const release=scene=>{scene.plate.width=scene.plate.height=0};
function keep(key,scene){
 // Least recently used first. Clearing the canvas frees its memory right away.
 while(localMaps.size>=3){const [old,gone]=localMaps.entries().next().value;localMaps.delete(old);release(gone)}
 localMaps.set(key,scene);
}
function drop(){if(job){job.it.return();job=null}}
function countryScene(view){
 const key=sceneKey(view);
 let scene=localMaps.get(key);
 if(scene){localMaps.delete(key);localMaps.set(key,scene);return scene}
 if(job&&job.key!==key)drop();
 const it=job?job.it:paintScene(view);job=null;
 deadline=Infinity;
 for(let r=it.next();;r=it.next())if(r.done){scene=r.value;break}
 keep(key,scene);
 return scene
}
function prepare(view){
 if(closed||!layers.coasts)return;
 const key=sceneKey(view);
 if(localMaps.has(key)||job&&job.key===key)return;
 drop();job={key,it:paintScene(view)};pump()
}
function pump(){
 if(timer||!job)return;
 timer=setTimeout(()=>{
   if(!job){timer=0;return}
   const current=job;
   begun=performance.now();deadline=begun+SLICE;
   try{
     const r=current.it.next();
     if(r.done){job=null;keep(current.key,r.value)}
   }catch(e){job=null}
   // The canvas work recorded by a slice is rasterized as its task ends.
   // This message is answered after that, so the answer times the whole block.
   channel.port2.postMessage(0)
 },rest)
}
channel.port1.onmessage=()=>{
 // While the map is animating, rest for as long as the block took,
 // so that the frames keep half of the thread.
 const now=performance.now();
 timer=0;rest=now-drawn>120?0:min(50,now-begun);
 if(!closed)pump()
};
function dispose(){
 closed=true;clearTimeout(timer);timer=0;drop();channel.port1.close();
 localMaps.forEach(release);localMaps.clear();
 portraitMedia.removeEventListener?.('change',redraw)
}
function* paintScene(view){
 const plate=document.createElement('canvas');
 plate.width=LWIDTH;plate.height=LHEIGHT;
 let finished=false,work=0;
 try{
 const c=plate.getContext('2d'),w=plate.width,h=plate.height,iso=layers.codes[view.country];
 let seed=73451;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const conv=(lon,lat)=>{
   const x=936+5.13*lon*(1-.205*Math.pow(Math.abs(lat)/90,2.2)), y=548-5.38*lat;
   return [w/2+(x-view.x)*view.s,h/2+(y-view.y)*view.s]
 };
 const radial=(x,y,rad,a,b)=>{
   const t=c.createRadialGradient(x,y,0,x,y,rad);t.addColorStop(0,a);t.addColorStop(1,b);return t
 };
 const land=new Path2D(),inland=new Path2D(),states=new Path2D();
 function shape(row,path){
   let pts=row[6],p=conv(pts[0]/100,pts[1]/100);
   path.moveTo(p[0],p[1]);
   for(let k=2;k<pts.length;k+=2){p=conv(pts[k]/100,pts[k+1]/100);path.lineTo(p[0],p[1])}
   path.closePath()
 }
 for(const row of layers.coasts){
   shape(row,land);if(row[4]===iso)shape(row,inland);
   if(!(++work&63)&&late())yield
 }
 for(const row of layers.regions)if(row[4]===iso){
   shape(row,states);
   if(!(++work&63)&&late())yield
 }
 c.lineCap='round';c.lineJoin='round';
 c.fillStyle=radial(w*.49,h*.46,1360,'#092a48','#030b19');
 c.fillRect(0,0,w,h);
 function stroke(path,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(path)
 }
 for(const [width,alpha] of [[176,.021],[104,.033],[68,.048],[41,.06],[24,.09],[13,.13],[6,.19],[2,.42]]){
   stroke(land,'rgba(48,157,227,'+alpha+')',width);
   if(late())yield
 }
 c.fillStyle=radial(w*.49,h*.50,1600,'#0c2c42','#051527');c.fill(land,'evenodd');
 if(late())yield;
 c.fillStyle=radial(w*.46,h*.44,1330,'#103752','#082239');c.fill(inland,'evenodd');
 if(late())yield;
 // A low-contrast layer of geographic texture keeps coastlines crisp.
 c.save();c.clip(land,'evenodd');
 for(const res of [11,24,49,116,256,628]){
   const box=document.createElement('canvas');box.width=res*2;box.height=res;
   const b=box.getContext('2d'),pixels=b.createImageData(box.width,box.height);
   for(let k=0;k<pixels.data.length;k+=4){
     const v=rand();pixels.data[k]=v*46;pixels.data[k+1]=v*109;
     pixels.data[k+2]=v*164;pixels.data[k+3]=255
   }
   b.putImageData(pixels,0,0);c.globalAlpha=res<80?.12:.075;c.drawImage(box,0,0,w,h);
   if(late())yield
 }
 c.globalAlpha=.47;c.fillStyle='#01152e';c.fillRect(0,0,w,h);
 c.globalAlpha=1;
 const field=new Path2D();
 for(let x=2;x<w;x+=7)for(let y=1;y<h;y+=7)field.rect(x,y+(x%2)*3,1.36,1.36);
 c.fillStyle='#6ebad02b';c.fill(field);
 c.restore();
 if(late())yield;
 c.save();c.clip(inland,'evenodd');stroke(states,'rgba(114,192,226,.29)',1.13);c.restore();
 stroke(land,'#6ccdf166',1.03);stroke(inland,'#8ae1ffbf',1.45);
 // Small geographic references follow meridians and parallels.
 c.lineWidth=.8;c.strokeStyle='#88dbfb15';
 c.beginPath();
 for(let lon=-180;lon<=180;lon+=5){
  for(let lat=-88;lat<=90;lat++){
    let p=conv(lon,lat);
    if(lat===-88)c.moveTo(...p);else c.lineTo(...p)
  }
 }
 for(let lat=-85;lat<=85;lat+=5){
  let p=conv(0,lat);c.moveTo(0,p[1]);c.lineTo(w,p[1])
 }
 c.stroke();
 if(late())yield;
 const spots=layers.lights, anchors=[];
 c.globalCompositeOperation='lighter';
 work=0;
 for(let i=0;i<spots.length;i+=3){
   if(work>300){work=0;if(late())yield}
   const [x,y]=conv(spots[i]/1000,spots[i+1]/1000),p=spots[i+2]/10;
   if(x<0||x>w||y<0||y>h){work+=.05;continue}
   const power=clamp((p-2.6)/4,.08,1),f=.4+power*.6;
   if(p>4.4 && x>w/2-980&&x<w/2+980&&y>h/2-480&&y<h/2+400)anchors.push({x,y,p});
   let r=6+38*power**2;
   c.globalAlpha=.17*power;c.drawImage(iceLight,x-r,y-r,2*r,2*r);
   c.globalAlpha=.25*f;c.drawImage(iceLight,x-7*f,y-7*f,14*f,14*f);
   c.fillStyle='#87d1f3';c.globalAlpha=.52*f;c.fillRect(x-.65,y-.65,1.55*f,1.55*f);
   const scatter=max(0,Math.floor(1+power**4.3*320));
   work+=3+scatter;
   for(let j=0;j<scatter;j++){
     const angle=rand()*TAU;
     const distance=(rand()+.17)*Math.sqrt(-Math.log(rand()+1e-9))*(7+power*32)*Math.sqrt(view.s/7);
     let a=x+distance*Math.cos(angle),b=y+.67*distance*Math.sin(angle);
     const size=.3+1.65*rand()**2;
     c.globalAlpha=.16+.48*rand();
     c.fillRect(a,b,size,size);
     if(j%3===0){c.globalAlpha=.11;c.drawImage(iceLight,a-4,b-4,8,8)}
   }
 }
 if(late())yield;
 c.globalAlpha=1;c.globalCompositeOperation='source-over';
 c.fillStyle=radial(w*.50,h*.50,1170,'rgba(1,6,18,0)','rgba(1,6,18,.75)');
 c.fillRect(0,0,w,h);
 // Feather the margins during the transition to the world map.
 c.globalCompositeOperation='destination-in';
 for(const [x,y] of [[w,0],[0,h]]){
   const mask=c.createLinearGradient(0,0,x,y);
   for(const [u,a] of [[0,0],[.115,1],[.885,1],[1,0]])mask.addColorStop(u,'rgba(0,0,0,'+a+')');
   c.fillStyle=mask;c.fillRect(0,0,w,h)
 }
 finished=true;
 return {plate,anchors:anchors.sort((a,b)=>b.p-a.p).slice(0,170)}
 }finally{if(!finished)plate.width=plate.height=0}
}
function detailLayer(cam,time){
 if(!cam.detail || !layers.coasts || cam.blend<=.001)return;
 const view=cam.detail,{plate,anchors}=countryScene(view);
 const scale=cam.s/view.s;
 const left=960+(view.x-cam.x)*cam.s-LWIDTH*scale/2,
       top=490+(view.y-cam.y)*cam.s-LHEIGHT*scale/2;
 g.save();g.globalAlpha=cam.blend;g.drawImage(plate,left,top,LWIDTH*scale,LHEIGHT*scale);
 g.globalCompositeOperation='lighter';
 for(let i=0;i<anchors.length;i++){
   const light=anchors[i],xx=left+light.x*scale,yy=top+light.y*scale;
   glow(iceLight,xx,yy,4,.23*(1+Math.sin(time*1.5+i*3.1))*cam.blend)
 }
 g.restore()
}
function travel(from,to,u){
 // Interpolate the log of the scale for an even rate of apparent motion.
 const deep=from.local||to.local;
 const k=norm(u,0,deep?.312:.228);
 const zoom=deep?Math.exp(mix(Math.log(from.s),Math.log(to.s),k)):mix(from.s,to.s,k);
 const fraction=Math.abs(to.s-from.s)>.001?(zoom-from.s)/(to.s-from.s):k;
 const x=mix(from.x*from.s,to.x*to.s,fraction)/zoom,
       y=mix(from.y*from.s,to.y*to.s,fraction)/zoom;
 const detail=from.local && to.local?(k<.5?from:to):from.local?from:to.local?to:null;
 const blend=!detail?0:detail===from?1-norm(k,0,to.local?.49:.56):norm(k,from.local?.51:.44,1);
 return {x,y,s:zoom,detail,blend,local:to.local}
}

function backdrop(cam,time){
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
 g.drawImage(world,960-cam.x*cam.s,490-cam.y*cam.s,1920*cam.s,1080*cam.s);
 detailLayer(cam,time);
 g.fillStyle='rgba(1,8,19,.12)';g.fillRect(0,0,1920,1080);
 g.globalCompositeOperation='lighter';
 for(let i=1;i<490;i++){
    const p=xy({x:random(171*i)*1920,y:random(38*i)*965},cam);
    let a=.35+.35*Math.sin(time*(1.16+random(i))+i);
    glow(iceLight,p.x,p.y,random(i*7)*3.5+1.2,a*.68)
 }
 g.globalCompositeOperation='source-over';g.globalAlpha=1;
 g.fillStyle=shade;g.fillRect(0,0,1920,1080);
}
const shade=g.createLinearGradient(0,0,0,1080);
for(let [y,a] of [[0,.92],[65,.76],[145,.21],[247,0],[664,0],[810,.38],[885,.85],[1010,.99],[1080,1]])
  shade.addColorStop(y/1080,'rgba(2,7,16,'+a+')');
function path(q){
 g.beginPath();g.moveTo(q.ax,q.ay);g.quadraticCurveTo(q.cx,q.cy,q.bx,q.by);
}
function at(q,t){
 const u=1-t;return {x:u*u*q.ax+2*u*t*q.cx+t*t*q.bx,y:u*u*q.ay+2*u*t*q.cy+t*t*q.by};
}
function curve(e,cam){
 let {a,b}=e; if(a.x>b.x)[a,b]=[b,a];
 const seed=a.id*3407+b.id*19+1, r=random(seed),s=random(seed+4);
 const {x:ax,y:ay}=xy(a,cam),{x:bx,y:by}=xy(b,cam),dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy);
 const lift=min(356,Math.pow(d,.86)*(.90+.38*r));
 const bending=cam.local&&Math.abs(dy)>dx*.8?.43:.28;
 const cx=(ax+bx)*.5+bending*dy*(.68+s*.76);
 let cy=(ay+by)/2-lift*(.47+.57*dx/(d||1));
 cy=max(cy,235-(ay+by)/2);
 if(min(ay,by)<145)cy=max(cy,116);
 return {ax,ay,bx,by,cx,cy,r,s,d,n:e.n,seed};
}
function trail(q,p,extent,w,opacity,color){
 if(opacity<.006 || extent<=0)return;
 let t0=max(0,p-extent),t1=min(1,p);
 if(t0>=t1)return;
 let a=at(q,t0),b=at(q,t1),k=t1-t0;
 const cx=a.x+k*((1-t0)*(q.cx-q.ax)+t0*(q.bx-q.cx)),
       cy=a.y+k*((1-t0)*(q.cy-q.ay)+t0*(q.by-q.cy));
 g.beginPath();g.moveTo(a.x,a.y);g.quadraticCurveTo(cx,cy,b.x,b.y);
 g.lineWidth=w;g.strokeStyle=color;g.globalAlpha=clamp(opacity);g.stroke();
}
function rays(edges,cam,t,phase,alpha,summary){
 const n=edges.length;if(!n||alpha<=0)return;
 const strong=clamp(2.35/Math.sqrt(n),.17,1);
 g.save();g.lineCap='round';g.globalCompositeOperation=n>40&&!summary?'screen':'lighter';
 for(let j=0;j<n;j++){
   const q=curve(edges[j],cam), r=q.r, s=q.s, d=q.d;
   const f=summary?clamp(.52+Math.log2(q.n+1)*.46,.4,2.45):1;
   const start=summary?norm(phase,.05+s*.32,.52+s*.32):norm(phase,.06+.16*r,.38+.16*r);
   const intensity=alpha*f*(.7+.30*s)*clamp(d/(summary?155:80),.15,1);
   const a=intensity*(summary?.205:.19+strong*.56);
   const col=r<.78?'#4ee8cf':'#58acff';
   const w=summary?.72+f*.26:1.0+strong*.8;
   if(start>.995){
     path(q);g.strokeStyle=col;
     if(n<165 || q.n>1){g.lineWidth=8*w;g.globalAlpha=clamp(a*.042);g.stroke();g.lineWidth=3.6*w;g.globalAlpha=clamp(a*.105);g.stroke()}
     g.lineWidth=w;g.globalAlpha=clamp(a);g.stroke();
   }else{
     trail(q,start,1,w*5,a*.093,col);trail(q,start,1,w,a,col)
   }
   if(d<6|| (summary && s>.24&&q.n<2))continue;
   const nlights=summary?1:n<=5&&d>120?2:1;
   for(let h=0;h<nlights;h++){
     const p=summary?fract(.19*t*(1.2+r)+q.s):
        fract((phase-.06-.16*r)*(1.3+1.48*s)+h*.5);
     if(!summary&&(phase<.06+.16*r||p>start+.03))continue;
     const head=at(q,p);
     const light=clamp(intensity*(.62+.38*strong)*norm(p,0,.07)*norm(1-p,0,.06));
     const L=clamp(114/(q.d+90),.065,.46), hot=r>.85;
     trail(q,p,L,w*1.3,light*.35,col);
     trail(q,p,L*.57,w*1.28,light*.58,col);
     trail(q,p,L*.21,w*1.1,light*.81,'#defff9');
     const radius=(summary?12:12+strong*12)*(.75+r*.48);
     glow(hot?iceLight:mintLight,head.x,head.y,radius*1.52,light*.59);
     glow(hot?iceLight:mintLight,head.x,head.y,radius*.66,light*.89);
     g.globalAlpha=light;disc(head.x,head.y,summary?1.52:1.35+strong,ICE);
   }
 }
 g.restore();
}
function nodes(points,cam,t,phase,alpha,summary){
 g.save();g.globalCompositeOperation='lighter';
 for(let i=0;i<points.length;i++){
  const q=points[i], {x,y}=xy(q,cam),r=random(q.id+5), pulse=fract(.63*t+r),v=.84+.16*Math.sin(t*3+r*16);
  const a=alpha*(summary?.76:norm(phase,.04+.09*r,.14+.09*r));
  const k=summary?min(1.08,.47+Math.log(1+q.n)*.21):(cam.local?1.47:1.04)+min(.25,q.orgs.length*.035);
  glow(amberLight,x,y,49*k*v,a*.62);glow(amberLight,x,y,18*k,a*.78);
  glow(amberLight,x,y,49*k,a*.58,2.4);
  g.globalCompositeOperation='source-over';g.globalAlpha=a;disc(x,y,3.65*k,'#fff2c9');circle(x,y,3.9*k,'#ffbc67',1.3);
  g.globalAlpha=a*.75;circle(x,y,7.2*k,GOLD,1.18);
  g.globalAlpha=a*Math.pow(1-pulse,1.8)*.88;circle(x,y,(7+pulse*(summary?18:29))*k,GOLD,1.45);g.globalCompositeOperation='lighter';
 }
 g.restore();
}
const shortOrg={
'National Institute of Science and Technology in Digital Health (INCT-DigiSaúde)':'INCT-DigiSaúde',
'Cheikh Anta Diop University':'UCAD','Imperial College London':'Imperial College',
'Tübingen University Hospital':'UKT','Münster University Hospital':'UKM',
'City St George’s, University of London':'City St George’s',
'Merck Research Laboratories':'Merck Research Labs','Millennium Institute on Immunology and Immunotherapy':'IMII',
'A.C.Camargo Cancer Center':'A.C.Camargo','Geneva University Hospitals':'HUG',
'Albert Einstein School of Health Sciences':'FICSAE',
'University of Fortaleza (Unifor)':'Unifor',
'University of São Paulo (USP)':'USP','Albert Einstein Israelite Hospital':'Einstein Hospital',
'Pasteur Institute of São Paulo':'Pasteur Institute of São Paulo',
'Federal University of Minas Gerais (UFMG)':'UFMG','Center for Research in Inflammatory Diseases (CRID)':'CRID',
'Federal University of Alagoas (UFAL)':'UFAL','University of Campinas (Unicamp)':'Unicamp',
'Federal University of Rio Grande do Norte (UFRN)':'UFRN','Federal University of São Paulo (Unifesp)':'Unifesp',
'Oregon Health & Science University':'OHSU','London School of Hygiene & Tropical Medicine':'LSHTM',
'Leiden University Medical Center':'LUMC','Liverpool School of Tropical Medicine':'LSTM',
'Lambaréné Medical Research Centre (CERMEL)':'CERMEL',
'National Institute for Public Health and the Environment (RIVM)':'RIVM',
'Bios-Therapy, Physiological Systems for Health':'Bios-Therapy',
'Indiana University School of Medicine':'IU School of Medicine',
'Kenya Medical Research Institute (KEMRI)':'KEMRI','Atma Jaya Catholic University of Indonesia':'Atma Jaya',
'Malawi Liverpool Wellcome Research Programme':'Malawi Liverpool Wellcome',
'MRC/UVRI and LSHTM Uganda Research Unit':'MRC/UVRI & LSHTM',
'Bernhard Nocht Institute for Tropical Medicine':'BNITM','Kilimanjaro Christian Medical Centre':'KCMC',
'Advanced Center for Chronic Diseases (ACCDiS)':'ACCDiS','BC Children’s Hospital Research Institute':'BCCHR',
'University Medical Center Hamburg-Eppendorf':'UKE','Murdoch Children’s Research Institute':'MCRI',
'Max Planck Institute of Biochemistry':'Max Planck · Biochemistry','Weill Bugando School of Medicine':'Weill Bugando',
'Dr. Heitor Vieira Dourado Tropical Medicine Foundation':'FMT-HVD','Liverpool University Hospitals NHS Foundation Trust':'Liverpool University Hospitals',
'University of British Columbia':'UBC','Boston Children’s Hospital':'Boston Children’s','Massachusetts General Hospital':'Mass General',
'Berlin Institute of Health (BIH)':'BIH','Amazonas State University':'UEA','Sorbonne University':'Sorbonne',
'Charité – University Medicine Berlin':'Charité','University of Texas at Austin':'UT Austin',
'University Medical Center Utrecht':'UMC Utrecht','Delft University of Technology':'TU Delft'
};
function measure(s){return g.measureText(s).width}
function shorten(s,w){
 if(measure(s)<=w)return s;
 let k=s.length;while(k>1&&measure(s.slice(0,k)+'…')>w)k--;
 return s.slice(0,k).trim()+'…';
}
function overlap(a,b,pad=0){
 return a.l<b.r+pad&&a.r+pad>b.l&&a.t<b.b+pad&&a.b+pad>b.t;
}
function generateLabels(p,mobile=false){
 const a=p.places,n=a.length;if(n>45)return [];
 const points=a.map(q=>({...xy(q,p.cam),q}));
 const crowded=n>7,fs=mobile?(crowded?47:53):p.cam.local&&n<=3?(n===1?38:30):crowded?20.5:n>3?23:26,small=fs*.79;
 const ordered=points.map(o=>{
   const around=points.filter(z=>Math.hypot(o.x-z.x,o.y-z.y)<205);
   const ax=around.reduce((t,v)=>t+v.x,0)/around.length,ay=around.reduce((t,v)=>t+v.y,0)/around.length;
   return {...o,angle:Math.atan2(o.y-ay,(o.x-ax)||((o.x<910)?-1:1)),priority:Math.hypot(o.x-ax,o.y-ay)+around.length*2};
 }).sort((a,b)=>b.priority-a.priority);
 const placed=[];
 for(let o of ordered){
   if(placed.length>=18)break;
   const q=o.q;
   font(fs,700);
   let city=shorten(q.city,mobile?490:254),cw=measure(city);
   font(small);
   const orgs=q.orgs.map(x=>p.cam.local&&n<=3&&measure(x)<495?x:shortOrg[x]||x);
   let lines=[];
   if(mobile){lines=[]}
   else if(n===1){lines=orgs.slice(0,7).map(x=>shorten(x,530));if(orgs.length>7)lines.push('+'+(orgs.length-7))}
   else if(n<=4&&orgs.length<=3){
     lines=orgs.map(x=>shorten(x,p.cam.local?510:320));
   }else{
     const more=orgs.length>1?'   +'+(orgs.length-1):'';
     lines=[shorten(orgs[0]||'',(crowded?244:288)-measure(more))+more];
   }
   const w=max(cw,...lines.map(measure)), h=fs+lines.length*(small+5)+2;
   let best=null;
   for(let ring=0;ring<13;ring++){
    const distance=(p.cam.local?74:crowded?43:50)+ring*(crowded?26:32);
    if(best&&best.cost<distance-18)break;
    for(let dir of [-1,1]){
     if(n===1&&dir<0&&o.x<1100)continue;
     for(let f of [0,-.49,.49,-.83,.83,-1,1]){
       const vx=dir*Math.sqrt(1-f*f), vy=f;
       const u=o.x+vx*distance, v=o.y+vy*distance;
       const l=dir>0?u+9:u-9-w,t=v-h/2;
       let box={l,t,r:l+w,b:t+h};
       if(l<41||box.r>1879||t<(mobile?68:138)||box.b>(mobile?888:821))continue;
       if(placed.some(b=>overlap(b,box,12)))continue;
       if(points.some(b=>overlap(box,{l:b.x-26,r:b.x+26,t:b.y-26,b:b.y+26})))continue;
       let cost=distance+(n===1?55*Math.abs(f):0)+(1-Math.cos(o.angle-Math.atan2(vy,vx)))*(crowded?42:30)+Math.abs(f)*14;
       for(let prev of placed){
        if(lineCross(o.x,o.y,u,v,prev.o.x,prev.o.y,prev.u,prev.v))cost+=115;
        if(through(prev,o.x,o.y,u,v)||through(box,prev.o.x,prev.o.y,prev.u,prev.v))cost+=350
       }
       for(let other of points)if(other.q!==q&&Math.hypot(o.x-other.x,o.y-other.y)>8&&
         through({l:other.x-7,r:other.x+7,t:other.y-7,b:other.y+7},o.x,o.y,u,v))cost+=58;
       if(!best||cost<best.cost)best={...box,w,h,dir,u,v,o,cost,city,lines,fs,small};
     }
    }
   }
   if(best)placed.push(best)
 }
 return placed;
}
function through(box,x,y,u,v){
 return lineCross(x,y,u,v,box.l,box.t,box.r,box.b)||lineCross(x,y,u,v,box.r,box.t,box.l,box.b)
}
function lineCross(a,b,c,d,e,f,h,i){
 const side=(a,b,c,d,e,f)=>(c-a)*(f-b)-(d-b)*(e-a);
 return side(a,b,c,d,e,f)*side(a,b,c,d,h,i)<0 && side(e,f,h,i,a,b)*side(e,f,h,i,c,d)<0;
}
const portraitMedia=matchMedia('(orientation:portrait) and (max-width:950px)');
let mini=false;
function labels(p,cam,phase,alpha){
 const key=mini?'compactLayout':'layout';if(!p[key])p[key]=generateLabels(p,mini);
 if(!p.places.length){
   g.save();g.globalAlpha=alpha; font(30);text(p.addresses?'No confirmed location':'No affiliations listed',960,498,ICE,'center');g.restore()
 }
 for(let b of p[key]){
   const a=alpha*norm(phase,.14+.08*random(b.o.q.id),.26+.08*random(b.o.q.id));
   if(a<.004)continue;
   const pos=xy(b.o.q,cam),dx=pos.x-b.o.x,dy=pos.y-b.o.y;
   g.save();g.translate(dx,dy);g.globalAlpha=.84*a;
   g.strokeStyle='#c8dce5';g.lineWidth=mini?2.8:1.35;
   let theta=Math.atan2(b.v-b.o.y,b.u-b.o.x);
   g.beginPath();g.moveTo(b.o.x+Math.cos(theta)*11,b.o.y+Math.sin(theta)*11);
   g.lineTo(b.u,b.v);g.stroke();disc(b.u,b.v,1.7,'#dafbff');
   g.globalAlpha=a;
   const x=b.dir>0?b.l:b.r,align=b.dir>0?'left':'right';
   g.save();g.translate((b.l+b.r)/2,b.v);g.scale((b.w+75)/2,b.h*.84);
   const bg=g.createRadialGradient(0,0,0,0,0,1);
   bg.addColorStop(0,'rgba(1,6,16,.92)');bg.addColorStop(.6,'rgba(1,7,17,.68)');bg.addColorStop(1,'rgba(1,7,17,0)');
   g.fillStyle=bg;g.fillRect(-1,-1,2,2);g.restore();
   g.strokeStyle='rgba(3,13,25,.74)';g.lineWidth=mini?8:3.1;g.lineJoin='round';g.textAlign=align;
   font(b.fs,700);g.strokeText(b.city,x,b.t+b.fs);text(b.city,x,b.t+b.fs,'#fbfdff',align);
   font(b.small);
   b.lines.forEach((s,i)=>{let y=b.t+b.fs+(i+1)*(b.small+5);g.strokeText(s,x,y);text(s,x,y,'#abeee3',align)});
   g.restore();
 }
}
function cameraAt(i,u){
 if(i<0)return globalCam;
 const from=i>0?P[i-1].cam:globalCam,to=i>=N?globalCam:P[i].cam;
 return travel(from,to,u);
}
function indexAt(t){return t<intro?-1:t>=END?N:min(N-1,Math.floor((t-intro)/STEP))}
const summaryEdges=E.length<=620?E:E.filter((e,j)=>j<130||random(j)<445/E.length);
// later[k] is the camera of the first record from k onwards that zooms into a country.
const later=[];
for(let k=N,next=null;k>=0;k--){later[k]=next;if(k&&P[k-1].cam.local)next=P[k-1].cam}
let shown=0;
const redraw=()=>drawAt(shown);
function drawAt(time){mini=portraitMedia.matches;shown=time;drawn=performance.now();
 const t=clamp(time,0,duration),i=indexAt(t),p=P[i],over=!p,phase=i<0?t/intro:i===N?(t-END)/outro:(t-intro-i*STEP)/STEP;
 const cam=cameraAt(i,phase);
 backdrop(cam,t);
 if(over){
   const strength=i<0?1-norm(phase,.81,1):norm(phase,.02,.22);
   const start=(i<0?.57:0)+phase;
   rays(summaryEdges,cam,t,start,strength,true);nodes(A,cam,t,start,strength,true);
 }else{
   const moving=p.cam.local||(i>0&&P[i-1].cam.local);
   const a=(1-norm(phase,.876,1))*(moving?norm(phase,.17,.315):1);
   rays(p.links,cam,t,phase,a,false);nodes(p.places,cam,t,phase,a,false);
   labels(p,cam,phase,a);
 }
 // Paint ahead the plate this record still needs, or the one for the next country zoom.
 const ahead=p&&p.cam.local&&!localMaps.has(sceneKey(p.cam))?p.cam:later[i+1];
 if(ahead)prepare(ahead);
}
// A paused map still follows the phone when it is rotated.
portraitMedia.addEventListener?.('change',redraw);
const ranked=A.slice().sort((a,b)=>b.n-a.n||a.city.localeCompare(b.city,'en'))
function poster(limit,name){
 backdrop(globalCam,2)
 rays(E,globalCam,2,1,1,true);nodes(A,globalCam,2,1,1,true)
 const out=document.createElement('canvas');out.width=2560;out.height=1440
 const ctx=out.getContext('2d')
 ctx.fillStyle='#030911';ctx.fillRect(0,0,2560,1440)
 ctx.drawImage(cv,0,180,2020,1136)
 function line(str,x,y,size,color=ICE,weight=400,w=1890){
 ctx.fillStyle=color;ctx.font=weight+' '+size+'px DM, sans-serif';ctx.fillText(str,x,y,w)}
 line('COLLABORATION ATLAS    /    PUBMED',78,90,29,MINT,700)
 line(name||'Research collaborations',75,190,74,ICE,700)
 line(dates,80,255,32,'#aac9d4')
 line([N+' '+unit(N,'record','records'),A.length+' '+unit(A.length,'city','cities'),C+' '+unit(C,'country','countries'),TOTAL+' '+unit(TOTAL,'city pair','city pairs')].join('     /     '),78,1308,43)
 line('One count per city per PMID   ·   Map data © GeoNames (CC BY 4.0) and Natural Earth',78,1385,24,'#8caab8')
 ctx.fillStyle='#0b1926';ctx.fillRect(2020,0,540,1440)
 line('TOP CITIES',2065,93,32,MINT,700);line('By number of records',2065,141,26,'#a6bdcc')
 ranked.slice(0,limit).forEach((q,i)=>{
 const y=225+i*73
 line(pad(i+1),2065,y,24,MINT)
 line(q.city,2125,y,31,ICE,700,295)
 line(String(q.n),2440,y,28,GOLD,400,95)
 ctx.fillStyle='#347f80';ctx.fillRect(2125,y+14,290*q.n/ranked[0].n,3)
 })
 line('hylix.app',2310,1380,38,'#93b6c1',700)
 return out
}
return {ranked,drawAt,indexAt,poster,dispose,timeOf:i=>intro+2.6+i*STEP,HOME:intro/2,END,C,TOTAL,dates}
}
