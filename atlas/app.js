'use strict'
const $=id=>document.getElementById(id),world=new Image(),layers={},worker=new Worker('import.js')
world.src='world.webp'
const ready=Promise.all([world.decode(),document.fonts.load('700 20px DM'),document.fonts.load('400 20px DM')])
let atlas,papers,t=0,playing=false,last=0,idx=-9,source='',ticket=0
const count=(n,one,many)=>n+' '+(n===1?one:many)
// Playback stops four seconds into the closing view of the full network.
const stop=()=>atlas.END+4
async function get(url){
 const r=await fetch(url)
 if(!r.ok)throw Error(url+' '+r.status)
 return r
}
function add(tag,txt,parent=$('panel')){
 const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el
}
function render(){
 if(!atlas)return
 atlas.drawAt(t)
 $('seek').value=t
 const i=atlas.indexAt(t)
 if(i===idx)return
 idx=i
 const p=papers[i]
 $('pick').value=p?i:-1
 $('panel').replaceChildren()
 $('badge').textContent=p?p.date+'   ·   '+(i+1)+' / '+papers.length:source
 add('span',p?count(p.places.length,'city','cities')+' · '+count(p.nlinks,'link','links'):atlas.dates,$('badge'))
 if(!p){
  add('small','FULL NETWORK')
  add('h2',count(papers.length,'record','records')+' · '+count(atlas.ranked.length,'city','cities'))
  add('p',count(atlas.C,'country','countries')+' · '+count(atlas.TOTAL,'distinct city pair','distinct city pairs'))
  add('small','CITY  /  RECORDS')
  for(const q of atlas.ranked){const row=add('div',q.city);row.className='row';add('b',q.n,row)}
 }else{
  add('small',p.journal+' · '+p.date)
  add('h2',p.title)
  const a=add('a','PMID '+p.pmid+' ↗');a.href='https://pubmed.ncbi.nlm.nih.gov/'+p.pmid+'/';a.target='_blank';a.rel='noreferrer'
  for(const q of p.places){add('h2',q.city+', '+q.country);add('p',q.orgs.join(' · '))}
  if(!p.addresses)add('p','No affiliation fields in this record.')
  if(p.missing.length){add('small','UNMAPPED');for(const ad of p.missing)add('p',ad)}
 }
 $('panel').parentElement.scrollTop=0
}
function pause(){playing=false;$('play').textContent='Play'}
function seek(v){pause();t=v;render()}
function jump(i){if(!papers)return;seek(i<0||i>=papers.length?atlas.HOME:atlas.timeOf(i))}
function load(rows,label,title){
 pause();papers=rows;source=label;idx=-9
 atlas?.dispose()
 atlas=createAtlas(rows,layers,world,$('map'))
 $('pick').replaceChildren(new Option('Full network',-1))
 rows.forEach((p,i)=>$('pick').add(new Option((i+1)+' · '+p.date+' · '+p.title,i)))
 $('name').value=title;$('seek').max=stop()
 const incomplete=rows.filter(p=>p.missing.length||!p.addresses).length
 $('status').textContent=label+'  ·  '+count(rows.length,'record','records')+'. Your files stay in this browser.'
 $('notice').textContent=incomplete?count(incomplete,'record has','records have')+' missing or unmatched affiliations. Check the article panel for details.':''
 seek(atlas.HOME);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('play').click()
}
async function example(){
 const token=++ticket
 const rows=await get('demo.json').then(r=>r.json())
 await ready
 if(ticket===token)load(rows,'Helder Nakaya · Example','Helder Nakaya')
}
$('demo').onclick=()=>example().catch(()=>{$('status').textContent='The example could not load. Check your connection and try again.'})
$('upload').onclick=()=>$('file').click()
$('file').onchange=()=>{
 const f=$('file').files[0];if(!f)return
 const token=++ticket;pause()
 $('status').textContent='Reading locally…'
 worker.onmessage=async({data})=>{
  try{await ready}catch(e){$('status').textContent='Map assets could not load. Refresh this page to retry.';return}
  if(token!==ticket||token!==data.token)return
  if(data.error){$('status').textContent=data.error;return}
  load(data.papers,'Your PubMed file','')
 }
 worker.onerror=()=>{if(token===ticket)$('status').textContent='Could not read the file. Please try another PubMed export.'}
 worker.postMessage({file:f,token});$('file').value=''
}
$('play').onclick=()=>{
 if(!atlas)return
 if(playing)return pause()
 if(t>=stop())t=0
 last=performance.now();playing=true;$('play').textContent='Pause'
}
$('map').onclick=$('play').onclick
$('pick').onchange=e=>jump(+e.target.value)
$('prev').onclick=()=>papers&&jump(idx<0?papers.length-1:idx-1)
$('next').onclick=()=>papers&&jump(idx>=papers.length?0:idx+1)
$('full').onclick=()=>atlas&&seek(atlas.HOME)
$('seek').oninput=e=>seek(+e.target.value)
function frame(now){
 if(playing&&now-last>=32){
 t+=Math.min(150,now-last)*parseFloat($('speed').value)/1000;last=now
 if(t>=stop())pause()
 render()
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
async function output(share){
 if(!atlas?.ranked.length){$('notice').textContent='No cities to export.';return}
 const canvas=atlas.poster(+$('top').value,$('name').value.trim())
 render()
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 canvas.width=canvas.height=0
 if(!blob){$('notice').textContent='The PNG could not be created. Please try again.';return}
 const file=new File([blob],'collaboration-atlas.png',{type:'image/png'})
 if(share&&navigator.canShare?.({files:[file]})){
 try{await navigator.share({files:[file],title:'Collaboration Atlas'});return}catch(e){if(e.name==='AbortError')return}
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 if(share)$('notice').textContent='Direct sharing is unavailable here. Attach the downloaded PNG to your post.'
}
$('save').onclick=()=>output(false);$('share').onclick=()=>output(true)
example().then(async()=>{
 const parts=await Promise.all([0,1,2,3].map(i=>get('regions.bin.0'+i).then(r=>r.blob())))
 const data=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).json()
 data.codes=await get('codes.json').then(r=>r.json())
 data.lights=Object.values(data.lights).flat()
 Object.assign(layers,data)
 render()
}).catch(()=>{$('notice').textContent=typeof DecompressionStream==='function'?'Map assets could not load. Refresh this page to retry.':'This browser is too old for the detailed map layers. Please update it.'})
