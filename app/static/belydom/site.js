'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const form=$('#dates'), ci=form.elements.check_in, co=form.elements.check_out, guests=form.elements.guests;
const cards=all('.card'), detail=!!$('.detail'), statusLine=$('#status'), free=$('#free');
const endpoint='/api/public/belyy-dom', widget=$('#widget'), frame=$('#booking');
const day=n=>new Date(n).toISOString().slice(0,10);
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
const plus=(date,n)=>day(Date.parse(date)+86400000*n);
const params=()=>new URLSearchParams(new FormData(form));
const initial=new URLSearchParams(location.search);
ci.min=today;
ci.value=initial.get('check_in')||'';
if(!ci.value||ci.value<today)ci.value=plus(today,1);
co.value=initial.get('check_out')||'';
if(initial.has('guests'))guests.value=initial.get('guests');
if(!guests.value)guests.value='2';
function bounds(){
 if(!ci.value||!Number.isFinite(Date.parse(ci.value)))return;
 co.min=plus(ci.value,1); co.max=plus(ci.value,60);
 if(!co.value||co.value<co.min||co.value>co.max)co.value=plus(ci.value,2);
}
bounds();ci.addEventListener('change',bounds);
let revision=0, filter=0, quoted='', gallery=[], slide=0;
function apply(){
 const matches=[()=>true,c=>/видом на море/i.test(c.textContent),c=>/кухней/i.test(c.textContent),c=>/балконом/i.test(c.textContent),c=>c.querySelector('h3')?.textContent.includes('Белый дом')];
 cards.forEach(c=>c.hidden=!detail&&(!matches[filter](c)||Number(c.dataset.cap)<+guests.value||(free.checked&&c.dataset.ok!=='yes')));
 if(!detail)$('#empty').hidden=cards.some(c=>!c.hidden);
}
all('.filters button').forEach((b,i)=>b.onclick=()=>{
 filter=i;all('.filters button').forEach(x=>x.classList.toggle('on',x===b));apply();
});
if(free)free.onchange=apply;
function reset(){
 revision++;quoted='';statusLine.textContent='';
 if(free){free.disabled=true;free.checked=false}
 cards.forEach(c=>{c.querySelectorAll('a').forEach(a=>a.href=a.pathname+(detail?'#rooms':''));c.querySelector('.price').textContent='Цена по датам';c.querySelector('.choose').disabled=false;delete c.dataset.ok});
 apply();
}
form.oninput=reset;
async function api(url){
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('offline');
 return r.json();
}
async function search(openCard=null,scroll=false){
 if(!form.reportValidity())return;
 reset();const seq=revision, query=params().toString();
 statusLine.textContent='Проверяем свободные номера…';
 try{
 const data=await api(endpoint+'/availability?'+query);
 if(seq!==revision||query!==params().toString())return;
 quoted=query;
 for(const c of cards){
 const o=data.options.find(x=>x.room_type_id===c.dataset.id);
 c.dataset.ok=o?.available?'yes':'no';
 c.querySelector('.price').textContent=o?.available?Number(o.total).toLocaleString('ru-RU')+' ₽ за весь срок · '+o.nights+' ноч.':o?.reason||'Недоступно';
 c.querySelector('.choose').disabled=!o?.available;
 c.querySelectorAll('a').forEach(a=>a.href=a.pathname+'?'+query+(detail?'#rooms':''));
 }
 if(free){free.disabled=false;free.checked=true}
 apply();
 statusLine.textContent=detail?cards[0].querySelector('.price').textContent:'Свободно вариантов: '+cards.filter(c=>c.dataset.ok==='yes').length+' · Стоимость за весь срок';
 if(openCard?.dataset.ok==='yes')openWidget(openCard);
 else if(scroll&&!detail)$('#rooms').scrollIntoView();
 else if(openCard)statusLine.textContent=openCard.querySelector('.price').textContent;
 }catch{
 if(seq!==revision)return;
 statusLine.textContent='Не удалось проверить даты. Попробуйте ещё раз или откройте контакты на Яндекс Картах.';
 }
}
form.onsubmit=e=>{e.preventDefault();search(null,true)};
$('#quick').onclick=e=>{
 e.preventDefault();
 if(form.reportValidity())openWidget(detail?cards[0]:null);
};
function openWidget(c){
 const url=new URL(frame.dataset.src,location.href);
 for(const [k,v] of params())url.searchParams.set(k,v);
 if(c)url.searchParams.set('room',c.dataset.id);
 frame.src=url.href;url.searchParams.delete('embed');$('#direct').href=url.href;
 widget.showModal();
}
cards.forEach(c=>c.querySelector('.choose').onclick=()=>{
 if(!form.reportValidity())return;
 if(quoted===params().toString())openWidget(c);else search(c);
});
all('dialog').forEach(d=>{d.querySelector('.close').onclick=()=>d.close()});
widget.onclose=()=>{frame.removeAttribute('src');search()};
function show(n){
 slide=(n+gallery.length)%gallery.length;
 $('#gallery img').src=gallery[slide];$('#counter').textContent=(slide+1)+' / '+gallery.length;
}
$('#prev').onclick=()=>show(slide-1);$('#next').onclick=()=>show(slide+1);
$('#gallery').onkeydown=e=>{if(e.key==='ArrowRight')show(slide+1);if(e.key==='ArrowLeft')show(slide-1)};
function tile(box,photos,name){
 if(!photos.length)return;
 const b=document.createElement('button'),img=new Image();
 img.loading='lazy';img.src=photos[0];img.alt=name;b.append(img);
 if(box.classList.contains('photo')){
 const count=document.createElement('span');count.textContent=photos.length+' фото';b.append(count);
 }
 b.onclick=()=>{gallery=photos;show(0);$('#gallery').showModal()};box.append(b);
}
api(endpoint).then(d=>{
 $('#hours').textContent='Заезд с '+d.check_in_time+', выезд до '+d.check_out_time+'. Ранний заезд по согласованию.';
 if(d.phone&&d.phone.replace(/\D/g,'').length>=10){
 const a=document.createElement('a');a.href='tel:'+d.phone.replace(/[^+\d]/g,'');a.textContent=d.phone;$('#phone').append(a);
 }
 for(const r of d.room_types){
 const c=cards.find(x=>x.dataset.id===r.id);
 if(c){
 c.dataset.cap=r.capacity;
 c.querySelector('small').textContent=c.querySelector('small').textContent.split('·')[0]+'· До '+r.capacity+' гостей';
 c.querySelector('h3 a,h1').textContent=r.name;
 if(r.description&&!r.description.startsWith('Яндекс:'))c.querySelector('.desc').textContent=r.description;
 tile(c.querySelector('.photo'),r.photos,r.name);
 }
 tile($('#photos'),r.photos,r.name);
 }
 apply();
}).catch(()=>{if(!quoted)statusLine.textContent='Каталог сохранён локально. Для проверки дат нужен доступ к «Флигелю».'});
apply();
if(initial.has('check_in')&&initial.has('check_out'))search();

