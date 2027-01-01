const $ = s => document.querySelector(s);
const main = $('#main');
const modes = ['stage','gallery','index'];
const num = n => String(n).padStart(2,'0');
const src = i => 'media/'+num(i+1)+'.webp';
const backup = i => (/^\d{2}$/.test(projects[i].id)?Number(projects[i].id)-1:0);
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const categories=['Performance','Installation','Video'];
const works=projects.map(p=>[esc(p.title),Number(p.year),categories.indexOf(p.category),
  /^[a-zA-Z0-9_-]{11}$/.test(p.video)?p.video:'',esc(p.description),esc(p.credits)]);
const wrap = n => (n+works.length)%works.length;
const paths = {
  next:'M2 12h19m-8-8 8 8-8 8',prev:'M22 12H3m8-8-8 8 8 8',
  open:'M3 21 21 3M3 3h18v18', close:'M3 3l18 18M3 21 21 3',
  gallery:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  index:'M2 5h20M2 12h20M2 19h20',stage:'M2 5h20v14H2z',
  menu:'M1 8h22M1 16h22',down:'M4 8l8 8 8-8'
};
const icon = name => `<svg class="icon ${modes.includes(name)?'view-icon':name}" viewBox="0 0 24 24" fill="${name==='gallery'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='index'?2:1.55}" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const logo = '<svg class="logo" viewBox="0 0 115 36" fill="currentColor" aria-hidden="true"><path id="e" d="M0 0h36v8H11v6h23v8H11v6h25v8H0Z"/><path fill-rule="evenodd" d="M39 0h19Q79 0 79 18T58 36H39ZM50 8v20h7Q68 28 68 18T57 8Z"/><use href="#e" x="79"/></svg>';
let mode, page, selected=0, filter=-1;

const label = key => ({
  stage:'Stage',gallery:'Gallery',index:'Index',
  work:'Work',about:'About',discography:'Discography'
}[key]);
const type = i => ['Audiovisual performance','Installation','Video'][works[i][2]];
const caption = i => `<span class="caption mono"><i></i>${type(i)}<b>/</b>${works[i][1]}</span>`;
const external = (url,title)=>`<a class="out" target="_blank" rel="noopener noreferrer" href="${url}">${title} ${icon('open')}</a>`;
const url = (section='',m=mode)=>'#'+m+(section?'/'+section:'');
const project = i => url('project/'+projects[i].id);
const desc = i => `${works[i][0]} · ${type(i)} · ${works[i][1]}`;
// Use a placeholder only if the original photo is unavailable.
const missing = new Set();
function image(i, path=projects[i].cover, alt='', fallback=backup(i)){
  const preview=photoInfo[path]?.[2];
  const attrs=missing.has(path) ? `src="${src(fallback)}" data-placeholder` : `${preview?'srcset="'+preview+'" ':''}src="${esc(path)}" data-backup="${fallback}"`;
  return `<img draggable="false" style="--focus:${fallback===0?62:50}%" ${attrs} alt="${alt}">`;
}
document.addEventListener('error',event=>{
  const img=event.target;
  if(!img.matches?.('img[data-backup]'))return;
  if(img.hasAttribute('srcset')){img.removeAttribute('srcset');return}
  missing.add(img.getAttribute('src'));
  const i=Number(img.dataset.backup);
  delete img.dataset.backup;
  img.dataset.placeholder='';
  img.src=src(i);
},true);

// The gallery crops only the displayed frame. Open a photo to see the full composition.
function showPhoto(img){
  const viewer=document.createElement('dialog');
  viewer.className='photo-viewer';
  viewer.setAttribute('aria-label',img.alt);
  const full=new Image();
  full.src=img.currentSrc||img.src;
  full.alt=img.alt;
  const close=document.createElement('button');
  close.type='button';
  close.setAttribute('aria-label','Close photograph');
  close.innerHTML=icon('close');
  viewer.append(full,close);
  viewer.onclick=()=>viewer.close();
  viewer.onclose=()=>viewer.remove();
  document.body.append(viewer);
  viewer.showModal();
}
function projectPhotos(i,container){
  const {photos,cover,title}=projects[i];
  const paths=photos.length?photos:[cover];
  container.classList.add('loaded');
  paths.forEach((path,j)=>{
    const frame=document.createElement('button');
    frame.type='button';
    frame.className='photo-frame';
    const img=new Image();
    const [width,height,preview]=photoInfo[path]||[];
    if(width && height){img.width=width;img.height=height}
    img.alt=title+' — '+(j+1)+' / '+paths.length;
    frame.setAttribute('aria-label','View full photograph · '+img.alt);
    frame.onclick=()=>showPhoto(img);
    img.loading=j?'lazy':'eager';
    img.decoding='async';
    img.onerror=()=>{
      if(img.hasAttribute('srcset')){img.removeAttribute('srcset');return}
      frame.remove();
      if(!container.childElementCount && container.isConnected){
        container.innerHTML=image(i,cover,'Project cover');
        const coverImg=container.firstElementChild;
        const warn=()=>container.closest('.detail').querySelector('.prototype').hidden=false;
        if(coverImg.hasAttribute('data-placeholder'))warn();
        else coverImg.addEventListener('load',()=>{
          if(coverImg.hasAttribute('data-placeholder'))warn();
        });
      }
    };
    if(preview)img.srcset=preview;
    img.src=path;
    frame.append(img);
    container.append(frame);
  });
}
function header(){
  const tabs=['work','discography','about'];
  const here=tabs.includes(page)?page:'work';
  $('#top').innerHTML=`
    <a class="identity" href="${url()}" aria-label="EDE">${logo}
    </a>
    <nav id="nav">${tabs.map(k=>`<a ${here===k?'aria-current="page"':''} href="${url(k==='work'?'':k)}">${label(k)}</a>`).join('')}<a href="arquivo.html">Archived Work</a></nav>
    <button id="hamb" aria-label="Menu" aria-controls="nav" aria-expanded="false">${icon('menu')}</button>`;
  $('#hamb').onclick=()=>{
    const active=$('#top').classList.toggle('expanded');
    $('#hamb').setAttribute('aria-expanded',active);
    $('#hamb').innerHTML=icon(active?'close':'menu');
  };
}
function views(){
  return `<div class="views">${modes.filter(v=>v!==mode).map(v=>`<a href="${url('',v)}">${icon(v)}${label(v)}</a>`).join('')}</div>`;
}
function stage(){
  main.innerHTML=`<section class="stage">
    <div class="projection"></div>
    <div class="announcement" aria-live="polite"></div>
    <div class="deck">
      <div class="controls">
        <button id="prev" aria-label="Previous">${icon('prev')}</button>
        <span class="counter mono"></span>
        <button id="next" aria-label="Next">${icon('next')}</button>
      </div>
      <div class="film"></div>${views()}
    </div></section>`;
  $('#prev').onclick=()=>show(selected-1);
  $('#next').onclick=()=>show(selected+1);
  show(selected);
  let start;
  const screen=$('.stage');
  screen.addEventListener('touchstart',e=>{start=e.touches[0]},{passive:true});
  screen.addEventListener('touchend',e=>{
    if(!start || e.target.closest('.deck'))return;
    const dx=start.clientX-e.changedTouches[0].clientX;
    if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(start.clientY-e.changedTouches[0].clientY))show(selected+Math.sign(dx));
    start=null;
  });
}
function show(index){
  selected=wrap(index);
  const i=selected;
  const title=works[i][0];
  const projection=$('.projection');
  projection.classList.toggle('bright',[4,5,8,9,10,11,13,16,17].includes(backup(i)));
  projection.insertAdjacentHTML('beforeend',image(i));
  while(projection.children.length>2) projection.firstChild.remove();
  $('.announcement').innerHTML=`<a href="${project(i)}">${caption(i)}<h1 class="${projects[i].title.length>28?'extended':projects[i].title.length>10?'long':''}">${title}${icon('open')}</h1></a>`;
  $('.counter').innerHTML=num(i+1)+'<b>/</b><span>'+num(works.length)+'</span>';
  const n=Math.min(works.length,matchMedia('(max-width: 760px)').matches?6:9);
  const begin=Math.min(works.length-n,Math.max(0,i-Math.floor(n/2)));
  const focused=document.activeElement.closest('.film');
  $('.film').innerHTML=Array.from({length:n},(_,k)=>{
    const j=begin+k;
    return `<button data-slide="${j}" aria-label="${desc(j)}" title="${desc(j)}" aria-pressed="${i===j}">${image(j)}</button>`;
  }).join('');
  if(focused) $('.film [aria-pressed=true]').focus({preventScroll:true});
  document.querySelectorAll('[data-slide]').forEach(btn=>btn.onclick=()=>show(+btn.dataset.slide));
}
function filters(){
  return `<div class="filters">${['All','Performance','Installation','Video'].map((s,i)=>`<button aria-pressed="${i-1===filter}" data-filter="${i-1}" ${i&&!works.some(w=>w[2]===i-1)?'disabled':''}>${s}</button>`).join('')}</div>`;
}
function collection(){
  if(filter!==-1&&!works.some(w=>w[2]===filter))filter=-1;
  const items=works.map((o,i)=>i).filter(i=>filter===-1||works[i][2]===filter);
  if(!items.includes(selected))selected=items[0];
  const count=`<sup class="mono">(${num(items.length)})</sup>`;
  const line=`<div class="toolbar">${filters()}${views()}</div>`;
  if(mode==='gallery'){
    main.innerHTML=`<div class="heading"><h1>${label('work')}${count}</h1>${line}</div>
    <section class="grid">${items.map(i=>`<a class="piece" data-id="${i}" href="${project(i)}">
      <div class="picture">${image(i)}${icon('open')}</div>
      <div class="piece-name">${works[i][0]} <span class="mono">${works[i][1]}</span></div>
      <span class="category">${type(i)}</span>
    </a>`).join('')}</section>`;
  } else {
    main.innerHTML=`<div class="heading"><h1>${label('index')}${count}</h1>${line}</div>
      <section class="catalog">
        <div class="preview"></div>
        <div class="rows">${items.map(i=>`<a class="entry" data-id="${i}" href="${project(i)}">
          <span class="mono">${num(i+1)}</span><strong>${works[i][0]}</strong>
          <span class="kind mono">${works[i][2]===0?'Performance':type(i)}</span>
          <span class="mono">${works[i][1]}</span>${icon('open')}</a>`).join('')}</div>
      </section>`;
    preview(selected);
    document.querySelectorAll('.entry').forEach(el=>{
      el.onpointerenter=e=>{if(e.pointerType==='mouse')preview(+el.dataset.id)};
      el.onfocus=()=>preview(+el.dataset.id);
      el.onpointerdown=e=>{
        if(e.pointerType==='touch'&&selected!==+el.dataset.id){
          el.dataset.peek='true';
          preview(+el.dataset.id);
        } else delete el.dataset.peek;
      };
      el.onclick=e=>{
        if(el.dataset.peek&&e.detail){
          e.preventDefault();
          delete el.dataset.peek;
        }
      };
    });
  }
  document.querySelectorAll('[data-filter]').forEach(btn=>btn.onclick=()=>{
    filter=Number(btn.dataset.filter);
    collection();
    $('.filters [aria-pressed=true]').focus({preventScroll:true});
  });
}
function preview(i){
  selected=i;
  $('.entry.active')?.classList.remove('active');
  $('.entry[data-id="'+i+'"]').classList.add('active');
  $('.preview').innerHTML=`<a href="${project(i)}"><div class="proof">${image(i)}</div><div class="proofInfo mono"><span>FIG. ${num(i+1)} &nbsp; / &nbsp; ${works[i][0]}</span>${icon('open')}</div></a>`;
}
function detail(i){
  const [name,,kind,video,text,credits]=works[i];
  main.innerHTML=`<section class="detail">
    <div class="detailbar">
      <a href="${url()}">${icon('prev')}${label(mode)}</a>
      <a href="${project(wrap(i+1))}">Next${icon('next')}</a>
    </div>
    <article>
      <div class="still"></div>
      <div class="notes">${caption(i)}
        <h1>${name}</h1>
        ${text?`<p>${text}</p>`:''}
        ${credits?`<p class="credits">${credits}</p>`:''}
        ${video?external('https://www.youtube.com/watch?v='+video,'Watch on YouTube'):''}
      </div>
    </article>
    <p class="prototype mono" hidden>Temporary AI-generated visual</p>
  </section>`;
  projectPhotos(i,$('.still'));
}
function more(){
  main.innerHTML=`<div class="heading"><h1>${label(page)}</h1></div>`;
  if(page==='about') main.innerHTML+=`<section class="about">
    ${image(0,portrait,'EDE',16)}
    <div><p>EDE is an audiovisual artist working with sound, electronic performance and new media.</p>
    <p>In performances and installations, he explores the texture of sound and image through improvisation and minimal electronics.</p>
    ${external('https://linktr.ee/ed3.pt','All links')}</div></section>`;
  if(page==='discography') main.innerHTML+=`<section class="albums">${albums.map(({title,year,id,cover,backup})=>`
    <a target="_blank" rel="noopener noreferrer" href="https://artists.landr.com/${id}">
      <div class="cover">${image(0,cover,'',backup)}</div>
      <div class="piece-name">${title}${icon('open')}</div><span class="mono">${year}</span>
    </a>`).join('')}</section>`;
  main.innerHTML+=`<a class="return" href="${url()}">${icon('prev')}${label('work')}</a>`;
}
function render(keepScroll=false){
  $('dialog.photo-viewer')?.close();
  const [path]=location.hash.slice(1).split('?');
  const [v,s,id]=path.split('/');
  const view=({palco:'stage',galeria:'gallery',indice:'index'})[v]||v;
  const section=({obra:'project',sobre:'about',discos:'discography'})[s]||s;
  const index=projects.findIndex(item=>item.id===id);
  const old=page;
  const oldMode=mode;
  mode=modes.includes(view)?view:'gallery';
  page=['about','discography'].includes(section)?section:section==='project'&&index>=0?'project':'work';
  if(mode!==oldMode) filter=-1;
  if(page==='project'){
    selected=index;
    if(filter!==-1&&works[selected][2]!==filter)filter=-1;
  }
  document.title='EDE — '+(page==='project'?projects[selected].title:page==='work'?label(mode):label(page));
  document.body.className=(mode==='stage'?'mode-stage':mode)+' view-'+page;
  $('meta[name=theme-color]').content=getComputedStyle(document.body).backgroundColor;
  $('#top').classList.remove('expanded');
  header();
  if(page==='work') mode==='stage'?stage():collection();
  else if(page==='project') detail(selected);
  else more();
  if(!keepScroll){
    window.scrollTo(0,0);
    if(page==='work'&&mode!=='stage'&&(old==='project'||oldMode!==mode&&selected>0)){
      const item=$('[data-id="'+selected+'"]');
      if(item&&item.getBoundingClientRect().bottom>innerHeight)item.scrollIntoView({block:'center'});
      if(old==='project')item?.focus({preventScroll:true});
    }
  }
}
window.addEventListener('keydown',e=>{
  if($('dialog.photo-viewer[open]'))return;
  if(e.key==='Escape'){
    if($('.expanded'))$('#hamb').click();
    else if(page!=='work')location.hash=url();
    return;
  }
  if(page==='work'&&mode==='stage'&&!$('.expanded')&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
    if(e.key==='ArrowRight')show(selected+1);
    if(e.key==='ArrowLeft')show(selected-1);
  }
});
document.addEventListener('click',e=>{
  const link=e.target.closest('a');
  if(link&&link.getAttribute('href')===location.hash){
    if($('.expanded'))$('#hamb').click();
    window.scrollTo(0,0);
  }
});
window.addEventListener('hashchange',()=>render());
matchMedia('(max-width:760px)').addEventListener('change',()=>render(true));
history.scrollRestoration='manual';
render();
