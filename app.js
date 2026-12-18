const SUPABASE_URL="https://gkifrpndtozifhbbyvxb.supabase.co";
const SUPABASE_KEY="sb_publishable_6SgyJFW9247-LcnKU6i8JA_8lzIYDeu";
const ADMIN_PASSWORD="king";
const ADMIN_KEY="gtaTrackerAdmin";
const adminRoute=/\/admin\/?$/.test(window.location.pathname);
let clusterMarkers=[];let db=null;try{if(window.supabase&&window.supabase.createClient)db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);}catch(e){console.error(e);}
let isEditor=sessionStorage.getItem(ADMIN_KEY)==="yes",properties=[],labels=[],map,markers=[],labelMarkers=[],labelMode=false,moveMode=false,moveProperty=null,cloudReady=false,legendItems=[],currentPage=1,visibleTypes=new Set(["house","business","mlo"]),labelsVisible=true,detailProperty=null,showFavorites=false,favorites=new Set(JSON.parse(localStorage.getItem("kccPropertyFavorites")||"[]"));
function byId(id){return document.getElementById(id)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function statusColor(p){return p.marker_color||({owned:"#ef5350",available:"#48bd70",pending:"#e7b644"}[p.status]||"#888888");}
function markerRadius(){return 3+((Math.max(1,Math.min(5,map?map.getZoom():2))-1)*0.625);}
function defaultLegend(){return [{id:"red",color:"#ef5350",description:"Owned / unavailable"},{id:"orange",color:"#ff8a00",description:"Needs review"},{id:"yellow",color:"#e7b644",description:"Pending"},{id:"green",color:"#48bd70",description:"Available"},{id:"cyan",color:"#00bcd4",description:"MLO"},{id:"blue",color:"#3988ff",description:"Business"},{id:"purple",color:"#9b59ff",description:"Reserved"},{id:"pink",color:"#ff55aa",description:"Special location"},{id:"white",color:"#ffffff",description:"Unclassified"},{id:"gray",color:"#888888",description:"Unknown"}];}
async function init(){
 try{const desktopMap=window.matchMedia("(min-width: 821px)").matches;map=L.map("map",{preferCanvas:true,zoomAnimation:true,fadeAnimation:true,markerZoomAnimation:true,zoomSnap:1,wheelPxPerZoomLevel:80,updateWhenIdle:true, ...(desktopMap?{maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1}: {})}).setView([0,0],2);L.tileLayer("https://assets.fivedock.dev/maps/styleatlas/{z}/{x}/{y}.jpg",{minZoom:1,maxZoom:5,noWrap:desktopMap,updateWhenIdle:true,keepBuffer:3,attribution:"Map tiles"}).addTo(map);if(desktopMap){const lockAtOverview=()=>{if(map.getZoom()<=1){map.dragging.disable();}else{map.dragging.enable();}};map.on("zoomend",lockAtOverview);lockAtOverview();}}
 catch(err){byId("connection").textContent="Map failed to initialize: "+err.message;return;}
 map.on("zoomend",()=>{markers.forEach(marker=>marker.setRadius(markerRadius()));renderMarkerClusters();});map.on("moveend",renderMarkerClusters);
 const legendControl=L.control({position:"topleft"});legendControl.onAdd=()=>{const wrap=L.DomUtil.create("div","leaflet-bar kcc-legend-control");const button=L.DomUtil.create("a","",wrap);button.href="#";button.id="legendButton";button.title="Open marker legend";button.setAttribute("role","button");button.setAttribute("aria-label","Open marker legend");button.textContent="Legend";L.DomEvent.disableClickPropagation(wrap);L.DomEvent.on(button,"click",e=>{L.DomEvent.preventDefault(e);openLegend();});return wrap;};legendControl.addTo(map);
 addMapFilterControl();
 map.on("click",e=>{
  if(!isEditor)return;
  if(moveMode&&moveProperty){moveSelectedProperty(e.latlng);return;}
  if(labelMode){let txt=prompt("Label text");if(txt){let raw=prompt("Label text size in pixels (8-32)","13");if(raw===null)return;let size=Math.max(8,Math.min(32,parseInt(raw,10)||13));addLabel({id:"label"+Date.now(),text:txt,font_size:size,lat:e.latlng.lat,lng:e.latlng.lng});}return;}
  openProperty(null,e.latlng);
 });
 ["search","typeFilter","activityFilter"].forEach(id=>{const el=byId(id);if(el){el.addEventListener("input",()=>{currentPage=1;render();});el.addEventListener("change",()=>{currentPage=1;render();});}});
 byId("allPropertiesTab").onclick=()=>{showFavorites=false;updateDirectoryTabs();currentPage=1;render();};
 byId("favoritesTab").onclick=()=>{showFavorites=true;updateDirectoryTabs();currentPage=1;render();};
 byId("clearFilters").onclick=()=>{byId("search").value="";byId("typeFilter").value="all";byId("activityFilter").value="all";showFavorites=false;updateDirectoryTabs();currentPage=1;render();};
 updateDirectoryTabs();
 byId("resetMap").addEventListener("click",()=>{map.setView([0,0],2);map.invalidateSize();byId("connection").textContent="Map view reset.";});
 byId("closeDetails").onclick=()=>byId("detailsDialog").close();byId("closeDetailsBottom").onclick=()=>byId("detailsDialog").close();
 byId("editDetail").onclick=()=>{if(detailProperty&&isEditor){byId("detailsDialog").close();openProperty(detailProperty);}};
 byId("locateDetail").onclick=()=>{if(detailProperty)locateProperty(detailProperty);};
 byId("favoriteDetail").onclick=()=>{if(detailProperty){toggleFavorite(detailProperty.id);updateDetailFavorite();render();}};
 byId("admin").onclick=()=>{if(isEditor){logout();return;}if(adminRoute)byId("adminDialog").showModal();else window.location.href="admin/";};
 byId("logout").onclick=logout;
 byId("labelMode").onclick=()=>{if(!isEditor)return;labelMode=!labelMode;moveMode=false;moveProperty=null;refreshModes();};
 byId("moveMode").onclick=()=>{if(!isEditor)return;moveMode=!moveMode;labelMode=false;moveProperty=null;refreshModes();};
 byId("loginForm").onsubmit=login;
 byId("cancelLogin").onclick=()=>{byId("adminDialog").close();if(adminRoute)window.location.href="../";};
 byId("cancel").onclick=()=>byId("propertyDialog").close();
 byId("form").onsubmit=saveProperty;byId("delete").onclick=deleteProperty;
 byId("closeLegend").onclick=()=>byId("legendDialog").close();byId("legendForm").onsubmit=saveLegendItem;byId("resetLegendForm").onclick=resetLegendForm;
 render();updateControls();if(adminRoute&&!isEditor)byId("adminDialog").showModal();await loadCloud();
}
function refreshModes(){
 byId("labelMode").textContent=labelMode?"Label mode: ON — click map":"Add Map Label";
 byId("moveMode").textContent=moveMode?(moveProperty?"Move: click destination":"Move: click a marker"):"Move Marker";
 byId("moveMode").classList.toggle("active-mode",moveMode);
}
function updateControls(){
 byId("admin").textContent=isEditor?"Admin: ON":"Admin Login";byId("logout").style.display=isEditor?"inline-block":"none";
 byId("labelMode").disabled=!isEditor;byId("moveMode").disabled=!isEditor;
 byId("connection").textContent=cloudReady?"Connected — shared property data loaded.":byId("connection").textContent||"Connecting to cloud storage…";
 document.body.classList.toggle("editor-mode",isEditor);refreshModes();
}
function login(e){e.preventDefault();if(byId("adminPassword").value!==ADMIN_PASSWORD){alert("Incorrect password.");return;}sessionStorage.setItem(ADMIN_KEY,"yes");isEditor=true;byId("adminDialog").close();byId("loginForm").reset();if(adminRoute){window.location.href="../";return;}updateControls();render();}
function logout(){sessionStorage.removeItem(ADMIN_KEY);isEditor=false;labelMode=false;moveMode=false;moveProperty=null;if(adminRoute){window.location.href="../";return;}updateControls();render();}
async function loadCloud(){
 if(!db){byId("connection").textContent="Cloud library unavailable; map is view-only.";return;}
 try{const p=await db.from("properties").select("*").order("name");const l=await db.from("map_labels").select("*");if(p.error||l.error)throw p.error||l.error;properties=p.data||[];labels=l.data||[];const legend=await db.from("map_legend").select("*").order("color");legendItems=legend.error?defaultLegend():legend.data||defaultLegend();cloudReady=true;byId("connection").textContent="Connected — shared property data loaded.";render();}
 catch(err){cloudReady=false;byId("connection").textContent="Cloud connection error: "+(err.message||String(err));console.error(err);render();}updateControls();
}
function openLegend(){renderLegend();byId("legendDialog").showModal();}
function renderLegend(){let host=byId("legendRows");host.innerHTML="";legendItems.forEach(item=>{let row=document.createElement("div");row.className="legend-row";row.innerHTML='<span class="legend-swatch" style="background:'+esc(item.color)+'"></span><span class="legend-description">'+esc(item.description)+'</span>'+(isEditor?'<button type="button" class="legend-edit">Edit</button><button type="button" class="legend-delete">×</button>':"");if(isEditor){row.querySelector(".legend-edit").onclick=()=>{byId("legendId").value=item.id;byId("legendColor").value=item.color;byId("legendDescription").value=item.description;byId("legendFormTitle").textContent="Edit legend item";};row.querySelector(".legend-delete").onclick=()=>deleteLegendItem(item.id);}host.appendChild(row);});byId("legendForm").style.display=isEditor?"block":"none";}
function resetLegendForm(){byId("legendForm").reset();byId("legendId").value="";byId("legendFormTitle").textContent="Add legend item";}
async function saveLegendItem(e){e.preventDefault();if(!isEditor)return;let id=byId("legendId").value||"legend-"+Date.now(),item={id,color:byId("legendColor").value,description:byId("legendDescription").value.trim()};let r=await db.from("map_legend").upsert(item);if(r.error){byId("legendNotice").textContent="Save failed: "+r.error.message;return;}const ix=legendItems.findIndex(x=>x.id===id);if(ix>=0)legendItems[ix]=item;else legendItems.push(item);resetLegendForm();renderLegend();byId("legendNotice").textContent="Legend saved."}
async function deleteLegendItem(id){if(!isEditor||!confirm("Delete this legend entry?"))return;let r=await db.from("map_legend").delete().eq("id",id);if(r.error){byId("legendNotice").textContent=r.error.message;return;}legendItems=legendItems.filter(x=>x.id!==id);renderLegend();}
function render(){
 if(!map)return;markers.forEach(m=>map.removeLayer(m));markers=[];let q=byId("search").value.trim().toLowerCase(),typeFilter=byId("typeFilter").value,activityFilter=byId("activityFilter").value,list=byId("list");
 const filtered=properties.filter(p=>{const type=String(p.type||"").trim().toLowerCase(),activity=String(p.activity_status||"unknown").trim().toLowerCase();const typeMatch=typeFilter==="all"||(typeFilter==="house"&&type.includes("house"))||(typeFilter==="business"&&type.includes("business"))||(typeFilter==="mlo"&&(type.includes("mlo")||type.includes("import")));const activityMatch=activityFilter==="all"||(activityFilter==="unknown"&&(!activity||activity==="unknown"))||(activityFilter==="active"&&activity==="active")||(activityFilter==="inactive"&&(activity==="inactive"||activity==="in active"));return(!q||String(p.name||"").toLowerCase().includes(q))&&typeMatch&&activityMatch&&(!showFavorites||favorites.has(String(p.id)));});
 byId("favoriteCount").textContent=favorites.size?"("+favorites.size+")":"";const counts={total:properties.length,owned:0,available:0,pending:0,business:0};
 properties.forEach(p=>{if(counts[p.status]!=null)counts[p.status]++;if(String(p.type).toLowerCase()==="business")counts.business++;});
 byId("statTotal").textContent=counts.total;byId("statOwned").textContent=counts.owned;byId("statAvailable").textContent=counts.available;byId("statPending").textContent=counts.pending;byId("statBusiness").textContent=counts.business;
 const pageSize=window.matchMedia("(min-width: 821px)").matches?20:10,totalPages=Math.max(1,Math.ceil(filtered.length/pageSize));currentPage=Math.min(currentPage,totalPages);
 const pageItems=filtered.slice((currentPage-1)*pageSize,currentPage*pageSize);list.innerHTML="";
 pageItems.forEach(p=>{let div=document.createElement("article");div.className="item property-card "+p.status;
 const image=p.screenshot_url?'<img class="property-thumb" src="'+esc(p.screenshot_url)+'" alt="">':'<div class="property-thumb property-placeholder">♛</div>';
 div.innerHTML=image+'<div class="property-card-copy"><div class="property-card-title"><b>'+esc(p.name)+'</b><button type="button" class="favorite-toggle '+(favorites.has(String(p.id))?'is-favorite':'')+'" aria-label="Toggle favorite">'+(favorites.has(String(p.id))?'★':'☆')+'</button></div><small>'+esc(p.type)+' · '+esc(p.status)+'<br>'+esc(p.owner||"Unassigned")+'</small><div class="property-card-actions"><button type="button" class="locate-property">Locate</button><button type="button" class="details-property">Details</button></div></div>';
 div.querySelector(".favorite-toggle").onclick=e=>{e.stopPropagation();toggleFavorite(p.id);render();};
 div.querySelector(".locate-property").onclick=e=>{e.stopPropagation();locateProperty(p);};
 div.querySelector(".details-property").onclick=e=>{e.stopPropagation();showDetails(p);};
 div.onclick=()=>locateProperty(p);list.appendChild(div);});
 const pagination=byId("pagination");pagination.innerHTML="";
 if(filtered.length){const summary=document.createElement("span");summary.className="page-summary";summary.textContent="Showing "+((currentPage-1)*pageSize+1)+"–"+Math.min(currentPage*pageSize,filtered.length)+" of "+filtered.length;pagination.appendChild(summary);}
 const controls=document.createElement("div");controls.className="page-controls";
 const addPageButton=(label,page,disabled,active=false)=>{const button=document.createElement("button");button.type="button";button.textContent=label;button.disabled=disabled;if(active)button.classList.add("current-page");button.onclick=()=>{currentPage=page;render();};controls.appendChild(button);};
 addPageButton("Previous",currentPage-1,currentPage===1);for(let n=1;n<=totalPages;n++)addPageButton(String(n),n,false,n===currentPage);addPageButton("Next",currentPage+1,currentPage===totalPages);pagination.appendChild(controls);
 properties.forEach(p=>{if(p.lat!=null&&p.lng!=null){let color=statusColor(p);let marker=L.circleMarker([p.lat,p.lng],{radius:markerRadius(),color:color,fillColor:color,fillOpacity:.95,weight:1}).addTo(map);
 let legendMeaning=legendItems.find(x=>x.color.toLowerCase()===color.toLowerCase());marker.bindTooltip((p.screenshot_url?'<img src="'+esc(p.screenshot_url)+'" alt="Property screenshot" style="display:block;width:170px;max-height:105px;object-fit:cover;border-radius:6px;margin-bottom:6px">':"")+"<b>"+esc(p.name)+"</b><br>"+esc(p.type)+" · "+esc(p.status)+"<br>Activity: "+esc(p.activity_status||"unknown")+"<br>Owner: "+esc(p.owner||"Unassigned")+(legendMeaning?"<br>"+esc(legendMeaning.description):""),{direction:"top",offset:[0,-8],sticky:true});
 marker.on("click",e=>{if(e.originalEvent)L.DomEvent.stopPropagation(e.originalEvent);if(isEditor&&moveMode){moveProperty=p;byId("connection").textContent="Selected "+p.name+". Click the new location on the map.";refreshModes();}else showDetails(p);});marker._propertyType=String(p.type||"").trim().toLowerCase();marker._propertyId=String(p.id);markers.push(marker);}});
 drawLabels();applyMapFilters();
}
function showDetails(p){
 if(!p)return;detailProperty=p;byId("detailName").textContent=p.name||"Unnamed property";byId("detailType").textContent=p.type||"—";
 byId("detailStatus").textContent=p.status||"—";byId("detailOwner").textContent=p.owner||"Unassigned";byId("detailPrice").textContent=p.price||"Not listed";
 byId("detailActivity").textContent=p.activity_status||"Unknown";byId("detailUpdated").textContent=p.updated_at?new Date(p.updated_at).toLocaleString():"Not recorded";
 byId("detailNotes").textContent=p.notes||"No notes added.";const detailImage=byId("detailScreenshot");detailImage.src=p.screenshot_url||"";detailImage.style.display=p.screenshot_url?"block":"none";byId("editDetail").style.display=isEditor?"inline-block":"none";updateDetailFavorite();byId("detailsDialog").showModal();
}
function updateDirectoryTabs(){byId("allPropertiesTab").classList.toggle("active",!showFavorites);byId("favoritesTab").classList.toggle("active",showFavorites);byId("directoryTitle").textContent=showFavorites?"Favorite Properties":"Property Directory";}
function toggleFavorite(id){id=String(id);if(favorites.has(id))favorites.delete(id);else favorites.add(id);localStorage.setItem("kccPropertyFavorites",JSON.stringify([...favorites]));updateDetailFavorite();}
function updateDetailFavorite(){if(!detailProperty)return;const b=byId("favoriteDetail");if(b){const saved=favorites.has(String(detailProperty.id));b.textContent=saved?"★ Saved":"☆ Save favorite";b.classList.toggle("is-favorite",saved);}}
function locateProperty(p){
 if(!p||p.lat==null||p.lng==null){alert("This property does not have map coordinates yet.");return;}
 const type=String(p.type||"").toLowerCase();
 const group=type.includes("house")?"house":type.includes("business")?"business":(type.includes("mlo")||type.includes("import"))?"mlo":null;
 if(group&&!visibleTypes.has(group)){visibleTypes.add(group);applyMapFilters();}
 byId("detailsDialog").open&&byId("detailsDialog").close();
 map.flyTo([Number(p.lat),Number(p.lng)],Math.max(map.getZoom(),4.5),{animate:true,duration:1.15});
 const marker=markers.find(m=>m._propertyId===String(p.id));
 if(marker){setTimeout(()=>{if(map.hasLayer(marker)){marker.openTooltip();setTimeout(()=>marker.closeTooltip(),2600);}},500);}
}
function addMapFilterControl(){
 const wrap=byId("legendMapFilters");
 if(!wrap)return;
 const icons={house:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5M9.5 21v-7h5v7"/></svg>',business:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V4h10v17M14 9h6v12M8 8h2M8 12h2M8 16h2M17 13h1M17 17h1M2 21h20"/></svg>',mlo:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 10-9 10L3 12 12 2Z M12 7v10M7 12h10"/></svg>',labels:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5v6l10 10 8-8L11 3H5a2 2 0 0 0-2 2Z M7.5 7.5h.01"/></svg>'};
 const items=[["house","Houses"],["business","Businesses"],["mlo","MLO"],["labels","Labels"]];
 wrap.innerHTML="";
 items.forEach(([key,label])=>{
  const button=document.createElement("button");
  button.type="button";button.className="kcc-map-filter-button";button.dataset.filter=key;button.title=label;button.setAttribute("aria-label",label);
  button.innerHTML=icons[key]+'<span class="filter-name">'+label+'</span>';
  button.addEventListener("click",()=>{
   if(key==="labels")labelsVisible=!labelsVisible;
   else if(visibleTypes.has(key))visibleTypes.delete(key);
   else visibleTypes.add(key);
   applyMapFilters();
  });
  wrap.appendChild(button);
 });
 updateMapFilterControl();
}
function updateMapFilterControl(){
 document.querySelectorAll(".kcc-map-filter-button").forEach(button=>{
  const key=button.dataset.filter;
  const active=key==="labels"?labelsVisible:visibleTypes.has(key);
  button.classList.toggle("active",active);
  button.setAttribute("aria-pressed",String(active));
  const label=key==="mlo"?"MLO":key[0].toUpperCase()+key.slice(1);
  button.title=(active?"Hide ":"Show ")+label;
  button.setAttribute("aria-label",(active?"Hide ":"Show ")+label);
 });
}
function renderMarkerClusters(){
 if(!map)return;
 clusterMarkers.forEach(cluster=>map.removeLayer(cluster));clusterMarkers=[];
 const visible=markers.filter(marker=>{
  const type=marker._propertyType;
  return (type.includes("house")&&visibleTypes.has("house"))||
   (type.includes("business")&&visibleTypes.has("business"))||
   ((type.includes("mlo")||type.includes("import"))&&visibleTypes.has("mlo"));
 });
 const groups=[],threshold=map.getZoom()>=5?0:20;
 visible.forEach(marker=>{
  const point=map.latLngToLayerPoint(marker.getLatLng());
  let group=groups.find(g=>{const center=g.points.reduce((sum,p)=>sum.add(p.point),L.point(0,0)).divideBy(g.points.length);return center.distanceTo(point)<threshold;});
  if(!group){group={points:[]};groups.push(group);}
  group.points.push({marker,point});
 });
 markers.forEach(marker=>{if(map.hasLayer(marker))map.removeLayer(marker);});
 groups.forEach(group=>{
  if(group.points.length===1){group.points[0].marker.addTo(map);return;}
  const bounds=L.latLngBounds(group.points.map(p=>p.marker.getLatLng()));
  const diameter=Math.max(12,Math.round((markerRadius()+1)*2+4));
  const cluster=L.marker(bounds.getCenter(),{icon:L.divIcon({className:"kcc-marker-cluster-wrap",html:'<span class="kcc-marker-cluster" style="width:'+diameter+'px;height:'+diameter+'px"><span>'+group.points.length+'</span></span>',iconSize:[diameter,diameter],iconAnchor:[diameter/2,diameter/2]})});
  cluster.on("click",e=>{if(e.originalEvent)L.DomEvent.stopPropagation(e.originalEvent);const nextZoom=Math.min(5,Math.max(map.getZoom()+1,map.getBoundsZoom(bounds)));if(nextZoom>map.getZoom())map.flyToBounds(bounds,{maxZoom:nextZoom,padding:[28,28],duration:.5});else cluster.openTooltip();});
  cluster.addTo(map);clusterMarkers.push(cluster);
 });
}
function applyMapFilters(){
 if(!map)return;
 renderMarkerClusters();
 labelMarkers.forEach(marker=>{
  if(labelsVisible&&!map.hasLayer(marker))marker.addTo(map);
  if(!labelsVisible&&map.hasLayer(marker))map.removeLayer(marker);
 });
 updateMapFilterControl();
}
function drawLabels(){
 if(!map)return;labelMarkers.forEach(m=>map.removeLayer(m));labelMarkers=[];
 labels.forEach(l=>{
  const fontSize=Math.max(8,Math.min(32,Number(l.font_size)||13));
  let marker=L.marker([l.lat,l.lng],{draggable:isEditor,icon:L.divIcon({className:"custom-map-label",html:'<span style="font-size:'+fontSize+'px">'+esc(l.text)+'</span>',iconSize:null})}).addTo(map);
  marker.bindTooltip(esc(l.text),{direction:"top",sticky:true});
  if(isEditor){
   marker.bindPopup('<div class="label-admin-actions"><b>'+esc(l.text)+'</b><div style="display:flex;gap:6px;margin-top:8px"><button type="button" class="edit-map-label">Edit</button><button type="button" class="delete-map-label">Delete</button></div></div>');
   marker.on("popupopen",()=>{
    const popup=marker.getPopup().getElement();
    const editButton=popup.querySelector(".edit-map-label"),deleteButton=popup.querySelector(".delete-map-label");
    editButton.onclick=()=>{
     const nextText=prompt("Edit label text",l.text);if(nextText===null)return;
     const nextSizeRaw=prompt("Label text size in pixels (8-32)",String(fontSize));if(nextSizeRaw===null)return;
     const nextSize=Math.max(8,Math.min(32,parseInt(nextSizeRaw,10)||fontSize));
     updateLabel(l.id,{text:nextText.trim()||l.text,font_size:nextSize});
     marker.closePopup();
    };
    deleteButton.onclick=()=>{marker.closePopup();deleteLabel(l.id,l.text);};
   });
   marker.on("dragend",()=>{const pos=marker.getLatLng();updateLabel(l.id,{lat:pos.lat,lng:pos.lng});});
  }
  labelMarkers.push(marker);
 });
}
async function deleteLabel(id,labelText){
 if(!isEditor||!confirm('Delete the map label "'+labelText+'"?'))return;
 const r=await db.from("map_labels").delete().eq("id",id);
 if(r.error){alert("Label delete failed: "+r.error.message);return;}
 await loadCloud();
}
async function updateLabel(id,changes){
 if(!isEditor)return;const r=await db.from("map_labels").update(changes).eq("id",id);
 if(r.error){alert("Label update failed: "+r.error.message);return;}await loadCloud();
}
async function moveSelectedProperty(point){
 if(!moveProperty)return;let selected=moveProperty;let r=await db.from("properties").update({lat:point.lat,lng:point.lng,updated_at:new Date().toISOString()}).eq("id",selected.id);
 if(r.error){alert("Move failed: "+r.error.message);return;}moveProperty=null;moveMode=false;refreshModes();await loadCloud();byId("connection").textContent="Moved "+selected.name+" to its new map location.";
}
function openProperty(p,point){
 if(!isEditor){if(p){let details="<b>"+esc(p.name)+"</b><br>"+esc(p.type)+" · "+esc(p.status)+"<br>Owner: "+esc(p.owner||"Unassigned")+(p.price?"<br>Price: "+esc(p.price):"")+(p.notes?"<br>"+esc(p.notes):"");L.popup().setLatLng([p.lat,p.lng]).setContent(details).openOn(map);}return;}
 let d=byId("propertyDialog");byId("id").value=p?p.id:"";byId("name").value=p?p.name:"";byId("type").value=p?p.type:"House";byId("statusSelect").value=p?p.status:"available";byId("activityStatus").value=p&&p.activity_status?p.activity_status:"unknown";if(p&&!Array.from(byId("type").options).some(o=>o.value===p.type)){let opt=document.createElement("option");opt.value=p.type;opt.textContent=p.type;byId("type").appendChild(opt);} byId("owner").value=p?p.owner||"":"";byId("price").value=p?p.price||"":"";byId("notes").value=p?p.notes||"":"";byId("markerColor").value=p&&p.marker_color?p.marker_color:"";byId("screenshot").value="";byId("removeScreenshot").checked=false;const currentShot=byId("currentScreenshot");currentShot.src=p&&p.screenshot_url?p.screenshot_url:"";currentShot.style.display=p&&p.screenshot_url?"block":"none";d.dataset.currentScreenshot=p&&p.screenshot_url?p.screenshot_url:"";d.dataset.lat=point?point.lat:p&&p.lat!=null?p.lat:"";d.dataset.lng=point?point.lng:p&&p.lng!=null?p.lng:"";byId("delete").style.display=p?"inline-block":"none";d.showModal();
}
async function saveProperty(e){
 e.preventDefault();if(!isEditor)return;
 let id=byId("id").value,d=byId("propertyDialog"),color=byId("markerColor").value;
 let screenshotUrl=byId("removeScreenshot").checked?null:(d.dataset.currentScreenshot||null);
 const file=byId("screenshot").files[0];
 if(file){
  if(!file.type.startsWith("image/")){alert("Please choose an image file.");return;}
  if(file.size>8*1024*1024){alert("Screenshot must be 8 MB or smaller.");return;}
  byId("connection").textContent="Uploading screenshot…";
  const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
  const path="properties/"+(id||"prop"+Date.now())+"/"+Date.now()+"."+ext;
  const upload=await db.storage.from("property-images").upload(path,file,{upsert:true,contentType:file.type});
  if(upload.error){alert("Screenshot upload failed: "+upload.error.message+" — create the property-images bucket and storage policies first.");return;}
  screenshotUrl=db.storage.from("property-images").getPublicUrl(path).data.publicUrl;
 }
 let obj={id:id||"prop"+Date.now(),name:byId("name").value.trim(),type:byId("type").value,status:byId("statusSelect").value,activity_status:byId("activityStatus").value,owner:byId("owner").value.trim(),price:byId("price").value.trim(),notes:byId("notes").value.trim(),marker_color:color||null,lat:d.dataset.lat===""?null:Number(d.dataset.lat),lng:d.dataset.lng===""?null:Number(d.dataset.lng),updated_at:new Date().toISOString()};if(screenshotUrl!==null||byId("removeScreenshot").checked)obj.screenshot_url=screenshotUrl;
 let r=await db.from("properties").upsert(obj);if(r.error){alert("Save failed: "+r.error.message);return;}d.close();loadCloud();
}
async function deleteProperty(){let id=byId("id").value;if(isEditor&&id&&confirm("Delete property?")){let r=await db.from("properties").delete().eq("id",id);if(r.error)alert(r.error.message);else{byId("propertyDialog").close();loadCloud();}}}
async function addLabel(label){let r=await db.from("map_labels").insert(label);if(r.error)alert("Label save failed: "+r.error.message);else loadCloud();}
init();