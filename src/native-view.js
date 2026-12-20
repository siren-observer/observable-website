(() => {
  const origin = 'https://grafana.service.re8ch.com';
  const uid = location.pathname.split('/')[3];
  const params = new URLSearchParams(location.search);
  const org = Number(params.get('orgId'));
  const variables = [...params].filter(([key])=>key.startsWith('var-'));
  const range = document.querySelector('select');
  const button = document.querySelector('button');
  const status = document.querySelector('p');
  const image = document.querySelector('img');
  const title = document.querySelector('h1');
  const link = document.querySelector('#open');
  const zh = navigator.language.startsWith('zh');
  title.textContent = uid;
  if (zh) {
    button.textContent = '用 BiziOps 加载';
    link.textContent = '打开 Grafana ↗';
    status.textContent = '按当前组织权限加载原生快照。实时刷新和交互请打开 Grafana。';
  }
  if (!uid || !Number.isSafeInteger(org) || org < 1) {
    button.disabled = true;
    status.textContent = zh ? '请从 Siren 授权目录选择看板。' : 'Choose a dashboard in the Siren directory.';
    return;
  }
  const from = params.get('from')?.replace(/^now-/,'');
  if ([...range.options].some(o=>o.value===from)) range.value = from;
  let popup, timer;
  function clear() {
    if (image.src) URL.revokeObjectURL(image.src);
    image.hidden = true;
    image.removeAttribute('src');
    clearTimeout(timer);
    popup = null;
    button.disabled = false;
    params.set('from','now-'+range.value);
    params.set('to','now');
    link.href = origin + location.pathname + '?' + params;
  }
  clear();
  range.onchange = () => {clear();status.textContent = zh?'请重新加载':'Reload to update';};
  window.addEventListener('pagehide',clear);
  function fail() {
    clear();
    status.textContent = zh?'请允许弹窗，确认 Grafana 登录和组织后重试，或打开原生看板。':'Allow popups, check Grafana sign-in and organization, or open the original dashboard.';
  }
  button.onclick = () => {
    clear();
    popup = window.open(origin+'/grafana/public/siren/index.html?view=render-v1','_blank','popup,width=580,height=540');
    if (!popup) return fail();
    button.disabled = true;
    status.textContent = zh?'正在请求 Grafana 渲染…':'Rendering in Grafana…';
    timer = setTimeout(fail,100000);
  };
  window.addEventListener('message',({origin:sender,source,data})=>{
    if (!popup || source !== popup || sender !== origin) return;
    if (data==='siren.ready.v1') return source.postMessage({type:'siren.render.v1',uid,org,range:range.value,variables},origin);
    if (data?.type==='siren.error.v1') return fail();
    if (data?.type!=='siren.png.v1' || data.org!==org || data.uid!==uid ||
        !(data.image instanceof Blob) || data.image.type!=='image/png') return;
    clear();
    title.textContent = image.alt = data.title;
    image.onerror = fail;
    image.src = URL.createObjectURL(data.image);
    image.hidden = false;
    button.textContent = zh?'刷新快照':'Refresh snapshot';
    status.textContent = 'Grafana · '+range.value+' · '+new Date().toLocaleString();
  });
})();
