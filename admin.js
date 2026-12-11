/* SORAHAGI - sambungan server (Netlify Functions + Blobs) dan Mode Admin.
   Ganti admin.js lama dengan file ini. Dipasang setelah script utama di index.html. */
(function(){
const TK='sorahagi_token', NK='sorahagi_nama';
const _sset=sset, _show=show;

/* ---------- helper API ---------- */
async function api(path,o={}){
  const h={'content-type':'application/json'};
  if(o.token) h.authorization='Bearer '+o.token;
  if(o.admin) h['x-admin-pw']=o.admin;
  let r;
  try{ r=await fetch('/api'+path,{method:o.body?'POST':(o.method||'GET'),headers:h,body:o.body?JSON.stringify(o.body):undefined}) }
  catch(e){ throw Object.assign(new Error('Tidak bisa terhubung ke server. Pastikan situs sudah di-deploy di Netlify.'),{net:true}) }
  let d={};try{d=await r.json()}catch(e){}
  if(!r.ok) throw Object.assign(new Error(d.error||'Terjadi kesalahan ('+r.status+').'),{status:r.status});
  return d;
}

/* ---------- kunci kuis dari server ---------- */
QUIZZES.forEach(z=>{z._def=z.locked});
let KUNCI={};
function applyLk(){QUIZZES.forEach(z=>{z.locked=(z.id in KUNCI)?KUNCI[z.id]:z._def})}
async function refreshKunci(v){
  try{KUNCI=await api('/kunci');applyLk();
    if(v&&document.body.dataset.v===v){ if(v==='list')renderList(); if(v==='home')renderHome(); }
  }catch(e){}
}
window.show=function(v){_show(v);if(v==='list'||v==='home')refreshKunci(v)};

/* ---------- masuk / daftar lewat server ---------- */
const lf=$('loginf');
lf.addEventListener('submit',async e=>{
  e.preventDefault();e.stopImmediatePropagation();
  const name=$('lid').value.trim(),pw=$('lpw').value,er=$('lerr'),btn=lf.querySelector('.go');
  if(name.length<3){er.textContent='ID Peserta minimal 3 karakter.';return}
  if(pw.length<4){er.textContent='Password minimal 4 karakter.';return}
  btn.disabled=true;btn.textContent='Memproses...';
  try{
    const d=await api('/login',{body:{id:name,pw}});
    er.textContent='';$('lpw').value='';
    const key=decodeURIComponent(d.token.split('.')[0]);
    _sset(TK,d.token);_sset(NK,d.name);
    _sset('sorahagi_hasil_'+key,JSON.stringify(d.hasil||[]));
    enter(d.name,key);
  }catch(x){er.textContent=x.message}
  finally{btn.disabled=false;btn.textContent='Lanjutkan'}
},true);
const note=lf.querySelectorAll('.small');
if(note[0]) note[0].textContent='ID yang belum terdaftar otomatis dibuatkan akun dengan password yang Anda isi. Data tersimpan di server.';
if(note[1]) note[1].hidden=true;

$('logout').addEventListener('click',()=>{_sset(TK,'');_sset(NK,'')});

/* ---------- simpan nilai ke server ---------- */
window.sset=function(k,v){
  _sset(k,v);
  if(typeof KEY!=='undefined'&&KEY&&k==='sorahagi_hasil_'+KEY){
    let l=null;try{const a=JSON.parse(v);l=a[a.length-1]}catch(e){}
    const t=sget(TK);
    if(l&&t) api('/hasil',{token:t,body:{quiz:l.q,nama:l.nama,nilai:l.nilai,benar:l.benar,total:l.total}})
      .catch(x=>toast('Nilai belum tersimpan di server: '+x.message));
  }
};

/* ---------- pulihkan sesi ---------- */
(async function(){
  const t=sget(TK);
  if(!t){ if(USER){_sset(SK,'');USER='';KEY='';_show('login')} return }
  try{
    const h=await api('/hasil',{token:t});
    const key=decodeURIComponent(t.split('.')[0]);
    _sset('sorahagi_hasil_'+key,JSON.stringify(h));
    if(USER!==(sget(NK)||key)) enter(sget(NK)||key,key); else {loadHist();renderHome()}
  }catch(e){
    if(e.status===401){_sset(TK,'');_sset(NK,'');_sset(SK,'');USER='';KEY='';_show('login')}
  }
})();
refreshKunci();

/* ================= MODE ADMIN ================= */
const css=document.createElement('style');
css.textContent=`
body[data-v="admin"]{--page:var(--pale);--band:var(--pale)}
body[data-v="admin"] footer{border-color:var(--line);color:var(--muted)}
body[data-v="admin"] footer b{color:var(--blue-deep)}
.adm-link{display:block;width:100%;margin-top:.6rem;background:transparent;color:var(--blue-deep);border:1.5px solid var(--blue-deep);padding:.7rem 1.5rem}
.adm .card{margin-bottom:1rem;text-align:left}
.adm h2{font:700 1.1rem var(--font-head);margin:0 0 .6rem}
.adm .row{display:flex;justify-content:space-between;align-items:center;gap:.8rem;padding:.6rem 0;border-top:1px solid var(--line)}
.adm .row:first-of-type{border-top:0}
.adm .row small{color:var(--muted);display:block}
.adm .mini{padding:.4rem .9rem;font-size:.85rem;border-radius:999px}
.adm .btns{display:flex;gap:.4rem;flex-wrap:wrap;justify-content:flex-end}
.adm .btn-red{background:var(--bad-soft);color:var(--bad)}
.adm .btn-soft{background:var(--accent-soft);color:var(--blue-deep)}
.adm-top{display:flex;justify-content:space-between;align-items:center;gap:.6rem;margin-bottom:.75rem}
.adm-top h1{margin:0}
.adm table{width:100%;border-collapse:collapse;font-size:.88rem}
.adm th,.adm td{text-align:left;padding:.4rem .3rem;border-top:1px solid var(--line);font-variant-numeric:tabular-nums}
.adm th{color:var(--muted);font-weight:600;border-top:0}
.adm .scroll{overflow-x:auto}
.adm details{flex:1;min-width:0}
.adm summary{cursor:pointer;list-style:none}
.adm summary::-webkit-details-marker{display:none}
.adm .att{margin:.4rem 0 0;padding-left:1rem;font-size:.85rem;color:var(--muted)}
.rank{display:inline-block;min-width:1.6rem;font-weight:700;color:var(--blue-deep)}
`;
document.head.appendChild(css);

const wrap=document.querySelector('.wrap'),foot=wrap.querySelector('footer');
const secLogin=document.createElement('section');
secLogin.className='view';secLogin.id='v-adminlogin';secLogin.hidden=true;
secLogin.innerHTML=`<div class="center"><button class="backlink" data-go="login">&#8249; Kembali ke halaman masuk</button>
<form class="card" id="adminf" style="margin-top:.5rem" novalidate>
  <h1 style="font-size:1.3rem">Mode Admin</h1>
  <p class="lead">Masukkan password admin (diatur di Netlify).</p>
  <label for="apw">Password Admin</label>
  <div class="pw"><input id="apw" type="password" autocomplete="current-password" maxlength="80" placeholder="Password admin"><button type="button" class="pwt">Lihat</button></div>
  <p class="err" id="aerr" role="alert"></p>
  <button type="submit" class="btn-orange go" id="abtn">Masuk Admin</button>
</form></div>`;
const secAdmin=document.createElement('section');
secAdmin.className='view';secAdmin.id='v-admin';secAdmin.hidden=true;
secAdmin.innerHTML=`<div class="page adm">
  <div class="adm-top"><h1>Mode Admin</h1><button class="btn-line dark mini" id="adout">Keluar Admin</button></div>
  <div class="card"><h2>Kunci dan buka kuis</h2><p class="hint" style="margin:0 0 .4rem">Berlaku untuk semua peserta.</p><div id="adq"></div></div>
  <div class="card"><h2>Rekap per kuis</h2><div class="scroll" id="adrec"></div></div>
  <div class="card"><h2>Peserta dan peringkat</h2><div id="adp"></div>
    <div class="btns" style="margin-top:.8rem;justify-content:flex-start"><button class="btn-blue mini" id="adcsv">Unduh hasil (CSV)</button><button class="btn-soft mini" id="adref">Muat ulang</button></div></div>
</div>`;
wrap.insertBefore(secLogin,foot);wrap.insertBefore(secAdmin,foot);

const lb=document.createElement('button');
lb.type='button';lb.className='adm-link';lb.textContent='Masuk sebagai Admin';
lf.appendChild(lb);lb.onclick=openAdminLogin;
if(location.hash==='#admin') setTimeout(openAdminLogin,0);

document.addEventListener('click',e=>{
  const b=e.target.closest('.pwt');if(!b)return;
  const inp=b.parentElement.querySelector('input'),h=inp.type==='password';
  inp.type=h?'text':'password';b.textContent=h?'Sembunyi':'Lihat';
});

let ADMPW='',DATA=[];
function openAdminLogin(){
  $('apw').value='';$('apw').type='password';$('aerr').textContent='';
  document.querySelector('#v-adminlogin .pwt').textContent='Lihat';
  window.show('adminlogin');
}
$('adminf').addEventListener('submit',async e=>{
  e.preventDefault();
  const pw=$('apw').value,er=$('aerr'),btn=$('abtn');
  if(!pw){er.textContent='Isi password admin.';return}
  btn.disabled=true;btn.textContent='Memeriksa...';
  try{await api('/admin/check',{admin:pw});ADMPW=pw;er.textContent='';$('apw').value='';window.show('admin');loadAdmin()}
  catch(x){er.textContent=x.message}
  finally{btn.disabled=false;btn.textContent='Masuk Admin'}
});
$('adout').onclick=()=>{ADMPW='';DATA=[];window.show('login')};
$('adref').onclick=()=>loadAdmin();

async function loadAdmin(){
  if(!ADMPW){openAdminLogin();return}
  try{DATA=(await api('/admin/data',{admin:ADMPW})).peserta;await refreshKunci();renderAdmin()}
  catch(x){toast(x.message);if(x.status===401){ADMPW='';openAdminLogin()}}
}
const best=h=>h.length?Math.max(...h.map(x=>x.nilai)):null;
const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length):null;
function renderAdmin(){
  $('adq').innerHTML=QUIZZES.map(z=>{
    const none=!z.qs.length;
    return `<div class="row"><div><b>${esc(z.nama)}</b><small>${none?'Belum ada soal':z.qs.length+' soal'} · ${z.locked||none?'Terkunci':'Terbuka'}</small></div>
    <div class="btns">${none?'':`<button class="mini ${z.locked?'btn-blue':'btn-red'}" data-tg="${z.id}">${z.locked?'Buka':'Kunci'}</button>`}</div></div>`}).join('');

  const rows=QUIZZES.map(z=>{
    const sc=[],who=new Set();
    DATA.forEach(p=>p.h.forEach(h=>{if(h.q===z.id){sc.push(h.nilai);who.add(p.key)}}));
    return sc.length?`<tr><td>${esc(z.nama)}</td><td>${who.size}</td><td>${sc.length}</td><td>${avg(sc)}</td><td>${Math.max(...sc)}</td><td>${Math.min(...sc)}</td></tr>`:'';
  }).join('');
  $('adrec').innerHTML=rows?`<table><tr><th>Kuis</th><th>Peserta</th><th>Percobaan</th><th>Rata-rata</th><th>Tertinggi</th><th>Terendah</th></tr>${rows}</table>`:'<div class="empty">Belum ada nilai masuk.</div>';

  const P=DATA.slice().sort((a,b)=>(best(b.h)??-1)-(best(a.h)??-1)||a.name.localeCompare(b.name));
  $('adp').innerHTML=P.length?P.map((p,i)=>{
    const b=best(p.h),a=avg(p.h.map(x=>x.nilai));
    const att=p.h.slice().reverse().map(h=>`<li>${esc(h.nama)}: <b>${h.nilai}</b> (${h.benar}/${h.total}) · ${esc(tgl(h.t))}</li>`).join('');
    return `<div class="row"><details><summary><span class="rank">${i+1}.</span><b>${esc(p.name)}</b><small>${p.h.length} percobaan · tertinggi ${b??'-'} · rata-rata ${a??'-'}</small></summary>${att?`<ul class="att">${att}</ul>`:'<p class="att">Belum ada percobaan.</p>'}</details>
    <div class="btns"><button class="mini btn-soft" data-rs="${esc(p.key)}">Reset</button><button class="mini btn-red" data-dl="${esc(p.key)}">Hapus</button></div></div>`}).join('')
    :'<div class="empty">Belum ada peserta terdaftar.</div>';
}
$('v-admin').addEventListener('click',async e=>{
  const t=e.target.closest('[data-tg]'),r=e.target.closest('[data-rs]'),d=e.target.closest('[data-dl]');
  try{
    if(t){const z=QUIZZES.find(x=>x.id===t.dataset.tg);
      await api('/admin/kunci',{admin:ADMPW,body:{id:z.id,locked:!z.locked}});await refreshKunci();renderAdmin();toast(z.nama+(z.locked?' dikunci.':' dibuka.'))}
    if(r&&confirm('Hapus semua hasil peserta ini?')){await api('/admin/reset',{admin:ADMPW,body:{key:r.dataset.rs}});toast('Hasil direset.');loadAdmin()}
    if(d&&confirm('Hapus akun ini beserta hasilnya?')){await api('/admin/hapus',{admin:ADMPW,body:{key:d.dataset.dl}});toast('Akun dihapus.');loadAdmin()}
  }catch(x){toast(x.message)}
});
$('adcsv').onclick=()=>{
  const q=s=>'"'+String(s).replace(/"/g,'""')+'"';
  const rows=[['ID Peserta','Kuis','Nilai','Benar','Total','Waktu']];
  DATA.forEach(p=>p.h.forEach(h=>rows.push([p.name,h.nama,h.nilai,h.benar,h.total,new Date(h.t).toISOString()])));
  const blob=new Blob(['﻿'+rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='hasil-sorahagi.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
})();
