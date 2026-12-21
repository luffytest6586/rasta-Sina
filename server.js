const express=require("express");
const http=require("http");
const {Server}=require("socket.io");
const crypto=require("crypto");
const fs=require("fs");
const path=require("path");
const story=require("./story.json");
const app=express(),server=http.createServer(app),io=new Server(server);
const PORT=process.env.PORT||3000,DB=path.join(__dirname,"rooms.json");
app.use(express.static(path.join(__dirname,"public")));
const rooms=new Map();
function code(){return crypto.randomBytes(3).toString("hex").toUpperCase();}
function persist(){const data=[...rooms.values()].map(r=>({...r,players:{rasta:r.players.rasta?{name:r.players.rasta.name}:null,sina:r.players.sina?{name:r.players.sina.name}:null}}));const tmp=DB+".tmp";fs.writeFileSync(tmp,JSON.stringify(data,null,2));fs.renameSync(tmp,DB);}
function load(){try{const data=JSON.parse(fs.readFileSync(DB,"utf8"));for(const r of data){r.players={rasta:r.players?.rasta?{name:r.players.rasta.name||"رستا",id:null}:null,sina:r.players?.sina?{name:r.players.sina.name||"سینا",id:null}:null};r.updatedAt=r.updatedAt||Date.now();rooms.set(r.code,r);}}catch(e){}}
function publicRoom(r){const done=r.sceneIndex>=story.length;const scene=done?null:story[r.sceneIndex];const turn=done?null:r.turnOrder[r.turnStep];return {code:r.code,players:Object.fromEntries(["rasta","sina"].map(k=>[k,r.players[k]?{name:r.players[k].name,connected:!!r.players[k].id}:null])),started:r.started,sceneIndex:r.sceneIndex,turn,scene,history:r.history,bond:r.bond,finished:done,ending:done?(r.bond>=26?"true-love":r.bond>=17?"new-beginning":"open-road"):null};}
function send(r){r.updatedAt=Date.now();persist();io.to(r.code).emit("room:update",publicRoom(r));}
function enter(socket,r,role,name){const old=r.players[role];if(old?.id&&old.id!==socket.id){const previous=io.sockets.sockets.get(old.id);if(previous)previous.disconnect(true);}r.players[role]={id:socket.id,name:String(name|| (role==="rasta"?"رستا":"سینا")).slice(0,20)};socket.join(r.code);socket.data={code:r.code,role};r.started=!!(r.players.rasta&&r.players.sina);send(r);}
load();
io.on("connection",socket=>{
socket.on("room:create",({role,name},cb=()=>{})=>{if(!["rasta","sina"].includes(role))return cb({error:"نقش نامعتبر است."});let c=code();while(rooms.has(c))c=code();const r={code:c,players:{rasta:null,sina:null},started:false,sceneIndex:0,turnStep:0,turnOrder:["rasta","sina"],history:[],bond:0,updatedAt:Date.now()};rooms.set(c,r);enter(socket,r,role,name);cb({ok:true,code:c});});
socket.on("room:join",({code:c,role,name},cb=()=>{})=>{c=String(c||"").trim().toUpperCase();const r=rooms.get(c);if(!r)return cb({error:"اتاقی با این کد پیدا نشد."});if(!["rasta","sina"].includes(role))return cb({error:"نقش نامعتبر است."});if(r.players[role]?.id&&r.players[role].id!==socket.id)return cb({error:"این نقش در حال حاضر توسط بازیکن دیگری استفاده می‌شود."});if(r.sceneIndex>=story.length)return cb({error:"این داستان به پایان رسیده است."});enter(socket,r,role,name);cb({ok:true,code:c});});
socket.on("turn:choose",({choiceIndex},cb=()=>{})=>{const {code:c,role}=socket.data||{},r=rooms.get(c);if(!r||!r.started)return cb({error:"اتاق آماده نیست."});if(r.turnOrder[r.turnStep]!==role)return cb({error:"هنوز نوبت تو نیست."});const scene=story[r.sceneIndex],part=scene[role],choice=part?.choices?.[choiceIndex];if(!choice)return cb({error:"این انتخاب معتبر نیست."});r.history.push({sceneIndex:r.sceneIndex,role,roleName:role==="rasta"?"رستا":"سینا",choice:choice.text,reply:choice.reply,bond:choice.bond,at:Date.now()});r.bond+=choice.bond;r.turnStep++;if(r.turnStep>=r.turnOrder.length){r.turnStep=0;r.sceneIndex++;r.turnOrder=r.sceneIndex%2===0?["rasta","sina"]:["sina","rasta"];}send(r);cb({ok:true});});
socket.on("room:rejoin",({code:c,role},cb=()=>{})=>{const r=rooms.get(String(c||"").trim().toUpperCase());if(!r)return cb({error:"اتاق پیدا نشد؛ ممکن است کد اشتباه باشد."});if(!["rasta","sina"].includes(role))return cb({error:"نقش نامعتبر است."});const saved=r.players[role];if(!saved)return cb({error:"این نقش هنوز در این اتاق ثبت نشده است."});enter(socket,r,role,saved.name);cb({ok:true,code:r.code});});
socket.on("room:leave",()=>{const {code:c,role}=socket.data||{},r=rooms.get(c);if(r?.players[role]?.id===socket.id){r.players[role].id=null;socket.leave(c);send(r);}socket.data={};});
socket.on("disconnect",()=>{const {code:c,role}=socket.data||{},r=rooms.get(c);if(r?.players[role]?.id===socket.id){r.players[role].id=null;send(r);}});
});
app.get("/api/health",(_,res)=>res.json({ok:true,rooms:rooms.size}));
setInterval(()=>{const cutoff=Date.now()-7*24*60*60*1000;let changed=false;for(const [c,r] of rooms)if(r.updatedAt<cutoff){rooms.delete(c);changed=true;}if(changed)persist();},60*60*1000);
server.listen(PORT,()=>console.log(`Rasta & Sina is running on ${PORT}`));
