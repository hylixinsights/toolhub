const norm=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f.'’]/g,'').replace(/[^\p{L}\d]+/gu,' ').trim()
let db
async function init(){
 const response=new Response(new Blob(await Promise.all([0,1].map(i=>fetch('geo.bin.0'+i).then(r=>r.blob())))))
 const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
 const countries=new Map(),cities=new Map(),regions=new Map(),aliases=new Map()
 for(const [cc,names] of Object.entries(data.countries))for(const name of names)countries.set(norm(name),cc)
 for(const [cc,states] of Object.entries(data.regions))for(const [code,name] of Object.entries(states))for(const s of [name.split(' ')[0],name.slice(name.indexOf(' ')+1)])regions.set(cc+norm(s),code)
 for(const line of data.names.split('\n')){const [k,...v]=line.split('|');aliases.set(k.slice(0,2)+k.slice(3),v)}
 for(const row of data.cities){
  const [name,cc]=row,labels=aliases.get(cc+name)||[]
  for(const key of new Set([name,...labels].map(norm))){
   if(!cities.has(key))cities.set(key,[])
   cities.get(key).push(row)
  }
  if(labels.length)row[0]=labels[0]
 }
 return ad=>{
  const fields=ad.split(',').map(s=>s.trim()),parts=fields.map(s=>norm(s).replace(/\b(?:[a-z]{1,2}\d[\da-z]? \d[a-z]{2}|[a-z]\d[a-z] \d[a-z]\d|cedex|cep|\d+)\b/g,' ').replace(/ +/g,' ').trim())
  let cc,state,backup
  for(let i=parts.length-1;i>=Math.max(0,parts.length-7);i--){
   let part=parts[i]
   if(!part)continue
   if(!cc&&countries.has(part)){cc=countries.get(part);continue}
   if(!cc&&/^(usa|united states|us)$/.test(part)){cc='US';continue}
   if(!cc&&regions.has('US'+part)&&part.length===2){cc='US';state=regions.get(cc+part);continue}
   const suffix=part.split(' ').pop()
   if(cc&&suffix!==part&&regions.has(cc+suffix)&&cities.has(part.slice(0,-suffix.length-1))){state=regions.get(cc+suffix);part=part.slice(0,-suffix.length-1)}
   const rows=(cities.get(part)||[]).filter(r=>(!cc||r[1]===cc)&&(!state||r[2]===state)).sort((a,b)=>b[5]-a[5])
   let found
   if(rows.length&&(cc||i===parts.length-1&&i>0&&rows[0][5]>50000)){
    const [city,c,,lat,lon]=rows[0]
    found={city,country:data.countries[c][0],lat,lon,orgs:[fields.slice(0,i).join(', ')||ad]}
   }
   if(cc&&!state&&regions.has(cc+part)){state=regions.get(cc+part);backup=found;continue}
   if(found)return found
  }
  return backup
 }
}
onmessage=async({data:{file,token}})=>{
 try{
 const input=await file.text(),papers=[],seen=new Set()
 if(!/^PMID- *\d+/m.test(input))throw Error('Choose a PubMed text export containing PMID- and AD fields.')
 const [locate,samples]=await Promise.all([db??=init(),fetch('demo.json').then(r=>r.json())])
 const reviewed=new Map(samples.map(p=>[p.pmid,p]))
 for(const record of input.replace(/\r/g,'').replace(/\n {6}/g,' ').split(/^PMID- */m).slice(1)){
  const pmid=record.split('\n')[0].trim()
  if(!/^\d+$/.test(pmid)||seen.has(pmid))continue
  seen.add(pmid)
  const fields={}
  for(const [,k,v] of record.matchAll(/^([A-Z0-9]{2,4}) *- *(.*)$/gm))(fields[k]??=[]).push(v)
  const prior=reviewed.get(pmid)
  if(prior&&globalThis.crypto?.subtle){
   const bytes=new TextEncoder().encode((fields.AD||[]).join('\n'))
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
   if(prior.signature===hash){
    papers.push({...prior,sort:prior.when[0]*10000+prior.when[1]*100+prior.when[2]})
    continue
   }
  }
  let places=[],missing=[]
  for(let address of fields.AD||[])for(let ad of address.split(/[;；]/)){
   ad=ad.replace(/(?:electronic address|email|e-mail):.*/i,'').replace(/\S+@\S+/g,'').trim().replace(/[. ]+$/,'')
   if(!ad)continue
   const q=locate(ad)
   if(!q){missing.push(ad);continue}
   const other=places.find(o=>o.lat===q.lat&&o.lon===q.lon&&o.city===q.city)
   if(!other)places.push(q)
   else if(!other.orgs.includes(q.orgs[0]))other.orgs.push(q.orgs[0])
  }
  const raw=fields.DEP?.[0]||fields.DP?.[0]||'',m=raw.match(/^(\d{4})(?:[- ]?(\d\d|[a-z]{3})(?:[- ]?(\d{1,2}))?)?/i)
  const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),month=+m?.[2]||months.indexOf(m?.[2])+1
  papers.push({pmid,title:fields.TI?.[0]||'Untitled record',journal:fields.TA?.[0]||fields.JT?.[0]||'PubMed',places,missing:[...new Set(missing)],addresses:fields.AD?.length||0,source:m?'date':'',date:m?[+m[3]||'',months[month-1],m[1]].filter(Boolean).join(' '):'Undated',sort:m?+m[1]*10000+month*100+(+m[3]||0):Infinity})
 }
 if(!papers.length)throw Error('No valid PMID found.')
 postMessage({token,papers:papers.sort((a,b)=>a.sort-b.sort||a.pmid-b.pmid)})
 }catch(e){db=null;postMessage({token,error:e.message})}
}
