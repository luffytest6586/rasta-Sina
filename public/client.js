const socket=io();let role=null,roomCode=null,roomState=null;
const $=id=>document.getElementById(id),roleFa=r=>r==="rasta"?"رستا":"سینا",faNum=n=>String(n).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[d]);
function show(id){["home","lobby","game"].forEach(x=>$(x).classList.toggle("hidden",x!==id));}
function error(msg){$("homeError").textContent=msg;}
function displayName(){return $("playerName").value.trim()||(role==="rasta"?"رستا":"سینا");}
document.querySelectorAll(".role-card").forEach(b=>b.onclick=()=>{document.querySelectorAll(".role-card").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");role=b.dataset.role;error("");});
function remember(){localStorage.setItem("rsRoom",JSON.stringify({code:roomCode,role}));}
function enterResult(res){if(res.error)return error(res.error);roomCode=res.code;remember();$("roomCodeView").textContent=roomCode;if(roomState?.code===res.code&&roomState.started){show("game");render(roomState);}else show("lobby");}
$("createBtn").onclick=()=>{if(!role)return error("اول یکی از نقش‌های رستا یا سینا را انتخاب کن.");socket.emit("room:create",{role,name:displayName()},enterResult);};
$("joinBtn").onclick=()=>{if(!role)return error("اول نقش خودت را انتخاب کن.");const code=$("roomCode").value.trim().toUpperCase();if(code.length!==6)return error("کد اتاق باید ۶ حرف یا عدد باشد.");socket.emit("room:join",{code,role,name:displayName()},enterResult);};
$("rejoinBtn").onclick=()=>{try{const old=JSON.parse(localStorage.getItem("rsRoom"));if(!old)return;role=old.role;roomCode=old.code;socket.emit("room:rejoin",old,res=>{if(res.error)return error(res.error);remember();show("lobby");});}catch(e){error("اطلاعات بازی قبلی پیدا نشد.");}};
if(localStorage.getItem("rsRoom"))$("rejoinBtn").classList.remove("hidden");
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);$("copyCode").textContent="کپی شد ✓";setTimeout(()=>$("copyCode").textContent="کپی کد",1600);}catch(e){$("copyCode").textContent=roomCode;}};
socket.on("room:update",s=>{roomState=s;roomCode=s.code;$("roomCodeView").textContent=s.code;$("gameCode").textContent=s.code;for(const r of ["rasta","sina"]){const p=s.players[r],el=$(r+"Status");el.classList.toggle("ready",!!p);el.innerHTML=(r==="rasta"?"♕ رستا":"⚜ سینا")+"<span>"+(p?"✓ "+escapeHtml(p.name)+(p.connected?" · آنلاین":" · اتصال قطع شده"):"در انتظار بازیکن...")+"</span>";}if(s.started){show("game");render(s);}else show("lobby");});
function render(s){$("gameCode").textContent=s.code;$("bondValue").textContent=faNum(s.bond);$("bondFill").style.width=Math.min(100,s.bond/32*100)+"%";renderHistory(s.history);
if(s.finished){renderEnding(s);return;}
$("ending").classList.add("hidden");$("choices").innerHTML="";$("turnWait").classList.add("hidden");
$("chapter").textContent=s.scene.title;$("place").textContent=s.scene.place;$("location").textContent=s.scene.place;$("scene").dataset.mood=s.scene.mood;$("sceneCaption").textContent=s.scene.title;
const active=s.turn,myTurn=active===role,part=s.scene[active];$("speaker").textContent=roleFa(active)+(active==="rasta"?" · پرنسس":" · جنتلمن");$("storyText").textContent=part.text;$("turnLabel").textContent=myTurn?"✧ نوبت توست": "در انتظار انتخاب "+roleFa(active);
$("turnLabel").classList.toggle("mine",myTurn);
const last=s.history[s.history.length-1];$("lastChoice").classList.toggle("hidden",!last);if(last)$("lastChoice").textContent=roleFa(last.role)+" انتخاب کرد: «"+last.choice+"»";
if(myTurn){part.choices.forEach((choice,i)=>{const b=document.createElement("button");b.className="choice";b.innerHTML='<span class="heart">♡</span><span>'+escapeHtml(choice.text)+'</span>';b.onclick=()=>{document.querySelectorAll(".choice").forEach(x=>x.disabled=true);socket.emit("turn:choose",{choiceIndex:i},res=>{if(res.error){alert(res.error);document.querySelectorAll(".choice").forEach(x=>x.disabled=false);}});};$("choices").appendChild(b);});}
else $("turnWait").classList.remove("hidden");
}
function renderEnding(s){$("chapter").textContent="پایان داستان";$("place").textContent="طلوعی برای دو قلب";$("location").textContent="قصر · سپیده‌دم";$("scene").dataset.mood="sunrise";$("speaker").textContent="♡ رستا و سینا";$("storyText").textContent="آن‌ها بالاخره فهمیدند سرنوشت چیزی نیست که دیگران برایشان بنویسند؛ سرنوشت را می‌شود با عشق و شجاعت از نو ساخت."; $("choices").innerHTML="";$("turnWait").classList.add("hidden");$("lastChoice").classList.add("hidden");$("ending").classList.remove("hidden");const endings={"true-love":["پایان · عشق تا همیشه","پیوند قلب‌هایتان آن‌قدر محکم شد که هیچ تاج و دیواری نتوانست جدایتان کند. شما آینده‌ای آزاد و عاشقانه ساختید."],"new-beginning":["پایان · آغاز دوباره","شما راهی تازه انتخاب کردید؛ راهی که در آن اعتماد و همراهی از هر عنوانی ارزشمندتر است."],"open-road":["پایان · جاده‌ی ناشناخته","قصه‌تان هنوز پر از ناشناخته‌هاست؛ اما این بار هر دو آزادید و کنار هم قدم برمی‌دارید."]};const e=endings[s.ending]||endings["new-beginning"];$("endingTitle").textContent=e[0];$("endingText").textContent=e[1];}
function renderHistory(items){const list=$("historyList");list.innerHTML="";if(!items.length){list.textContent="هنوز انتخابی ثبت نشده است.";return;}items.forEach((h,i)=>{const el=document.createElement("div");el.className="history-item";el.innerHTML='<b>'+faNum(i+1)+'. '+roleFa(h.role)+'</b><span>'+escapeHtml(h.choice)+'</span><small>'+escapeHtml(h.reply)+'</small>';list.appendChild(el);});}
$("historyToggle").onclick=()=>{$("historyList").classList.toggle("hidden");};
$("leaveBtn").onclick=()=>{socket.emit("room:leave");show("home");};
$("restartBtn").onclick=()=>{$("historyList").classList.remove("hidden");$("historyList").scrollIntoView({behavior:"smooth",block:"nearest"});};
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
