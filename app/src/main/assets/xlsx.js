// Generador mínimo de .xlsx (ZIP sin compresión), sin librerías externas.
const CRC = Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0});
function zip(files){
  const enc=new TextEncoder(), out=[], dir=[]; let off=0;
  const u=(v,n)=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255);
  for(const [name,text] of files){
    const nb=enc.encode(name), d=enc.encode(text); let c=~0;
    for(const b of d)c=CRC[(c^b)&255]^(c>>>8); c=~c>>>0;
    const meta=[...u(20,2),...u(0,2),...u(0,2),...u(0,2),...u(33,2),...u(c,4),...u(d.length,4),...u(d.length,4),...u(nb.length,2),...u(0,2)];
    const local=[...u(0x04034b50,4),...meta];
    out.push(local,nb,d);
    dir.push([...u(0x02014b50,4),...u(20,2),...meta,...u(0,2),...u(0,2),...u(0,2),...u(0,4),...u(off,4)],nb);
    off+=local.length+nb.length+d.length;
  }
  const size=dir.reduce((a,p)=>a+p.length,0);
  const end=[...u(0x06054b50,4),...u(0,4),...u(files.length,2),...u(files.length,2),...u(size,4),...u(off,4),...u(0,2)];
  const parts=[...out,...dir,end], all=new Uint8Array(off+size+end.length); let p=0;
  for(const x of parts){all.set(x,p);p+=x.length}
  return all;
}
const xe=s=>String(s).replace(/[\x00-\x1f]/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const col=i=>(i>25?String.fromCharCode(64+Math.floor(i/26)):'')+String.fromCharCode(65+i%26);
// Estilos: 0 normal,1 negrita,2 encabezado,3 celda,4 dinero,5 encabezado amarillo,6 dinero amarillo,7 dinero suelto
function buildReport(r){
  const ops=r.operators, head=['HORA','SERVICIOS','VALOR','MATERIAL',...ops.map(o=>o.toUpperCase()),'AIRE','GASTOS'];
  const n=head.length, iAir=4+ops.length, iExp=iAir+1, rows={};
  const put=(c,row,v,s=0,f)=>{
    const ref=col(c)+row;
    const x=f?`<c r="${ref}" s="${s}"><f>${f}</f><v>${v}</v></c>`
      :typeof v==='number'?`<c r="${ref}" s="${s}"><v>${v}</v></c>`
      :v===''?`<c r="${ref}" s="${s}"/>`
      :`<c r="${ref}" s="${s}" t="inlineStr"><is><t>${xe(v)}</t></is></c>`;
    (rows[row]=rows[row]||{})[c]=x;
  };
  put(1,1,'FECHA:',1); put(2,1,r.date,1); put(1,2,'HORA:',1); put(2,2,r.openTime,1);
  put(n-3,1,'PERSONA A CARGO:',1); put(n-1,1,r.base,6);
  head.forEach((h,i)=>put(i,4,h,i>=4&&i<iAir?5:2));
  const count=Math.max(30,r.services.length,r.expenses.length), last=4+count;
  for(let k=0;k<count;k++){
    const row=5+k, s=r.services[k], g=r.expenses[k], v=Array(n).fill(''), st=Array(n).fill(3);
    if(s){
      v[0]=s.time; v[1]=s.vehicle; v[2]=s.value; st[2]=s.transfer?6:4; v[3]=s.material;
      const i=s.air?iAir:4+ops.indexOf(s.operator); v[i]=s.share; st[i]=4;
    }
    if(g){v[iExp]=g.value; st[iExp]=4}
    v.forEach((x,i)=>put(i,row,x,st[i]));
  }
  let row=last+2;
  put(3,row,'ADELANTOS:',1);
  const names=Object.keys(r.advances);
  names.forEach((name,k)=>{put(4,row+k,name.toUpperCase()+':',1); put(5,row+k,-r.advances[name],7)});
  row+=Math.max(1,names.length)+1;
  const sum=a=>a.reduce((t,x)=>t+x.value,0);
  const inc=sum(r.services), exp=sum(r.expenses), adv=Object.values(r.advances).reduce((a,b)=>a+b,0);
  put(0,row,'TOTAL INGRESO:',1); put(2,row,inc,7,`SUM(C5:C${last})`);
  const advRef=names.length?`+SUM(F${last+2}:F${last+1+names.length})`:'';
  put(0,row+1,'TOTAL NETO:',1); put(2,row+1,inc-exp-adv,7,`C${row}-SUM(${col(iExp)}5:${col(iExp)}${last})${advRef}`);
  const data=Object.keys(rows).map(k=>`<row r="${k}">${Object.keys(rows[k]).map(Number).sort((a,b)=>a-b).map(c=>rows[k][c]).join('')}</row>`).join('');
  const widths=head.map((_,i)=>i===0?9:i===3?30:14);
  const ns='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const sheet=`${xml}<worksheet ${ns}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0" footer="0"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  const xf=(num,font,fill,border)=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>`;
  const side=t=>`<${t} style="thin"/>`;
  const styles=`${xml}<styleSheet ${ns}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill></fills><borders count="2"><border/><border>${side('left')}${side('right')}${side('top')}${side('bottom')}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8">${xf(0,0,0,0)}${xf(0,1,0,0)}${xf(0,1,0,1)}${xf(0,0,0,1)}${xf(3,0,0,1)}${xf(0,1,2,1)}${xf(3,0,2,1)}${xf(3,1,0,0)}</cellXfs></styleSheet>`;
  const ct='application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml',`${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/></Types>`],
    ['_rels/.rels',`${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',`${xml}<workbook ${ns} xmlns:r="${rel}"><sheets><sheet name="Planilla" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',`${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',sheet]
  ]);
}
