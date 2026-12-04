import assert from 'node:assert/strict';

export function createStartPage(frontHtml) {
  const modules = [...frontHtml.matchAll(/<script\b(?=[^>]*type="module")[^>]*src="([^"]+)"[^>]*><\/script>/g)];
  assert.equal(modules.length, 1, 'Expected one upstream Vite entry module.');
  const entry = modules[0][1];
  assert.match(entry, /^\/assets\/[A-Za-z0-9._/-]+\.js$/);
  const styles = [...frontHtml.matchAll(/<link\b(?=[^>]*rel="stylesheet")[^>]*href="([^"]+)"[^>]*>/g)]
    .map(match => match[1]).filter(href => href.startsWith('/assets/'));
  assert.ok(styles.length, 'The upstream frontend stylesheet is missing.');
  for (const href of styles) assert.match(href, /^\/assets\/[A-Za-z0-9._/-]+\.css$/);
  const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
  // Navigating/reloading a backend page restarts that backend in runtime 1.2.3.
  // Wait in the same document, then load the real upstream React entry once.
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Twenty · 正在启动</title>
    <style>#dopame-boot{font:16px/1.6 system-ui,sans-serif;max-width:640px;margin:12vh auto;padding:24px;color:#222}#dopame-boot h1{font-size:28px}#dopame-boot small{color:#555}#dopame-message{white-space:pre-wrap}</style></head>
    <body><div id="root"><main id="dopame-boot"><h1>Twenty</h1>
    <p id="dopame-message" role="status" aria-live="polite">正在准备本地服务…</p>
    <small>首次启动会初始化私有数据库。数据保存在本机，不需要云端账号。</small>
    <p id="dopame-help" hidden>启动未完成。关闭并重新打开应用可重试；已有数据不会被自动删除。</p>
    </main></div><script type="module">
    const message=document.getElementById('dopame-message');
    const help=document.getElementById('dopame-help');
    const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    async function start(){
      while(true){
        let state;
        try{const r=await fetch('/__dopame/status',{cache:'no-store'});state=await r.json()}
        catch{message.textContent='正在等待本地服务响应…';await delay(1500);continue}
        message.textContent=state.detail;
        if(state.phase==='failed'){help.hidden=false;return}
        if(state.phase==='ready')break;
        await delay(1000);
      }
      window._env_={REACT_APP_SERVER_BASE_URL:window.location.origin};
      for(const href of ${json(styles)}){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.appendChild(link)}
      message.textContent='正在加载 Twenty 界面…';
      document.title='Twenty';document.documentElement.lang='en';
      await import(${json(entry)});
    }
    start().catch(error=>{console.error('Twenty frontend failed to load',error);message.textContent='Twenty 界面加载失败。';help.hidden=false});
    </script></body></html>`;
}
