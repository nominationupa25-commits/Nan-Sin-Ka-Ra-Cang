import React, { useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate, Link, useNavigate, useParams } from "react-router-dom";
import {
  CarFront, MapPin, House, Clock3, Route as RouteIcon, Bell,
  CheckCircle2, Play, Pause, LogOut, Plus, Pencil, Trash2,
  Menu, X, ChevronRight, Radio, Users, Settings, ExternalLink
} from "lucide-react";
import { supabase } from "./lib/supabase";
import { milesBetween, etaMinutes } from "./lib/geo";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";

const carIcon = new L.Icon({
  iconUrl: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25,41], iconAnchor: [12,41], popupAnchor: [1,-34], shadowSize: [41,41]
});

function App() {
  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/login" element={<Login />} />
    <Route path="/driver" element={<RequireAuth><DriverDashboard /></RequireAuth>} />
    <Route path="/public/:houseId" element={<PublicView />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

function Landing() {
  return <div className="landing">
    <div className="hero">
      <div className="brandMark"><CarFront size={38}/><MapPin size={18} className="pin"/></div>
      <div>
        <h1>Coming To You</h1>
        <p>Live Pickup &amp; Delivery Tracking</p>
      </div>
    </div>
    <div className="featureGrid">
      <Feature text="Only 2 Driver Accounts"/>
      <Feature text="Live Location • ETA • Distance"/>
      <Feature text="Up to 200 Public Viewers"/>
      <Feature text="3-Step Status + Arrived"/>
    </div>
    <div className="landingActions">
      <Link className="btn primary big" to="/login">Driver Login</Link>
      <Link className="btn secondary big" to="/public/demo">View Demo</Link>
    </div>
    <div className="flowCard">
      <h2>How the customer view works</h2>
      <div className="flow">
        <Step n="1" title="Current Place" text="See where the driver is now."/>
        <Step n="2" title="After This" text="See what happens before your stop."/>
        <Step n="3" title="Coming To You" text="Get live ETA, distance and messages."/>
        <Step n="4" title="Arrived" text="Automatically changes when the driver arrives."/>
      </div>
    </div>
  </div>;
}

function Feature({text}) { return <div className="feature"><CheckCircle2 size={20}/> {text}</div>; }
function Step({n,title,text}) { return <div className="flowStep"><b>{n}</b><div><strong>{title}</strong><span>{text}</span></div></div>; }

function Login() {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const nav=useNavigate();

  async function login(e){
    e.preventDefault(); setBusy(true); setError("");
    const {error} = await supabase.auth.signInWithPassword({email,password});
    setBusy(false);
    if(error) setError(error.message);
    else nav("/driver");
  }
  return <div className="authPage">
    <form className="authCard" onSubmit={login}>
      <div className="brandMark small"><CarFront/></div>
      <h1>Driver Login</h1>
      <p>Only authorized drivers can control the trip.</p>
      <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {error && <div className="error">{error}</div>}
      <button className="btn primary big" disabled={busy}>{busy ? "Signing in..." : "Login"}</button>
      <Link to="/" className="backLink">← Back</Link>
    </form>
  </div>;
}

function RequireAuth({children}) {
  const [session,setSession]=useState(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);
  if(loading) return <Loading/>;
  return session ? children : <Navigate to="/login" replace />;
}

function Loading(){ return <div className="loading">Loading Coming To You…</div>; }

function DriverDashboard(){
  const [houses,setHouses]=useState([]);
  const [trip,setTrip]=useState(null);
  const [stops,setStops]=useState([]);
  const [page,setPage]=useState("home");
  const [menu,setMenu]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [showAdd,setShowAdd]=useState(false);

  async function load(){
    const {data:hs}=await supabase.from("houses").select("*").order("owner_name");
    setHouses(hs||[]);
    const {data:t}=await supabase.from("trips").select("*").eq("is_active",true).order("created_at",{ascending:false}).limit(1).maybeSingle();
    setTrip(t||null);
    if(t){
      const {data:ss}=await supabase.from("trip_stops").select("*, houses(*)").eq("trip_id",t.id).order("stop_order");
      setStops(ss||[]);
    } else setStops([]);
  }

  useEffect(()=>{load();},[]);
  useEffect(()=>{
    const ch=supabase.channel("driver-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"trips"},load)
      .on("postgres_changes",{event:"*",schema:"public",table:"trip_stops"},load)
      .on("postgres_changes",{event:"*",schema:"public",table:"houses"},load)
      .subscribe();
    return ()=>supabase.removeChannel(ch);
  },[]);

  async function startTrip(){
    setBusy(true); setMessage("");
    let active=trip;
    if(!active){
      const {data,error}=await supabase.from("trips").insert({status:"active",is_active:true}).select().single();
      if(error){setMessage(error.message);setBusy(false);return;}
      active=data;
      if(stops.length===0){setMessage("Add at least one house first.");setBusy(false);return;}
    } else {
      await supabase.from("trips").update({status:"active",is_active:true}).eq("id",active.id);
    }
    await load(); setBusy(false);
  }

  async function setTripStatus(status){
    if(!trip) return;
    setBusy(true);
    await supabase.from("trips").update({status,updated_at:new Date().toISOString()}).eq("id",trip.id);
    await load(); setBusy(false);
  }

  async function updateGPS(){
    if(!trip){setMessage("Start a trip first.");return;}
    if(!navigator.geolocation){setMessage("GPS is not available on this device.");return;}
    navigator.geolocation.getCurrentPosition(async pos=>{
      const lat=pos.coords.latitude, lng=pos.coords.longitude;
      await supabase.from("trips").update({current_lat:lat,current_lng:lng,updated_at:new Date().toISOString()}).eq("id",trip.id);
      await syncPublicState(lat,lng);
      setMessage("GPS updated.");
      await load();
    },err=>setMessage(err.message),{enableHighAccuracy:true,timeout:15000,maximumAge:5000});
  }

  async function syncPublicState(lat=trip?.current_lat,lng=trip?.current_lng){
    if(!trip) return;
    for(const s of stops){
      const next=stops.find(x=>x.stop_order===s.stop_order+1);
      let distance=null, eta=null;
      if(lat!=null && lng!=null && next?.houses?.latitude!=null){
        distance=milesBetween(lat,lng,next.houses.latitude,next.houses.longitude);
        eta=etaMinutes(distance);
      }
      await supabase.from("public_trip_views").upsert({
        house_id:s.house_id,trip_id:trip.id,status:s.status,
        driver_lat:lat,driver_lng:lng,
        current_place_name:stops.find(x=>x.status==="current")?.houses?.owner_name || "Trip in progress",
        next_place_name:next?.houses?.owner_name || "Your house",
        next_place_address:next?.houses?.address || s.houses?.address,
        eta_minutes: s.status==="arrived" ? 0 : eta,
        distance_miles: s.status==="arrived" ? 0 : distance,
        message: s.status==="arrived" ? "We have arrived at your house." :
          s.status==="coming" ? "We are coming to your house now." :
          "After this, we will come to your house.",
        updated_at:new Date().toISOString()
      },{onConflict:"house_id"});
    }
  }

  async function completeStop(stop){
    if(!trip) return;
    await supabase.from("trip_stops").update({status:"completed",updated_at:new Date().toISOString()}).eq("id",stop.id);
    const next=stops.find(s=>s.stop_order===stop.stop_order+1);
    if(next) await supabase.from("trip_stops").update({status:"current",updated_at:new Date().toISOString()}).eq("id",next.id);
    await load();
  }

  async function changeStopStatus(stop,status){
    await supabase.from("trip_stops").update({status,updated_at:new Date().toISOString()}).eq("id",stop.id);
    await load();
  }

  async function deleteHouse(id){
    if(!confirm("Delete this house?")) return;
    await supabase.from("houses").delete().eq("id",id);
    await load();
  }

  async function logout(){await supabase.auth.signOut();}

  const current=stops.find(s=>["current","coming"].includes(s.status));
  const next=stops.find(s=>s.status==="waiting");

  return <div className="appShell">
    <header className="topbar">
      <button className="iconBtn" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
      <div className="topBrand"><CarFront/><b>Coming To You</b></div>
      <button className="iconBtn" onClick={logout}><LogOut/></button>
    </header>
    {menu && <aside className="drawer">
      <button onClick={()=>{setPage("home");setMenu(false)}}>Home</button>
      <button onClick={()=>{setPage("stops");setMenu(false)}}>Stops</button>
      <button onClick={()=>{setPage("map");setMenu(false)}}>Live Map</button>
      <button onClick={()=>{setPage("houses");setMenu(false)}}>Houses</button>
      <button onClick={()=>{setPage("notifications");setMenu(false)}}>Notifications</button>
      <button onClick={()=>{setPage("settings");setMenu(false)}}>Settings</button>
    </aside>}

    <main className="content">
      {message && <div className="notice">{message}</div>}
      {page==="home" && <Home trip={trip} current={current} next={next} startTrip={startTrip} setTripStatus={setTripStatus} updateGPS={updateGPS} busy={busy} stops={stops}/>}
      {page==="stops" && <Stops stops={stops} changeStopStatus={changeStopStatus} completeStop={completeStop}/>}
      {page==="houses" && <Houses houses={houses} showAdd={showAdd} setShowAdd={setShowAdd} deleteHouse={deleteHouse} load={load}/>}
      {page==="map" && <LiveMap trip={trip} stops={stops}/>}
      {page==="notifications" && <Notifications/>}
      {page==="settings" && <Settings/>}
    </main>
    <nav className="bottomNav">
      <button className={page==="home"?"active":""} onClick={()=>setPage("home")}><House/>Home</button>
      <button className={page==="stops"?"active":""} onClick={()=>setPage("stops")}><RouteIcon/>Stops</button>
      <button className={page==="map"?"active":""} onClick={()=>setPage("map")}><MapPin/>Map</button>
      <button className={page==="houses"?"active":""} onClick={()=>setPage("houses")}><Users/>Houses</button>
      <button className={page==="settings"?"active":""} onClick={()=>setPage("settings")}><Settings/>More</button>
    </nav>
  </div>;
}

function Home({trip,current,next,startTrip,setTripStatus,updateGPS,busy,stops}){
  const eta=current?.eta_minutes;
  const distance=current?.distance_miles;
  return <section>
    <div className="welcome card"><div className="avatar"><CarFront/></div><div><span>Hello, Driver</span><h2>{trip?.status==="active"?"Trip Active":"Ready to Start"}</h2></div><Radio className={trip?.status==="active"?"live":""}/></div>
    <div className="grid2">
      <InfoCard icon={<MapPin/>} title="Current Location" value={current?.houses?.address || "GPS not updated"}/>
      <InfoCard icon={<House/>} title="Next Stop" value={next?.houses?.owner_name || current?.houses?.owner_name || "No stop"}/>
      <InfoCard icon={<Clock3/>} title="ETA" value={eta!=null ? `${eta} min` : "—"}/>
      <InfoCard icon={<MapPin/>} title="Distance" value={distance!=null ? `${distance.toFixed(1)} mi` : "—"}/>
    </div>
    <div className="card">
      <div className="sectionTitle"><span>Trip Status</span><span className={`status ${trip?.status||"idle"}`}>{trip?.status||"READY"}</span></div>
      <div className="actions">
        {!trip || trip.status==="done" ? <button className="btn primary" onClick={startTrip} disabled={busy}><Play/> Start Trip</button> :
          trip.status==="paused" ? <button className="btn primary" onClick={()=>setTripStatus("active")} disabled={busy}><Play/> Resume</button> :
          <button className="btn secondary" onClick={()=>setTripStatus("paused")} disabled={busy}><Pause/> Pause</button>}
        <button className="btn gps" onClick={updateGPS}>Update GPS</button>
      </div>
    </div>
    <div className="card">
      <div className="sectionTitle"><span>Stops</span><Link to="/driver">Live</Link></div>
      {stops.length===0 ? <Empty text="Add houses and build your route."/> : stops.slice(0,5).map((s,i)=><div className="miniStop" key={s.id}><span className="num">{i+1}</span><div><b>{s.houses?.owner_name}</b><small>{s.status}</small></div><ChevronRight/></div>)}
    </div>
  </section>;
}

function InfoCard({icon,title,value}){return <div className="infoCard card"><div className="infoIcon">{icon}</div><small>{title}</small><strong>{value}</strong></div>;}
function Empty({text}){return <div className="empty">{text}</div>;}

function Stops({stops,changeStopStatus,completeStop}){
 return <section><PageTitle title="Today's Stops" icon={<RouteIcon/>}/><div className="card">
   {stops.length===0?<Empty text="No stops yet."/>:stops.map((s,i)=><div className="stopRow" key={s.id}>
     <div className={`stopNum ${s.status}`}>{i+1}</div>
     <div className="stopMain"><b>{s.houses?.owner_name}</b><span>{s.houses?.address}</span><small>{labelStatus(s.status)}</small></div>
     <div className="stopActions">
       {s.status==="current" && <button className="tiny blue" onClick={()=>changeStopStatus(s,"coming")}>Coming</button>}
       {["current","coming"].includes(s.status) && <button className="tiny green" onClick={()=>completeStop(s)}>Arrived</button>}
     </div>
   </div>)}
 </div></section>;
}
function labelStatus(s){return ({completed:"✓ Completed",current:"● Current Place",coming:"🚗 Coming To You",waiting:"Waiting",arrived:"✓ Arrived"})[s]||s;}

function Houses({houses,showAdd,setShowAdd,deleteHouse,load}){
 return <section><PageTitle title="Houses" icon={<House/>} action={<button className="roundBtn" onClick={()=>setShowAdd(true)}><Plus/></button>}/>
   <div className="card">
   {houses.length===0?<Empty text="No houses yet. Add your first customer house."/>:houses.map(h=><div className="houseRow" key={h.id}>
     <div className="houseIcon"><House/></div><div><b>{h.owner_name}</b><span>{h.address}</span><small>Public View: <code>/public/{h.id}</code></small></div>
     <div className="rowActions"><button className="iconSmall" onClick={()=>navigator.clipboard?.writeText(`${location.origin}/public/${h.id}`)}><ExternalLink/></button><button className="iconSmall danger" onClick={()=>deleteHouse(h.id)}><Trash2/></button></div>
   </div>)}</div>
   {showAdd && <AddHouse onClose={()=>setShowAdd(false)} onSaved={async()=>{setShowAdd(false);await load()}}/>}
 </section>;
}
function AddHouse({onClose,onSaved}){
 const [name,setName]=useState(""); const [address,setAddress]=useState(""); const [lat,setLat]=useState(""); const [lng,setLng]=useState(""); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
 async function save(e){e.preventDefault();setBusy(true);setError("");const {error}=await supabase.from("houses").insert({owner_name:name,address,latitude:lat?Number(lat):null,longitude:lng?Number(lng):null});if(error)setError(error.message);else await onSaved();setBusy(false);}
 return <div className="modalBack"><form className="modal" onSubmit={save}><div className="modalHead"><h2>Add House / Stop</h2><button type="button" className="iconBtn" onClick={onClose}><X/></button></div>
 <label>House / Owner Name *<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Smith House"/></label>
 <label>Destination Address *<input required value={address} onChange={e=>setAddress(e.target.value)} placeholder="123 Maple Rd, City, ST"/></label>
 <div className="grid2"><label>Latitude<input value={lat} onChange={e=>setLat(e.target.value)} placeholder="33.7488"/></label><label>Longitude<input value={lng} onChange={e=>setLng(e.target.value)} placeholder="-84.3880"/></label></div>
 <p className="hint">GPS coordinates make the live distance and map more accurate.</p>
 {error&&<div className="error">{error}</div>}<button className="btn primary big" disabled={busy}>{busy?"Saving…":"Save House"}</button><button type="button" className="btn secondary big" onClick={onClose}>Cancel</button>
 </form></div>;
}

function PageTitle({title,icon,action}){return <div className="pageTitle"><div>{icon}<h1>{title}</h1></div>{action}</div>;}

function LiveMap({trip,stops}){
 const center=trip?.current_lat&&trip?.current_lng?[trip.current_lat,trip.current_lng]:[33.7488,-84.3880];
 return <section><PageTitle title="Trip Map" icon={<MapPin/>}/><div className="mapCard"><MapContainer center={center} zoom={12} scrollWheelZoom={true} style={{height:"62vh",minHeight:360}}>
   <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
   {trip?.current_lat&&trip?.current_lng&&<Marker position={[trip.current_lat,trip.current_lng]} icon={carIcon}><Popup>Driver current location</Popup></Marker>}
   {stops.filter(s=>s.houses?.latitude&&s.houses?.longitude).map(s=><Marker key={s.id} position={[s.houses.latitude,s.houses.longitude]}><Popup>{s.houses.owner_name}</Popup></Marker>)}
 </MapContainer></div></section>;
}

function Notifications(){
 const [items,setItems]=useState([]);
 useEffect(()=>{load();const ch=supabase.channel("notifications-live").on("postgres_changes",{event:"*",schema:"public",table:"notifications"},load).subscribe();return()=>supabase.removeChannel(ch)},[]);
 async function load(){const {data}=await supabase.from("notifications").select("*").order("created_at",{ascending:false}).limit(30);setItems(data||[]);}
 return <section><PageTitle title="Notifications" icon={<Bell/>}/><div className="card">{items.length===0?<Empty text="No notifications yet."/>:items.map(n=><div className="notification" key={n.id}><Bell/><div><b>{n.message}</b><small>{new Date(n.created_at).toLocaleString()}</small></div></div>)}</div></section>;
}
function Settings(){return <section><PageTitle title="Settings" icon={<Settings/>}/><div className="card settings"><h3>Coming To You</h3><p>Public customer pages are login-free. Each customer opens their own public house page directly.</p><div className="settingLine"><span>Driver accounts</span><b>2 authorized accounts</b></div><div className="settingLine"><span>Customer login</span><b>Not required</b></div><div className="settingLine"><span>Realtime updates</span><b>Supabase Realtime</b></div></div></section>;}

function PublicView(){
 const {houseId}=useParams();
 const [view,setView]=useState(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 async function load(){
   setLoading(true);
   const {data,error}=await supabase.rpc("get_public_trip_view",{p_house_id:houseId});
   if(error){setError(error.message);setView(null)} else setView(Array.isArray(data)?data[0]:data);
   setLoading(false);
 }
 useEffect(()=>{
   if(houseId==="demo"){setView({owner_name:"Smith House",address:"123 Maple Rd, City, ST",status:"coming",driver_lat:33.7488,driver_lng:-84.3880,current_place_name:"Johnson House",next_place_name:"Smith House",next_place_address:"123 Maple Rd, City, ST",eta_minutes:8,distance_miles:2.4,message:"We are coming to your house now.",updated_at:new Date().toISOString()});setLoading(false);return;}
   load();
   const ch=supabase.channel(`public-house-${houseId}`).on("postgres_changes",{event:"*",schema:"public",table:"public_trip_views",filter:`house_id=eq.${houseId}`},load).subscribe();
   return ()=>supabase.removeChannel(ch);
 },[houseId]);
 if(loading)return <Loading/>;
 if(error)return <div className="publicPage"><div className="publicCard error">{error}</div></div>;
 if(!view)return <div className="publicPage"><div className="publicCard"><h1>No active trip</h1><p>Your driver has not started the trip yet.</p></div></div>;
 return <div className="publicPage">
   <div className="publicHeader"><div className="brandMark small"><CarFront/></div><div><b>Coming To You</b><span>Live Pickup &amp; Delivery Tracking</span></div><span className="livePill">LIVE</span></div>
   <div className="publicHero"><House/><div><small>Your House</small><h1>{view.owner_name}</h1><p>{view.address}</p></div></div>
   <div className="statusFlow">
    <PublicStep done={view.status==="completed"||view.status==="arrived"} active={view.status==="current"} title="STEP 1 — Current Place" text={view.current_place_name ? `Driver is currently at ${view.current_place_name}.` : "Driver is on the route."}/>
    <PublicStep done={["coming","arrived"].includes(view.status)} active={view.status==="current"} title="STEP 2 — After This" text="After this, we will come to your house."/>
    <PublicStep done={view.status==="arrived"} active={view.status==="coming"} title="STEP 3 — Coming To You" text={view.status==="coming"?"We are coming to your house now.":"We will come to your house next."}/>
   </div>
   <div className="publicStats"><Stat icon={<Clock3/>} label="Estimated Arrival" value={view.status==="arrived"?"Arrived":`${view.eta_minutes ?? "—"} minutes`}/><Stat icon={<MapPin/>} label="Distance" value={view.status==="arrived"?"0 miles":`${view.distance_miles ?? "—"} miles`}/></div>
   <div className={`arrival ${view.status==="arrived"?"arrived":""}`}><CheckCircle2/><div><b>{view.status==="arrived"?"ARRIVED":"Driver is on the way"}</b><span>{view.message}</span></div></div>
   <div className="publicNotice"><Bell/><div><b>Automatic Updates</b><span>This page updates automatically when the driver changes location, status, ETA, distance, or notification message.</span></div></div>
   <div className="publicMap">{view.driver_lat&&view.driver_lng?<MapContainer center={[view.driver_lat,view.driver_lng]} zoom={12} style={{height:300}} scrollWheelZoom={false}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Marker position={[view.driver_lat,view.driver_lng]} icon={carIcon}><Popup>Driver</Popup></Marker></MapContainer>:<div className="mapPlaceholder">Driver location will appear here.</div>}</div>
   <small className="updated">Last update: {new Date(view.updated_at).toLocaleTimeString()}</small>
 </div>;
}
function PublicStep({done,active,title,text}){return <div className={`publicStep ${done?"done":""} ${active?"active":""}`}><div className="stepDot">{done?<CheckCircle2/>:active?<Radio/>:<span>+</span>}</div><div><b>{title}</b><p>{text}</p></div></div>;}
function Stat({icon,label,value}){return <div className="publicStat">{icon}<small>{label}</small><b>{value}</b></div>;}

export default App;
