'use strict';
let apiLoading;
function youtubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiLoading) return apiLoading;
  apiLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => { clearTimeout(timer); script.remove(); apiLoading = null; reject(new Error('YouTube indisponível')); };
    const timer = setTimeout(fail, 15000);
    script.onerror = fail;
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); resolve(window.YT); };
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.append(script);
  });
  return apiLoading;
}
let stageVersion = 0, stagePlayer = null;
function clearStage() {
  stageVersion++;
  if (stagePlayer) { try { stagePlayer.destroy(); } catch {} }
  stagePlayer = null;
  document.getElementById('youtubeBox').replaceChildren();
}
async function mountClip(song, offset, autoplay, volume, onEvent) {
  clearStage();
  const version = stageVersion, box = document.getElementById('youtubeBox');
  // Render the native player immediately, even if the asynchronous API fails to load.
  const frame = document.createElement('iframe');
  frame.title = song.title;
  frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture; presentation';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  const url = new URL('https://www.youtube.com/embed/' + song.video);
  url.search = new URLSearchParams({enablejsapi:'1',autoplay:autoplay?'1':'0',playsinline:'1',rel:'0',origin:location.origin,start:String(Math.floor(offset))});
  frame.src = url.href;
  box.append(frame);
  const emit = (type, value) => { if (stageVersion === version) onEvent(type, value); };
  try {
    const yt = await youtubeApi();
    if (version !== stageVersion) return;
    stagePlayer = new yt.Player(frame, {events:{
      onReady: e => { if (stageVersion !== version) return; e.target.setVolume(volume); emit('ready', e.target); if (autoplay) e.target.playVideo(); else emit('state', 2); },
      onStateChange: e => emit('state', e.data),
      onAutoplayBlocked: () => emit('blocked'),
      onError: e => emit('error', e.data)
    }});
  } catch { emit('offline'); }
}
