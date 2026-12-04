/* DJ Vissie G website (redone 4 Dec 2026). No WhatsApp: bookings go through the form to the
   booking API on songrequest.visserai.co.za (spec 11 in DJ Vissie G/song-requests/spec). */
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8820' : 'https://songrequest.visserai.co.za';

/* Phone menu */
(function(){
  const hdr=document.getElementById('hdr'),btn=document.getElementById('menuBtn');
  if(!hdr||!btn)return;
  const set=open=>{hdr.classList.toggle('open',open);btn.setAttribute('aria-expanded',String(open));};
  btn.addEventListener('click',()=>set(!hdr.classList.contains('open')));
  hdr.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>set(false)));
  addEventListener('keydown',e=>{if(e.key==='Escape')set(false);});
})();

/* Event reels: tap to play, one at a time; native controls once playing */
(function(){
  const items=document.querySelectorAll('.reel[data-video]');
  function start(item){
    items.forEach(o=>{if(o!==item)o.querySelector('video').pause();});
    const v=item.querySelector('video');
    v.controls=true;v.play();
  }
  items.forEach(item=>{
    const v=item.querySelector('video');
    item.addEventListener('click',()=>{if(v.paused&&!v.controls)start(item);});
    item.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();v.paused?start(item):v.pause();}});
    v.addEventListener('play',()=>{item.classList.add('playing');items.forEach(o=>{if(o!==item)o.querySelector('video').pause();});});
    v.addEventListener('ended',()=>{item.classList.remove('playing');v.controls=false;v.load();});
  });
})();

/* Videos page: one video at a time, and the event filter */
document.querySelectorAll('video.gv').forEach(v=>v.addEventListener('play',()=>{
  document.querySelectorAll('video.gv').forEach(o=>{if(o!==v)o.pause();});
}));
(function(){
  const tabs=document.querySelectorAll('.tabs button');
  if(!tabs.length)return;
  const evs=document.querySelectorAll('.ev');
  function pick(f){
    tabs.forEach(o=>o.classList.toggle('on',o.dataset.f===f));
    evs.forEach(e=>e.hidden=f!=='all'&&e.id!==f);
    document.querySelectorAll('video.gv').forEach(v=>v.pause());
  }
  tabs.forEach(t=>t.addEventListener('click',()=>{pick(t.dataset.f);history.replaceState(null,'',t.dataset.f==='all'?location.pathname:'#'+t.dataset.f);}));
  const h=location.hash.slice(1);
  if(h&&document.getElementById(h))pick(h);
})();

/* Upcoming gigs: hide dates that have passed, flag the next one.
   Sets run until 02:00, so a gig still counts as "today" until then. */
(function(){
  const rows=[...document.querySelectorAll('.gig[data-date]')];
  if(!rows.length)return;
  const today=new Date();today.setHours(today.getHours()-2);today.setHours(0,0,0,0);
  const day=r=>new Date(r.dataset.date+'T00:00');
  const up=rows.filter(r=>!(r.hidden=day(r)<today));
  rows.forEach(r=>r.classList.toggle('next',r===up[0]));
  if(!up.length){document.getElementById('gigs').hidden=true;return;}
  const tonight=+day(up[0])===+today;
  if(tonight)up[0].querySelector('.badge').textContent='Tonight';
  const pill=document.querySelector('.next-gig');
  if(!pill)return;
  pill.hidden=false;
  pill.querySelector('em').textContent=tonight?'Tonight':'Next gig';
  pill.querySelector('b').textContent=tonight?'':up[0].dataset.label;
  pill.querySelector('span').textContent=up[0].querySelector('h3').textContent;
})();

/* Booking form (spec 11.1) */
(function(){
  const form=document.getElementById('bookForm');
  if(!form)return;
  const $=id=>document.getElementById(id);
  const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  $('f-date').min=today;

  // "Check our wedding date" and the price buttons pick the event type for you.
  document.querySelectorAll('a[data-event]').forEach(a=>a.addEventListener('click',()=>{
    if(!$('f-type').value)$('f-type').value=a.dataset.event;
  }));

  const fields=form.querySelectorAll('.field');
  function clearErrors(){
    fields.forEach(f=>f.classList.remove('bad'));
    $('formError').classList.remove('on');
  }
  function showErrors(errs){
    let first=null;
    for(const [k,msg] of Object.entries(errs)){
      const p=form.querySelector(`.err[data-for="${k}"]`);
      if(!p)continue;
      p.textContent=msg;
      p.closest('.field').classList.add('bad');
      first??=p.closest('.field').querySelector('input,select,textarea');
    }
    if(first)first.focus();
  }
  // Quick checks on the phone; the server checks everything again.
  function check(d){
    const e={};
    if(d.name.trim().length<2)e.name='Please enter your name.';
    if(d.phone.replace(/\D/g,'').length<10)e.phone='Please enter a cell number.';
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim()))e.email='Please enter a valid email address.';
    if(!d.eventType)e.eventType='Please choose the type of event.';
    if(!d.eventDate||d.eventDate<today)e.eventDate='Please choose a date from today on.';
    if(d.venue.trim().length<2)e.venue='Please tell me the venue or town.';
    return e;
  }
  form.addEventListener('input',e=>{const f=e.target.closest('.field');if(f)f.classList.remove('bad');});

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    clearErrors();
    const d=Object.fromEntries(new FormData(form));
    const errs=check(d);
    if(Object.keys(errs).length){showErrors(errs);return;}
    if(d.soundHire==='unsure')d.message=`Extra sound hire: not sure yet.${d.message?'\n\n'+d.message:''}`;
    d.soundHire=d.soundHire==='yes';
    const btn=$('sendBtn');
    btn.disabled=true;btn.textContent='Sending…';
    try{
      const res=await fetch(API+'/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});
      const data=await res.json().catch(()=>({}));
      if(res.ok&&data.ok){
        form.hidden=true;
        $('doneLink').href=data.token?`/booking.html#t=${data.token}`:'/';
        $('bookDone').hidden=false;
        $('bookDone').focus();
        return;
      }
      if(data.fields){showErrors(data.fields);return;}
      $('formError').textContent=res.status===429?'You have sent a few requests already. Please try again in an hour, or call me on 079 412 3031.':'Something went wrong on my side. Please try again, or call me on 079 412 3031.';
      $('formError').classList.add('on');
    }catch{
      $('formError').textContent='No connection. Check your signal and try again.';
      $('formError').classList.add('on');
    }finally{
      btn.disabled=false;btn.textContent='Send booking request';
    }
  });
})();
