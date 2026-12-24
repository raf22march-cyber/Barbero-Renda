import {SERV,SERVD,DIAS,DUR,ahora,sumar,horasDe,abierto,celular} from '../public/reglas.js';

const json=(o,s=200,h={})=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...h}});
const mal=(t,s=400)=>json({error:t},s);
const enc=new TextEncoder();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const texto=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';

let lista;
const preparar=db=>lista??=db.batch([
 db.prepare(`CREATE TABLE IF NOT EXISTS turnos(id TEXT PRIMARY KEY,estado TEXT NOT NULL,casa INTEGER NOT NULL,serv TEXT NOT NULL,total INTEGER NOT NULL,dia TEXT NOT NULL,min INTEGER,dur INTEGER,nombre TEXT NOT NULL,tel TEXT NOT NULL,dir TEXT NOT NULL,ubi TEXT NOT NULL,creado INTEGER NOT NULL)`),
 db.prepare(`CREATE INDEX IF NOT EXISTS por_dia ON turnos(dia,estado)`),
 db.prepare(`CREATE TABLE IF NOT EXISTS intentos(tipo TEXT NOT NULL,ip TEXT NOT NULL,t INTEGER NOT NULL)`),
]).catch(e=>{lista=undefined;throw e});

// Sesión de Delio: vencimiento firmado con su clave. Cambiar la clave cierra todas las sesiones.
async function firma(env,t){const k=await crypto.subtle.importKey('raw',enc.encode('renda:'+env.CLAVE),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',k,enc.encode(t)))}
const igual=(a,b)=>{if(a.length!==b.length)return false;let r=0;for(let i=0;i<a.length;i++)r|=a.charCodeAt(i)^b.charCodeAt(i);return!r};
async function esDelio(req,env){
 const c=/(?:^|;\s*)delio=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie')||'');
 return!!c&&+c[1]>Date.now()&&igual(c[2],await firma(env,c[1]));
}
const veces=async(db,tipo,ip,ms)=>(await db.prepare('SELECT COUNT(*) n FROM intentos WHERE tipo=? AND ip=? AND t>?').bind(tipo,ip,Date.now()-ms).first()).n;
const anotar=(db,tipo,ip)=>db.batch([db.prepare('INSERT INTO intentos VALUES(?,?,?)').bind(tipo,ip,Date.now()),db.prepare('DELETE FROM intentos WHERE t<?').bind(Date.now()-864e5)]);
// Condición: ningún turno confirmado se cruza con [min, min+dur)
const LIBRE=`NOT EXISTS(SELECT 1 FROM turnos o WHERE o.estado='ok' AND o.dia=?1 AND o.min IS NOT NULL AND o.min<?2+?3 AND ?2<o.min+o.dur)`;

async function api(req,env,ruta){
 const db=env.DB,ip=req.headers.get('cf-connecting-ip')||'local';
 await preparar(db);
 const n=ahora();
 if(req.method==='GET'){
  if(ruta==='ocupados')return json((await db.prepare("SELECT dia,min,dur FROM turnos WHERE estado='ok' AND min IS NOT NULL AND dia>=?").bind(n.k).all()).results.map(o=>[o.dia,o.min,o.dur]));
  if(ruta==='delio/turnos'){
   if(!await esDelio(req,env))return mal('Entrá con tu clave.',401);
   return json((await db.prepare('SELECT * FROM turnos WHERE dia>=? ORDER BY dia,min IS NULL,min,creado').bind(n.k).all()).results);
  }
  return mal('No existe.',404);
 }
 if(req.method!=='POST')return mal('No permitido.',405);
 // Solo acepta pedidos hechos desde la propia página
 if(!(req.headers.get('content-type')||'').startsWith('application/json')||(req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin))return mal('No permitido.',403);
 let b;try{const t=await req.text();if(t.length>4000)throw 0;b=JSON.parse(t);if(!b||typeof b!=='object')throw 0}catch{return mal('Pedido no válido.')}

 if(ruta==='pedir'){
  const casa=b.lugar==='domicilio',nombre=texto(b.nombre,60),tel=celular(texto(b.tel,22)),dir=casa?texto(b.dir,140):'',ubi=casa&&/^(wa|-?\d{1,2}\.\d{1,8},-?\d{1,3}\.\d{1,8})$/.test(b.ubi)?b.ubi:'';
  const cat=casa?SERVD:SERV,serv=casa?SERVD:cat.filter(s=>Array.isArray(b.serv)&&b.serv.includes(s[0]));
  const dia=/^\d{8}$/.test(b.dia)?b.dia:'',min=b.min===null?null:Number.isInteger(b.min)?b.min:-1;
  if(!serv.length)return mal('Elegí al menos un servicio.');
  if(!nombre)return mal('Escribí tu nombre.');
  if(!tel)return mal('Escribí tu celular, por ejemplo 0981 123 456.');
  if(casa&&!dir&&!ubi)return mal('Escribí tu dirección o elegí mandar tu ubicación.');
  if(!dia||dia<n.k||dia>sumar(n.k,DIAS)||!abierto(dia,casa)||(min===null?!casa:!horasDe(dia,casa,n).includes(min)))return mal('Esa hora ya no está disponible. Elegí otra.',409);
  if(await veces(db,'pedir',ip,36e5)>=10)return mal('Hiciste muchos pedidos seguidos. Probá más tarde o escribinos por WhatsApp.',429);
  if(min!==null&&!(await db.prepare('SELECT '+LIBRE+' l').bind(dia,min,30).first()).l)return mal('Esa hora se acaba de ocupar. Elegí otra.',409);
  await anotar(db,'pedir',ip);
  const id=hex(crypto.getRandomValues(new Uint8Array(6)));
  await db.batch([
   db.prepare("INSERT INTO turnos VALUES(?,'pendiente',?,?,?,?,?,NULL,?,?,?,?,?)").bind(id,casa?1:0,serv.map(s=>s[0]).join(', '),serv.reduce((a,s)=>a+s[1],0),dia,min,nombre,tel,dir,ubi,Date.now()),
   db.prepare('DELETE FROM turnos WHERE dia<?').bind(sumar(n.k,-30))]);
  return json({id});
 }
 if(ruta==='entrar'){
  if(!env.CLAVE||env.CLAVE.length<8)return mal('Falta configurar la clave en el servidor (CLAVE, 8 letras o números como mínimo).',500);
  if(await veces(db,'clave',ip,9e5)>=5)return mal('Demasiados intentos. Esperá 15 minutos.',429);
  const f=await firma(env,'clave'),g=await firma({CLAVE:String(b.clave||'')},'clave');
  if(!igual(f,g)){await anotar(db,'clave',ip);return mal('La clave no es correcta.',401)}
  const v=String(Date.now()+180*864e5);
  return json({ok:1},200,{'set-cookie':`delio=${v}.${await firma(env,v)}; Path=/; Max-Age=${180*86400}; HttpOnly; Secure; SameSite=Strict`});
 }
 if(ruta==='salir')return json({ok:1},200,{'set-cookie':'delio=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'});

 if(!ruta.startsWith('delio/'))return mal('No existe.',404);
 if(!await esDelio(req,env))return mal('Entrá con tu clave.',401);
 const id=texto(b.id,20),dur=DUR.some(d=>d[0]===b.dur)?b.dur:0;
 if(ruta==='delio/confirmar'){
  const t=await db.prepare('SELECT * FROM turnos WHERE id=?').bind(id).first();
  if(!t)return mal('Ese pedido ya no existe.',404);
  if(t.estado==='ok')return json({ok:1});
  if(t.min===null){await db.prepare("UPDATE turnos SET estado='ok' WHERE id=?").bind(id).run();return json({ok:1})}
  if(!dur)return mal('Elegí la duración.');
  // Una sola instrucción: dos confirmaciones a la vez no pueden ocupar la misma hora
  const r=await db.prepare("UPDATE turnos SET estado='ok',dur=?3 WHERE id=?4 AND estado='pendiente' AND "+LIBRE).bind(t.dia,t.min,dur,id).run();
  return r.meta.changes?json({ok:1}):mal('Se cruza con otro turno que ya confirmaste.',409);
 }
 if(ruta==='delio/borrar'){await db.prepare('DELETE FROM turnos WHERE id=?').bind(id).run();return json({ok:1})}
 if(ruta==='delio/ocupar'){
  const dia=/^20\d{6}$/.test(b.dia)?b.dia:'',min=Number.isInteger(b.min)&&b.min>=0&&b.min<1440?b.min:-1;
  if(!dia||dia<n.k||min<0||!dur)return mal('Elegí un día de hoy en adelante, la hora y la duración.');
  const r=await db.prepare("INSERT INTO turnos SELECT ?4,'ok',0,'',0,?1,?2,?3,?5,'','','',?6 WHERE "+LIBRE).bind(dia,min,dur,hex(crypto.getRandomValues(new Uint8Array(6))),texto(b.nombre,60)||'Anotado a mano',Date.now()).run();
  return r.meta.changes?json({ok:1}):mal('Se cruza con otro turno.',409);
 }
 return mal('No existe.',404);
}

export default{async fetch(req,env){
 const u=new URL(req.url);
 if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
 try{return await api(req,env,u.pathname.slice(5))}catch(e){console.error(e);return mal('Algo falló. Probá de nuevo en un momento.',500)}
}};
