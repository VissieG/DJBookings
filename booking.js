/* The client's private booking page (spec 11.1 step 5). The token is after # so it never reaches a server log.
   Everything goes in with textContent, never as HTML. Uses API from site.js. */
(function(){
  const $=id=>document.getElementById(id);
  const token=(location.hash.match(/[#&]t=([A-Za-z0-9_-]{40,50})/)||[])[1];
  const STATUS={new:'Waiting for Vissie G',replied:'Vissie G replied',confirmed:'Confirmed',declined:'Not available',closed:'Closed'};
  const LEAD={
    new:'I got your request and will reply with a quote soon. You’ll get an email when I do.',
    replied:'I replied below. Send me a message if you have questions or want to go ahead.',
    confirmed:'Your booking is confirmed. See you on the dancefloor!',
    declined:'Sorry, I can’t do this one. See the message below.',
    closed:'This booking is closed. Send a new request any time.'
  };
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const longDate=iso=>new Intl.DateTimeFormat('en-ZA',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));
  const stamp=iso=>new Intl.DateTimeFormat('en-ZA',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Johannesburg'}).format(new Date(iso));

  function missing(){
    $('bkTitle').textContent='Booking not found';
    $('bkLead').textContent='';
    $('bkMissing').hidden=false;$('bkBody').hidden=true;
  }

  function draw(data){
    const b=data.booking;
    $('bkTitle').textContent=`${b.eventType}, ${longDate(b.eventDate)}`;
    $('bkLead').textContent=LEAD[b.status]||'';
    $('bkStatus').textContent=STATUS[b.status]||b.status;
    $('bkStatus').className='bk-status '+b.status;
    const facts=[['Name',b.name],['Date',longDate(b.eventDate)],['Time',[b.startTime,b.endTime].filter(Boolean).join(' – ')],['Venue',b.venue],['Guests',b.guests??''],['Extra sound hire',b.soundHire?'Yes':'No'],['Email',b.email],['Cell',b.phone]]
      .filter(([,v])=>v!==''&&v!=null);
    $('bkFacts').replaceChildren(...facts.flatMap(([k,v])=>[el('dt','',k),el('dd','',String(v))]));
    $('bkThread').replaceChildren(...data.messages.map(m=>{
      const li=el('li',m.sender);
      li.append(el('span','who',`${m.sender==='dj'?'Vissie G':'You'} · ${stamp(m.createdAt)}`),el('p','',m.body));
      return li;
    }));
    if(!data.messages.length)$('bkThread').append(el('li','none','No messages yet. My reply will show here.'));
    $('bkMissing').hidden=true;$('bkBody').hidden=false;
  }

  async function load(){
    if(!token){missing();return;}
    try{
      const res=await fetch(`${API}/api/bookings/thread?t=${encodeURIComponent(token)}`,{cache:'no-store'});
      if(res.status===404){missing();return;}
      const data=await res.json();
      if(!data.ok)throw new Error(data.error);
      draw(data);
    }catch{
      $('bkTitle').textContent='No connection';
      $('bkLead').textContent='Check your signal and refresh the page.';
    }
  }

  $('bkForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const body=$('bkMsg').value.trim();
    $('bkError').classList.remove('on');
    if(!body){$('bkError').textContent='Write a message first.';$('bkError').classList.add('on');return;}
    const btn=$('bkSend');btn.disabled=true;btn.textContent='Sending…';
    try{
      const res=await fetch(`${API}/api/bookings/thread`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({t:token,body})});
      const data=await res.json().catch(()=>({}));
      if(!res.ok||!data.ok)throw new Error(res.status===429?'many':'fail');
      $('bkMsg').value='';
      draw(data);
    }catch(err){
      $('bkError').textContent=err.message==='many'?'That’s a lot of messages for one day. Try again tomorrow, or call 079 412 3031.':'Not sent. Check your signal and try again.';
      $('bkError').classList.add('on');
    }finally{btn.disabled=false;btn.textContent='Send message';}
  });

  addEventListener('hashchange',load);
  load();
})();
