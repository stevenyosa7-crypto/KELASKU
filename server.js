const express=require('express'),fs=require('fs'),path=require('path'),crypto=require('crypto'),bcrypt=require('bcryptjs'),multer=require('multer');
const DATA=process.env.DATA_DIR||path.join(__dirname,'data'),UP=path.join(DATA,'uploads');
fs.mkdirSync(UP,{recursive:true});
const DBF=path.join(DATA,'db.json');
let db={users:[],classes:[],posts:[],comments:[],works:[],subs:[],notifs:[],sessions:{}};
try{Object.assign(db,JSON.parse(fs.readFileSync(DBF,'utf8')))}catch{}
const save=()=>fs.writeFileSync(DBF,JSON.stringify(db));
const id=()=>crypto.randomBytes(5).toString('hex'),now=()=>new Date().toISOString();
const up=multer({storage:multer.diskStorage({destination:UP,filename:(q,f,cb)=>cb(null,id()+id()+path.extname(f.originalname).slice(0,8))}),limits:{fileSize:10*1024*1024}});
const fileOf=f=>f?{name:f.filename,orig:Buffer.from(f.originalname,'latin1').toString('utf8')}:null;
const U=i=>{const u=db.users.find(x=>x.id===i);return u?{id:u.id,name:u.name,role:u.role}:{id:i,name:'Pengguna',role:''}};
const COL=['#0f766e','#1d4ed8','#9333ea','#c2410c','#be123c','#4d7c0f'];
const notify=(c,ids,text)=>[...new Set(ids)].forEach(u=>{db.notifs.push({id:id(),user:u,class:c.id,text,t:now(),read:false})});
const app=express();app.use(express.json());
app.use('/files',express.static(UP));
app.use(express.static(path.join(__dirname,'public')));
const auth=(q,r,n)=>{const u=db.users.find(x=>x.id===db.sessions[(q.headers.authorization||'').slice(7)]);if(!u)return r.status(401).json({error:'Sesi berakhir. Silakan masuk lagi.'});q.user=u;n()};
const cls=(q,r,n)=>{const c=db.classes.find(x=>x.id===(q.params.id||(db.works.find(w=>w.id===q.params.wid)||{}).class));if(!c||!(c.owner===q.user.id||c.members.includes(q.user.id)))return r.status(404).json({error:'Kelas tidak ditemukan.'});q.c=c;n()};
const owner=(q,r,n)=>q.c.owner===q.user.id?n():r.status(403).json({error:'Hanya guru kelas yang bisa melakukan ini.'});
const login=u=>{const t=crypto.randomBytes(24).toString('hex');db.sessions[t]=u.id;save();return{token:t,user:U(u.id)}};

app.post('/api/register',(q,r)=>{const{name,email,password,role}=q.body||{};
 if(!name||!email||!password||password.length<6)return r.status(400).json({error:'Isi nama, email, dan kata sandi minimal 6 karakter.'});
 if(!['guru','siswa'].includes(role))return r.status(400).json({error:'Pilih peran guru atau siswa.'});
 if(db.users.some(x=>x.email===email.toLowerCase()))return r.status(409).json({error:'Email sudah terdaftar. Silakan masuk.'});
 const u={id:id(),name:name.trim(),email:email.toLowerCase().trim(),role,hash:bcrypt.hashSync(password,10)};db.users.push(u);r.json(login(u))});
app.post('/api/login',(q,r)=>{const{email,password}=q.body||{};const u=db.users.find(x=>x.email===String(email||'').toLowerCase());
 if(!u||!bcrypt.compareSync(String(password||''),u.hash))return r.status(401).json({error:'Email atau kata sandi salah.'});r.json(login(u))});
app.get('/api/me',auth,(q,r)=>r.json({user:U(q.user.id)}));

app.get('/api/classes',auth,(q,r)=>r.json(db.classes.filter(c=>c.owner===q.user.id||c.members.includes(q.user.id)).map(c=>({id:c.id,name:c.name,section:c.section,color:c.color,teacher:U(c.owner).name,n:c.members.length,works:db.works.filter(w=>w.class===c.id).length}))));
app.post('/api/classes',auth,(q,r)=>{if(q.user.role!=='guru')return r.status(403).json({error:'Hanya guru yang bisa membuat kelas.'});
 const{name,section}=q.body;if(!name)return r.status(400).json({error:'Nama kelas wajib diisi.'});
 const c={id:id(),name,section:section||'',code:id().slice(0,6).toUpperCase(),color:COL[db.classes.length%COL.length],owner:q.user.id,members:[]};db.classes.push(c);save();r.json(c)});
app.post('/api/join',auth,(q,r)=>{const c=db.classes.find(x=>x.code===String(q.body.code||'').trim().toUpperCase());
 if(!c)return r.status(404).json({error:'Kode kelas tidak ditemukan. Periksa kodenya lalu coba lagi.'});
 if(c.owner===q.user.id)return r.status(400).json({error:'Kamu adalah guru kelas ini.'});
 if(!c.members.includes(q.user.id)){c.members.push(q.user.id);notify(c,[c.owner],q.user.name+' bergabung ke '+c.name);save()}r.json({id:c.id})});
app.get('/api/classes/:id',auth,cls,(q,r)=>{const c=q.c,own=c.owner===q.user.id;
 r.json({c:{id:c.id,name:c.name,section:c.section,color:c.color,mine:own,code:own?c.code:undefined},teacher:U(c.owner),members:c.members.map(U),
 posts:db.posts.filter(p=>p.class===c.id).map(p=>({...p,by:U(p.by),comments:db.comments.filter(x=>x.post===p.id).map(x=>({...x,by:U(x.by)}))})),
 works:db.works.filter(w=>w.class===c.id).map(w=>({...w,mine:db.subs.find(s=>s.work===w.id&&s.user===q.user.id)||null,subs:own?db.subs.filter(s=>s.work===w.id).map(s=>({...s,by:U(s.user)})):undefined,nsubs:db.subs.filter(s=>s.work===w.id).length}))})});
app.post('/api/classes/:id/posts',auth,cls,(q,r)=>{const t=String(q.body.text||'').trim();if(!t)return r.status(400).json({error:'Tulisan tidak boleh kosong.'});
 db.posts.push({id:id(),class:q.c.id,by:q.user.id,text:t,t:now()});notify(q.c,[q.c.owner,...q.c.members].filter(x=>x!==q.user.id),q.user.name+' menulis di forum '+q.c.name);save();r.json({ok:1})});
app.post('/api/posts/:pid/comments',auth,(q,r)=>{const p=db.posts.find(x=>x.id===q.params.pid),c=p&&db.classes.find(x=>x.id===p.class);
 if(!c||!(c.owner===q.user.id||c.members.includes(q.user.id)))return r.status(404).json({error:'Postingan tidak ditemukan.'});
 const t=String(q.body.text||'').trim();if(!t)return r.status(400).json({error:'Komentar tidak boleh kosong.'});
 db.comments.push({id:id(),post:p.id,by:q.user.id,text:t,t:now()});notify(c,[p.by,c.owner].filter(x=>x!==q.user.id),q.user.name+' berkomentar di '+c.name);save();r.json({ok:1})});
app.post('/api/classes/:id/works',auth,cls,owner,up.single('file'),(q,r)=>{const b=q.body;if(!b.title)return r.status(400).json({error:'Judul tugas wajib diisi.'});
 db.works.push({id:id(),class:q.c.id,title:b.title,desc:b.desc||'',due:b.due||'',pts:+b.pts||100,file:fileOf(q.file),t:now()});
 notify(q.c,q.c.members,'Tugas baru di '+q.c.name+': '+b.title);save();r.json({ok:1})});
app.post('/api/works/:wid/submit',auth,cls,up.single('file'),(q,r)=>{if(q.c.owner===q.user.id)return r.status(403).json({error:'Guru tidak mengumpulkan tugas.'});
 const w=db.works.find(x=>x.id===q.params.wid);let s=db.subs.find(x=>x.work===w.id&&x.user===q.user.id);
 if(s&&s.grade!=null)return r.status(400).json({error:'Tugas sudah dinilai dan tidak bisa diubah.'});
 if(!q.body.text&&!q.file)return r.status(400).json({error:'Tulis jawaban atau lampirkan file.'});
 if(!s){s={id:id(),work:w.id,user:q.user.id,grade:null};db.subs.push(s)}
 s.text=q.body.text||'';if(q.file)s.file=fileOf(q.file);s.t=now();
 notify(q.c,[q.c.owner],q.user.name+' mengumpulkan '+w.title);save();r.json({ok:1})});
app.post('/api/subs/:sid/grade',auth,(q,r)=>{const s=db.subs.find(x=>x.id===q.params.sid),w=s&&db.works.find(x=>x.id===s.work),c=w&&db.classes.find(x=>x.id===w.class);
 if(!c||c.owner!==q.user.id)return r.status(403).json({error:'Tidak diizinkan.'});const g=Number(q.body.grade);if(!Number.isFinite(g)||g<0)return r.status(400).json({error:'Nilai tidak valid.'});
 s.grade=Math.min(g,w.pts);notify(c,[s.user],'Tugas '+w.title+' sudah dinilai: '+s.grade+'/'+w.pts);save();r.json({ok:1})});
app.get('/api/notifs',auth,(q,r)=>r.json({notifs:db.notifs.filter(n=>n.user===q.user.id).slice(-50).reverse()}));
app.post('/api/notifs/read',auth,(q,r)=>{db.notifs.forEach(n=>{if(n.user===q.user.id)n.read=true});save();r.json({ok:1})});
app.use((e,q,r,n)=>r.status(400).json({error:e.code==='LIMIT_FILE_SIZE'?'Ukuran file maksimal 10 MB.':'Terjadi kesalahan.'}));
app.listen(process.env.PORT||3000,()=>console.log('Kelasku berjalan di port '+(process.env.PORT||3000)));
