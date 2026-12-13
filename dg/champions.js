/* Hand-pixelled boss costumes, baked once onto the game's animated poses.
   The first two coordinates follow the face, the next two the near shoulder.
   Rotations on the fallen poses keep each crest clear of the floor. */
(function(g){
'use strict';
const poses=[
 [[62,33,48,39],[62,34,48,41],[64,33,51,39],[64,32,52,38],[63,33,50,39],
  [65,32,52,38],[55,35,44,44],[68,35,57,40],[60,37,47,44],[66,35,66,42],
  [59,32,44,43],[49,34,44,48],[64,36,50,43],[47,43,38,56],[45,35,37,47],
  [35,48,33,63,-1],[35,67,37,84,-1],[70,52,54,53],[66,28,58,37],[60,37,46,44]],
 [[64,39,53,46],[64,40,53,48],[64,38,54,45],[65,37,54,45],[65,38,53,46],
  [65,38,55,46],[58,41,52,48],[68,40,58,49],[60,42,48,49],[68,40,68,47],
  [59,37,47,46],[51,36,46,50],[64,41,52,49],[48,46,44,59],[46,40,37,49],
  [40,52,39,63,-1],[35,77,41,81,-1],[69,55,56,59],[66,35,61,44],[60,42,53,49]],
 [[63,28,46,34],[64,29,46,35],[66,28,50,33],[63,27,49,31],[64,28,49,34],
  [65,27,51,32],[57,30,39,38],[71,31,56,34],[62,32,44,36],[69,30,66,35],
  [58,27,41,38],[48,28,42,46],[65,31,49,35],[46,37,39,51],[44,28,32,43],
  [33,44,33,60,-1],[36,69,34,84,-1],[72,47,52,46],[63,23,58,31],[59,32,44,37]]
];
const maps=[
  {e44946:'ff4b21','451731':'440d25','7a2031':'8d1520',b72b3d:'d51b1e',ff922b:'ffcd38',ffc376:'fff695',
   cf664d:'c24427',a4403e:'853037','526583':'a4301d','94a6bc':'fd9b30','313753':'64132c','1d2036':'321129',
   '464f6d':'80213a','828da5':'ffbe36','4c5670':'bf3d16','313551':'67152b','19253c':'45152c'},
  {'643fbb':'9b29ed','9360ec':'e069ff',c39bff:'ffccff','613db4':'810cca','513291':'41126c',
   '291945':'240a4c','462377':'451794','291842':'211058',f74779:'36efff','81204c':'3e33a8',
   c72360:'0872f4',ff87a4:'ebffff','4b193b':'270e66','101126':'130a36','16172e':'1a0a4b',
   '313753':'7139bf','232448':'372677','31325c':'4c15ae','94a6bc':'e398ff'},
  {'18263c':'082444','94a6bc':'67bfc7','546987':'227e9a','2c3c56':'0f4767','526583':'185877',
   '464f6d':'18415d','352944':'0e314f','19253c':'0a1b36','313753':'164d6c','1b233b':'0c304c',
   'acacd1':'77edeb','c2d6d7':'dcfffd','9692b7':'4dc4cb','838fa6':'3293af',
   '09d7ef':'4affec','523656':'0e6279','4d5b7a':'22668c','503454':'0c6881','0087be':'00dab3'}
];
const palettes=[
 {'.':'','#':'130a21',a:'52132b',b:'b2281b',c:'fa3a17',d:'ff8615',e:'ffcc3f',f:'fff38a',w:'fffbe2'},
 {'.':'','#':'12072d',a:'391472',b:'6312cd',c:'bc33ff',d:'ff92ff',e:'fce2ff',f:'34f6ff',w:'ffffff'},
 {'.':'','#':'081329',a:'113653',b:'15648b',c:'36aaba',d:'79dfe0',e:'bbfff4',f:'0fffe0',w:'fbfffa'}
];
const flame=[
 '..............##.......',
 '......#......#d#..#....',
 '......##....#ef#.#d#...',
 '..#...#d#..#dfd##ee#...',
 '..##..#de##ceee#ddd#...',
 '...#c#cddbcdffeeddc#...',
 '#..#bcddecdfeeddeec#...',
 '.##cbdeeddfeddeffdc#...',
 '..#bccdefeedccdedcc#...',
 '...#bbcddeedaccccb#....',
 '...#cadcbccbbaaaa##....',
 '....#baaaabbeefeee#....',
 '.....#bcdefefddedda#...',
 '......#ddaa###aa###....',
 '.......#aa#a##wfef#....',
 '........###abbadee#....',
 '...........#bccaaa#....',
 '............#bdcdda#...',
 '.............#aaa##....'
];
const sun=[
 '.....#######.....',
 '...##ffffeee##...',
 '..#wfeedddddec#..',
 '.#feedccbcccde#..',
 '#fedcccbebcccdd#.',
 '#edccbbedebcbce#.',
 '#edcbbefffebcbd#.',
 '#dcbbeefffeebbd#.',
 '.#cbebbdfdbebc#..',
 '.#ddbbccdccbdd#..',
 '..#cefeddddec#...',
 '...#abeefeda#....',
 '....##baaa##.....',
 '......####.......'
];
const voltage=[
 '..#................#.',
 '..##..............##.',
 '..#f#............#f#.',
 '..#ef#.....####.#ef#.',
 '...#df#.###cddc#ef#..',
 '...#cdf#dccbbbbffb#..',
 '....#ccfecbbbaffb#...',
 '....#bbcfcbaafeb#....',
 '....#abccbadfebcc#...',
 '.....#abcbbbbaaaa##..',
 '.....#aacba########..',
 '......#fb#abffwfef#..',
 '......#af#aabbbbb#...',
 '.......##babcdcdd#...',
 '........#abbaabb#....',
 '.........##aaa##.....'
];
const voltPad=[
 '##.............',
 '#dc##..####....',
 '.#edc##efed#...',
 '..#bbdefdcbb#..',
 '...#dccecbba#..',
 '...#ccdfffea#..',
 '...#bcbbcfd#...',
 '....#aacfc#....',
 '.....#bfb#.....',
 '......#f#......',
 '.......#.......'
];
const helm=[
 '....#...............#',
 '....##.............##',
 '....#w#...........#e#',
 '....#de#.........#dc#',
 '....#cdf#.......#dcf#',
 '....#bcde#.....#dcba#',
 '.....#bcd######eedb#.',
 '....##bcwdeeeeecda##.',
 '..##edbbcewddddeaa#..',
 '..#dcbacbcewddcbca#..',
 '#.#baaabbbcedcbcba#..',
 '###aba#aabbbdaaaaa#..',
 '#cbb#e##aaaaaaaaa##..',
 '#fa##cba###########..',
 '.#a#b##aacffefffff#..',
 '.#b#f###bbdewwwwwf#..',
 '..#ba#ba##########...',
 '...##abdcaccddcdc#...',
 '....#abcdaaaababa#...',
 '.....##ccdcbcaab#....',
 '.......#bcbcccca#....',
 '........##aaaa##.....'
];
const tide=[
 '..##....................',
 '..#d##..................',
 '...#ed#....#######......',
 '...#edd####wdedddc##....',
 '....#cdcccbcddeweedd#...',
 '##..#cbddcabccddeeeec#..',
 '#c###baccbaabbcccdedd#..',
 '.#dcbbaaabaabbbccceddc#.',
 '..#edca##aaabbcccbcdca#.',
 '..#ccd##bff#abbcccbcca#.',
 '...#aa##fwff#bbbbbbbba#.',
 '...#ab##fff#abbaaaaaa#..',
 '...#bcba##aabbbcccca#...',
 '....#dcbaaabccdddda#....',
 '....#bdeddddeedccb#.....',
 '.....#abcddccaaba#......',
 '......##aaaaa###........',
 '........#####...........'
];
function sheet(asset,k){
 const canvas=document.createElement('canvas');
 canvas.width=2240;canvas.height=96;
 const c=canvas.getContext('2d');
 c.imageSmoothingEnabled=false;
 // Use palette swaps instead of filters so outlines and speculars stay sharp.
 for(let i=0;i<20;i++){
   if(k===1)c.drawImage(asset,i*112+8,12,96,84,i*112+1,3,110,94);
   else c.drawImage(asset,i*112,0,112,96,i*112,0,112,96);
 }
 let pixels;
 try{pixels=c.getImageData(0,0,2240,96)}
 catch(e){if(e.name!=='SecurityError')throw e}
 if(pixels){
   const a=pixels.data;
   const colors={};
   for(const [src,dst] of Object.entries(maps[k]))colors[parseInt(src,16)]=parseInt(dst,16);
   for(let p=0;p<a.length;p+=4)if(a[p+3]){
     const col=colors[(a[p]<<16)|(a[p+1]<<8)|a[p+2]];
     if(col){a[p]=col>>16;a[p+1]=col>>8&255;a[p+2]=col&255}
   }
   c.putImageData(pixels,0,0);
 }
 poses[k].forEach(([x,y,s,t,rot],i)=>{
   if(k===1){
     x=Math.round(56+(x-56)*110/96);y=Math.round(86+(y-86)*94/84);
     s=Math.round(56+(s-56)*110/96);t=Math.round(86+(t-86)*94/84);
   }
   const stamp=(rows,X,Y,ax,ay,angle=0,mask=false)=>{
     rows.forEach((row,v)=>{
       for(let u=0;u<row.length;u++){
         const color=palettes[k][row[u]];if(!color)continue;
         const dx=u-ax,dy=v-ay;
         const px=X+(angle?dy:dx),py=Y+(angle?-dx:dy);
         // The raised gauntlets pass in front of the face in the two
         // charging poses. Keep these parts of the source pose visible.
         if(mask&&i===19&&px>=x-3&&py>=y-5)continue;
         if(mask&&i===18&&px>=x+(k===2?0:4)&&py>=y-7)continue;
         if(px<0||px>=112||py<0||py>=96)continue;
         c.fillStyle='#'+color;c.fillRect(i*112+px,py,1,1);
       }
     })
   };
   if(i!==16)stamp([sun,voltPad,tide][k],s,t,[8,8,13][k],[6,5,9][k],rot);
   stamp([flame,voltage,helm][k],x,y,[16,15,14][k],[14,11,14][k],rot,true);
 });
 return canvas
}
g.MareChampions={build:assets=>[assets.e3,assets.e2,assets.boss].map(sheet)};
})(window);
