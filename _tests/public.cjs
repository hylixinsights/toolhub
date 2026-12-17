const assert=require('node:assert/strict');
const source=require('node:fs').readFileSync('index.html','utf8');
const origin='https://toolhub.hylix.app';
const url=source.match(/const likesURL = '([^']+)'/)[1];
assert.equal(url,'https://api.nostalgic.llll-ll.com/like');
const ids=Array.from(source.matchAll(/class="tool-card" data-id="([^"]+)"/g),m=>'toolhub-hylix-'+m[1]);
(async()=>{
  const resp=await fetch(url+'?action=batchGet',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({ids}),signal:AbortSignal.timeout(15000)});
  assert.equal(resp.headers.get('access-control-allow-origin'),'*');
  const result=await resp.json();
  assert.equal(result.success,true);assert.equal(ids.length,27);
  for(const id of ids) {
    const row=result.data[id];
    assert.equal(row.id,id);assert.ok(Number.isSafeInteger(row.total)&&row.total>=0);
    assert.equal(typeof row.liked,'boolean');
  }
  console.log('Verified',ids.length,'public ToolHub counters and browser access');
  if(process.env.CHECK_LIVE==='true'){
    const site=await fetch(origin+'/?sort=likes&check='+process.env.GITHUB_RUN_ID,{signal:AbortSignal.timeout(20000)});
    assert.equal(site.status,200);
    const live=(await site.text()).replaceAll('\r\n','\n');
    assert.ok(live.includes('id="toolOrder"')&&live.includes(url)&&live.includes('Oldest First'));
    assert.ok(!live.includes('api.ipify.org'));
    assert.equal(live.split('class="tool-card"').length-1,ids.length);
    assert.equal(live.split('<script>').at(-1).split('</script>')[0],source.replaceAll('\r\n','\n').split('<script>').at(-1).split('</script>')[0]);
    console.log('Verified public site, deployed catalog code and three sort options');
  }
})().catch(e=>{console.error(e);process.exitCode=1});