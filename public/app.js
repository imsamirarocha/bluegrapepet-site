/* Blue Grape Pet: chat de encomendas + quadro.
   Funciona em dois modos: com Supabase (config.js preenchido) ou em modo de teste (dados só na memória). */
(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PLAT={ig:'Instagram',tt:'TikTok',fb:'Facebook',outro:'Outro'};
const COLS=[['nova','Novas mensagens','Ordem de quem mandou a primeira mensagem primeiro. Mandar mais mensagens não muda o lugar.'],['respondi','Respondi','Você já conversou. As marcadas com "pagamento enviado" podem mandar o comprovante.'],['pagou','Pagou (fila)','Ordem de quem mandou o comprovante primeiro. Desenhe de cima pra baixo.'],['desenhando','Desenhando',''],['entregue','Entregue','Esperando a pessoa responder. Quando ela responder, o cartão vai sozinho pra "Reação do cliente".'],['reacao','Reação do cliente','Ordem de quem respondeu primeiro. Tire o print da reação, edite e poste o vídeo nessa ordem.'],['postado','Postado','Você já mandou o link do reels.']];
const ICON={dl:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',photo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="9" cy="9.5" r="1.8"/><path d="M21 15.5l-5-5L5 21"/></svg>',back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>'};
const GLOGO='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
const ts=v=>v?new Date(v).getTime():0;
const hm=v=>new Date(v).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const dayLabel=v=>{const d=new Date(v),t=new Date();const same=(a,b)=>a.toDateString()===b.toDateString();if(same(d,t))return 'Today '+hm(v);const y=new Date(t);y.setDate(t.getDate()-1);if(same(d,y))return 'Yesterday '+hm(v);return d.toLocaleDateString([], {month:'short',day:'numeric'})+', '+hm(v)};
const ptWhen=v=>v?new Date(v).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' '+new Date(v).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'';
const brandLogo=(name,cls)=>'<div class="logo '+cls+'"><img src="logo-white.png" alt="'+esc(name)+'"></div>';
const igUser=()=>window.BGP_IG||'bluegrapepet';
const artistAv=(name,cls)=>'<div class="avatar '+cls+'">'+(window.BGP_AVATAR?'<img src="'+esc(window.BGP_AVATAR)+'" alt="" onerror="this.remove()">':'')+esc(initials(name))+'</div>';
const initials=n=>(n||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
function toast(t){let el=document.getElementById('bgp-toast');if(!el){el=document.createElement('div');el.id='bgp-toast';el.className='toast';document.body.appendChild(el)}el.textContent=t;el.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>el.hidden=true,2400)}
function previewOf(m){return m.kind==='image'?'📷 Foto':m.kind==='receipt'?'🧾 Comprovante':m.kind==='payment_request'?'💳 Pagamento enviado':(m.body||'')}
function payBody(m){try{return JSON.parse(m.body)}catch(e){return {price:'',info:m.body||''}}}
/* payment_info: JSON {v:2,card,paypal,bank,note} (old plain text still understood) */
function parsePay(info){info=info||'';try{const o=JSON.parse(info);if(o&&o.v===2)return {card:o.card||'',paypal:o.paypal||'',bank:o.bank||'',note:o.note||''}}catch(e){}
  const st=info.match(/https?:\/\/(?:buy|checkout)\.stripe\.com\/\S+/i),pp=info.match(/(?:https?:\/\/)?(?:www\.)?paypal\.(?:me|com)\/\S+/i);
  let rest=info;if(st)rest=rest.replace(st[0],'');if(pp)rest=rest.replace(pp[0],'');
  return {card:st?st[0]:'',paypal:pp?pp[0]:'',bank:rest.replace(/\n{3,}/g,'\n\n').trim(),note:''}}
function paypalHref(v,price){const me=v.match(/paypal\.me\/([A-Za-z0-9_.-]+)/i);if(me)return 'https://www.paypal.com/paypalme/'+encodeURIComponent(me[1])+'/'+encodeURIComponent(String(price).replace(/[^0-9.]/g,''))+'USD';return /^https?:\/\//i.test(v)?v:'https://'+v}
const PAYICON={card:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/></svg>',
  bank:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>'};
function payCardHtml(p,paid,artistView){
  const o=parsePay(p.info);const opts=[];
  if(o.card)opts.push('<a class="payopt card" target="_blank" rel="noopener" href="'+esc(/^https?:/i.test(o.card)?o.card:'https://'+o.card)+'">'+PAYICON.card+'<span><b>Pay with card</b><small>Card · Apple Pay · Google Pay</small></span></a>');
  if(o.paypal&&o.paypal.includes('@'))opts.push('<div class="payopt pp ppmail"><span class="ppmark"><i>Pay</i><i>Pal</i></span><span style="flex:1;min-width:0"><b>Pay with PayPal</b><small>Send US$'+esc(p.price)+' to:</small><small class="ppaddr">'+esc(o.paypal)+'</small></span><button type="button" class="cpy" data-copy="'+esc(o.paypal)+'" title="Copy">'+PAYICON.copy+'</button></div><a class="ppopen" target="_blank" rel="noopener" href="https://www.paypal.com/myaccount/transfer/homepage/pay">Open PayPal ↗</a>');
  else if(o.paypal)opts.push('<a class="payopt pp" target="_blank" rel="noopener" href="'+esc(paypalHref(o.paypal,p.price))+'"><span class="ppmark"><i>Pay</i><i>Pal</i></span><span><b>Pay with PayPal</b><small>PayPal balance or card</small></span></a>');
  let bank='';
  if(o.bank){const rows=o.bank.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.indexOf(':');
      if(i>0&&i<40&&l.slice(i+1).trim())return '<div class="brow"><div><small>'+esc(l.slice(0,i).trim())+'</small><span>'+esc(l.slice(i+1).trim())+'</span></div><button type="button" class="cpy" data-copy="'+esc(l.slice(i+1).trim())+'" title="Copy">'+PAYICON.copy+'</button></div>';
      return '<div class="bnote">'+esc(l)+'</div>'}).join('');
    bank='<div class="paybank"><div class="bhead">'+PAYICON.bank+'<b>Bank transfer (USD)</b></div>'+rows+'</div>'}
  const or=(opts.length&&bank)?'<div class="por"><span>or</span></div>':'';
  return '<div class="pay"><div class="lbl">Payment</div><div class="amt">US$'+esc(p.price)+'</div><div class="lbl">Colored drawing on paper</div>'+
    (opts.length?'<div class="payopts">'+opts.join('')+'</div>':'')+or+bank+(o.note?'<div class="pnote">'+esc(o.note)+'</div>':'')+
    (paid?'<div class="ok">✓ Receipt received</div>':(artistView?'<div class="lbl">Aguardando comprovante</div>':'<div class="pnote">After paying, send a screenshot of the payment here:</div><button class="btn pri" data-receipt style="width:100%">Send receipt</button><div class="lbl" style="margin-top:6px">Your place in line is saved when you send the receipt.</div>'))+'</div>'}

/* ================= Demo store (memória) ================= */
function DemoStore(){
  const now=Date.now(),M=60000;
  const paw=(c)=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300"><rect width="240" height="300" fill="'+c+'"/><g fill="#fff" opacity=".9"><ellipse cx="120" cy="185" rx="46" ry="40"/><circle cx="72" cy="128" r="18"/><circle cx="104" cy="104" r="18"/><circle cx="138" cy="104" r="18"/><circle cx="170" cy="128" r="18"/></g><text x="120" y="270" font-family="sans-serif" font-size="18" fill="#fff" text-anchor="middle">pet photo</text></svg>');
  const S={settings:{artist_name:'Blue Grape Pet',tagline:'Pet portraits, hand drawn',greeting:"Hi! Thank you for reaching out 💜 Send me a photo of your pet and tell me their name. I reply in order, so I'll get to you as soon as I can!",price:'20',payment_info:JSON.stringify({v:2,card:'https://buy.stripe.com/test',paypal:'paypal.me/bluegrapepet',bank:'Account holder: Your Name\nRouting number: 000000000\nAccount number: 0000000000\nAccount type: Checking\nBank: Your bank',note:''})},convs:[],msgs:[],subs:new Set(),me:null};
  let id=0;const nid=()=>'d'+(++id);
  const conv=(name,handle,platform,status,minsAgo,extra)=>{const c={id:nid(),name,handle,platform,status,created_at:new Date(now-minsAgo*M).toISOString(),last_msg_at:null,last_preview:'',unread_admin:false,invited_at:null,paid_at:null,...extra};S.convs.push(c);return c};
  const msg=(c,sender,kind,body,minsAgo,image)=>{const m={id:nid(),conversation_id:c.id,sender,kind,body,image_path:image||null,created_at:new Date(now-minsAgo*M).toISOString()};S.msgs.push(m);c.last_msg_at=m.created_at;c.last_preview=previewOf(m);if(sender==='client')c.unread_admin=true;return m};
  const pr=JSON.stringify({price:'20',info:S.settings.payment_info});
  // exemplos (fictícios)
  let c=conv('Emily R.','@emily.and.milo','ig','nova',95);msg(c,'client','text','Hiii! I love your drawings 😍',95);msg(c,'client','image','',94,paw('#c98b5a'));msg(c,'client','text','This is Milo, can you draw him?',94);
  c=conv('Jake','@jakeandbiscuit','tt','nova',40);msg(c,'client','text','hey! how much for a drawing of my dog?',40);
  c=conv('Sofia M.','@sofi.cats','ig','respondi',300,{invited_at:new Date(now-120*M).toISOString()});msg(c,'client','text','Hello! Two cats, is that ok?',300);msg(c,'client','image','',299,paw('#7a7a8c'));msg(c,'artist','text','Hi Sofia! Of course 💜 They are so cute!',130);msg(c,'artist','payment_request',pr,120);c.unread_admin=false;
  c=conv('Hannah','@hannah_luna','ig','pagou',600,{invited_at:new Date(now-200*M).toISOString(),paid_at:new Date(now-150*M).toISOString()});msg(c,'client','image','',600,paw('#3b3b3b'));msg(c,'artist','payment_request',pr,200);msg(c,'client','receipt','',150,paw('#2e7d32'));msg(c,'client','text','Done! So excited 🥹',149);
  c=conv('Lucas','@lucas.goldie','fb','pagou',650,{invited_at:new Date(now-200*M).toISOString(),paid_at:new Date(now-90*M).toISOString()});msg(c,'client','image','',650,paw('#d9a441'));msg(c,'artist','payment_request',pr,200);msg(c,'client','receipt','',90,paw('#2e7d32'));c.unread_admin=false;
  c=conv('Grace','@gracie.pup','tt','desenhando',900,{invited_at:new Date(now-800*M).toISOString(),paid_at:new Date(now-700*M).toISOString()});msg(c,'client','image','',900,paw('#a0522d'));msg(c,'artist','payment_request',pr,800);msg(c,'client','receipt','',700,paw('#2e7d32'));c.unread_admin=false;
  c=conv('Olivia','@olivia.pets','ig','reacao',3000,{invited_at:new Date(now-2900*M).toISOString(),paid_at:new Date(now-2800*M).toISOString(),delivered_at:new Date(now-1500*M).toISOString(),reacted_at:new Date(now-1490*M).toISOString()});msg(c,'client','image','',3000,paw('#8d6e63'));msg(c,'artist','payment_request',pr,2900);msg(c,'client','receipt','',2800,paw('#2e7d32'));msg(c,'artist','text','Here is Bella! 💜',1500);msg(c,'client','text','OMG I’m crying, it’s perfect!! Thank you so much 😭💜',1490);c.unread_admin=false;
  const emit=()=>setTimeout(()=>S.subs.forEach(f=>f()),0);
  const sub=f=>{S.subs.add(f);return()=>S.subs.delete(f)};
  const fileUrl=f=>new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)});
  const add=(c,sender,kind,body,image)=>{const m={id:nid(),conversation_id:c.id,sender,kind,body:body||'',image_path:image||null,created_at:new Date().toISOString()};S.msgs.push(m);c.last_msg_at=m.created_at;c.last_preview=previewOf(m);if(sender==='client')c.unread_admin=true;if(sender==='artist'&&c.status==='nova')c.status='respondi';if(sender==='client'&&kind!=='receipt'&&c.status==='arquivada')c.status='nova';if(sender==='client'&&c.status==='entregue'){c.status='reacao';c.reacted_at=m.created_at}emit();return m};
  const find=id=>S.convs.find(c=>c.id===id);
  return {demo:true,
    async publicSettings(){return {...S.settings}},
    async hasSession(){return !!S.session},
    async startAnon(){S.session='anon'},
    async googleSignIn(){S.session='google';location.hash='';},
    async googleName(){return S.session==='google'?'Emily Google':''},
    async isAnon(){return S.session==='anon'},
    async myConversation(){return S.me?{...find(S.me)}:null},
    async startConversation(d){const c=conv(d.name,d.handle,d.platform,'nova',0);S.me=c.id;emit();return {...c}},
    async messages(cid){return S.msgs.filter(m=>m.conversation_id===cid).map(m=>({...m}))},
    async send(cid,sender,{text,file}){const c=find(cid);if(file)add(c,sender,'image','',await fileUrl(file));if(text)add(c,sender,'text',text)},
    async submitReceipt(cid,file){const c=find(cid);if(!c.invited_at)throw new Error('no request');const u=await fileUrl(file);if(!c.paid_at){c.paid_at=new Date().toISOString();if(['nova','respondi','arquivada'].includes(c.status))c.status='pagou'}add(c,'client','receipt','',u)},
    onMessages(cid,f){return sub(f)},
    onConversations(f){return sub(f)},
    async imageUrl(p){return p},
    async downloadUrl(p){return p},
    async usageStats(){return {storage_bytes:120e6,db_bytes:14e6}},
    async purgePhotos(){return 0},
    async adminSession(){return true},
    async signIn(){return true},async signOut(){},
    async conversations(){return S.convs.map(c=>({...c}))},
    async sendPaymentRequest(cid){const c=find(cid);c.invited_at=c.invited_at||new Date().toISOString();add(c,'artist','payment_request',JSON.stringify({price:S.settings.price,info:S.settings.payment_info}))},
    async setStatus(cid,status){const c=find(cid);Object.assign(c,statusPatch(status,c));emit()},
    async markRead(cid){const c=find(cid);if(c.unread_admin){c.unread_admin=false;emit()}},
    async settings(){return {...S.settings}},
    async saveSettings(o){Object.assign(S.settings,o);emit()}
  };
}

/* ================= Supabase store ================= */
function SupaStore(url,key){
  const sb=window.supabase.createClient(url,key);
  const urlCache=new Map();
  const up=async(cid,file)=>{const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,5)||'jpg';const path=cid+'/'+crypto.randomUUID()+'.'+ext;const {error}=await sb.storage.from('chat').upload(path,file,{contentType:file.type||'image/jpeg'});if(error)throw error;return path};
  const ok=r=>{if(r.error)throw r.error;return r.data};
  const uid=async()=>(await sb.auth.getSession()).data.session?.user?.id;
  return {demo:false,
    async publicSettings(){const d=ok(await sb.from('settings').select('key,value').eq('public',true));return Object.fromEntries(d.map(r=>[r.key,r.value]))},
    async hasSession(){return !!(await uid())},
    async startAnon(){ok(await sb.auth.signInAnonymously())},
    async googleSignIn(){ok(await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}}))},
    async googleName(){const u=(await sb.auth.getSession()).data.session?.user;return u&&!u.is_anonymous?(u.user_metadata?.full_name||u.user_metadata?.name||''):''},
    async isAnon(){return !!(await sb.auth.getSession()).data.session?.user?.is_anonymous},
    async myConversation(){const u=await uid();if(!u)return null;return ok(await sb.from('conversations').select('*').eq('client_uid',u).maybeSingle())},
    async startConversation(d){const u=await uid();return ok(await sb.from('conversations').insert({client_uid:u,name:d.name,handle:d.handle,platform:d.platform}).select().single())},
    async messages(cid){return ok(await sb.from('messages').select('*').eq('conversation_id',cid).order('created_at'))},
    async send(cid,sender,{text,file}){let p=null;if(file){p=await up(cid,file);ok(await sb.from('messages').insert({conversation_id:cid,sender,kind:'image',image_path:p}))}if(text)ok(await sb.from('messages').insert({conversation_id:cid,sender,kind:'text',body:text}));return p},
    async submitReceipt(cid,file){const p=await up(cid,file);ok(await sb.rpc('submit_receipt',{conv:cid,path:p}));return p},
    onMessages(cid,f){const ch=sb.channel('m-'+cid).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'conversation_id=eq.'+cid},()=>f()).on('postgres_changes',{event:'UPDATE',schema:'public',table:'conversations',filter:'id=eq.'+cid},()=>f()).subscribe();return()=>sb.removeChannel(ch)},
    onConversations(f){const ch=sb.channel('convs').on('postgres_changes',{event:'*',schema:'public',table:'conversations'},()=>f()).subscribe();return()=>sb.removeChannel(ch)},
    async imageUrl(p){if(!p)return '';const c=urlCache.get(p);if(c&&c.exp>Date.now())return c.url;const d=ok(await sb.storage.from('chat').createSignedUrl(p,3600));urlCache.set(p,{url:d.signedUrl,exp:Date.now()+3000e3});return d.signedUrl},
    async downloadUrl(p){const d=ok(await sb.storage.from('chat').createSignedUrl(p,600,{download:'blue-grape-pet-'+p.split('/').pop()}));return d.signedUrl},
    async usageStats(){return ok(await sb.rpc('usage_stats'))},
    async purgePhotos(convs){const lim=Date.now()-PURGE_DAYS*864e5;let n=0;
      for(const c of convs){if(c.status!=='postado'||c.photos_deleted_at||!c.posted_at||ts(c.posted_at)>lim)continue;
        const paths=ok(await sb.from('messages').select('image_path').eq('conversation_id',c.id).not('image_path','is',null)).map(r=>r.image_path);
        if(paths.length)ok(await sb.storage.from('chat').remove(paths));
        ok(await sb.from('conversations').update({photos_deleted_at:new Date().toISOString()}).eq('id',c.id));n++}
      return n},
    async adminSession(){const s=(await sb.auth.getSession()).data.session;if(!s||s.user.is_anonymous)return false;const r=await sb.rpc('is_admin');return !!r.data},
    async signIn(email,password){ok(await sb.auth.signInWithPassword({email,password}));return this.adminSession()},
    async signOut(){await sb.auth.signOut()},
    async conversations(){return ok(await sb.from('conversations').select('*').neq('status','arquivada'))},
    async sendPaymentRequest(cid){ok(await sb.rpc('send_payment_request',{conv:cid}))},
    async setStatus(cid,status,c){ok(await sb.from('conversations').update(statusPatch(status,c||{})).eq('id',cid))},
    async markRead(cid){ok(await sb.from('conversations').update({unread_admin:false}).eq('id',cid))},
    async settings(){const d=ok(await sb.from('settings').select('key,value'));return Object.fromEntries(d.map(r=>[r.key,r.value]))},
    async saveSettings(o){const pub=['artist_name','tagline','greeting'];ok(await sb.from('settings').upsert(Object.entries(o).map(([key,value])=>({key,value,public:pub.includes(key)}))))}
  };
}

const PURGE_DAYS=7,LIM={storage_bytes:1e9,db_bytes:5e8};
function statusPatch(status,c){const now=new Date().toISOString(),p={status};if(status==='entregue')p.delivered_at=now;if(status==='reacao'&&!c.reacted_at)p.reacted_at=now;if(status==='postado')p.posted_at=now;return p}
function makeStore(){const c=window.BGP_CONFIG||{};if(c.SUPABASE_URL&&c.SUPABASE_ANON_KEY&&window.supabase)return SupaStore(c.SUPABASE_URL,c.SUPABASE_ANON_KEY);return DemoStore()}

/* ================= Message list (shared) ================= */
const localImg=new Map();
async function renderMessages(box,store,list,{mine,settings,conv,greeting,onReceipt,artistView,pending}){
  pending=pending||[];
  const sig=JSON.stringify([list.map(m=>m.id),pending.map(m=>m.id),conv.paid_at,conv.name,!!greeting,conv.photos_deleted_at]);
  if(box.dataset.sig===sig)return;box.dataset.sig=sig;
  const atBottom=box.scrollHeight-box.scrollTop-box.clientHeight<80;
  const artist=settings.artist_name||'Blue Grape Pet';
  const head=artistView?'<div class="intro"><div class="avatar lg">'+esc(initials(conv.name))+'</div><div class="nm">'+esc(conv.name)+'</div><div class="st">'+esc(conv.handle||'')+' · '+esc(PLAT[conv.platform]||'')+'</div></div>'
    :'<div class="intro ig">'+artistAv(artist,'lg')+'<div class="nm">'+esc(artist)+'</div><div class="st">'+esc(igUser())+' · Instagram</div><div class="st">'+esc(settings.tagline||'')+'</div><a class="btn viewp" href="https://instagram.com/'+encodeURIComponent(igUser())+'" target="_blank" rel="noopener">View profile</a></div>';
  const all=(greeting?[{id:'greet',sender:'artist',kind:'text',body:greeting,created_at:conv.created_at}].concat(list):list).concat(pending);
  let html=head,last=0;
  all.forEach((m,i)=>{
    const t=ts(m.created_at);if(t-last>60*60000)html+='<div class="day">'+esc(dayLabel(m.created_at))+'</div>';
    const nx=all[i+1];const tail=!nx||nx.sender!==m.sender||ts(nx.created_at)-t>60*60000;
    const me=m.sender===mine;const av=m.sender==='artist'?artistAv(artist,''):'<div class="avatar">'+esc(initials(conv.name))+'</div>';
    let inner;
    if((m.kind==='image'||m.kind==='receipt')&&conv.photos_deleted_at&&!m.pending)inner='<div><div class="b gone">'+(artistView?'📷 Foto apagada pra liberar espaço':'📷 Photo no longer available')+'</div></div>';
    else if(m.kind==='image'||m.kind==='receipt')inner='<div><div class="b img"><img alt="" '+(m.localUrl?'src="'+esc(m.localUrl)+'"':'data-path="'+esc(m.image_path)+'"')+'></div>'+(m.kind==='receipt'?'<div class="rc-label">Payment receipt'+(artistView?' · '+esc(ptWhen(m.created_at)):'')+'</div>':'')+(!artistView&&m.kind==='image'&&m.sender==='artist'&&m.image_path&&!m.pending?'<button type="button" class="dl" data-dl="'+esc(m.image_path)+'">'+ICON.dl+'Download</button>':'')+'</div>';
    else if(m.kind==='payment_request'){const p=payBody(m);inner=payCardHtml(p,!!conv.paid_at,artistView)}
    else inner='<div class="b">'+esc(m.body).replace(/https?:\/\/[^\s<]+/g,u=>'<a href="'+u+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">'+u+'</a>')+'</div>';
    if(m.pending)inner='<div'+(m.kind==='text'?' style="display:flex;flex-direction:column;align-items:flex-end"':'')+'>'+inner+'<div class="rc-label sending">'+(m.failed?'Not sent':'Sending…')+'</div></div>';
    html+='<div class="row'+(me?' me':'')+(tail?' tail':'')+'">'+av+inner+'</div>'+(tail?'<div class="gap"></div>':'');
    last=t;
  });
  box.innerHTML=html;
  box.querySelectorAll('img[data-path]').forEach(async im=>{const l=localImg.get(im.dataset.path);if(l){im.src=l;return}try{im.src=await store.imageUrl(im.dataset.path)}catch(e){}});
  box.querySelectorAll('[data-dl]').forEach(b=>b.onclick=async()=>{try{const u=await store.downloadUrl(b.dataset.dl);const a=document.createElement('a');a.href=u;a.download='blue-grape-pet.jpg';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()}catch(e){toast('Could not download. Press and hold the photo to save it.')}});
  box.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);toast(artistView?'Copiado':'Copied')}catch(e){toast(b.dataset.copy)}});
  const rb=box.querySelector('[data-receipt]');if(rb&&onReceipt)rb.onclick=onReceipt;
  if(atBottom||!box.dataset.init||pending.length){box.scrollTop=box.scrollHeight;box.dataset.init='1';setTimeout(()=>box.scrollTop=box.scrollHeight,300)}
}
function composerHtml(ph){return '<form class="composer"><div class="pill"><input type="text" placeholder="'+esc(ph)+'" autocomplete="off" enterkeyhint="send"><button type="submit" class="send" hidden>Send</button><label class="icon" style="margin:0;cursor:pointer" title="Photo">'+ICON.photo+'<input type="file" accept="image/*" hidden></label></div></form>'}
function bindComposer(form,onSend){
  const inp=form.querySelector('input[type=text]'),sendB=form.querySelector('.send'),file=form.querySelector('input[type=file]');
  inp.oninput=()=>sendB.hidden=!inp.value.trim();
  form.onsubmit=async e=>{e.preventDefault();const t=inp.value.trim();if(!t)return;inp.value='';sendB.hidden=true;try{await onSend({text:t})}catch(err){toast('Could not send. Try again.');inp.value=t}};
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;if(f.size>15e6){toast('Photo too big (max 15 MB)');return}try{await onSend({file:f})}catch(err){toast('Could not send the photo.')}};
}
let pendN=0;
function makeSender(store,sender,getCid,pending,repaint,refresh){
  return async d=>{
    const m={id:'pend'+(++pendN),pending:true,sender,kind:d.file?'image':'text',body:d.text||'',created_at:new Date().toISOString()};
    if(d.file)m.localUrl=URL.createObjectURL(d.file);
    pending.push(m);repaint();
    try{const path=await store.send(getCid(),sender,d);if(path&&m.localUrl)localImg.set(path,m.localUrl)}
    catch(e){pending.splice(pending.indexOf(m),1);repaint();throw e}
    await refresh();pending.splice(pending.indexOf(m),1);repaint();
  };
}
function poll(fn,ms){const id=setInterval(()=>{if(document.visibilityState==='visible')fn()},ms);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')fn()});return()=>clearInterval(id)}
function pickFile(cb){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>i.files[0]&&cb(i.files[0]);i.click()}

/* ================= "Open in your browser" (Instagram / TikTok / Facebook apps) ================= */
function openInBrowserSheet(root,artist){
  let skip=false;try{skip=sessionStorage.getItem('bgp_stay')==='1'}catch(e){}
  if(skip)return Promise.resolve();
  const ua=navigator.userAgent,android=/Android/i.test(ua),ios=/iPhone|iPad|iPod/i.test(ua);
  const url=location.href.replace(/#.*$/,'');
  const sh=document.createElement('div');sh.className='sheet ob';
  sh.innerHTML='<div class="box" style="text-align:center"><div class="obicon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/></svg></div>'+
    '<h3>For the best experience</h3><p class="obtxt">Open this chat in your phone\'s browser so your conversation with '+esc(artist)+' stays saved and you don\'t lose your order.</p>'+
    '<button class="btn pri big" data-open>Open in browser</button><p class="obhelp" hidden></p><button class="btn ghost" data-stay style="margin-top:8px;text-decoration:underline">Continue here</button></div>';
  root.appendChild(sh);
  return new Promise(res=>{
    sh.querySelector('[data-stay]').onclick=()=>{try{sessionStorage.setItem('bgp_stay','1')}catch(e){}sh.remove();res()};
    sh.querySelector('[data-open]').onclick=()=>{
      if(android)location.href='intent://'+url.replace(/^https?:\/\//,'')+'#Intent;scheme=https;S.browser_fallback_url='+encodeURIComponent(url)+';end';
      else if(ios)location.href='x-safari-'+url;
      setTimeout(()=>{const h=sh.querySelector('.obhelp');h.hidden=false;h.innerHTML='If nothing happened: tap <b>⋯</b> (top right) and choose <b>Open in browser</b>'+(ios?' or <b>Open in Safari</b>':'')+'.'},1200);
    };
  });
}

/* ================= Client view ================= */
async function mountClient(root,store){
  root.innerHTML='<div class="center">Loading…</div>';
  let settings={};
  try{settings=await store.publicSettings()}catch(e){root.innerHTML='<div class="center">Something went wrong. Please refresh the page.</div>';return}
  const artist=settings.artist_name||'Blue Grape Pet';
  const top='<div class="brandhead">'+artistAv(artist,'lg')+'<h2>'+brandLogo(artist,'entry-logo')+'</h2><p>'+esc(settings.tagline||'')+'</p></div>';
  if(!(await store.hasSession().catch(()=>false))){
    const inApp=/Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Line\//i.test(navigator.userAgent);
    if(inApp)await openInBrowserSheet(root,artist);
    root.innerHTML='<div class="form-card">'+top+
      '<button class="btn pri big" id="goAnon">Start chat</button>'+
      '<p class="small">Your chat is saved on <b>this phone and this browser</b>. If you open the link somewhere else, it starts a new chat.</p>'+
      (window.BGP_GOOGLE?'<div class="or"><span>or</span></div>'+
      '<button class="btn gbtn big" id="goGoogle">'+GLOGO+'Continue with Google <span class="opt">optional</span></button>'+
      '<p class="small">Only if you want to see your chat on any phone or computer. You don\'t need it to order.</p>':'')+
      '<p class="err" id="gErr" hidden></p></div>';
    await new Promise(res=>{
      root.querySelector('#goAnon').onclick=async e=>{e.target.disabled=true;try{await store.startAnon();res()}catch(err){e.target.disabled=false;const el=root.querySelector('#gErr');el.hidden=false;el.textContent='Could not start. Please try again.'}};
      const gb=root.querySelector('#goGoogle');if(gb)gb.onclick=async()=>{
        const el=root.querySelector('#gErr');
        if(inApp){el.hidden=false;el.className='small';el.innerHTML='Google sign-in does not work inside the Instagram, TikTok or Facebook app. Tap <b>⋯</b> at the top and choose <b>Open in browser</b>, then tap "Continue with Google" again. Or just tap <b>Start chat</b>.';return}
        try{await store.googleSignIn();if(store.demo)res()}catch(err){el.hidden=false;el.textContent='Google sign-in did not work. You can tap "Start chat" instead.'}};
    });
  }
  let conv=await store.myConversation().catch(()=>null);
  if(!conv){
    const gName=await store.googleName().catch(()=>'');
    root.innerHTML='<div class="form-card">'+top+'<form id="cf"><label for="cName">Your name</label><input id="cName" required maxlength="60" autocomplete="given-name" value="'+esc(gName)+'"><label for="cPlat">Where did you find me?</label><select id="cPlat"><option value="ig">Instagram</option><option value="tt">TikTok</option><option value="fb">Facebook</option><option value="outro">Other</option></select><label for="cHandle">Your @ there</label><input id="cHandle" maxlength="60" placeholder="@yourname" autocapitalize="off"><div class="foot"><button class="btn pri big">Go to chat</button></div><p class="err" id="cErr" hidden></p></form></div>';
    await new Promise(res=>{root.querySelector('#cf').onsubmit=async e=>{e.preventDefault();try{conv=await store.startConversation({name:root.querySelector('#cName').value.trim(),platform:root.querySelector('#cPlat').value,handle:root.querySelector('#cHandle').value.trim()});res()}catch(err){const el=root.querySelector('#cErr');el.hidden=false;el.textContent='Could not start the chat. Please try again.'}}});
  }
  root.innerHTML='<div class="chat"><div class="chat-head">'+artistAv(artist,'')+'<div class="who"><div class="nm">'+esc(igUser())+'</div><div class="st">'+esc(settings.tagline||'')+'</div></div></div><div class="msgs"></div>'+composerHtml('Message…')+'</div>';
  const box=root.querySelector('.msgs');
  const pending=[];let list=[];
  const onReceipt=()=>pickFile(async f=>{const m={id:'pend'+(++pendN),pending:true,sender:'client',kind:'receipt',localUrl:URL.createObjectURL(f),created_at:new Date().toISOString()};pending.push(m);repaint();
    try{const path=await store.submitReceipt(conv.id,f);if(path)localImg.set(path,m.localUrl);await draw();toast('Receipt sent! You are in line 💜')}catch(e){toast('Could not send the receipt. Try again.')}
    pending.splice(pending.indexOf(m),1);repaint()});
  const repaint=()=>renderMessages(box,store,list,{mine:'client',settings,conv,greeting:settings.greeting,artistView:false,onReceipt,pending}).catch(()=>{});
  let busy=false;
  const draw=async()=>{if(busy)return;busy=true;try{conv=(await store.myConversation())||conv;list=await store.messages(conv.id);await repaint()}catch(e){}busy=false};
  bindComposer(root.querySelector('.composer'),makeSender(store,'client',()=>conv.id,pending,repaint,async()=>{busy=false;await draw()}));
  store.onMessages(conv.id,draw);poll(draw,4000);await draw();
}

/* ================= Artist view ================= */
async function mountAdmin(root,store){
  if(!(await store.adminSession().catch(()=>false))){
    root.innerHTML='<div class="form-card"><h2>Entrar</h2><p>Só pra você, Sami.</p><form id="lf"><label for="lE">E-mail</label><input id="lE" type="email" required autocomplete="username"><label for="lP">Senha</label><input id="lP" type="password" required autocomplete="current-password"><div class="foot"><button class="btn pri" style="width:100%;min-height:46px">Entrar</button></div><p class="err" id="lErr" hidden></p></form></div>';
    await new Promise(res=>{root.querySelector('#lf').onsubmit=async e=>{e.preventDefault();const el=root.querySelector('#lErr');try{if(await store.signIn(root.querySelector('#lE').value,root.querySelector('#lP').value))res();else{el.hidden=false;el.textContent='Essa conta não é a de administradora.'}}catch(err){el.hidden=false;el.textContent='E-mail ou senha errados.'}}});
  }
  root.innerHTML='<div class="admin"><div class="topbar"><h1>Encomendas</h1><button class="btn" id="aSet">Configurar</button></div><div class="warn" hidden></div><div class="board"></div></div><div class="drawer" hidden></div><div class="sheet" hidden><div class="box"></div></div>';
  const board=root.querySelector('.board'),drawer=root.querySelector('.drawer'),sheet=root.querySelector('.sheet');
  let convs=[],openId=null,unsubOpen=null,openPending=[],openList=[],settings=await store.settings().catch(()=>({}));
  const sortFor={nova:(a,b)=>ts(a.created_at)-ts(b.created_at),respondi:(a,b)=>ts(a.invited_at||a.created_at)-ts(b.invited_at||b.created_at),pagou:(a,b)=>ts(a.paid_at)-ts(b.paid_at),desenhando:(a,b)=>ts(a.paid_at)-ts(b.paid_at),entregue:(a,b)=>ts(a.delivered_at)-ts(b.delivered_at),reacao:(a,b)=>ts(a.reacted_at)-ts(b.reacted_at),postado:(a,b)=>ts(b.posted_at)-ts(a.posted_at)};
  let boardSig='';
  function drawBoard(){
    const sig=JSON.stringify(convs);if(sig===boardSig)return;boardSig=sig;
    const sl=board.scrollLeft;
    board.innerHTML=COLS.map(([k,title,hint])=>{const list=convs.filter(c=>c.status===k).sort(sortFor[k]);
      return '<section class="col"><h2>'+esc(title)+' <span>'+list.length+'</span></h2><div class="cards">'+(hint&&!list.length?'<div class="hint">'+esc(hint)+'</div>':'')+list.map((c,i)=>{
        const lead=(k==='nova'||k==='pagou'||k==='desenhando'||k==='reacao')?'<div class="n">'+(i+1)+'</div>':'<div class="avatar">'+esc(initials(c.name))+'</div>';
        const when=k==='pagou'||k==='desenhando'?'Comprovante '+ptWhen(c.paid_at):k==='entregue'?'Entregue '+ptWhen(c.delivered_at):k==='reacao'?'Respondeu '+ptWhen(c.reacted_at):k==='postado'?'Link enviado '+ptWhen(c.posted_at):k==='nova'?'Primeira msg '+ptWhen(c.created_at):'Última msg '+ptWhen(c.last_msg_at||c.created_at);
        return '<button class="card" data-id="'+esc(c.id)+'">'+lead+'<div><div class="t"><b>'+esc(c.name)+'</b>'+(c.unread_admin?'<span class="dot" title="Mensagem nova"></span>':'')+'</div><div class="p"><span class="tag '+esc(c.platform)+'">'+esc(PLAT[c.platform]||'Outro')+'</span> '+esc(c.handle||'')+'</div><div class="p">'+esc(c.last_preview||'')+'</div><div class="w">'+esc(when)+(k==='respondi'&&c.invited_at?' · <span class="tag wait">pagamento enviado</span>':'')+'</div></div></button>'}).join('')+'</div></section>'}).join('');
    board.scrollLeft=sl;
  }
  let usage=null,lastPurge=0;
  const mb=b=>Math.round(b/1e6)+' MB';
  const usageLine=()=>usage?'Fotos: '+mb(usage.storage_bytes)+' de 1 GB ('+Math.round(100*usage.storage_bytes/LIM.storage_bytes)+'%) · Banco: '+mb(usage.db_bytes)+' de 500 MB ('+Math.round(100*usage.db_bytes/LIM.db_bytes)+'%)':'';
  async function housekeeping(){
    if(Date.now()-lastPurge<36e5)return;lastPurge=Date.now();
    try{const n=await store.purgePhotos(convs);if(n)toast(n===1?'Fotos de 1 conversa postada apagadas':'Fotos de '+n+' conversas postadas apagadas')}catch(e){}
    try{usage=await store.usageStats();const pct=Math.max(usage.storage_bytes/LIM.storage_bytes,usage.db_bytes/LIM.db_bytes);const w=root.querySelector('.warn');
      w.hidden=pct<.7;w.textContent='⚠️ Espaço quase cheio. '+usageLine()+'. Avise o Claude no projeto.'}catch(e){}
  }
  async function loadConvs(quiet){try{convs=await store.conversations();drawBoard();if(openId)drawOpen();housekeeping()}catch(e){if(quiet!==true)toast('Não consegui carregar')}}
  board.onclick=e=>{const b=e.target.closest('.card');if(b)openChat(b.dataset.id)};
  let printMode=false;
  function openChat(id){
    openId=id;printMode=false;drawer.hidden=false;
    drawer.innerHTML='<div class="panel"><div class="chat"><div class="chat-head"><button class="icon" data-close title="Voltar">'+ICON.back+'</button><div class="avatar"></div><div class="who"><div class="nm"></div><div class="st"></div></div><button class="btn ghost" data-print>Modo print</button></div><div class="msgs"></div><div class="acts"></div>'+composerHtml('Mensagem…')+'</div></div>';
    drawer.querySelector('[data-close]').onclick=closeChat;
    drawer.onclick=e=>{if(e.target===drawer)closeChat()};
    drawer.querySelector('[data-print]').onclick=()=>{printMode=!printMode;drawOpen()};
    openPending=[];bindComposer(drawer.querySelector('.composer'),makeSender(store,'artist',()=>id,openPending,()=>drawOpen(true),()=>drawOpen()));
    unsubOpen=store.onMessages(id,()=>drawOpen());
    store.markRead(id).catch(()=>{});
    drawOpen();
  }
  function closeChat(){openId=null;drawer.hidden=true;drawer.innerHTML='';if(unsubOpen)unsubOpen();unsubOpen=null}
  async function drawOpen(cached){
    const c=convs.find(x=>x.id===openId);if(!c)return;
    const p=drawer.querySelector('.panel');if(!p)return;
    p.querySelector('.avatar').textContent=initials(c.name);p.querySelector('.nm').textContent=c.name;p.querySelector('.st').textContent=(c.handle||'')+' · '+(PLAT[c.platform]||'');
    p.querySelector('[data-print]').textContent=printMode?'Sair do print':'Modo print';
    const acts=p.querySelector('.acts'),comp=p.querySelector('.composer');acts.hidden=printMode;comp.hidden=printMode;
    let a='';
    if(!c.paid_at)a+='<button class="btn pri" data-a="pay">'+(c.invited_at?'Mandar pagamento de novo':'Mandar pagamento')+'</button>';
    if(c.status==='pagou')a+='<button class="btn" data-a="desenhando">Comecei a desenhar</button>';
    if(c.status==='pagou'||c.status==='desenhando')a+='<button class="btn go" data-a="entregue">Entreguei</button>';
    if(c.status==='entregue')a+='<button class="btn" data-a="reacao">Ela já reagiu (mover)</button><button class="btn" data-a="desenhando">Voltar pra desenhando</button>';
    if(c.status==='reacao')a+='<button class="btn pri" data-a="reels">Mandar link do reels</button><button class="btn" data-a="postado">Já mandei (mover pra postado)</button>';
    if(c.status==='postado')a+='<button class="btn" data-a="reacao">Voltar pra reação</button>';
    if(!c.paid_at)a+='<button class="btn" data-a="arquivada">Arquivar</button>';
    acts.innerHTML=a;
    acts.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const k=b.dataset.a;
      if(k==='pay')confirmSheet('Mandar pagamento pra '+c.name+'?','Vai aparecer pra pessoa o valor (US$'+(settings.price||'20')+'), os seus dados de pagamento e o botão de mandar comprovante.','Mandar',async()=>{await store.sendPaymentRequest(c.id);toast('Pagamento enviado')});
      else if(k==='arquivada')confirmSheet('Arquivar '+c.name+'?','Some do quadro. Use pra spam ou quem desistiu.','Arquivar',async()=>{await store.setStatus(c.id,'arquivada',c);closeChat()});
      else if(k==='entregue')confirmSheet('Entregou o desenho de '+c.name+'?','Mande a foto do desenho no chat antes, se ainda não mandou.','Entreguei',async()=>{await store.setStatus(c.id,'entregue',c)});
      else if(k==='reels')reelsSheet(c);
      else{await store.setStatus(c.id,k,c).catch(()=>toast('Não consegui salvar'))}};
    try{if(!cached)openList=await store.messages(c.id);if(openId!==c.id)return;await renderMessages(p.querySelector('.msgs'),store,openList,{mine:'artist',settings,conv:c,greeting:printMode?null:settings.greeting,artistView:true,pending:printMode?[]:openPending})}catch(e){}
  }
  function reelsSheet(c){
    sheet.hidden=false;
    sheet.querySelector('.box').innerHTML='<h3>Mandar link do reels pra '+esc(c.name)+'</h3><form id="rf"><label for="rL">Link do reels</label><input id="rL" type="url" required placeholder="https://www.instagram.com/reel/..." autocomplete="off"><label for="rM">Mensagem (o link vai no final)</label><textarea id="rM">'+esc('Your video is up! 💜 Thank you so much for letting me draw your pet. Here it is:')+'</textarea><div class="foot"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Mandar e mover pra Postado</button></div></form>';
    sheet.querySelector('[data-x]').onclick=()=>sheet.hidden=true;
    sheet.querySelector('#rf').onsubmit=async e=>{e.preventDefault();const link=sheet.querySelector('#rL').value.trim(),msg=sheet.querySelector('#rM').value.trim();sheet.hidden=true;
      try{await store.send(c.id,'artist',{text:(msg?msg+'\n':'')+link});await store.setStatus(c.id,'postado',c);toast('Link enviado 💜');loadConvs(true)}catch(err){toast('Não deu certo, tente de novo')}};
  }
  function confirmSheet(title,text,label,fn){
    sheet.hidden=false;sheet.querySelector('.box').innerHTML='<h3>'+esc(title)+'</h3><p style="color:var(--mute);margin:0">'+esc(text)+'</p><div class="foot"><button class="btn" data-x>Cancelar</button><button class="btn pri" data-ok>'+esc(label)+'</button></div>';
    sheet.querySelector('[data-x]').onclick=()=>sheet.hidden=true;
    sheet.querySelector('[data-ok]').onclick=async()=>{sheet.hidden=true;try{await fn()}catch(e){toast('Não deu certo, tente de novo')}};
  }
  sheet.onclick=e=>{if(e.target===sheet)sheet.hidden=true};
  root.querySelector('#aSet').onclick=()=>{
    sheet.hidden=false;const s=settings;const po=parsePay(s.payment_info);
    sheet.querySelector('.box').innerHTML='<h3>Configurar</h3>'+(usage?'<p style="color:var(--mute);margin:0 0 4px;font-size:13px">'+esc(usageLine())+'. As fotos de quem está em "Postado" há mais de '+PURGE_DAYS+' dias são apagadas sozinhas.</p>':'')+'<form id="sf"><label for="sN">Seu nome no chat</label><input id="sN" value="'+esc(s.artist_name||'')+'"><label for="sT">Frase embaixo do nome</label><input id="sT" value="'+esc(s.tagline||'')+'"><label for="sG">Mensagem de boas-vindas (o cliente vê ao abrir o chat)</label><textarea id="sG">'+esc(s.greeting||'')+'</textarea><label for="sPr">Preço (US$)</label><input id="sPr" inputmode="decimal" value="'+esc(s.price||'20')+'"><h3 style="margin-top:18px;font-size:17px">Pagamento</h3><p style="color:var(--mute);font-size:13px;margin:0">Cada opção que você preencher vira um botão separado no cartão de pagamento. Deixe vazio o que não usar.</p><label for="pCard">Link da Stripe (cartão, Apple Pay, Google Pay)</label><input id="pCard" placeholder="https://buy.stripe.com/..." value="'+esc(po.card)+'"><label for="pPP">PayPal: o seu e-mail do PayPal (ou um link paypal.me / paypal.com)</label><input id="pPP" placeholder="seuemail@exemplo.com" value="'+esc(po.paypal)+'"><label for="pBank">Dados da conta (Wise): um por linha, no formato Nome: valor</label><textarea id="pBank" placeholder="Account holder: ...&#10;Routing number: ...&#10;Account number: ...&#10;Account type: Checking&#10;Bank: ...">'+esc(po.bank)+'</textarea><label for="pNote">Observação (opcional)</label><input id="pNote" value="'+esc(po.note)+'"><div class="foot">'+(store.demo?'':'<button type="button" class="btn" data-out>Sair</button>')+'<button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></form>';
    sheet.querySelector('[data-x]').onclick=()=>sheet.hidden=true;
    const out=sheet.querySelector('[data-out]');if(out)out.onclick=async()=>{await store.signOut();location.reload()};
    sheet.querySelector('#sf').onsubmit=async e=>{e.preventDefault();const o={artist_name:sheet.querySelector('#sN').value.trim(),tagline:sheet.querySelector('#sT').value.trim(),greeting:sheet.querySelector('#sG').value.trim(),price:sheet.querySelector('#sPr').value.trim(),payment_info:JSON.stringify({v:2,card:sheet.querySelector('#pCard').value.trim(),paypal:sheet.querySelector('#pPP').value.trim(),bank:sheet.querySelector('#pBank').value.trim(),note:sheet.querySelector('#pNote').value.trim()})};try{await store.saveSettings(o);settings={...settings,...o};sheet.hidden=true;toast('Salvo')}catch(err){toast('Não consegui salvar')}};
  };
  store.onConversations(loadConvs);poll(()=>loadConvs(true),5000);await loadConvs();
}

window.BGP={makeStore,mountClient,mountAdmin};
})();
