// GitHub Pages 负责牌桌界面，服务端只从请求体读取席位凭据。
const origin='https://selectist377.github.io';
const home=origin+'/deepseek-chan-councils-3D/';
const landing=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>对议牌 · 好友房间</title>
<style>*{box-sizing:border-box}body{margin:0;display:grid;min-height:100dvh;place-items:center;background:radial-gradient(ellipse at 15% 5%,#60314c,transparent 65%),radial-gradient(ellipse at 100% 70%,#16465a,transparent 70%),#101d32;color:#f8ebdf;font:17px/1.8 system-ui,sans-serif}main{padding:32px;max-width:510px}h1{font:600 34px/1.4 serif;letter-spacing:.08em}a{color:#442436;text-decoration:none;padding:12px 24px;border-radius:12px;display:inline-block;background:#ffdab0;font-weight:bold}span{color:#ffbad1;font-size:32px}p{color:#d8e6f3}</style>
<main><span aria-hidden="true">♥　♠</span><h1>对议牌 · 好友房间</h1><p>想玩一局？去鲸灯酒馆开一桌，把邀请链接发给朋友。已有邀请的玩家和观众请打开收到的完整链接。</p><a href="${home}">进入鲸灯酒馆</a></main></html>`;
const common={
  'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':"object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type',
  'Access-Control-Allow-Methods':'POST, OPTIONS, GET','Vary':'Origin'
};
function json(value,status=200){
  return Response.json(value,{status,headers:common});
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(path==='/'&&request.method==='GET'){
      return new Response(landing,{headers:{...common,'Content-Type':'text/html; charset=utf-8'}});
    }
    if(path!=='/room')return json({error:'missing'},404);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:common});
    if(request.method!=='POST'||request.headers.get('Origin')!==origin)return json({error:'origin'},403);
    if(Number(request.headers.get('content-length'))>4096)return json({error:'invalid'},413);
    try{
      const raw=await request.text();
      if(raw.length>4096)return json({error:'invalid'},413);
      let m;
      try{m=JSON.parse(raw)}catch{return json({error:'invalid'},400)}
      if(m?.op==='ping'){
        await env.DB.prepare('SELECT 1 FROM heart_rooms LIMIT 1').first();
        return json({ok:true,version:2,rooms:3});
      }
      return json(await handleRoom(m,env.DB,Date.now()));
    }catch{
      return json({error:'unavailable'},503);
    }
  }
};

// 限定数据库操作。部署时与 rooms/authority.js 及游戏规则一起编译。
function handleRoom(m,db,now){
  async function write(sql,...args){
    return (await db.prepare(sql).bind(...args).run()).meta.changes===1;
  }
  return dispatchRoom(m,{
    async create(id,expires,data,at){
      await write('DELETE FROM heart_rooms WHERE id IN (SELECT id FROM heart_rooms WHERE expires <= ? ORDER BY expires LIMIT 64)',at);
      return write('INSERT OR IGNORE INTO heart_rooms (id,rev,expires,data) VALUES (?,0,?,?)',id,expires,data);
    },
    read:(id,at)=>db.prepare('SELECT rev,expires,data FROM heart_rooms WHERE id=? AND expires>?').bind(id,at).first(),
    remove:(id,rev)=>write('DELETE FROM heart_rooms WHERE id=? AND rev=?',id,rev),
    update:(id,rev,data)=>write('UPDATE heart_rooms SET data=?,rev=rev+1 WHERE id=? AND rev=?',data,id,rev)
  },now);
}
