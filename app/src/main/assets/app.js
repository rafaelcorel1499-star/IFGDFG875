const $=s=>document.querySelector(s), val=s=>$(s).value.trim(), view=$('#view');
const A=window.Android||{load:()=>localStorage.db||'',save:j=>localStorage.db=j,
  saveExcel:()=>'',scanPrinters:()=>setTimeout(()=>onPrinters(''),300),print:()=>onPrint(false)};
let db=Object.assign({operators:[],products:[],services:[],advances:[],expenses:[],days:{},
  cfg:{name:'Llanteria RAPD',logo:'',pin:'1406',autoPrint:false,printer:'',paper:80,printLogo:true,pct:40}},JSON.parse(A.load()||'{}'));
const save=()=>A.save(JSON.stringify(db));
const esc=xe, money=n=>(n<0?'-$':'$')+Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const num=s=>parseInt(String(s).replace(/\D/g,''),10)||0;
const p2=n=>String(n).padStart(2,'0');
const day=(d=new Date())=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const clock=t=>{const d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())};
const nice=k=>k.split('-').reverse().join('/');
const uid=()=>Date.now()+Math.floor(Math.random()*1000);
const sum=(a,f='value')=>a.reduce((t,x)=>t+x[f],0);
const on=(list,k)=>list.filter(x=>x.date===k);
const logo=()=>db.cfg.logo||LOGO;
const VEH={MOTO:'🏍️',CARRO:'🚗',TAXI:'🚕',BICICLETA:'🚲'};
const moneyInput=(id,ph,v='')=>`<input id="${id}" inputmode="numeric" placeholder="${ph}" value="${v}" oninput="this.value=this.value?money(num(this.value)):''">`;
const opts=(list,sel,first)=>(first?`<option value="">${first}</option>`:'')+list.map(o=>`<option ${o===sel?'selected':''}>${esc(o)}</option>`).join('');
const check=(id,text,c,extra='')=>`<label class="check"><input type="checkbox" id="${id}" ${c?'checked':''} ${extra}>${text}</label>`;

let tab='inicio', stack=[], draft, timer;
function toast(msg,ok=true){const t=$('#toast');t.textContent=(ok?'✔ ':'⚠ ')+msg;t.className=ok?'ok':'err';clearTimeout(timer);timer=setTimeout(()=>t.className='',3200);t.onclick=()=>t.className=''}
function modal(html){$('#modal').innerHTML=html?`<div class="box">${html}</div>`:''}
function confirmBox(title,text,label,yes){modal(`<h1 style="border:0">${title}</h1><p>${text}</p><div class="row"><button class="btn alt" onclick="modal()">Cancelar</button><button class="btn" id="yes">${label}</button></div>`);$('#yes').onclick=()=>{modal();yes()}}
function pin(next){
  modal(`<h1 style="border:0">🔒 Ingrese PIN</h1><p>PIN de 4 dígitos</p><input id="pin" class="pin" type="password" inputmode="numeric" maxlength="4"><div class="row"><button class="btn alt" onclick="modal()">Cancelar</button><button class="btn" id="yes">Acceder</button></div>`);
  $('#yes').onclick=()=>{if(val('#pin')===db.cfg.pin){modal();next()}else{$('#pin').value='';toast('PIN incorrecto. Intenta nuevamente.',false)}};
  $('#pin').oninput=e=>{if(e.target.value.length===4)$('#yes').onclick()};
  $('#pin').focus();
}
const LOCKED=['datos','adelantos','config','operadores','inventario'];
function go(name){
  const open=()=>{stack.push(tab);show(name)};
  // Dentro de "Base de datos" no se vuelve a pedir el PIN
  if(LOCKED.includes(name)&&!(tab==='datos'&&(name==='operadores'||name==='inventario')))pin(open);else open();
}
function show(name){tab=name;modal();SCREENS[name]();view.scrollTop=0;chrome()}
function back(){if($('#modal').innerHTML){modal();return true}if(!stack.length)return false;show(stack.pop());return true}
const title=t=>`<h1>${t}</h1>`;
function chrome(){
  $('#logo').src=logo();
  $('#badge').textContent=db.products.filter(p=>p.stock<=3).length||'';
  $('#nav').innerHTML=[['inicio','🏠','Inicio'],['servicios','🛞','Servicios'],['ventas','📋','Ventas'],['informes','📊','Informes'],['config','⚙️','Configuración']]
    .map(([k,i,t])=>`<button class="${tab===k?'on':''}" onclick="go('${k}')"><b>${i}</b>${t}</button>`).join('');
}
function menu(){modal(`<h2>Menú</h2>${[['inicio','Nuevo servicio'],['datos','Base de datos'],['adelantos','Adelantos de pago'],['informes','Informes'],['config','Configuración']].map(([k,t])=>`<button class="btn alt" onclick="modal();go('${k}')">${t}</button>`).join('')}<button class="btn" onclick="modal()">Cerrar</button>`)}
function alerts(){const low=db.products.filter(p=>p.stock<=3);modal(`<h2>Inventario bajo (3 o menos)</h2>${low.map(p=>`<p>${esc(p.name)}: ${p.stock} unds</p>`).join('')||'<p>No hay avisos.</p>'}<button class="btn" onclick="modal()">Entendido</button>`)}

function askBase(){
  const k=day(); if(db.days[k])return;
  modal(`<h1 style="border:0">Base de dinero en caja</h1><p>Ingresa el dinero disponible al iniciar el día</p>${moneyInput('base','Valor base en caja')}<button class="btn" onclick="openDay()">💾 Abrir caja / Guardar base</button>`);
}
function openDay(){
  if(!val('#base')){$('#base').className='bad';return toast('Este campo es obligatorio',false)}
  db.days[day()]={base:num(val('#base')),time:clock(Date.now())};save();modal();toast('¡Caja abierta correctamente!');
}

const operatorPay=v=>Math.round(v*(db.cfg.pct??40)/100/500)*500;
const newDraft=()=>({operator:'',vehicle:'MOTO',items:[],pick:null,qty:1,q:'',custom:false,value:'',share:'',transfer:false,air:false});
draft=newDraft();
const SCREENS={
inicio(){
  const d=draft;
  view.innerHTML=title('Nuevo servicio')+`
  <div class="card"><h2>👤 Operador</h2><select onchange="draft.operator=this.value">${opts(db.operators.map(o=>o.name),d.operator,'Seleccione un operador')}</select></div>
  <div class="card"><h2>🔧 SERVICIOS</h2><div class="grid4">${Object.keys(VEH).map(v=>`<button class="veh ${d.vehicle===v?'on':''}" onclick="draft.vehicle='${v}';show('inicio')"><b>${VEH[v]}</b>${v}</button>`).join('')}</div></div>
  <div class="card"><h2>🔍 MATERIAL</h2><input placeholder="Buscar material en inventario..." value="${esc(d.q)}" oninput="draft.q=this.value;materials()"><div class="list" id="mats"></div>
  <div class="row"><button class="mini red" onclick="qty(-1)">−</button><b id="qty" style="text-align:center">${d.qty}</b><button class="mini red" onclick="qty(1)">+</button><button class="btn" style="flex:4;margin:8px 0 0" onclick="addItem()">+ Agregar artículo</button></div></div>
  ${d.items.length?`<div class="card"><h2>Materiales agregados</h2>${d.items.map((x,i)=>`<div class="item"><div>${esc(x.name)}<small>${x.qty} × ${money(x.price)}</small></div>${money(x.qty*x.price)}<button class="mini red" aria-label="Quitar" onclick="draft.items.splice(${i},1);show('inicio')">🗑</button></div>`).join('')}</div>`:''}
  <div class="card">${check('inv','Usar valor de inventario',!d.custom,'onchange="setCustom(!this.checked)"')}
  ${check('cus','Usar valor personalizado',d.custom,'onchange="setCustom(this.checked)"')}
  ${d.custom?moneyInput('value','Ingrese valor personalizado',d.value).replace('oninput="','oninput="setTimeout(()=>draft.value=this.value);'):`<h2>Total: ${money(invTotal())}</h2>`}
  <label>Pago al operador (opcional: vacío = ${db.cfg.pct??40} % del total)</label>${moneyInput('share','Automático',d.share).replace('oninput="','oninput="setTimeout(()=>draft.share=this.value);')}
  ${check('tr','Pagado por transferencia (amarillo en Excel)',d.transfer,'onchange="draft.transfer=this.checked"')}
  ${check('air','Servicio de aire (columna AIRE)',d.air,'onchange="draft.air=this.checked"')}</div>
  <button class="btn" onclick="finish()">✔ FINALIZAR SERVICIO</button>`;
  materials();
},
servicios(){
  const list=on(db.services,day()).reverse();
  view.innerHTML=title('Servicios de hoy')+(list.map(s=>`<div class="card item"><div>${VEH[s.vehicle]} ${s.vehicle}, ${esc(s.operator)}<small>${clock(s.id_t)} · ${esc(s.material)||'Sin material'}</small></div>${money(s.value)}<button class="mini" aria-label="Imprimir" onclick="printService(${s.id})">🖨</button><button class="mini red" aria-label="Anular" onclick="voidService(${s.id})">✕</button></div>`).join('')||'<p class="empty">Aún no hay servicios hoy.<br>Regístralos desde Inicio.</p>');
},
ventas(){
  const k=day(), s=on(db.services,k), g=on(db.expenses,k), base=(db.days[k]||{}).base||0;
  const tr=sum(s.filter(x=>x.transfer)), inc=sum(s), adv=sum(on(db.advances,k)), exp=sum(g);
  view.innerHTML=title('Ventas y caja')+`<div class="card">${[['Base',base],['Ventas del día',inc],['Por transferencia',tr],['Gastos',-exp],['Adelantos',-adv],['Efectivo en caja',base+inc-tr-exp-adv]].map(([t,v])=>`<div class="item"><div>${t}</div><b>${money(v)}</b></div>`).join('')}</div>
  <button class="btn" onclick="go('adelantos')">Adelantos de pago</button>
  <div class="card" style="margin-top:12px"><h2>Registrar gasto</h2><input id="gd" placeholder="Descripción">${moneyInput('gv','Valor del gasto')}<button class="btn" onclick="addExpense()">Registrar gasto</button>${g.map(x=>`<div class="item"><div>${esc(x.desc)||'Gasto'}</div>${money(x.value)}</div>`).join('')}</div>`;
},
datos(){view.innerHTML=title('Base de datos')+`<button class="btn alt" style="padding:32px" onclick="go('operadores')">👥 Agregar o eliminar operadores</button><button class="btn alt" style="padding:32px" onclick="go('inventario')">📦 INVENTARIO</button>`},
operadores(){
  view.innerHTML=title('Operadores')+`<div class="card"><label>Nombre del operador</label><input id="op" placeholder="Ej. Carlos"><button class="btn" onclick="addOp()">+ Agregar operador</button></div>
  <div class="card"><h2>Lista de operadores</h2>${db.operators.map(o=>`<div class="item"><div>👤 ${esc(o.name)}</div><button class="mini red" aria-label="Eliminar" onclick="delOp(${o.id})">🗑</button></div>`).join('')||'<p class="empty">No hay operadores registrados.<br>Agrega un operador para comenzar.</p>'}</div>`;
},
inventario(edit){
  const p=db.products.find(x=>x.id===edit);
  view.innerHTML=title('Inventario')+`<div class="card"><label>Nombre del producto</label><input id="pn" placeholder="Ej. Llanta 90/90-17" value="${p?esc(p.name):''}">
  <div class="row"><div><label>Cantidad</label><input id="pq" inputmode="numeric" placeholder="Cantidad" value="${p?p.stock:''}"></div><div><label>Valor</label>${moneyInput('pv','Valor',p?money(p.price):'')}</div></div>
  <button class="btn" onclick="saveProduct(${p?p.id:0})">${p?'Guardar cambios':'+ Agregar al inventario'}</button></div>
  <div class="card"><h2>Inventario disponible</h2>${db.products.map(x=>`<div class="item"><div>${esc(x.name)}<small>Stock: ${x.stock} unds</small></div>${money(x.price)}<button class="mini" aria-label="Editar" onclick="SCREENS.inventario(${x.id});view.scrollTop=0">✎</button><button class="mini red" aria-label="Eliminar" onclick="delProduct(${x.id})">🗑</button></div>`).join('')||'<p class="empty">No hay productos en inventario.<br>Agrega productos para continuar.</p>'}</div>`;
},
adelantos(){
  view.innerHTML=title('Adelantos de pago')+`<div class="card"><label>Operador</label><select id="ao">${opts(db.operators.map(o=>o.name),'','Seleccione un operador')}</select><label>Valor del adelanto (COP)</label>${moneyInput('av','Valor del adelanto')}<button class="btn" onclick="addAdvance()">💾 REGISTRAR ADELANTO DE $</button></div>
  <div class="card"><h2>Historial reciente</h2>${db.advances.slice(-15).reverse().map(a=>`<div class="item"><div>${esc(a.operator)}<small>${nice(a.date)} ${clock(a.id_t)}</small></div><b>${money(a.value)}</b></div>`).join('')||'<p class="empty">No hay registros recientes</p>'}</div>`;
},
informes(){
  const all=k=>[...new Set(db.services.flatMap(k))];
  view.innerHTML=title('Informes')+`<div class="stats" id="stats"></div><div class="card"><div class="row"><div><label>Fecha</label><input type="date" id="ff" value="${day()}"></div><div><label>Hora</label><select id="fh"><option value="0-24">Todo el día</option><option value="0-12">Mañana</option><option value="12-18">Tarde</option><option value="18-24">Noche</option></select></div></div>
  <div class="row"><div><label>Operador</label><select id="fo">${opts(all(s=>[s.operator]),'','Todos')}</select></div><div><label>Material</label><select id="fm">${opts(all(s=>s.items.map(i=>i.name)),'','Todos')}</select></div></div>
  <label>Tipo de vehículo</label><select id="fv">${opts(Object.keys(VEH),'','Todos')}</select></div><div class="card" id="rows"></div>
  <div class="card"><label>Fecha del informe a exportar</label><input type="date" id="fx" value="${day()}"><button class="btn" onclick="exportExcel()">⬇ Exportar informe Excel</button></div>`;
  view.querySelectorAll('select,#ff').forEach(e=>e.onchange=filter);filter();
},
config(){
  const c=db.cfg;
  view.innerHTML=title('Configuración')+`<div class="card"><h2>🏪 Datos del negocio</h2><label>Nombre del negocio</label><input id="cn" value="${esc(c.name)}"><label>Logo</label><img id="prev" src="${logo()}" style="height:90px;display:block"><input type="file" accept="image/*" onchange="pickLogo(this)"></div>
  <div class="card"><h2>👤 Pago a operadores</h2><label>Porcentaje del total del servicio</label><input id="pct" inputmode="numeric" maxlength="3" value="${c.pct??40}"></div>
  <div class="card"><h2>Facturación</h2>${check('cp','Imprimir facturas automáticamente en impresora térmica',c.autoPrint,`onchange="$('#cno').checked=!this.checked"`)}${check('cno','No imprimir facturas, solo guardar en base de datos',!c.autoPrint,`onchange="$('#cp').checked=!this.checked"`)}</div>
  <div class="card"><h2>🖨 Impresora térmica en red</h2><button class="btn alt" id="scan" onclick="scan()">Buscar impresoras en la red</button><select id="found" onchange="$('#ip').value=this.value" hidden></select><label>Dirección IP seleccionada</label><input id="ip" inputmode="decimal" placeholder="192.168.1.100" value="${esc(c.printer)}"><label>Tamaño de papel</label><select id="paper"><option value="80" ${c.paper==80?'selected':''}>80 mm</option><option value="57" ${c.paper==57?'selected':''}>57 mm</option></select>${check('pl','Mostrar logo en la factura junto al nombre',c.printLogo)}</div>
  <div class="card"><h2>🔒 Cambiar PIN de super administrador</h2>${[['p0','PIN anterior'],['p1','Nuevo PIN'],['p2','Confirmar nuevo PIN']].map(([i,t])=>`<input id="${i}" type="password" inputmode="numeric" maxlength="4" placeholder="${t}">`).join('')}</div>
  <button class="btn" onclick="saveConfig()">💾 Guardar todos los cambios</button><button class="btn alt" onclick="testPrint()">🖨 Imprimir página de prueba</button><button class="btn alt" onclick="go('datos')">Base de datos</button>`;
}};

function materials(){
  const q=draft.q.toLowerCase();
  $('#mats').innerHTML=db.products.filter(p=>p.name.toLowerCase().includes(q)).map(p=>`<div class="item ${draft.pick===p.id?'on':''}" onclick="draft.pick=${p.id};materials()"><div>${esc(p.name)}<small>Stock: ${p.stock} unds · ${money(p.price)}</small></div>${draft.pick===p.id?'✔':''}</div>`).join('')||'<p class="empty">No hay material. Agrégalo en Base de datos.</p>';
}
function qty(n){draft.qty=Math.max(1,draft.qty+n);$('#qty').textContent=draft.qty}
function addItem(){
  const p=db.products.find(x=>x.id===draft.pick); if(!p)return toast('Selecciona un material',false),false;
  const used=sum(draft.items.filter(i=>i.id===p.id),'qty');
  if(used+draft.qty>p.stock)return toast('Solo hay '+p.stock+' unds de '+p.name,false),false;
  draft.items.push({id:p.id,name:p.name,price:p.price,qty:draft.qty});draft.pick=null;draft.qty=1;show('inicio');return true;
}
const invTotal=()=>draft.items.reduce((t,i)=>t+i.qty*i.price,0);
function setCustom(c){draft.custom=c;show('inicio')}
function finish(){
  if(!db.days[day()])return askBase();
  if(!draft.operator)return toast('Selecciona el operador',false);
  if(draft.pick&&!addItem())return;
  const value=draft.custom?num(draft.value):invTotal();
  if(value<=0)return toast('El valor del servicio debe ser mayor a cero',false);
  for(const i of draft.items){const p=db.products.find(x=>x.id===i.id);if(!p||p.stock<sum(draft.items.filter(x=>x.id===i.id),'qty'))return toast('Inventario insuficiente: '+i.name,false)}
  draft.items.forEach(i=>db.products.find(x=>x.id===i.id).stock-=i.qty);
  const s={id:uid(),id_t:Date.now(),date:day(),operator:draft.operator,vehicle:draft.vehicle,items:draft.items,value,
    share:draft.air?value:draft.share?num(draft.share):operatorPay(value),transfer:draft.transfer,air:draft.air,
    material:draft.items.map(i=>(i.qty>1?i.qty+' x ':'')+i.name).join(', ')};
  db.services.push(s);save();draft=newDraft();show('inicio');toast('¡Servicio registrado en base de datos!');
  if(db.cfg.autoPrint)printService(s.id);
}
function voidService(id){pin(()=>confirmBox('¿Anular servicio?','El material volverá al inventario.','Anular',()=>{
  const s=db.services.find(x=>x.id===id);
  s.items.forEach(i=>{const p=db.products.find(x=>x.id===i.id);if(p)p.stock+=i.qty});
  db.services=db.services.filter(x=>x!==s);save();show('servicios');toast('Servicio anulado');
}))}
function addOp(){
  const n=val('#op'); if(!n)return toast('Este campo es obligatorio',false);
  if(db.operators.some(o=>o.name.toLowerCase()===n.toLowerCase()))return toast('Ese operador ya existe',false);
  db.operators.push({id:uid(),name:n});save();show('operadores');toast('Operador agregado correctamente');
}
function delOp(id){const o=db.operators.find(x=>x.id===id);confirmBox('¿Eliminar operador?',`¿Deseas eliminar a <b>${esc(o.name)}</b>?`,'Eliminar',()=>{db.operators=db.operators.filter(x=>x!==o);if(draft.operator===o.name)draft.operator='';save();show('operadores');toast('Operador eliminado correctamente')})}
function saveProduct(id){
  const name=val('#pn'), q=val('#pq'), price=num(val('#pv'));
  if(!name||!q||!price){['#pn','#pq','#pv'].forEach(i=>$(i).className=val(i)?'':'bad');return toast('Completa los campos obligatorios',false)}
  const p=db.products.find(x=>x.id===id);
  if(p)Object.assign(p,{name,stock:num(q),price});else db.products.push({id:uid(),name,stock:num(q),price});
  save();show('inventario');toast(p?'Producto actualizado':'Producto agregado correctamente');
}
function delProduct(id){confirmBox('¿Eliminar producto?','Los servicios ya registrados se conservan.','Eliminar',()=>{db.products=db.products.filter(x=>x.id!==id);draft.items=draft.items.filter(i=>i.id!==id);save();show('inventario')})}
function addAdvance(){
  const operator=val('#ao'), value=num(val('#av'));
  if(!operator)return toast('Selecciona el operador',false);
  if(!value)return toast('El valor del adelanto debe ser mayor a cero',false);
  confirmBox('Registrar adelanto',`${money(value)} para ${esc(operator)}`,'Confirmar',()=>{db.advances.push({id_t:Date.now(),date:day(),operator,value});save();show('adelantos');toast('¡Adelanto registrado correctamente!')});
}
function addExpense(){
  const value=num(val('#gv')); if(!value)return toast('Ingresa el valor del gasto',false);
  db.expenses.push({id_t:Date.now(),date:day(),desc:val('#gd'),value});save();show('ventas');toast('Gasto registrado');
}
function filter(){
  const k=val('#ff'), [a,b]=val('#fh').split('-').map(Number), o=val('#fo'), m=val('#fm'), v=val('#fv');
  const list=on(db.services,k).filter(s=>{const h=new Date(s.id_t).getHours();return h>=a&&h<b&&(!o||s.operator===o)&&(!m||s.items.some(i=>i.name===m))&&(!v||s.vehicle===v)});
  const units=list.reduce((t,s)=>t+sum(s.items.filter(i=>!m||i.name===m),'qty'),0);
  $('#stats').innerHTML=[['Total ventas',money(sum(list))],['Material utilizado',units+' und.'],['Servicios',list.length]].map(([t,x])=>`<div class="stat">${t}<strong>${x}</strong></div>`).join('');
  $('#rows').innerHTML=list.length?`<table><tr><th>Hora</th><th>Operador</th><th>Servicio / material</th><th>Valor</th></tr>${list.map(s=>`<tr><td>${clock(s.id_t)}</td><td>${esc(s.operator)}</td><td>${s.vehicle}<br>${esc(s.material)}</td><td>${money(s.value)}</td></tr>`).join('')}</table>`:'<p class="empty">No hay informes para los filtros seleccionados.</p>';
}
function reportData(k){
  const services=on(db.services,k), d=db.days[k]||{}, advances={};
  on(db.advances,k).forEach(a=>advances[a.operator]=(advances[a.operator]||0)+a.value);
  return {date:nice(k),openTime:d.time||'',base:d.base||0,services:services.map(s=>Object.assign({time:clock(s.id_t)},s)),
    expenses:on(db.expenses,k),advances,operators:[...new Set([...db.operators.map(o=>o.name),...services.filter(s=>!s.air).map(s=>s.operator)])]};
}
function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));return btoa(s)}
function exportExcel(){
  const k=val('#fx'); if(!k)return toast('Escoge la fecha del informe',false);
  const name=`Informe_RAPD_${k}_${clock(Date.now()).replace(':','')}.xlsx`;
  const error=A.saveExcel(name,b64(buildReport(reportData(k))));
  toast(error||'Informe guardado en Descargas',!error);
}
// ---------- Impresión ESC/POS ----------
const plain=s=>String(s).normalize('NFD').replace(/[^\x20-\x7e\n]/g,'');
function ticket(lines,done){
  const c=db.cfg, width=c.paper==57?32:48, out=[27,64,27,97,1];
  const text=s=>{for(const ch of plain(s)+'\n')out.push(ch.charCodeAt(0))};
  const send=()=>{out.push(27,69,1);text(c.name);out.push(27,69,0,27,97,0);text('-'.repeat(width));lines.forEach(text);text('-'.repeat(width));out.push(27,97,1);text('Gracias por su visita');out.push(10,10,10,10,29,86,1);done(b64(new Uint8Array(out)))};
  if(!c.printLogo)return send();
  const img=new Image();
  img.onload=()=>{
    const w=c.paper==57?192:256, h=Math.round(img.height*w/img.width), cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
    const px=x.getImageData(0,0,w,h).data;
    out.push(29,118,48,0,w/8,0,h&255,h>>8);
    for(let y=0;y<h;y++)for(let bx=0;bx<w/8;bx++){let byte=0;for(let bit=0;bit<8;bit++){const i=(y*w+bx*8+bit)*4;if(px[i]*.3+px[i+1]*.59+px[i+2]*.11<150)byte|=128>>bit}out.push(byte)}
    out.push(10);send();
  };
  img.onerror=send;img.src=logo();
}
function sendTicket(lines,ip=db.cfg.printer){if(!ip)return toast('Configura la impresora en Configuración',false);ticket(lines,data=>A.print(ip,data))}
function printService(id){
  const s=db.services.find(x=>x.id===id);
  sendTicket([`Fecha: ${nice(s.date)} ${clock(s.id_t)}`,`Operador: ${s.operator}`,`Servicio: ${s.vehicle}`,...s.items.map(i=>`${i.qty} x ${i.name}`),'',`TOTAL: ${money(s.value)}`,s.transfer?'Pago: transferencia':'Pago: efectivo']);
}
function onPrint(ok){toast(ok?'Enviado a la impresora':'No se pudo conectar con la impresora',ok)}
function scan(){$('#scan').textContent='Buscando...';$('#scan').disabled=true;A.scanPrinters()}
function onPrinters(csv){
  if(tab!=='config')return;
  const ips=csv.split(',').filter(Boolean);
  $('#scan').textContent='Buscar impresoras en la red';$('#scan').disabled=false;
  if(!ips.length)return toast('No se encontraron impresoras. Puedes escribir la IP.',false);
  $('#found').hidden=false;$('#found').innerHTML=opts(ips,'','Seleccionar impresora ('+ips.length+')');
}
function testPrint(){const ip=val('#ip');db.cfg.paper=+val('#paper');db.cfg.printLogo=$('#pl').checked;sendTicket(['PAGINA DE PRUEBA','Impresora: '+ip,'Papel: '+db.cfg.paper+' mm'],ip)}
function pickLogo(input){
  const f=input.files[0]; if(!f)return;
  const r=new FileReader();
  r.onload=()=>{const img=new Image();img.onload=()=>{const k=Math.min(1,420/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=img.width*k;cv.height=img.height*k;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);db.cfg.newLogo=cv.toDataURL('image/png');$('#prev').src=db.cfg.newLogo};img.src=r.result};
  r.readAsDataURL(f);
}
function saveConfig(){
  const c=db.cfg, p0=val('#p0'), p1=val('#p1'), p2v=val('#p2');
  if(p0||p1||p2v){
    if(p0!==c.pin)return toast('El PIN anterior no es correcto',false);
    if(!/^\d{4}$/.test(p1))return toast('El nuevo PIN debe tener 4 dígitos',false);
    if(p1!==p2v)return toast('La confirmación no coincide',false);
    c.pin=p1;
  }
  Object.assign(c,{name:val('#cn')||'Llanteria RAPD',autoPrint:$('#cp').checked,printer:val('#ip'),paper:+val('#paper'),printLogo:$('#pl').checked,pct:Math.min(100,num(val('#pct')))});
  if(c.newLogo){c.logo=c.newLogo;delete c.newLogo}
  save();show('config');toast('Configuración guardada correctamente');
}
show('inicio');askBase();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)askBase()});
