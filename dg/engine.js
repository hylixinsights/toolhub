/* Maré de Aço. The first phone owns the world. Steps are 1/60 second.
   Inputs may be short taps, so button edges are buffered independently. */
(function(g){
'use strict';
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)), near=(x,y,d)=>Math.abs(x-y)<=d;
const left=1,right=2,up=4,down=8,punch=16,kick=32,jump=64,power=128;
const tables=[
  [['blade','e1'],['e1','e2','pulse'],['boss','e1']],
  [['e2','pulse','e2'],['e3','blade','e1'],['boss','e2','e1']],
  [['e3','e1','blade'],['e2','e3','pulse','e1'],['boss','e1','blade']]
];
const levels=['CALÇADÃO','LINHA AZUL','PORTO ZERO'];
const champions=[
 {name:'BRASA',hp:175,scale:1.60,pace:1.03},
 {name:'VOLTAGEM',hp:245,scale:1.68,pace:1.15},
 {name:'TITÃ',hp:340,scale:1.76,pace:1.12}
];
// Barrel, chair, café table, shipping crate. Coordinates are the base of each
// sprite, on the same walking plane as the fighters. Each stage spans 3 screens.
const decor=[
 [[1,62,179],[0,188,198],[2,331,178], [0,553,212],[2,759,180],[1,838,208], [1,1096,174],[0,1239,204],[2,1364,176]],
 [[3,72,211],[1,193,176],[0,359,210], [3,584,173],[1,775,211],[2,902,179], [0,1044,204],[3,1226,177],[1,1346,208]],
 [[0,78,178],[3,197,209],[1,383,181], [2,594,180],[0,759,211],[3,910,178], [3,1040,214],[0,1226,185],[0,1356,211]]
];
// Horizontal speed, damage, width and depth of the burst on impact.
const throws=[[8.5,49,42,23],[10,34,27,17],[7.8,43,57,28],[9,40,37,21]];
const friendlyDamage=[15,10,14,12];
const distanceMoves={
 knife:{type:0,wind:41,duration:69,speed:3.7,damage:8,frame:8},
 shot:{type:1,wind:49,duration:75,speed:5.4,damage:10,frame:6}
};
function reach(x,y,px,py){
 const dx=Math.abs(Math.round(x)-px),dy=Math.abs(Math.round(y)-py);
 return dx<=32&&dy<=17?dx+dy*1.5:Infinity;
}
// Higher settings increase pressure, never enemy HP. Keep attack warnings
// and hit recovery for the heroes identical at all three settings.
const tuning=[
 {pace:1,   damage:1,    rest:1,   extraAttackers:0},
 {pace:1.12,damage:1.12, rest:.80, extraAttackers:0},
 {pace:1.24,damage:1.30, rest:.56, extraAttackers:1}
];
const stats={p1:[120,1.99],p2:[134,1.84],e1:[40,.83],e2:[44,1.19],e3:[96,.78],blade:[36,.97],pulse:[40,.87],boss:[340,1.12]};
const moves={ // preparation, total, reach, damage, recoil, frames
 jab:[4,15,39,10,4,6,7], cross:[5,17,43,13,6,8,9], fin:[7,26,49,23,26,10,11],
 kick:[9,27,49,18,15,10,11], fly:[2,23,50,24,22,12,13], special:[6,36,80,42,35,10,18],
 poke:[25,53,38,8,8,6,7], heel:[20,50,49,8,13,10,11], heavy:[34,70,46,15,18,8,9],
 rush:[28,68,36,13,20,8,9],crush:[42,81,68,23,28,10,18], hook:[24,58,46,13,12,8,9]
};
function unit(kind,x,y,id,slot){
 const s=stats[kind];
 return {id,kind,x,y,slot,hp:s[0],max:s[0],speed:s[1],dir:slot>=0?1:-1,h:0,v:0,walk:0,frame:0,
    move:'',age:0,inv:0,stun:0,recoil:0,delay:0,combo:0,chain:0,window:0,meter:slot>=0?50:0,down:0,
    revive:0,hit:0,flash:0,tell:0,buttons:0,buffer:0,bufTime:0,applied:false,entered:slot>=0,turn:0,carry:null};
}
class Game{
 constructor(two=false,choice=0,stage=0,base=0,difficulty=0){
   this.difficulty=difficulty===1||difficulty===2?difficulty:0;
   this.rules=tuning[this.difficulty];
   this.attackLimit=(two?3:2)+this.rules.extraAttackers;
   this.two=two;this.choice=choice;this.score=this.base=base;this.total=0;this.baseTotal=0;this.id=0;this.events=[];this.shake=0;
   this.begin(stage);
 }
 begin(stage){
   this.base=this.score;this.baseTotal=this.total;this.stage=stage;this.wave=0;this.cam=0;this.enemies=[];this.items=[];this.backup=[];
   this.heroes=[unit(this.choice?'p2':'p1',146,197,1,0)];
   this.shots=[];this.shotID=0;
   if(this.two)this.heroes.push(unit('p2',95,179,2,1));
   this.props=decor[stage].map(([type,x,y],id)=>({id,type,x,y,h:0,state:0,owner:0,age:0,dir:1}));
   this.tick=0;this.phase='intro';this.timer=112;this.id=10;this.count=0;this.events=[];this.freeze=0;
   this.fx('start',240,110,0);
 }
 press(i,m){
   const p=this.heroes[i]; if(!p)return;
   let edges=m&~p.buttons&240; p.buttons=m;
   if(edges){p.buffer|=edges; p.bufTime=11}
 }
 fx(t,x,y,d){this.events.push([t,Math.round(x),Math.round(y),d||0]); if(this.events.length>30)this.events.shift()}
 spawn(){
   this.shots=[];
   let roster=tables[this.stage][this.wave].slice();
   if(this.two)roster.splice(1,0,this.stage===0?'e1':'e2');
   this.enemies=roster.map((kind,i)=>{
     const fromLeft=i===1||(i===3&&this.stage>0);
     let x=this.cam+(fromLeft?-16-(i-1)*21:488+i*25);
     const e=unit(kind,x,[190,212,172,193,204][i],++this.id,-1);
     if(kind==='boss'){
       const boss=champions[this.stage];e.max=boss.hp;e.speed=boss.pace;
       this.fx('danger',this.cam+240,84,this.stage)
     }
     e.dir=fromLeft?1:-1;e.delay=27+i*12;e.speed=(e.speed+.055*this.stage)*this.rules.pace;
     e.max=e.hp=Math.round(e.max*(this.two?(kind==='boss'?1.54:1.16):1)*(1+this.stage*.055));return e;
   });
   // Later fights have a second group, brought in from the edges as the street clears.
   this.backup=(this.stage===0?[[],['e1'],['e2']]:this.stage===1?[['e1'],['e2','pulse'],['blade','e1']]:[['pulse','e3'],['e1','blade','e3'],['pulse','e3']])[this.wave].slice();
   if(this.two&&this.stage>0)this.backup.push(this.wave===2&&this.stage===2?'e3':'e2');
   this.phase='fight';this.timer=0;this.count=0;
   this.fx('wave',this.cam+240,95,this.wave);
 }
 act(p,name){p.move=name;p.age=0;p.applied=false;p.walk=0;p.tell=0;p.turn++}
 hit(a,b,m,projectile=null){
   if(b.hp<=0||b.inv>0)return;
   const hero=b.slot>=0, special=!projectile&&(a.move==='special'||a.move==='crush');
   const friendly=hero&&a.slot>=0;
   const sign=projectile?projectile.dir:b.x===a.x?a.dir:Math.sign(b.x-a.x);
   if(b.carry)this.drop(b);
   const solid=b.kind==='boss'||b.kind==='e3';
   let dmg=m[3]; if(!hero&&a.kind==='p2')dmg=Math.ceil(dmg*1.09);
   if(hero&&!friendly)dmg=Math.round(dmg*this.rules.damage);
   b.hp=Math.max(0,b.hp-dmg);b.flash=6;
   // Armored rushes can be stopped with a special or a well-timed flying kick.
   let armor=solid&&b.hp>0&&!special&&!projectile&&a.move!=='fly'&&(
     (b.move==='crush'||b.move==='rush') ||
     (b.move==='heavy'&&b.age>8&&a.move!=='kick') ||
     (b.kind==='boss'&&b.move==='hook'&&b.age>4)
   );
   if(!armor){
     b.recoil=sign*m[4]*.18*(b.kind==='boss'?.38:1);b.move='';b.tell=0;
     b.stun=hero?16:(b.kind==='boss'?6:m[4]>=20?23:12);
     b.delay=hero?0:(b.kind==='boss'?5:9);b.combo=0;
   }
   if(hero){
     b.inv=49;b.chain=0;b.window=0;
     if(friendly)this.fx('friendly',b.x,b.y-68,dmg);
     else b.meter=clamp(b.meter+14,0,100)
   }
   else{
     if(projectile||a.move!=='special')a.meter=Math.min(100,a.meter+10);
     a.chain++;a.window=85;this.score+=dmg*5+Math.min(9,a.chain)*5;
   }
   this.fx(hero?'hurt':special?'smash':m[4]>=15?'kick':'jab',b.x,b.y-31-b.h,sign);
   this.shake=Math.max(this.shake,special?6:hero?3:m[4]>=15?3:1);this.freeze=Math.max(this.freeze,special?4:2);
   if(!b.hp){
     b.down=1;b.stun=0;b.move='';b.tell=0;b.frame=15;b.v=2.4;b.recoil=sign*2.8;
     if(!hero){
       this.score+=b.kind==='boss'?1500:b.kind==='e3'?350:200;
       this.count++;this.total++;this.fx('ko',b.x,b.y-45,0);
       if(this.count===2||(this.count===5&&this.two))
         this.items.push({x:clamp(b.x,this.cam+60,this.cam+420),y:b.y,t:540});
     }
   }
 }
 ranged(p,move){
   p.age++;p.tell=Math.max(0,move.wind-p.age);
   // Direction and lane stay locked during the warning. A hit can interrupt it.
   p.frame=p.tell?move.frame:p.age<move.wind+13?9:0;
   if(p.age===move.wind){
     const offset=p.kind==='boss'?40:26;
     this.shots.push({id:++this.shotID,x:p.x+offset*p.dir,y:p.y,dir:p.dir,age:0,move,source:p});
     this.fx(p.move,p.x+offset*p.dir,p.y-29,p.dir);
   }
   if(p.age>=move.duration){
     p.move='';p.delay=Math.round((p.kind==='boss'?15:58)*this.rules.rest);
   }
 }
 stepShots(){
   this.shots=this.shots.filter(s=>{
     s.x+=s.dir*s.move.speed;s.age++;
     const target=this.heroes.find(p=>p.hp&&!p.inv&&p.h<22&&near(p.x,s.x,14)&&near(p.y,s.y,11));
     if(target){
       this.hit(s.source,target,[0,0,0,s.move.damage,12],s);
       return false;
     }
     return s.x>=this.cam-10&&s.x<=this.cam+490
   })
 }
 attack(p,targets){
   if(distanceMoves[p.move]){this.ranged(p,distanceMoves[p.move]);return}
   const m=moves[p.move];if(!m)return;
   p.age++;
   const area=p.move==='special'||p.move==='crush',air=p.move==='fly',rush=p.move==='rush';
   if(rush&&p.age>=m[0]&&p.age<m[0]+14&&!p.applied)p.x+=p.dir*6.3;
   p.frame=p.age<m[0]||p.age>m[1]-5?m[5]:m[6];
   if(p.slot<0&&p.age<m[0])p.tell=m[0]-p.age;else p.tell=0;
   if(p.age===m[0]) {
     if(area)this.fx('special',p.x,p.y-19,p.slot===0&&p.kind==='p1'?1:p.slot<0?-1:2);
     else if(p.slot>=0)this.fx('swing',p.x+p.dir*24,p.y-p.h-31,p.dir);
   }
   if(p.age>=m[0]&&!p.applied&&(!rush||p.age<m[0]+14)){
     for(let t of targets){
       const dx=(t.x-p.x)*p.dir;
       const extra=t.kind==='boss'?18:p.kind==='boss'&&!area?12:0;
       if(t.hp<=0||t.inv>0||(!area&&dx< -9)||Math.abs(dx)>m[2]+extra)continue;
       if(!near(t.y,p.y,area?35:air||t.kind==='boss'?21:16))continue;
       if(t.h>(area?30:17)||p.h>(air?46:29))continue;
       this.hit(p,t,m);p.applied=true;
     }
     if(!air&&!rush)p.applied=true;
   }
   if(p.age>=m[1]){
     p.move='';p.tell=0;
     if(p.slot<0)p.delay=Math.round((p.kind==='boss'?11:28+(p.id%3)*9)*this.rules.rest);
   }
 }
 physics(p){
   if(p.h||p.v){p.h+=p.v;p.v-=.256;if(p.h<=0){p.h=p.v=0;if(p.move==='fly')p.move=''}}
   if(p.recoil){p.x+=p.recoil;p.recoil*=.82;if(Math.abs(p.recoil)<.07)p.recoil=0}
   for(let key of ['delay','inv','flash','window','bufTime','stun'])if(p[key]>0)p[key]--;
   if(!p.window)p.combo=p.chain=0;if(!p.bufTime)p.buffer=0;
   if(!p.hp){p.down++;p.frame=p.down<18?15:16;p.tell=0;return false}
   if(p.stun){p.frame=14;return false}
   return true;
 }
 lift(p){
   let obj=null,best=Infinity;
   for(const o of this.props){
     if(o.state||o.x<this.cam||o.x>this.cam+480)continue;
     const d=reach(p.x,p.y,o.x,o.y);
     if(d<best){best=d;obj=o}
   }
   if(!obj)return false;
   p.carry=obj;p.combo=0;p.buffer&=~punch;
   obj.state=1;obj.owner=p.id;obj.age=0;
   this.fx('lift',obj.x,obj.y-12,obj.type);
   return true;
 }
 drop(p){
   Object.assign(p.carry,{state:0,owner:0,x:Math.round(clamp(p.x-p.dir*16,this.cam+16,this.cam+464)),
     y:Math.round(p.y),h:0,age:0,dir:1});
   p.carry=null;
 }
 toss(p){
   const o=p.carry,speed=throws[o.type][0];
   p.carry=null;p.buffer&=~punch;
   this.act(p,'toss');
   // Slight depth assist in the direction the player chose. Once released,
   // the trajectory is fixed, even if the thrower turns around or takes a hit.
   let aim=0,closest=Infinity;
   for(const e of this.enemies){
     const dx=(e.x-p.x)*p.dir,dy=e.y-p.y;
     if(!e.hp||dx<0||dx>speed*39||Math.abs(dy)>34)continue;
     const d=dx+Math.abs(dy)*2;
     if(d<closest){closest=d;aim=clamp(dy/Math.max(1,dx/speed),-1.65,1.65)}
   }
   Object.assign(o,{state:2,age:0,x:p.x+p.dir*13,y:p.y,h:p.h+35,dir:p.dir,vy:aim,v:1.6});
   this.fx('toss',o.x,o.y-o.h-14,p.dir);
 }
 stepProps(){
   for(const o of this.props){
     if(!o.state)continue;
     const p=this.heroes[o.owner-1];
     o.age++;
     if(o.state===1){
       o.dir=p.dir;o.x=p.x+o.dir*10;o.y=p.y;o.h=p.h+62;
       continue;
     }
     const [speed,dmg,wide,deep]=throws[o.type];
     o.x+=o.dir*speed;o.y=clamp(o.y+o.vy,167,219);o.h+=o.v;o.v-=.15;
     // A teammate can intercept a throw, but never auto-aim toward them.
     const ally=this.heroes[1-p.slot];
     const exposed=ally&&ally.hp&&!ally.inv&&ally.h<22&&(ally.x-o.x)*o.dir>=-14;
     const touches=e=>near(e.x,o.x,o.type===2?30:24)&&near(e.y,o.y,o.type===2?22:17)&&o.h<57+e.h;
     const collided=(exposed&&touches(ally))||this.enemies.some(e=>e.hp&&touches(e));
     if(!collided&&o.h>0&&o.x>this.cam-20&&o.x<this.cam+500)continue;
     o.state=-1;
     if(o.h<60)for(const e of this.enemies){
       if(e.hp&&near(e.x,o.x,wide)&&near(e.y,o.y,deep))
         this.hit(p,e,[0,0,0,dmg,27],o);
     }
     if(exposed&&o.h<60&&near(ally.x,o.x,wide)&&near(ally.y,o.y,deep))
       this.hit(p,ally,[0,0,0,friendlyDamage[o.type],20],o);
     this.fx('break',o.x,o.y-Math.max(0,o.h)-11,o.type);
     this.shake=Math.max(this.shake,collided?4:2);
   }
   this.props=this.props.filter(o=>o.state>=0);
 }
 player(p){
   if(!this.physics(p))return;
   const b=p.buttons,action=b|p.buffer,dx=Number(!!(b&right))-Number(!!(b&left)),dy=Number(!!(b&down))-Number(!!(b&up));
   if(!p.move){
     if(dx)p.dir=dx;
     if((p.buffer&jump)&&!p.h&&!p.v){p.v=4.6;p.buffer&=~jump;this.fx('jump',p.x,p.y,0)}
     if((action&power)&&p.meter>=100&&!p.h&&!p.v){
        if(p.carry)this.drop(p);
        this.act(p,'special');p.meter=0;p.inv=42;p.combo=0;p.buffer=0;
     }else if((p.buffer&punch)&&p.carry){
       this.toss(p);
     }else if((action&kick)||(!p.carry&&(action&punch))){
       // Only a fresh press can pick up or throw. Holding punch still combos.
       if(!(action&kick)&&(p.buffer&punch)&&!p.h&&!p.v&&this.lift(p))return;
       if(p.carry)this.drop(p);
       let best=null,dist=90;
       for(let e of this.enemies){
         let d=Math.abs(e.x-p.x)+Math.abs(e.y-p.y)*1.6;
         if(e.hp&&d<dist&&(!dx||(e.x-p.x)*dx>-5)){dist=d;best=e}
       }
       if(best){p.dir=Math.sign(best.x-p.x)||p.dir;if(near(best.y,p.y,23))p.y+=clamp(best.y-p.y,-7,7)}
       if(p.h||p.v)this.act(p,'fly');
       else if(action&kick){this.act(p,'kick');p.combo=0}
       else{this.act(p,['jab','cross','fin'][p.combo]);p.combo=(p.combo+1)%3;p.window=54}
       p.buffer&=~(punch|kick);
     }
   }
   if(p.move==='toss'){
     p.frame=p.age<8?9:8;
     if(++p.age>=13)p.move='';
     return;
   }
   if(!p.move||p.h||p.v){
     let v=p.speed*(dx&&dy?.79:1)*(p.carry ? .87 : 1);
     p.x+=dx*v;p.y=clamp(p.y+dy*v*.75,167,219);
     if(dx||dy){p.walk+=v;p.frame=2+Math.floor(p.walk/9)%4}
     else p.frame=(this.tick>>4)&1;
     if(p.h||p.v)p.frame=12;
   }else if(p.move!=='special'){
     p.x+=dx*.49+(p.age<4?p.dir*1.1:0);
     p.y=clamp(p.y+dy*.55,167,219);
   }
   if(p.move)this.attack(p,this.enemies);
 }
 enemy(e){
   if(!this.physics(e))return;
   if(e.move){this.attack(e,this.heroes);return}
   let target=null,dist=9999;
   for(let p of this.heroes)if(p.hp){
     let d=Math.abs(p.x-e.x)+Math.abs(p.y-e.y)*1.4;
     if(p.slot!==(e.id%2))d+=48;
     if(d<dist){target=p;dist=d}
   }
   if(!target)return;
   const dx=target.x-e.x,dy=target.y-e.y,boss=e.kind==='boss',big=e.kind==='e3';
   e.dir=Math.sign(dx)||e.dir;
   const reach=boss?52:e.kind==='e2'?41:big?36:31;
   let ready=near(dx,0,reach)&&near(dy,0,12);
   let doing=this.enemies.filter(n=>n.hp&&n.move&&n!==e).length;
   const ranged=e.kind==='blade'||e.kind==='pulse';
   const charge=boss&&this.stage>0&&(this.stage===1?e.turn%2===0:e.turn%3===1);
   const far=Math.abs(dx);
   if((ranged||charge)&&!e.delay&&e.entered&&far>=83&&far<=285&&Math.abs(dy)<=10&&
      doing<this.attackLimit&&!this.enemies.some(q=>q!==e&&q.tell&&distanceMoves[q.move])){
     this.act(e,e.kind==='blade'?'knife':'shot');this.attack(e,this.heroes);return;
   }
   if((boss||big)&&!e.delay&&e.entered&&far>=68&&far<(boss&&this.stage===0?136:115)&&Math.abs(dy)<15&&doing<this.attackLimit){
     this.act(e,'rush');this.attack(e,this.heroes);return;
   }
   if(ready&&!e.delay&&doing<this.attackLimit){
     let name=boss?(e.turn%2===1||this.stage===2&&e.hp<e.max*.35?'crush':'hook'):big?'heavy':e.kind==='e2'?'heel':'poke';
     this.act(e,name);this.attack(e,this.heroes);return;
   }
   let mx=0,my=0;
   if(ranged&&e.entered&&!e.delay&&far>=110&&far<250)mx=0;
   else if(Math.abs(dx)>reach-6){mx=e.dir*e.speed}
   else if(Math.abs(dx)<15)mx=-e.dir*e.speed*.45;
   if(Math.abs(dy)>5)my=Math.sign(dy)*e.speed*.68;
   for(let q of this.enemies)if(q!==e&&q.hp&&near(e.x,q.x,25)&&near(e.y,q.y,10)){
     my+=(e.y===q.y?Math.sign(e.id-q.id):Math.sign(e.y-q.y))*.52;
     mx+=Math.sign(e.x-q.x)*.28;
   }
   e.x+=mx;e.y=clamp(e.y+my,167,219);
   if(Math.abs(mx)+Math.abs(my)>.35){e.walk+=e.speed;e.frame=2+Math.floor(e.walk/6)%4}
   else e.frame=(this.tick>>4)&1;
 }
 step(){
   if(this.phase==='lost'||this.phase==='won')return;
   if(this.freeze){this.freeze--;return}
   this.tick++;this.shake=Math.max(0,this.shake-.65);
   if(this.phase==='intro'){if(--this.timer<=0)this.spawn();else{for(let p of this.heroes)p.frame=(this.tick>>4)&1;return}}
   if(this.phase==='clear'){if(--this.timer<=0){if(this.stage===2)this.phase='won';else this.begin(this.stage+1)}return}
   if(this.phase==='fall'){for(let p of this.heroes)this.physics(p);if(--this.timer<=0)this.phase='lost';return}
   for(let p of this.heroes)this.player(p);
   for(let e of this.enemies){
     this.enemy(e);
     if(!e.entered&&e.x>=this.cam+16&&e.x<=this.cam+464)e.entered=true;
     if(e.entered){
       const margin=e.kind==='boss'?36:14;
       e.x=clamp(e.x,this.cam+margin,this.cam+480-margin);
     }
   }
   this.stepProps();
   this.stepShots();
   this.enemies=this.enemies.filter(e=>e.down<47);
   if(this.heroes.every(p=>!p.hp)){this.shots=[];this.phase='fall';this.timer=56;return}
   for(let p of this.heroes){
     p.x=clamp(p.x,this.cam+24,this.cam+456);
     if(!p.hp){
       const q=this.heroes[1-p.slot];
       if(q&&q.hp&&(this.phase==='go'||(near(q.x,p.x,36)&&near(q.y,p.y,20))))p.revive+=this.phase==='go'?4:1;
       else p.revive=Math.max(0,p.revive-2);
       if(p.revive>=60){p.hp=Math.ceil(p.max*.48);p.inv=110;p.down=p.revive=0;p.frame=17;this.fx('revive',p.x,p.y-22,0)}
     }
   }
   for(let item of this.items){
     item.t--;
     for(let p of this.heroes)if(p.hp>0&&p.hp<p.max&&near(item.x,p.x,21)&&near(item.y,p.y,15)&&p.h<8){
       p.hp=Math.min(p.max,p.hp+32);item.t=0;this.fx('pickup',p.x,p.y-36,0);break;
     }
   }
   this.items=this.items.filter(i=>i.t>0);
   // Hard co-op brings the next reinforcement in one knockout sooner.
   const reinforceAt=this.two?this.attackLimit-1:1;
   if(this.phase==='fight'&&this.backup.length&&this.enemies.filter(p=>p.hp).length<=reinforceAt){
     let kind=this.backup.shift(),side=(this.id%2?1:-1);
     let e=unit(kind,this.cam+(side>0?-16:496),side>0?177:209,++this.id,-1);
     e.dir=side;e.max=e.hp=Math.round(e.max*(this.two?1.16:1));e.delay=32;e.speed*=this.rules.pace;
     this.enemies.push(e);
   }
   if(this.phase==='fight'&&!this.enemies.length){
     this.shots=[];
     if(this.wave===2){this.phase='clear';this.timer=123;this.score+=1000;this.fx('win',this.cam+240,108,0)}
     else{this.phase='go';this.wave++;this.timer=0}
   }
   if(this.phase==='go'){
     this.timer++;
     const front=Math.max(...this.heroes.filter(p=>p.hp).map(p=>p.x));
     this.cam=Math.min(480*this.wave,Math.max(this.cam,front-235));
     for(let p of this.heroes)p.x=Math.max(p.x,this.cam+24);
     if(this.cam>=480*this.wave){this.items=[];this.spawn()}
   }
 }
 /* Compact snapshots keep the second phone independent of refresh rate. */
 snapshot(){
   const f=p=>[p.id,p.kind,Math.round(p.x),Math.round(p.y),Math.round(p.h),p.dir,p.frame,p.hp,p.max,p.meter,p.chain,p.flash,p.inv,p.tell,p.revive,p.down,p.move==='crush'?1:p.move==='rush'?2:p.move==='knife'?3:p.move==='shot'?4:0];
   return [this.tick,this.stage,this.wave,this.phase,this.timer,Math.round(this.cam),this.score,this.total,Math.ceil(this.shake),
       this.heroes.map(f),this.enemies.map(f),this.items.map(i=>[Math.round(i.x),Math.round(i.y),i.t]),
       this.props.map(o=>[o.id,o.type,Math.round(o.x),Math.round(o.y),Math.round(o.h),o.state,o.owner,o.age,o.dir]),
       this.shots.map(s=>[s.id,s.move.type,Math.round(s.x),Math.round(s.y),s.dir,s.age])];
 }
}
g.MareGame={Game,levels,reach,champions};
})(typeof window==='object'?window:globalThis);
