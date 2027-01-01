const $=s=>document.querySelector(s),app=$('#app'),nav=$('#nav');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let token=localStorage.getItem('t'),me,email='',timer;
async function api(p,body){
  const r=await fetch('/api/'+p,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token},body:body&&JSON.stringify(body)});
  const d=await r.json();
  if(r.status===401){token=null;localStorage.removeItem('t');location.hash='login'}
  if(!r.ok)throw Error(d.error);return d}
const I={home:'M4 10l8-6 8 6H4M6 12v6M12 12v6M18 12v6M4 20h16',search:'M12 3a9 9 0 100 18 9 9 0 000-18M16 8l-2 6-6 2 2-6z',
create:'M5 19l1-5L16 4l4 4L10 18zM14 6l4 4',clips:'M4 8h13v12H4zM8 4h12v12M9 11v6l5-3z',profile:'M3 6h18v13H3zM8 10a2 2 0 100 .1M5 16c1-3 5-3 6 0M14 11h4M14 14h3',
chat:'M3 4h12v9H8l-3 3v-3H3zM18 9h3v9h-2v3l-3-3h-6v-2',like:'M12 3l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z',comment:'M3 4h18v13h-9l-5 4v-4H3zM7 9h10M7 13h6',
share:'M6 12l11-7M6 12l11 7M6 11v2M17 4v2M17 18v2',save:'M8 3h8M9 3v7l-3 4h12l-3-4V3M12 14v7',bell:'M6 17V10a6 6 0 0112 0v7zM4 17h16M10 21h4'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-label="${n}"><path d="${I[n]}"/></svg>`;
const av=u=>`<span class="av" ${u.avatar?`style="background-image:url(${u.avatar})"`:''}>${u.avatar?'':esc(u.username?.[0]||u.name?.[0]).toUpperCase()}</span>`;
const logo='<svg class="cap" viewBox="0 0 80 56"><path d="M40 2L78 18 40 34 2 18z"/><path d="M18 29l22 10 22-10v15q-22 16-44 0z"/><path d="M70 22h4v22h-4z"/></svg><h1>Campus <span>Connect</span></h1>';
const head=(t,x='')=>`<header><a href="javascript:history.back()">←</a><h2>${t}</h2>${x}</header>`;
const file=f=>new Promise(r=>{if(!f)return r('');if(f.size>10e6){alert('File must be under 10 MB');return r('')}const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(f)});
const show=m=>m?m.startsWith('data:video')?`<video src="${m}" controls loop playsinline></video>`:`<img src="${m}" alt="">`:'';
const card=p=>`<article class="post" id="p${p.id}"><a class="row" href="#user/${p.user_id}">${av(p)}<div><b>${esc(p.username)}</b><br><small>${esc(p.college||'')} · ${new Date(p.created).toLocaleDateString()}</small></div></a>
<p>${esc(p.caption)}</p>${show(p.media)}
<button class="act ${p.liked?'on':''}" data-like="${p.id}">${ic('like')}${p.likes}</button><button class="act" data-com="${p.id}">${ic('comment')}${p.comments}</button>
<button class="act" data-share="${p.id}">${ic('share')}</button><button class="act ${p.saved?'on':''}" data-save="${p.id}">${ic('save')}</button><div class="cm"></div></article>`;
const tiles=l=>`<div class="grid">${l.map(p=>p.media?p.media.startsWith('data:video')?`<video src="${p.media}" controls></video>`:`<img src="${p.media}" alt="">`:`<div>${esc(p.caption)}</div>`).join('')}</div>`;
const person=(u,h='user')=>`<a class="row" href="#${h}/${u.id}">${av(u)}<div><b>${esc(u.username)}</b><br><small>${esc(u.name)}</small></div></a>`;
const form=(id,fn)=>$(id).onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{await fn(e.target.elements)}catch(x){alert(x.message)}b.disabled=false};

const pages={
 splash(){app.innerHTML=`<div class="splash">${logo}<p class="tag">Connect ◆ Share ◆ Grow</p><div class="photo"></div><p>Bridging Colleges.<br>Building a Community.</p><a class="btn wide" href="#login">Get Started →</a></div>`},
 login(){app.innerHTML=`<div class="center">${logo}<p>Login with your College Email</p><form id="f"><input name="email" type="email" placeholder="you@college.ac.in" required><button class="wide">Continue</button></form><div class="note">🛡️ Only college emails are allowed<br>(e.g. @gla.ac.in, @iitk.ac.in)</div></div>`;
  form('#f',async f=>{email=f.email.value;await api('auth/otp',{email});location.hash='otp'})},
 otp(){if(!email)return location.hash='login';
  app.innerHTML=head('Verify your college email')+`<div class="center"><p>Enter the 6-digit OTP for ${esc(email)}</p><form id="f"><input name="code" inputmode="numeric" maxlength="6" required><button class="wide">Verify and continue</button></form><button class="ghost" id="re">Resend OTP</button></div>`;
  form('#f',async f=>{token=(await api('auth/verify',{email,code:f.code.value})).token;localStorage.setItem('t',token);me=await api('me');location.hash=me.college_id?'home':'colleges'});
  $('#re').onclick=()=>api('auth/otp',{email}).then(()=>alert('New OTP sent'),e=>alert(e.message))},
 async colleges(){const l=await api('colleges');
  app.innerHTML=head('Select college')+`<input id="s" placeholder="Search for your college">`+l.map(c=>`<div class="row c"><a class="grow" href="#college/${c.id}"><b>${esc(c.name)}</b><br><small>${c.members} members</small></a><button data-join="${c.id}">Select</button></div>`).join('');
  $('#s').oninput=e=>document.querySelectorAll('.c').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase()))},
 async home(){const [p,u]=await Promise.all([api('posts'),api('users?q=')]);
  app.innerHTML=`<header><h2>Campus <span>Connect</span></h2><a href="#search">${ic('search')}</a><a href="#notifications">${ic('bell')}</a><a href="#chats">${ic('chat')}</a></header>
  <div class="stories">${[me,...u.filter(x=>x.id!==me.id)].map(x=>`<a href="#user/${x.id}">${av(x)}<small>${x.id===me.id?'You':esc(x.username)}</small></a>`).join('')}</div>${p.map(card).join('')||'<p>No posts yet. Make the first one with the pencil below.</p>'}`},
 async clips(){const p=await api('posts?type=reel');app.innerHTML=head('Clips','<a class="btn" href="#create/reel">New clip</a>')+(p.map(card).join('')||'<p>No clips yet. Upload the first one.</p>')},
 create(type){const r=type==='reel';
  app.innerHTML=head(r?'Create clip':'Create post',`<a href="#create/${r?'post':'reel'}">${r?'Post':'Clip'} instead</a>`)+`<form id="f"><input type="file" name="m" accept="${r?'video/mp4,video/webm':'image/*'}" ${r?'required':''}><textarea name="c" rows="4" placeholder="Write a caption and #hashtags"></textarea><button class="wide">Share</button></form>`;
  form('#f',async f=>{await api('posts',{type:r?'reel':'post',caption:f.c.value,media:await file(f.m.files[0])});location.hash=r?'clips':'home'})},
 async search(){const all=await api('posts');
  app.innerHTML=head('Explore','<a href="#colleges">Colleges</a>')+`<input id="s" placeholder="Search users or #hashtags"><div id="r">${tiles(all)}</div>`;
  $('#s').oninput=async e=>{const q=e.target.value.trim().toLowerCase();const u=q&&q[0]!=='#'?await api('users?q='+encodeURIComponent(q)):[];
   if(e.target.value.trim().toLowerCase()===q)$('#r').innerHTML=u.map(x=>person(x)).join('')+tiles(all.filter(p=>p.caption.toLowerCase().includes(q)))}},
 async college(id){const [l,p]=await Promise.all([api('colleges'),api('posts?college='+id)]),c=l.find(x=>x.id==id);
  app.innerHTML=head(esc(c.name))+`<p>${c.members} members</p><button class="wide" data-join="${c.id}">${me.college_id==id?'Joined':'Join community'}</button><br><br>`+p.map(card).join('')},
 async user(id){id=id||me.id;const [u,p]=await Promise.all([api('users/'+id),api('posts?user='+id)]),own=u.id===me.id;
  app.innerHTML=head(esc(u.username),own?'<a href="#settings">Settings</a>':'')+`<div class="row">${av(u)}<div class="stats"><div><b>${u.posts}</b><br>Posts</div><div><b>${u.followers}</b><br>Followers</div><div><b>${u.following}</b><br>Following</div></div></div><b>${esc(u.name)}</b><p>${esc(u.bio)}</p>
  ${own?'<a class="btn ghost wide" href="#edit">Edit profile</a>':`<button class="wide" data-follow="${u.id}">${u.isFollowing?'Unfollow':'Follow'}</button><a class="btn ghost wide" href="#chat/${u.id}">Message</a>`}<br><br>${tiles(p)}`},
 edit(){app.innerHTML=head('Edit profile')+`<form id="f"><input name="n" value="${esc(me.name)}" required><textarea name="b" placeholder="Bio">${esc(me.bio)}</textarea><label>Profile photo<input type="file" name="a" accept="image/*"></label><button class="wide">Save changes</button></form>`;
  form('#f',async f=>{await api('me',{name:f.n.value,bio:f.b.value,avatar:await file(f.a.files[0])});me=await api('me');location.hash='user'})},
 settings(){app.innerHTML=head('Settings')+`<p>${esc(me.email)}</p><a class="btn ghost wide" href="#edit">Edit profile</a><a class="btn ghost wide" href="#colleges">Change college</a><a class="btn ghost wide" href="#notifications">Notifications</a><button class="wide ghost red" id="out">Log out</button>`;
  $('#out').onclick=async()=>{await api('logout',{});localStorage.removeItem('t');token=me=null;location.hash='splash'}},
 async notifications(){const l=await api('notifications');app.innerHTML=head('Notifications')+(l.map(n=>`<a class="row" href="#user/${n.actor}"><p><b>${esc(n.username)}</b> ${esc(n.text)}<br><small>${new Date(n.created).toLocaleString()}</small></p></a>`).join('')||'<p>Nothing new yet.</p>')},
 async chats(){const u=await api('users?q=');app.innerHTML=head('Messages')+`<a class="btn wide" href="#chat/college">My college community</a><br><br>`+u.filter(x=>x.id!==me.id).map(x=>person(x,'chat')).join('')},
 async chat(id){const here=location.hash;let last='';
  app.innerHTML=head(id==='college'?'College community':'Chat')+`<div id="m"></div><form id="f" class="send"><input name="t" placeholder="Message" autocomplete="off" required><button>Send</button></form>`;
  const draw=l=>{const h=l.map(m=>`<div class="msg ${m.sender===me.id?'mine':''}"><small>${esc(m.username)}</small><br>${esc(m.text)}</div>`).join('');if(h!==last&&location.hash===here){$('#m').innerHTML=last=h;scrollTo(0,1e9)}};
  form('#f',async f=>{draw(await api('chat/'+id,{text:f.t.value}));f.t.value=''});
  draw(await api('chat/'+id));if(location.hash===here)timer=setInterval(()=>api('chat/'+id).then(draw),3000)}
};
/* mockup screens */
const bar=(t,r='')=>`<header class="bar"><a href="javascript:history.back()">←</a><h2>${t}</h2><span>${r}</span></header>`;
const row=(href,icon,t,sub='')=>`<a class="item" href="${href}">${ic(icon)}<div class="grow">${t}<br><small>${sub}</small></div>›</a>`;
const chips=(l,fn)=>{const c=$('.chips');c.innerHTML=l.map((x,i)=>`<button class="${i?'':'on'}">${x}</button>`).join('');[...c.children].forEach(b=>b.onclick=()=>{[...c.children].forEach(y=>y.classList.toggle('on',y===b));fn(b.textContent)})};
const badge=n=>`<span class="av logo">${esc(n.split(' ').map(w=>w[0]).join('').slice(0,3))}</span>`;
pages.otp=function(){if(!email)return location.hash='login';
 app.innerHTML=bar('')+`<div class="hero"><div class="env">✉️<i>✓</i></div><h1 class="sm">Verify Your<br>College Email</h1><p>We've sent a 6-digit OTP to<br>${esc(email)}</p><form id="f"><div class="otp">${'<input inputmode="numeric" maxlength="1" aria-label="OTP digit" required>'.repeat(6)}</div><button class="wide">Verify & Continue →</button></form><button class="link" id="re">Resend OTP</button><div class="note">ⓘ OTP server terminal mein dikhega</div></div>`;
 const b=[...app.querySelectorAll('.otp input')];
 b.forEach((x,i)=>{x.oninput=()=>{x.value=x.value.replace(/\D/g,'');if(x.value&&b[i+1])b[i+1].focus()};x.onkeydown=e=>{if(e.key==='Backspace'&&!x.value&&i)b[i-1].focus()};
  x.onpaste=e=>{e.preventDefault();[...e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6)].forEach((d,j)=>b[j].value=d)}});
 form('#f',async()=>{token=(await api('auth/verify',{email,code:b.map(x=>x.value).join('')})).token;localStorage.setItem('t',token);me=await api('me');location.hash=me.college_id?'home':'colleges'});
 $('#re').onclick=()=>api('auth/otp',{email}).then(()=>alert('New OTP sent'),e=>alert(e.message))};
pages.create=function(type){const r=type==='reel';
 app.innerHTML=`<form id="f"><header class="bar"><a href="#home">✕</a><h2>${r?'Create Clip':'Create Post'}</h2><button class="link">Share</button></header>
 <label class="drop ${r?'tall':''}" id="pv">${ic(r?'clips':'create')}<span>${r?'Select video':'Add photo'}</span><input type="file" id="m" accept="${r?'video/mp4,video/webm':'image/*'}" hidden></label>
 ${r?'<label class="btn ghost wide">🔴 Record Now<input type="file" id="rec" accept="video/*" capture="environment" hidden></label>':''}
 <textarea id="c" rows="3" placeholder="Write a caption..."></textarea><a class="item" id="h"># <div class="grow">Add Hashtags</div>›</a>
 ${row('#colleges','home','Select College')}${row('#create/'+(r?'post':'reel'),r?'create':'clips',r?'Make a post instead':'Make a clip instead')}</form>`;
 let data='';
 app.querySelectorAll('input[type=file]').forEach(i=>i.onchange=async()=>{data=await file(i.files[0]);if(data){$('#pv').querySelectorAll('img,video,span,svg').forEach(x=>x.remove());$('#pv').insertAdjacentHTML('afterbegin',show(data))}});
 $('#h').onclick=()=>{$('#c').value+=' #';$('#c').focus()};
 form('#f',async()=>{await api('posts',{type:r?'reel':'post',caption:$('#c').value,media:data});location.hash=r?'clips':'home'})};
pages.colleges=async function(){const l=await api('colleges');
 app.innerHTML=bar('')+`<div class="sky"></div><h2>Select College / University</h2><p><small>Join your college community</small></p><input id="s" placeholder="Search for your college..."><div class="box">${l.map(c=>`<div class="item c">${badge(c.name)}<a class="grow" href="#college/${c.id}">${esc(c.name)}<br><small>${c.members} Members</small></a><button data-join="${c.id}">Select</button></div>`).join('')}</div><div class="note">🛡️ Only verified college communities are available</div>`;
 $('#s').oninput=e=>app.querySelectorAll('.c').forEach(x=>x.style.display=x.textContent.toLowerCase().includes(e.target.value.toLowerCase())?'':'none')};
pages.settings=function(){
 app.innerHTML=bar('Settings')+`<div class="row">${av(me).replace('class="av"','class="av big"')}<div><b>${esc(me.name)}</b><br><small>${esc(me.email)}</small><br><span class="tagv">Verified Student</span></div></div>`+
 row('#edit','profile','Account Settings','Edit profile, bio')+row('#colleges','home','College','Change community')+row('#notifications','bell','Notifications','Alerts and updates')+row('#chats','chat','Messages','Chats and community')+`<button class="wide ghost red" id="out">Log Out</button>`;
 $('#out').onclick=async()=>{await api('logout',{});localStorage.removeItem('t');token=me=null;location.hash='splash'}};
pages.user=async function(id){id=id||me.id;const [u,p,l]=await Promise.all([api('users/'+id),api('posts?user='+id),api('colleges')]),own=u.id===me.id,c=l.find(x=>x.id===u.college_id);
 app.innerHTML=bar(esc(u.username),own?`<a href="#settings">☰</a>`:'')+`<div class="row">${av(u).replace('class="av"','class="av big"')}<div class="stats"><div><b>${u.posts}</b><br>Posts</div><div><b>${u.followers}</b><br>Followers</div><div><b>${u.following}</b><br>Following</div></div></div><b>${esc(u.name)}</b><p>${esc(c?.name||'')}<br>${esc(u.bio)}</p>
 ${own?'<a class="btn ghost wide" href="#edit">Edit Profile</a>':`<button class="wide" data-follow="${u.id}">${u.isFollowing?'Unfollow':'Follow'}</button><a class="btn ghost wide" href="#chat/${u.id}">Message</a>`}<div class="chips"></div><div id="r"></div>`;
 chips(['Posts','Clips'],t=>$('#r').innerHTML=tiles(t==='Clips'?p.filter(x=>x.type==='reel'):p))
 ;$('#r').innerHTML=tiles(p)};
pages.search=async function(){const p=await api('posts');
 app.innerHTML=`<header><h2>Explore</h2><a href="#colleges">Colleges</a></header><input id="s" placeholder="Search users, colleges, or hashtags..."><div class="chips"></div><div id="r">${tiles(p)}</div>`;
 chips(['All','Clips','Memes','Tech'],t=>$('#r').innerHTML=tiles(t==='All'?p:p.filter(x=>t==='Clips'?x.type==='reel':x.caption.toLowerCase().includes('#'+t.toLowerCase().replace(/s$/,'')))));
 $('#s').oninput=async e=>{const v=e.target.value,q=v.trim().toLowerCase(),u=q&&q[0]!=='#'?await api('users?q='+encodeURIComponent(q)):[];if(v===e.target.value)$('#r').innerHTML=u.map(x=>person(x)).join('')+tiles(p.filter(x=>x.caption.toLowerCase().includes(q)))}};
pages.college=async function(id){const [l,p]=await Promise.all([api('colleges'),api('posts?college='+id)]),c=l.find(x=>x.id==id);
 app.innerHTML=bar('')+`<div class="row">${badge(c.name).replace('av logo','av logo big')}<div><h2>${esc(c.name)} ✔</h2><small>${c.members} Members · ${p.length} Posts</small></div></div><button class="wide" data-join="${c.id}">${me.college_id==id?'Joined':'Follow'}</button><div class="chips"></div><div id="r"></div>`;
 const draw=t=>$('#r').innerHTML=t==='About'?`<p>${esc(c.name)} community on Campus Connect.</p>`:p.filter(x=>t!=='Clips'||x.type==='reel').map(card).join('')||'<p>Nothing here yet.</p>';
 chips(['Posts','Clips','About'],draw);draw('Posts')};
pages.notifications=async function(){const l=await api('notifications');
 app.innerHTML=bar('Notifications')+'<div class="chips"></div><div id="r"></div>';
 const key={Likes:'liked',Comments:'commented',Follows:'followed'},draw=t=>$('#r').innerHTML=l.filter(n=>!key[t]||n.text.startsWith(key[t])).map(n=>`<a class="item" href="#user/${n.actor}">${av(n)}<div class="grow"><b>${esc(n.username)}</b> ${esc(n.text)}<br><small>${new Date(n.created).toLocaleString()}</small></div></a>`).join('')||'<p>Nothing new yet.</p>';
 chips(['All',...Object.keys(key)],draw);draw('All')};
pages.chats=async function(){const u=(await api('users?q=')).filter(x=>x.id!==me.id);
 app.innerHTML=`<header><h2>Campus <span>Connect</span></h2></header><div class="chips"></div><div id="r"></div>`;
 const draw=t=>$('#r').innerHTML=t==='Communities'?row('#chat/college','home','My College Community','Group chat'):u.map(x=>person(x,'chat')).join('')||'<p>No students to message yet.</p>';
 chips(['Messages','Communities'],draw);draw('Messages')};
pages.clips=async function(){const p=await api('posts?type=reel');app.innerHTML=`<header><h2>Clips</h2><a class="btn" href="#create/reel">+ New</a></header><div class="reels">${p.map(card).join('')||'<p>No clips yet. Upload the first one.</p>'}</div>`};
app.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 try{
  if(d.like||d.save){await api(`posts/${d.like||d.save}/${d.like?'like':'save'}`,{});b.classList.toggle('on');if(d.like)b.lastChild.textContent=+b.lastChild.textContent+(b.classList.contains('on')?1:-1)}
  if(d.share){const t=$('#p'+d.share+' p').textContent;if(navigator.share)await navigator.share({text:t});else{await navigator.clipboard.writeText(t);alert('Caption copied')}}
  if(d.com){const box=$('#p'+d.com+' .cm'),draw=l=>{box.innerHTML=l.map(c=>`<p><b>${esc(c.username)}</b> ${esc(c.text)}</p>`).join('')+'<form class="send"><input placeholder="Add a comment" required><button>Post</button></form>';
    box.querySelector('form').onsubmit=async ev=>{ev.preventDefault();draw(await api(`posts/${d.com}/comments`,{text:ev.target[0].value}))}};draw(await api(`posts/${d.com}/comments`))}
  if(d.follow){await api(`users/${d.follow}/follow`,{});route()}
  if(d.join){await api('me',{college_id:+d.join});me=await api('me');location.hash='home'}
 }catch(x){alert(x.message)}};
async function route(){
 clearInterval(timer);let [p,id]=location.hash.slice(1).split('/');const open=['splash','login','otp'];
 try{if(token&&!me)me=await api('me');
  if(!token&&!open.includes(p))p='splash';if(token&&(!p||open.includes(p)))p='home';if(!pages[p])p='home';
  nav.innerHTML=token?[['home','home'],['search','search'],['create','create'],['clips','clips'],['user','profile']].map(([h,i])=>`<a href="#${h}" class="${p===h?'on':''}">${ic(i)}</a>`).join(''):'';
  await pages[p](id)}catch(x){app.innerHTML=`<p class="err">${esc(x.message)}</p>`}}
onhashchange=route;route();
