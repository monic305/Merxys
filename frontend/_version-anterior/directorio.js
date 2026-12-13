'use strict';
const $ = id => document.getElementById(id);
const samples = [
  {name:'Café de la Loma',category:'Café de origen',dept:'Quindío',city:'Salento',type:'Productos',offer:'Café tostado en grano y molido. Preparaciones de filtrado y bolsas de café para llevar a casa.',photo:'cafe'},
  {name:'Taller de Uñas Lila',category:'Belleza',dept:'Boyacá',city:'Sogamoso',type:'Servicios',offer:'Manicure, pedicure y diseño de uñas por cita.',photo:'unas'},
  {name:'Barro de mi Tierra',category:'Artesanías',dept:'Boyacá',city:'Ráquira',type:'Productos',offer:'Vajillas, materas y jarrones de cerámica hechos a mano.',photo:'barro'},
  {name:'Floristería La Esquina',category:'Flores',dept:'Cundinamarca',city:'Chía',type:'Productos',offer:'Ramos de temporada, flores sueltas y arreglos para celebraciones.',photo:'flores'}
];
const departments = 'Amazonas|Antioquia|Arauca|Atlántico|Bogotá D. C.|Bolívar|Boyacá|Caldas|Caquetá|Casanare|Cauca|Cesar|Chocó|Córdoba|Cundinamarca|Guainía|Guaviare|Huila|La Guajira|Magdalena|Meta|Nariño|Norte de Santander|Putumayo|Quindío|Risaralda|San Andrés, Providencia y Santa Catalina|Santander|Sucre|Tolima|Valle del Cauca|Vaupés|Vichada'.split('|');
const key = 'merxys.negocio.v1';
const fields = ['name','type','category','dept','city','offer','email'];
const normalize = text => text.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function readProfile(){
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return data && fields.every(field => typeof data[field] === 'string' && data[field].trim()) ? data : null;
  } catch { return null; }
}
let own = readProfile();
let type = 'Todos';
let criteria = {query:'', dept:'', city:''};
const listings = () => own ? [own,...samples] : samples;
function element(tag, value, className){
  const node = document.createElement(tag);
  if(value) node.textContent = value;
  if(className) node.className = className;
  return node;
}
function photo(record, className){
  if(!record.photo || !samples.includes(record)) return element('div',record.name.slice(0,1),'placeholder');
  const img = element('img','',className);
  img.src = 'img/'+record.photo+'.webp';
  img.alt = '';
  return img;
}
function options(select, first, values){
  const previous = select.value;
  select.replaceChildren(new Option(first,''));
  for(const value of [...new Set(values)].sort((a,b)=>a.localeCompare(b,'es'))) select.add(new Option(value,value));
  if(values.includes(previous)) select.value = previous;
}
function updateCities(){
  const dept = $('dept').value;
  options($('city'),'Todos los municipios',listings().filter(row=>row.dept===dept).map(row=>row.city));
  $('city').disabled = !dept;
}
function updatePlaces(){
  options($('dept'),'Toda Colombia',listings().map(row=>row.dept));
  updateCities();
  $('join').textContent = own ? 'Mi negocio' : 'Registrar mi negocio';
}
function reset(){
  $('search').reset();
  updateCities();
  type = 'Todos';
  criteria = {query:'',dept:'',city:''};
  render();
}
function render(){
  const results = listings().filter(row=>{
    const terms = normalize(criteria.query).split(/\s+/);
    const searchable = normalize([row.name,row.category,row.offer,row.city,row.dept].join(' '));
    return (type==='Todos'||row.type===type) && (!criteria.dept||row.dept===criteria.dept) && (!criteria.city||row.city===criteria.city) && terms.every(word=>searchable.includes(word));
  });
  $('count').textContent = results.length+' '+(results.length===1?'negocio':'negocios');
  $('cards').replaceChildren();
  for(const row of results){
    const card = element('article','','card');
    const body = element('div','','cardbody');
    const meta = element('div','','meta');
    meta.append(element('span',row.category,'category'),element('small',row===own?'Mi negocio':'Muestra'));
    const open = element('button','Ver perfil','details');
    open.setAttribute('aria-label','Ver perfil de '+row.name);
    open.onclick = ()=>showProfile(row);
    body.append(meta,element('h3',row.name),element('p',row.city+' · '+row.dept),open);
    card.append(photo(row),body);
    $('cards').append(card);
  }
  if(!results.length){
    const empty=element('div','','empty');
    const clear=element('button','Ver todos los negocios','secondary');
    clear.onclick=reset;
    empty.append(element('p','No encontramos negocios con esa búsqueda.'),clear);
    $('cards').append(empty);
  }
  for(const button of $('filters').children) button.setAttribute('aria-pressed',String(button.textContent===type));
}
function showDialog(...nodes){
  $('content').replaceChildren(...nodes);
  if(!$('modal').open) $('modal').showModal();
  $('modal').scrollTop=0;
  $('close').focus();
}
function showProfile(row){
  const title=element('h2',row.name);
  title.id='modalTitle';
  const contact=element('div');
  if(row===own){
    const link=element('a','Escribir al negocio','primary contact');
    link.href='mailto:'+encodeURIComponent(row.email).replace('%40','@');
    const edit=element('button','Editar mi perfil','secondary');
    edit.onclick=editProfile;
    contact.append(element('p',row.email,'info'),link,document.createTextNode(' '),edit);
  } else contact.append(element('p','Este perfil de muestra no recibe mensajes.'));
  showDialog(element('span',row.category,'kicker'),title,element('small',row.city+' · '+row.dept),photo(row,'profilephoto'),element('h3','Productos y servicios'),element('p',row.offer,'info'),element('h3','Contacto'),contact);
}
function editProfile(){
  const fragment=$('editor').content.cloneNode(true);
  const form=fragment.querySelector('form');
  fragment.querySelector('h2').textContent=own?'Editar mi negocio':'Registrar mi negocio';
  if(own) for(const field of fields) form.elements[field].value=own[field];
  form.onsubmit=event=>{
    event.preventDefault();
    const record=Object.fromEntries(fields.map(field=>[field,form.elements[field].value.trim()]));
    if(fields.some(field=>!record[field])){form.querySelector('.error').textContent='Completa todos los campos.';return;}
    record.dept=departments.find(item=>normalize(item)===normalize(record.dept))||record.dept;
    try{localStorage.setItem(key,JSON.stringify(record));}
    catch{form.querySelector('.error').textContent='El navegador no permitió guardar la ficha.';return;}
    own=record;
    updatePlaces();
    reset();
    showProfile(own);
  };
  showDialog(fragment);
}
for(const value of ['Todos','Productos','Servicios']){
  const button=element('button',value);
  button.onclick=()=>{type=value;render();};
  $('filters').append(button);
}
for(const value of departments) $('departamentos').append(new Option(value,value));
$('search').onsubmit=event=>{
  event.preventDefault();
  criteria={query:$('query').value,dept:$('dept').value,city:$('city').value};
  render();
  $('directorio').scrollIntoView({block:'start'});
};
$('dept').onchange=updateCities;
$('join').onclick=()=>own?showProfile(own):editProfile();
$('close').onclick=()=>$('modal').close();
$('modal').addEventListener('click',event=>{
  const bounds=$('modal').getBoundingClientRect();
  if(event.target===$('modal')&&(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)) $('modal').close();
});
updatePlaces();
render();
const onScroll=()=>$('masthead').classList.toggle('scrolled',window.scrollY>40);
window.addEventListener('scroll',onScroll,{passive:true});
onScroll();
$('footerJoin').onclick=()=>$('join').click();
for(const link of document.querySelectorAll('[data-q],[data-dept]')){
  link.onclick=event=>{
    event.preventDefault();
    $('search').reset();
    type='Todos';
    $('query').value=link.dataset.q||'';
    $('dept').value=link.dataset.dept||'';
    updateCities();
    $('search').requestSubmit();
  };
}
