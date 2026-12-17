const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const { webcrypto } = require('node:crypto');
const raw = fs.readFileSync("index.html","utf8");
const service = raw.match(/const likesURL = '([^']+)'/)[1];
const counts = { 'pubmed-timeline': 1, 'sarampo': 10, 'atlas': 10, 'omicline': 2 };
let fail = false, writes = 0, duplicate = false;
const dom = new JSDOM(raw,{url:'https://toolhub.hylix.app/',runScripts:'outside-only'});
const w = dom.window;
w.TextEncoder = TextEncoder;
Object.defineProperty(w.crypto,'subtle',{value:webcrypto.subtle});
const one = selector=>w.document.querySelector(selector);
const all = selector=>[...w.document.querySelectorAll(selector)];
const ids = ()=>all('.tool-card:not(.hidden)').map(c=>c.dataset.id);
const click = id=>one('.tool-card[data-id="'+id+'"] .like-btn').click();
const sort = value=>{one('#toolOrder').value = value; one('#toolOrder').dispatchEvent(new w.Event('change'));};
const tick = ()=>new Promise(resolve=>setTimeout(resolve,35));
const search = value=>{one('#searchInput').value=value; one('#searchInput').dispatchEvent(new w.Event('input'));};
w.fetch=async(url,opts)=>{
  const target = new URL(url);
  assert.equal(service, target.origin + target.pathname);
  assert.ok(!url.includes('ipify'));
  if(fail) return new Response('', {status:503});
  const action = target.searchParams.get('action');
  function counter(id) {
    assert.ok(id.startsWith('toolhub-hylix-'));
    const name = id.slice('toolhub-hylix-'.length);
    const total = counts[name] || 0;
    return {id, total, liked:duplicate && total > 0};
  }
  if(action==='batchGet') {
    const {ids}=JSON.parse(opts.body);assert.equal(ids.length,27);
    return Response.json({success:true,data:Object.fromEntries(ids.map(id=>[id,counter(id)]))});
  }
  const id = target.searchParams.get('id');
  const data = counter(id);
  if(action === 'get') return Response.json({success:true,data});
  assert.equal(action,'toggle');assert.equal(data.liked,false);
  writes++;
  counts[id.slice('toolhub-hylix-'.length)] = data.total+1;
  return Response.json({success:true,data:{id,total:data.total+1,liked:true}});
};
(async()=>{
  w.eval(all('script:not([src])').at(-1).textContent);
  await tick();
  assert.equal(ids().length,27);assert.equal(new Set(ids()).size,27);
  assert.equal(all('time.tool-created').length,27);
  assert.equal(one('#toolOrder').value,'newest');
  assert.deepEqual(ids().slice(0,5),['atlas','sarampo','presenca','spaceimmunology','singlecellbiomedBR']);
  assert.equal(ids().at(-1),'pubmed-timeline');
  assert.equal(one('time.tool-created').textContent,'Dec 16, 2026');
  
  sort('oldest');assert.deepEqual(ids().slice(0,2),['pubmed-timeline','3d-face-morphing']);
  sort('likes');await tick();assert.deepEqual(ids().slice(0,4),['atlas','sarampo','omicline','pubmed-timeline']);
  
  console.log('PASS dates, tie-break, numeric likes, no automatic IP lookup');
  one('#filterMenu [data-category="all"]').click();
  assert.equal(ids().length,0);assert.ok(one('#noResults.show'));
  one('#filterMenu [data-category="Bibliometrics"]').click();
  assert.ok(ids().length>=2);search('collaboration atlas');assert.deepEqual(ids(),['atlas']);
  sort('oldest');assert.deepEqual(ids(),['atlas']);search('');assert.ok(ids().length>=2);
  one('#filterMenu [data-category="all"]').click();
  sort('likes');await tick();assert.equal(ids().length,27);assert.equal(one('#cardsGrid').lastElementChild.id,'noResults');
  console.log('PASS category selection + search + sorting');
  click('sarampo');click('sarampo');await tick();assert.equal(writes,1);
  assert.equal(ids()[0],'sarampo');
  assert.equal(one('.like-count').textContent,'11');assert.equal(one('.like-btn').getAttribute('aria-pressed'),'true');
  click('sarampo');await tick();assert.equal(writes,1);
  duplicate=true;click('atlas');await tick();assert.equal(writes,1);
  assert.equal(one('.tool-card[data-id="atlas"] .like-count').textContent,'10');
  assert.match(one('#voteStatus').textContent,/already counted/);
  fail=true;click('presenca');await tick();assert.equal(w.localStorage.getItem('toolhub.liked.v2.presenca'),null);
  assert.match(one('#voteStatus').textContent,/Unable/);
  assert.equal(one('.tool-card[data-id="presenca"] .like-count').textContent,'0');
  console.log('PASS saved likes, server duplicates, repeated clicks, network failure, privacy');
  fail=false;
  const other=new JSDOM(raw,{url:'https://toolhub.hylix.app/?sort=likes',runScripts:'outside-only'});
  other.window.fetch=w.fetch;
  other.window.eval(all('script:not([src])').at(-1).textContent);
  await tick();
  assert.equal(other.window.document.querySelector('#toolOrder').value,'likes');
  assert.equal(other.window.document.querySelector('.tool-card').id,'tool-sarampo');
  assert.equal(other.window.document.querySelector('.like-count').textContent,'11');
  other.window.close();
  console.log('PASS live ranking link and shared totals across visitors');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>w.close());
