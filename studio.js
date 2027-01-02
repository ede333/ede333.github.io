'use strict';
(()=>{
const release = new URL(document.currentScript.src).search;
const gate = document.getElementById('access');
const password = document.getElementById('password');
const feedback = document.getElementById('feedback');
const unlock = document.getElementById('unlock');
let leaving = false;

// Only mount the editor form after successful authenticated decryption.
// Payload layout: 16-byte salt, 12-byte IV, ciphertext with GCM tag.
async function openForm(secret){
  const packed=Uint8Array.from(atob(gate.dataset.form),c=>c.charCodeAt(0));
  const enc=new TextEncoder();
  const base=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({
    name:'PBKDF2',salt:packed.slice(0,16),iterations:600000,hash:'SHA-256'
  },base,{name:'AES-GCM',length:256},false,['decrypt']);
  const data=await crypto.subtle.decrypt({
    name:'AES-GCM',iv:packed.slice(16,28),additionalData:enc.encode('EDE-studio-v1')
  },key,packed.slice(28));
  return new TextDecoder().decode(data);
}
window.addEventListener('pagehide',()=>{
  leaving=true;
  password.value='';
  document.body.replaceChildren();
});
window.addEventListener('pageshow',event=>{
  if(event.persisted)location.reload();
});
gate.onsubmit=async event=>{
  event.preventDefault();
  if(unlock.disabled || leaving)return;
  if(!window.crypto?.subtle){
    feedback.textContent='Open Studio over HTTPS to unlock it.';
    return;
  }
  unlock.disabled=true;
  feedback.textContent='Unlocking…';
  password.removeAttribute('aria-invalid');
  const opening=openForm(password.value);
  password.value='';
  let html;
  try{
    html=await opening;
  }catch{
    unlock.disabled=false;
    feedback.textContent='Incorrect password. Please try again.';
    password.setAttribute('aria-invalid','true');
    password.focus();
    return;
  }
  if(leaving)return;
  password.value='';
  document.body.innerHTML=html;
  startStudio();
  document.getElementById('title').focus({preventScroll:true});
};

function startStudio(){
// Only the site bundle is copied. Browser storage and wallet sessions are never read.
const coreFiles = [
  "index.html",
  ...Object.values(photoInfo).map(info=>info[2]).filter(Boolean),
  "site.css",
  "site.js",
  "catalog.js",
  "marca.svg",
  "archive.css",
  "archive.js",
  "archive-data.js",
  "arquivo.html",
  "arquivo.htlm/index.html",
  "404.html",
  "studio.html",
  "studio.js",
  "jszip.min.js",
  "jszip-license.txt",
  "carteirameu.html",
  "carteirap.html",
  "LICENSE",
  "fonts/ibmplexmono-OFL.txt",
  "fonts/instrumentserif-OFL.txt",
  "fonts/inter-OFL.txt",
  "fonts/inter.woff2",
  "fonts/mono.woff2",
  "fonts/serif.woff2",
  "media/01.webp",
  "media/02.webp",
  "media/03.webp",
  "media/04.webp",
  "media/05.webp",
  "media/06.webp",
  "media/07.webp",
  "media/08.webp",
  "media/09.webp",
  "media/10.webp",
  "media/11.webp",
  "media/12.webp",
  "media/13.webp",
  "media/14.webp",
  "media/15.webp",
  "media/16.webp",
  "media/17.webp",
  "media/18.webp"
];
const hosted=/^https?:$/.test(location.protocol);
let opened=null;
const changeset=new Set();
const el=id=>document.getElementById(id);
const form=el('editor');
const fields=['title','category','year','video','credits','description'];
let list=[], current='', photos=[], cover='', images=new Map(), changes=false, pending=false, temp=new Map();
const notify=(text,error=false)=>{
  el('message').textContent=text;
  el('message').classList.toggle('error',error);
};
const pathOK=p=>typeof p==='string' && /^assets\/img\/[\p{L}\p{M}0-9 ._()\/-]+\.(?:png|webp|gif|avif|jpe?g|heic)$/iu.test(p)&&!p.includes('..');
function references(items){
  return new Set([portrait,...albums.map(a=>a.cover),...posterRows.flat().map(item=>item.path),...items.flatMap(p=>[p.cover,...p.photos])]);
}
function readProjects(text){
  const prefix='const projects = ';
  if(!text.startsWith(prefix))throw Error('Use a site ZIP exported from EDE Studio.');
  const items=JSON.parse(text.slice(prefix.length).trim().replace(/;$/,''));
  if(!Array.isArray(items)||!items.length||new Set(items.map(p=>p.id)).size!==items.length||
    items.some(p=>!(/^(0[1-9]|1[0-8]|p-[a-z0-9-]+)$/).test(p.id)||!Array.isArray(p.photos)||
      !Number.isInteger(p.year)||!['Performance','Video','Installation'].includes(p.category)||
      !['title','description','credits','video','id'].every(k=>typeof p[k]==='string'))||
    ![...references(items)].every(pathOK))throw Error('The project list or image paths are invalid.');
  return items;
}
function rebuild(){
  el('choose').replaceChildren(new Option('New project  /  '+list.length+' saved',''));
  list.forEach(p=>el('choose').add(new Option(p.title+' — '+p.category+' · '+p.year,p.id)));
  el('choose').value=current;
}
function update(){
  el('frame').textContent=el('title').value||'Untitled';
  el('line').textContent=el('category').value+' / '+el('year').value;
}
// Previews are for the editor only. Keep the original data for exports.
const previewFor=path=>photoInfo[path]?.[2];
const urls=[];
let revision=0;
async function draw(){
  const rev=++revision;
  urls.splice(0).forEach(u=>URL.revokeObjectURL(u));
  el('photo').hidden=true;
  el('photo').removeAttribute('src');
  el('attachments').replaceChildren();
  el('pick').textContent=photos.length?'Replace photos':'Choose photos';
  const paths=[...new Set([cover,...photos].filter(Boolean))];
  if(hosted){
    for(const path of paths){
      if(!previewFor(path)&&!images.has(path)&&!temp.has(path)){
        try {
          const blob=await fetchAsset(path,true);
          if(rev!==revision)return;
          if(blob&&!images.has(path))images.set(path,blob);
        } catch { /* Missing previews do not prevent editing. */ }
      }
    }
  }
  const available=paths.filter(p=>previewFor(p)||temp.has(p)||images.has(p));
  el('count').textContent=paths.length?available.length+' / '+paths.length+' images loaded':'No photos';
  el('hint').textContent=available.length<paths.length?'Original paths are preserved. Import the original img folder to include missing photos.':'Choose photos together. Click a thumbnail to set the cover.';
  const thumb=async path=>{
    if(previewFor(path))return previewFor(path);
    const file=temp.get(path)||images.get(path);
    if(!file)return null;
    const blob=file instanceof Blob?file:new Blob([await file.async('uint8array')]);
    if(rev!==revision)return null;
    const url=URL.createObjectURL(blob);
    urls.push(url);
    return url;
  };
  if(!available.includes(cover)&&/^\d\d$/.test(current)){
    el('photo').src='media/'+current+'.webp';
    el('photo').hidden=false;
    el('count').textContent='Placeholder';
  }
  for(const path of available){
    const url=await thumb(path);
    if(!url||rev!==revision)return;
    const button=document.createElement('button'),img=new Image();
    button.type='button';
    button.title='Set cover · '+path;
    button.setAttribute('aria-pressed',path===cover);
    img.alt=path.split('/').pop();
    img.src=url;
    button.append(img);
    button.onclick=()=>{cover=path;pending=true;draw()};
    el('attachments').append(button);
    if(path===cover){
      el('photo').src=url;
      el('photo').hidden=false;
    }
  }
}
function select(id){
  const p=list.find(item=>item.id===id);
  current=id;pending=false;temp.clear();
  form.reset();
  fields.forEach(k=>el(k).value=p?p[k]:k==='year'?new Date().getFullYear():k==='category'?'Performance':'');
  photos=p?[...p.photos]:[];
  cover=p?.cover||'';
  el('choose').value=id;
  el('heading').textContent=p?'Edit project':'New project';
  update();draw();
}
function move(id){
  if(pending&&!confirm('Discard unsaved form changes?')){el('choose').value=current;return}
  select(id);notify(changes?'Export your changes before closing.':list.length+' public projects.');
}
el('choose').onchange=e=>move(e.target.value);
el('add').onclick=()=>move('');
form.oninput=()=>{pending=true;update()};
el('pick').onclick=()=>el('files').click();
el('files').onchange=e=>{
  const files=[...e.target.files];e.target.value='';
  if(!files.length)return;
  if(files.some(f=>!(/\.(png|webp|jpe?g|avif|gif)$/i).test(f.name)))return notify('Choose JPG, PNG, GIF, AVIF or WebP files.',true);
  const dir='assets/img/work-'+crypto.getRandomValues(new Uint32Array(2)).join('-')+'/';
  temp.clear();
  photos=files.map((f,i)=>{
    const path=dir+(i+1)+'.'+f.name.split('.').pop().toLowerCase();
    temp.set(path,f);return path;
  });
  cover=photos[0];pending=true;draw();
};
function videoID(value){
  if(!value||/^[a-zA-Z0-9_-]{11}$/.test(value))return value;
  try{
    const url=new URL(value.includes('://')?value:'https://'+value);
    const host=url.hostname.replace(/^(www|m|music)\./,'');
    const parts=url.pathname.split('/').filter(Boolean);
    let id=host==='youtu.be'?parts[0]:host==='youtube.com'?(['shorts','embed','live'].includes(parts[0])?parts[1]:url.searchParams.get('v')):'';
    if(id&&/^[a-zA-Z0-9_-]{11}$/.test(id))return id;
  }catch{}
  return null;
}
function save(){
  if(!form.reportValidity())return false;
  const item=Object.fromEntries(fields.map(k=>[k,el(k).value.trim()]));
  item.year=Number(item.year);
  item.video=videoID(item.video);
  if(!item.title||item.video===null||!cover){
    notify(!item.title?'Enter a project title.':!cover?'Choose at least one photo.':'Check the YouTube link or leave it blank.',true);
    return false;
  }
  item.id=current||'p-'+crypto.getRandomValues(new Uint32Array(2)).join('-');
  item.photos=[...photos];item.cover=cover;
  if(current)list[list.findIndex(p=>p.id===current)]=item;
  else list.unshift(item);
  for(const [path,file] of temp){images.set(path,file);changeset.add(path)}
  changes=true;
  rebuild();select(item.id);
  notify('Saved in this tab. Export the ZIP to keep all '+list.length+' projects.');
  return true;
}
form.onsubmit=e=>{e.preventDefault();save()};
el('assets').onclick=()=>el('folder').click();
el('folder').onchange=e=>{
  const allowed=references(list);
  let n=0;
  for(const file of e.target.files){
    const parts=file.webkitRelativePath.split('/');
    const path=parts[0]==='img'?'assets/'+file.webkitRelativePath:file.webkitRelativePath;
    if(allowed.has(path)){images.set(path,file);changeset.add(path);n++}
  }
  e.target.value='';
  if(n){changes=true;draw()}
  notify(n?n+' linked public images added. Export to keep them.':'No matches. Choose the original img or assets folder.',!n);
};
el('open').onclick=()=>el('zip').click();
el('zip').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file||((changes||pending)&&!confirm('Replace this session with the selected ZIP?')))return;
  try{
    const zip=await JSZip.loadAsync(file);
    const nested=Object.keys(zip.files).find(n=>/^[^/]+\/projects\.js$/.test(n));
    const prefix=zip.file('projects.js')?'':nested?.slice(0,-11)||'';
    const entry=zip.file(prefix+'projects.js');
    if(!entry)throw Error('Choose a ZIP exported from EDE Studio.');
    const items=readProjects(await entry.async('text'));
    const loaded=new Map();
    for(const path of references(items)){
      const img=zip.file(prefix+path);
      if(img)loaded.set(path,img);
    }
    opened={zip,prefix};
    form.inert=false;
    el('export').disabled=el('update').disabled=false;
    changeset.clear();
    for(const path of references(items))if(loaded.has(path))changeset.add(path);
    list=items;images=loaded;changes=false;
    rebuild();select('');notify('Opened '+list.length+' projects and '+images.size+' images.');
  }catch(err){notify('Could not open this site. '+err.message,true)}
};
// Fetch the same version as the page when exporting static files through a CDN.
async function fetchAsset(path,optional=false){
  if(!optional && /\.(?:js|css)$/.test(path))path+=release;
  const res=await fetch(path,{cache:'no-store',mode:'same-origin',redirect:'error'});
  if(optional&&res.status===404)return null;
  if(!res.ok)throw Error('Could not read '+path+' ('+res.status+').');
  if(optional&&res.headers.get('Content-Type')?.includes('text/html'))return null;
  return res.blob();
}
async function addCore(zip){
  for(const name of coreFiles){
    const fromZip=opened?.zip.file(opened.prefix+name);
    if(hosted)zip.file(name,await fetchAsset(name));
    else if(fromZip)zip.file(name,await fromZip.async('uint8array'));
    else throw Error('Open the complete repository ZIP first, or use Export changes.');
  }
  zip.file('.nojekyll','');
  zip.file('.gitattributes','/carteirameu.html -text\n/carteirap.html -text\n');
  zip.file('CNAME','ed3.pt');
}
async function exportSite(full){
  if(pending&&!save())return;
  document.body.inert=true;
  const zip=new JSZip();
  try{
    notify('Preparing your files…');
    if(full)await addCore(zip);
    zip.file('projects.js','const projects = '+JSON.stringify(list,null,2).replaceAll('<','\\u003c')+';\n');
    const paths=references(list);
    let count=0;
    for(const path of paths){
      if(!full&&!changeset.has(path))continue;
      let file=images.get(path);
      if(!file&&hosted&&full)file=await fetchAsset(path,true);
      if(!file)continue;
      zip.file(path,file instanceof Blob?file:await file.async('uint8array'));
      count++;
    }
    const url=URL.createObjectURL(await zip.generateAsync({type:'blob'}));
    const a=document.createElement('a');
    a.href=url;a.download=full?'EDE-site.zip':'EDE-changes.zip';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    changes=false;
    notify('Exported '+list.length+' projects and '+count+' media files. Upload the extracted files to GitHub to publish.');
  }catch(err){notify('Export failed. '+err.message,true)}
  finally{document.body.inert=false}
}
el('export').onclick=()=>exportSite(true);
el('update').onclick=()=>exportSite(false);
el('lock').onclick=()=>{
  if((changes||pending)&&!confirm('Lock Studio and discard unexported changes? Cancel to export first.'))return;
  changes=pending=false;
  location.reload();
};
window.addEventListener('beforeunload',event=>{
  if(changes||pending){event.preventDefault();event.returnValue=true}
});
try{
  list=readProjects('const projects = '+JSON.stringify(projects));
  rebuild();select('');
  notify(list.length+' projects loaded. New work appears first.');
}catch(err){
  notify('Could not load projects.js. Open a site ZIP to continue.',true);
  form.inert=true;
  el('export').disabled=el('update').disabled=true;
}

}
})();
