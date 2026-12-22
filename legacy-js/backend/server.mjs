import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseLog,parseCSV,generate} from './data.mjs';
import {analyze,benchmark} from './analysis.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const frontend=path.join(root,'frontend');
const PORT=Number(process.env.PORT||8765);
const json=(res,value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
async function body(req){
  let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>25*1024*1024)throw Error('Datoteka je prevelika (25 MB).');}
  return JSON.parse(text);
}
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1');
    if(req.method==='GET'&&url.pathname==='/api/demo')return json(res,generate({scenario:'chain'}));
    if(req.method==='GET'&&url.pathname==='/api/local-log'){
      const file=path.join(root,'data','raw','OpenSSH_2k.log');
      try{const info=await stat(file);if(info.size>25*1024*1024)throw Error('Datoteka prelazi 25 MB.');const raw=await readFile(file,'utf8');return json(res,{name:'OpenSSH_2k.log',raw});}
      catch(e){return json(res,{error:'OpenSSH_2k.log nije u data/raw. Učitajte ga ručno ili kopirajte u taj folder.'},404);}
    }
    if(req.method==='POST'){
      const b=await body(req);
      if(url.pathname==='/api/parse'){
        if(typeof b.raw!=='string'||b.raw.length>10_000_000)throw Error('Nevalidan ili prevelik ulaz.');
        const year=Number(b.year??2000),offset=Number(b.offsetMinutes??0);
        if(!Number.isInteger(year)||year<1900||year>2100||!Number.isInteger(offset)||Math.abs(offset)>840)throw Error('Nevalidna godina ili UTC pomak.');
        return json(res,{name:b.name||'Učitani podaci',...(b.format==='csv'?parseCSV(b.raw):parseLog(b.raw,year,offset)),truth:null});
      }
      if(url.pathname==='/api/generate')return json(res,generate(b));
      if(url.pathname==='/api/analyze')return json(res,analyze(b));
      if(url.pathname==='/api/benchmark')return json(res,benchmark(b));
      return json(res,{error:'Ruta nije pronađena.'},404);
    }
    const map={'/':'index.html','/index.html':'index.html','/styles.css':'styles.css','/app.js':'app.js','/graph.js':'graph.js'};
    const name=map[url.pathname];if(!name)return json(res,{error:'Ruta nije pronađena.'},404);
    const type=name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'application/javascript';
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(await readFile(path.join(frontend,name)));
  }catch(e){json(res,{error:e.message},400);}
});
server.listen(PORT,'127.0.0.1',()=>console.log('NASP GraphLab: http://127.0.0.1:'+PORT));
