// Precios, horarios y reglas. Los usan la página y el servidor: se cambian solo acá.
export const GRUPOS=[
 ['Cabello y barba',[['Corte de cabello',60000],['Marcado de barba',40000],['Ritual de barba',50000],['Lavado',25000]]],
 ['Rostro',[['Limpieza facial express',50000],['Limpieza facial profunda',120000],['Cejas',15000],['Depilación nasal con cera',15000]]],
 ['Masajes y cuerpo',[['Masajes relajantes',120000],['Masaje descontracturante',150000],['Pulido corporal',100000]]],
 ['Manos y pies',[['Spa de manos y pies',100000],['Pedicura clásica',60000]]]];
export const SERV=GRUPOS.flatMap(g=>g[1]);
export const SERVD=[['Corte y marcado de barba',150000]]; // a domicilio
// Primer y último turno en la barbería, en minutos desde las 0:00. 0 = domingo.
export const LOCAL={1:[600,1200],2:[600,1200],3:[600,1200],4:[600,1200],5:[600,1200],6:[540,1140]};
export const DOM=[1200,1410]; // a domicilio, todos los días; después se ofrece "Más tarde"
export const CERRADO=['12-25','01-01']; // mes-día
export const CADA=30, DIAS=14, AVISO=30; // cada cuánto hay turnos, días a futuro, minutos de anticipación
export const TEL='595972397262';
export const DUR=[[30,'30 minutos'],[60,'1 hora'],[90,'1 hora y media'],[120,'2 horas']];

const DL=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const MS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
export const hm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
export const gs=n=>'Gs. '+String(n).replace(/\B(?=(\d{3})+$)/g,'.');
export const kd=d=>d.toISOString().slice(0,10).replace(/-/g,'');
export const fecha=k=>new Date(Date.UTC(+k.slice(0,4),+k.slice(4,6)-1,+k.slice(6)));
export const largo=k=>{const d=fecha(k);return`${DL[d.getUTCDay()]} ${d.getUTCDate()} de ${MS[d.getUTCMonth()]}`};
export const cuando=(k,m)=>largo(k)+', '+(m==null?'después de las 23:30':hm(m)+' h');
// Hora de Paraguay, sin importar la zona del teléfono o del servidor
export function ahora(){const p={};new Intl.DateTimeFormat('en-US',{timeZone:'America/Asuncion',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(new Date()).forEach(x=>p[x.type]=+x.value);return{k:String(p.year*10000+p.month*100+p.day),m:p.hour*60+p.minute}}
export const sumar=(k,i)=>{const d=fecha(k);d.setUTCDate(d.getUTCDate()+i);return kd(d)};
// Horas que se ofrecen ese día, sin mirar todavía cuáles están ocupadas
export function horasDe(k,casa,n=ahora()){
 const r=casa?DOM:LOCAL[fecha(k).getUTCDay()],o=[];
 if(!r||k<n.k||CERRADO.includes(k.slice(4,6)+'-'+k.slice(6)))return o;
 for(let m=r[0];m<=r[1];m+=CADA)if(k!==n.k||m>=n.m+AVISO)o.push(m);
 return o;
}
export const abierto=(k,casa)=>!CERRADO.includes(k.slice(4,6)+'-'+k.slice(6))&&(casa||!!LOCAL[fecha(k).getUTCDay()]);
// Celular en formato internacional sin signos, o '' si no es válido
export function celular(t){
 let d=String(t).replace(/\D/g,'');const fuera=/^\s*(\+|00)/.test(t);
 if(fuera)d=d.replace(/^00/,'');
 if(d.startsWith('5950'))d='595'+d.slice(4);
 if(/^09\d{8}$/.test(d))d='595'+d.slice(1);else if(!fuera&&/^9\d{8}$/.test(d))d='595'+d;
 return d.startsWith('595')?(/^5959\d{8}$/.test(d)?d:''):fuera&&/^[1-9]\d{7,14}$/.test(d)?d:'';
}
