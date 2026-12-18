const SUPABASE_URL="https://gkifrpndtozifhbbyvxb.supabase.co";
const SUPABASE_KEY="sb_publishable_6SgyJFW9247-LcnKU6i8JA_8lzIYDeu";
const ADMIN_PASSWORD="king"; // Simple convenience gate only; visible in public source.
const ADMIN_KEY="gtaTrackerAdmin";
const adminRoute=/\/admin\/?$/.test(window.location.pathname);
let db=null;try{if(window.supabase&&window.supabase.createClient)db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);}catch(e){console.error(e);}
let isEditor=sessionStorage.getItem(ADMIN_KEY)==="yes",properties=[],labels=[],map,markers=[],labelMarkers=[],labelMode=false,cloudReady=false;
function byId(id){return document.getElementById(id)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
async function init(){
 try{map=L.map("map").setView([0,0],2);L.tileLayer("https://assets.fivedock.dev/maps/styleatlas/{z}/{x}/{y}.jpg",{minZoom:1,maxZoom:5,attribution:"Map tiles"}).addTo(map);}
 catch(err){byId("connection").textContent="Map failed to initialize: "+err.message;return;}
 map.on("click",e=>{if(!isEditor)return;if(labelMode){let txt=prompt("Label text");if(txt)addLabel({id:"label"+Date.now(),text:txt,lat:e.latlng.lat,lng:e.latlng.lng});return;}openProperty(null,e.latlng);});
 byId("search").oninput=render;byId("status").onchange=render;
 byId("admin").onclick=()=>{if(isEditor){logout();return;}if(adminRoute)byId("adminDialog").showModal();else window.location.href="admin/";};
 byId("logout").onclick=logout;
 byId("labelMode").onclick=()=>{if(!isEditor)return;labelMode=!labelMode;byId("labelMode").textContent=labelMode?"Label mode: ON (click map)":"Add Map Label";};
 byId("loginForm").onsubmit=login;
 byId("cancelLogin").onclick=()=>{byId("adminDialog").close();if(adminRoute)window.location.href="../";};
 byId("cancel").onclick=()=>byId("propertyDialog").close();
 byId("form").onsubmit=saveProperty;byId("delete").onclick=deleteProperty;
 render();updateControls();
 if(adminRoute&&!isEditor)byId("adminDialog").showModal();
 await loadCloud();
}
function updateControls(){
 byId("admin").textContent=isEditor?"Admin: ON":"Admin Login";
 byId("logout").style.display=isEditor?"inline-block":"none";
 byId("labelMode").disabled=!isEditor;
 byId("connection").textContent=cloudReady?"Connected — shared property data loaded.":byId("connection").textContent||"Connecting to cloud storage…";
 document.body.classList.toggle("editor-mode",isEditor);
}
function login(e){e.preventDefault();if(byId("adminPassword").value!==ADMIN_PASSWORD){alert("Incorrect password.");return;}sessionStorage.setItem(ADMIN_KEY,"yes");isEditor=true;byId("adminDialog").close();byId("loginForm").reset();if(adminRoute){window.location.href="../";return;}updateControls();render();}
function logout(){sessionStorage.removeItem(ADMIN_KEY);isEditor=false;labelMode=false;if(adminRoute){window.location.href="../";return;}updateControls();render();}
async function loadCloud(){
 if(!db){byId("connection").textContent="Cloud library unavailable; map is view-only.";return;}
 try{const p=await db.from("properties").select("*").order("name");const l=await db.from("map_labels").select("*");if(p.error||l.error)throw p.error||l.error;properties=p.data||[];labels=l.data||[];cloudReady=true;byId("connection").textContent="Connected — shared property data loaded.";render();}
 catch(err){cloudReady=false;byId("connection").textContent="Cloud connection error: "+(err.message||String(err));console.error(err);render();}
 updateControls();
}
function render(){
 if(!map)return;markers.forEach(m=>map.removeLayer(m));markers=[];let q=byId("search").value.toLowerCase(),filter=byId("status").value,list=byId("list");list.innerHTML="";
 properties.filter(p=>(!q||[p.name,p.owner,p.notes].join(" ").toLowerCase().includes(q))&&(filter==="all"||p.status===filter)).forEach(p=>{
  let div=document.createElement("div");div.className="item "+p.status;div.innerHTML="<b>"+esc(p.name)+"</b><br><small>"+esc(p.type)+" · "+esc(p.status)+" · "+esc(p.owner||"Unassigned")+"</small>";div.onclick=()=>openProperty(p);list.appendChild(div);
  if(p.lat!=null&&p.lng!=null){let color={owned:"#ef5350",available:"#48bd70",pending:"#e7b644"}[p.status]||"#888";let marker=L.circleMarker([p.lat,p.lng],{radius:8,color,fillColor:color,fillOpacity:.9}).addTo(map);marker.bindPopup("<b>"+esc(p.name)+"</b><br>"+esc(p.owner||"Unassigned"));marker.on("click",()=>openProperty(p));markers.push(marker);}
 });drawLabels();
}
function drawLabels(){
 if(!map)return;labelMarkers.forEach(m=>map.removeLayer(m));labelMarkers=[];
 labels.forEach(l=>{let marker=L.marker([l.lat,l.lng],{icon:L.divIcon({className:"custom-map-label",html:"<span>"+esc(l.text)+"</span>",iconSize:null})}).addTo(map);
 if(isEditor)marker.on("click",async()=>{if(confirm("Delete this label?")){let r=await db.from("map_labels").delete().eq("id",l.id);if(r.error)alert(r.error.message);else loadCloud();}});labelMarkers.push(marker);});
}
function openProperty(p,point){
 if(!isEditor){if(p){let details="<b>"+esc(p.name)+"</b><br>"+esc(p.type)+" · "+esc(p.status)+"<br>Owner: "+esc(p.owner||"Unassigned")+(p.price?"<br>Price: "+esc(p.price):"")+(p.notes?"<br>"+esc(p.notes):"");L.popup().setLatLng([p.lat,p.lng]).setContent(details).openOn(map);}return;}
 let d=byId("propertyDialog");byId("id").value=p?p.id:"";byId("name").value=p?p.name:"";byId("type").value=p?p.type:"House";byId("statusSelect").value=p?p.status:"available";byId("owner").value=p?p.owner||"":"";byId("price").value=p?p.price||"":"";byId("notes").value=p?p.notes||"":"";d.dataset.lat=point?point.lat:p&&p.lat!=null?p.lat:"";d.dataset.lng=point?point.lng:p&&p.lng!=null?p.lng:"";byId("delete").style.display=p?"inline-block":"none";d.showModal();
}
async function saveProperty(e){
 e.preventDefault();if(!isEditor)return;let id=byId("id").value,d=byId("propertyDialog"),obj={id:id||"prop"+Date.now(),name:byId("name").value.trim(),type:byId("type").value,status:byId("statusSelect").value,owner:byId("owner").value.trim(),price:byId("price").value.trim(),notes:byId("notes").value.trim(),lat:d.dataset.lat===""?null:Number(d.dataset.lat),lng:d.dataset.lng===""?null:Number(d.dataset.lng),updated_at:new Date().toISOString()};
 let r=await db.from("properties").upsert(obj);if(r.error){alert("Save failed: "+r.error.message);return;}d.close();loadCloud();
}
async function deleteProperty(){let id=byId("id").value;if(isEditor&&id&&confirm("Delete property?")){let r=await db.from("properties").delete().eq("id",id);if(r.error)alert(r.error.message);else{byId("propertyDialog").close();loadCloud();}}}
async function addLabel(label){let r=await db.from("map_labels").insert(label);if(r.error)alert("Label save failed: "+r.error.message);else loadCloud();}
init();