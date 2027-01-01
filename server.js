const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(path.join(__dirname,'campus.db'));
db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
const all=(q,...a)=>db.prepare(q).all(...a),get=(q,...a)=>db.prepare(q).get(...a),run=(q,...a)=>db.prepare(q).run(...a);
const fail=(m,s=400)=>{throw Object.assign(new Error(m),{status:s})};
const notify=(to,from,text)=>to!==from&&run('INSERT INTO notifications(user_id,actor,text,created) VALUES(?,?,?,?)',to,from,text,Date.now());
const media=m=>!m?'':/^data:(image\/(png|jpeg|webp|gif)|video\/(mp4|webm));base64,[A-Za-z0-9+/=]+$/.test(m)?m:fail('Only JPG, PNG, WEBP, GIF, MP4 or WEBM files work');
const POSTS=`SELECT p.*,u.username,u.avatar,c.name college,
(SELECT COUNT(*) FROM likes WHERE post_id=p.id) likes,(SELECT COUNT(*) FROM comments WHERE post_id=p.id) comments,
EXISTS(SELECT 1 FROM likes WHERE post_id=p.id AND user_id=?) liked,EXISTS(SELECT 1 FROM saves WHERE post_id=p.id AND user_id=?) saved
FROM posts p JOIN users u ON u.id=p.user_id LEFT JOIN colleges c ON c.id=u.college_id `;
const feed=(me,where='',...a)=>all(POSTS+where+' ORDER BY p.id DESC LIMIT 30',me,me,...a);

function auth(route,b){
  const email=String(b.email||'').trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.(ac\.in|edu|edu\.in)$/.test(email))fail('Use your college email (.ac.in, .edu or .edu.in)');
  if(route==='otp'){
    const old=get('SELECT * FROM otps WHERE email=?',email);
    if(old&&old.expires-Date.now()>255000)fail('Wait 45 seconds before asking again');
    const code=String(crypto.randomInt(100000,1000000));
    run('INSERT OR REPLACE INTO otps VALUES(?,?,?,0)',email,code,Date.now()+300000);
    console.log(`OTP for ${email}: ${code}`); // production: send by email instead
    return {ok:true};
  }
  const o=get('SELECT * FROM otps WHERE email=?',email);
  if(!o||o.expires<Date.now()||o.tries>=5)fail('OTP expired. Ask for a new one');
  if(o.code!==String(b.code)){run('UPDATE otps SET tries=tries+1 WHERE email=?',email);fail('Wrong OTP')}
  run('DELETE FROM otps WHERE email=?',email);
  let u=get('SELECT id FROM users WHERE email=?',email);
  if(!u){const n=email.split('@')[0];
    const name=get('SELECT 1 x FROM users WHERE username=?',n)?n+crypto.randomInt(1000,9999):n;
    u={id:run('INSERT INTO users(email,username,name) VALUES(?,?,?)',email,name,n).lastInsertRowid}}
  const token=crypto.randomBytes(32).toString('hex');
  run('INSERT INTO sessions VALUES(?,?)',token,u.id);
  return {token};
}
function api(method,parts,b,me,q,token){
  const [a,id,act]=parts,n=Number(id),post=method==='POST';
  if(a==='me'){
    if(post){run('UPDATE users SET name=?,bio=?,avatar=COALESCE(?,avatar),college_id=? WHERE id=?',
      String(b.name??me.name).slice(0,50),String(b.bio??me.bio).slice(0,160),b.avatar?media(b.avatar):null,b.college_id??me.college_id,me.id);return {ok:true}}
    return me}
  if(a==='logout'){run('DELETE FROM sessions WHERE token=?',token);return {ok:true}}
  if(a==='colleges')return all('SELECT c.*,(SELECT COUNT(*) FROM users WHERE college_id=c.id) members FROM colleges c');
  if(a==='posts'&&!id){
    if(post){const m=media(b.media),t=b.type==='reel'?'reel':'post',c=String(b.caption||'').slice(0,500);
      if(t==='reel'&&!m.startsWith('data:video'))fail('Choose a video');
      if(!c&&!m)fail('Add a caption or a file');
      run('INSERT INTO posts(user_id,type,caption,media,created) VALUES(?,?,?,?,?)',me.id,t,c,m,Date.now());return {ok:true}}
    if(q.get('type')==='reel')return feed(me.id,"WHERE p.type='reel'");
    if(q.get('user'))return feed(me.id,'WHERE p.user_id=?',Number(q.get('user')));
    if(q.get('college'))return feed(me.id,'WHERE u.college_id=?',Number(q.get('college')));
    return feed(me.id)}
  if(a==='posts'){
    const p=get('SELECT * FROM posts WHERE id=?',n)||fail('Post not found',404);
    if(act==='comments'){
      if(post){const t=String(b.text||'').trim().slice(0,300)||fail('Write a comment');
        run('INSERT INTO comments(post_id,user_id,text) VALUES(?,?,?)',n,me.id,t);notify(p.user_id,me.id,'commented: '+t)}
      return all('SELECT c.text,u.username FROM comments c JOIN users u ON u.id=c.user_id WHERE post_id=? ORDER BY c.id',n)}
    if(post&&(act==='like'||act==='save')){const t=act+'s';
      if(!run(`DELETE FROM ${t} WHERE user_id=? AND post_id=?`,me.id,n).changes){
        run(`INSERT INTO ${t} VALUES(?,?)`,me.id,n);if(act==='like')notify(p.user_id,me.id,'liked your post')}
      return {ok:true}}
  }
  if(a==='users'&&!id){const s='%'+(q.get('q')||'')+'%';return all('SELECT id,username,name,avatar FROM users WHERE username LIKE ? OR name LIKE ? LIMIT 20',s,s)}
  if(a==='users'){
    const u=get('SELECT id,username,name,bio,avatar,college_id FROM users WHERE id=?',n)||fail('User not found',404);
    if(post&&act==='follow'&&n!==me.id){
      if(!run('DELETE FROM follows WHERE user_id=? AND target=?',me.id,n).changes){run('INSERT INTO follows VALUES(?,?)',me.id,n);notify(n,me.id,'followed you')}}
    const c=(s,...x)=>get('SELECT COUNT(*) n FROM '+s,...x).n;
    return {...u,posts:c('posts WHERE user_id=?',n),followers:c('follows WHERE target=?',n),following:c('follows WHERE user_id=?',n),isFollowing:c('follows WHERE user_id=? AND target=?',me.id,n)}}
  if(a==='chat'){ // id = user id, or "college" for the community room
    const room=id==='college';
    if(room&&!me.college_id)fail('Select your college first');
    if(!room&&!get('SELECT 1 x FROM users WHERE id=?',n))fail('User not found',404);
    if(post){const t=String(b.text||'').trim().slice(0,1000)||fail('Write a message');
      run('INSERT INTO messages(sender,receiver,college_id,text,created) VALUES(?,?,?,?,?)',me.id,room?null:n,room?me.college_id:null,t,Date.now())}
    const s='SELECT m.*,u.username FROM messages m JOIN users u ON u.id=m.sender WHERE ';
    return room?all(s+'m.college_id=? ORDER BY m.id',me.college_id):all(s+'(sender=? AND receiver=?) OR (sender=? AND receiver=?) ORDER BY m.id',me.id,n,n,me.id)}
  if(a==='notifications')return all('SELECT n.*,u.username FROM notifications n JOIN users u ON u.id=n.actor WHERE user_id=? ORDER BY n.id DESC LIMIT 40',me.id);
  fail('Not found',404);
}
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://x');
  if(!url.pathname.startsWith('/api/')){
    const f={'/':'index.html','/app.js':'app.js','/style.css':'style.css'}[url.pathname];
    if(!f){res.writeHead(404);return res.end()}
    res.writeHead(200,{'Content-Type':{html:'text/html',js:'text/javascript',css:'text/css'}[f.split('.')[1]]+';charset=utf-8'});
    return fs.createReadStream(path.join(__dirname,'public',f)).pipe(res)}
  const send=(s,d)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(d))};
  let chunks=[],size=0;
  req.on('data',c=>{size+=c.length;if(size>15e6)req.destroy();else chunks.push(c)});
  req.on('end',()=>{try{
    const b=JSON.parse(Buffer.concat(chunks).toString()||'{}'),parts=url.pathname.slice(5).split('/');
    if(parts[0]==='auth'&&req.method==='POST')return send(200,auth(parts[1],b));
    const token=(req.headers.authorization||'').slice(7);
    const me=get('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE token=?',token)||fail('Please log in',401);
    send(200,api(req.method,parts,b,me,url.searchParams,token));
  }catch(e){if(!e.status)console.error(e);send(e.status||500,{error:e.status?e.message:'Server error'})}});
}).listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
const crypto = require("crypto");

function generateOtp() {
  return crypto.randomInt(100000, 999999).toString();
}

async function sendOtpEmail(toEmail, otp) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.EMAIL_FROM || "onboarding@resend.dev";

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is missing in Azure Environment Variables");
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: "Your CampusConnect Login OTP",
      html: `<p>Your login OTP is <b>${otp}</b>. It is valid for ${process.env.OTP_EXPIRY_MINUTES || 10} minutes.</p>`
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Email API failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}