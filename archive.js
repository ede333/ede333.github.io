'use strict';
const byId=id=>document.getElementById(id);
const password=byId('password'), feedback=byId('feedback'), content=byId('content');
const toggle=byId('hamb');
let archive=null, attempt=0;

function menu(expanded){
  byId('top').classList.toggle('expanded',expanded);
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.querySelector('path').setAttribute('d',expanded?'M3 3l18 18M3 21 21 3':'M1 8h22M1 16h22');
}
toggle.onclick=()=>menu(toggle.getAttribute('aria-expanded')!=='true');
byId('nav').onclick=()=>menu(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});

function render(){
  if(!archive)return;
  const isPosters=location.hash==='#posters' && archive.posters;
  const number=Number(location.hash.slice(1));
  const isWork=Number.isInteger(number)&&number>0&&number<=archive.pages.length;
  byId('inside').querySelector('.bar a').hidden=!(isWork||isPosters);
  content.innerHTML=isPosters ? archive.posters : isWork ? archive.pages[number-1] :
    '<h1>Archived Work<sup>('+String(archive.pages.length).padStart(2,'0')+')</sup></h1><div class="rows">'+archive.listing+'</div>';
  const title=content.querySelector('h1');
  title.tabIndex=-1;
  title.focus({preventScroll:true});
  window.scrollTo(0,0);
}
content.addEventListener('error',e=>{
  if(e.target.matches('img,video'))e.target.remove();
},true);
window.addEventListener('hashchange',render);

function lock(){
  attempt++;
  archive=null;
  content.replaceChildren();
  byId('inside').hidden=true;
  byId('gate').hidden=false;
  byId('unlock').disabled=false;
  password.value='';
  feedback.textContent='';
  password.removeAttribute('aria-invalid');
  menu(false);
}
byId('lock').onclick=()=>{
  lock();
  location.replace('#list');
  window.scrollTo(0,0);
  password.focus({preventScroll:true});
};
window.addEventListener('pagehide',lock);
window.addEventListener('pageshow',e=>{if(e.persisted)lock()});

async function decrypt(secret){
  const packed=Uint8Array.from(atob(sealedArchive),c=>c.charCodeAt(0));
  const enc=new TextEncoder();
  const base=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({
    name:'PBKDF2',salt:packed.slice(0,16),iterations:600000,hash:'SHA-256'
  },base,{name:'AES-GCM',length:256},false,['decrypt']);
  const data=await crypto.subtle.decrypt({
    name:'AES-GCM',iv:packed.slice(16,28),additionalData:enc.encode('EDE-archive-v1')
  },key,packed.slice(28));
  return JSON.parse(new TextDecoder().decode(data));
}
byId('access').onsubmit=async event=>{
  event.preventDefault();
  if(!window.crypto?.subtle||typeof sealedArchive!=='string'){
    feedback.textContent='Open the complete site over HTTPS to access this archive.';
    return;
  }
  const id=++attempt;
  byId('unlock').disabled=true;
  feedback.textContent='Unlocking…';
  password.removeAttribute('aria-invalid');
  try{
    const result=await decrypt(password.value);
    if(id!==attempt)return;
    archive=result;
    byId('gate').hidden=true;
    byId('inside').hidden=false;
    feedback.textContent='';
    render();
  }catch{
    if(id!==attempt)return;
    lock();
    password.setAttribute('aria-invalid','true');
    feedback.textContent='Incorrect password. Please try again.';
    password.focus();
  }finally{
    if(id===attempt){
      password.value='';
      byId('unlock').disabled=false;
    }
  }
};
