import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {networkInterfaces} from 'node:os';
import worker from './dist/server/index.js';
const sqlite=new DatabaseSync(new URL('rooms.sqlite',import.meta.url));
sqlite.exec('CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,host TEXT NOT NULL UNIQUE,revision INTEGER NOT NULL DEFAULT 0,data TEXT NOT NULL)');
const DB = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    return { bind(...args) {
      return {
        first: () => statement.get(...args),
        run: () => ({meta: {changes: statement.run(...args).changes}})
      };
    }};
  }
};
const portFlag=process.argv.indexOf('--port');
const bindFlag=process.argv.indexOf('--host');
const port=Number(portFlag>=0?process.argv[portFlag+1]:process.env.PORT||8210);
const bindHost=bindFlag>=0?process.argv[bindFlag+1]:'0.0.0.0';
http.createServer(async(req,res)=>{try{
 const parts=[];let size=0;for await(const part of req){size+=part.length;if(size>8192){res.writeHead(413);res.end();return}parts.push(part)}
 const request=new Request(new URL(req.url,'http://localhost'),{method:req.method,headers:req.headers,body:parts.length?Buffer.concat(parts):undefined});
 const out=await worker.fetch(request,{DB});res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
}catch{res.writeHead(500);res.end('Unable to open room.')}}).listen(port,bindHost,()=>{
 console.log('Open http://localhost:'+port+' for a single-device check.');
 try{for(const item of Object.values(networkInterfaces()).flat())if(item.family==='IPv4'&&!item.internal)console.log('Classroom Wi-Fi address: http://'+item.address+':'+port)}catch{}
});
