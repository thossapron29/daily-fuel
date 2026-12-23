'use client';

import {useEffect,useState, type Dispatch, type SetStateAction} from 'react';
import {AppNavigation, DashboardWeek, compactTitle} from './app-navigation';
import Avatar from './avatar';
import Brand from './brand';
import {BodyScaleIcon} from './section-icons';
import AiUsage from './monthly-usage';
import Training from './training/training';
import type {Scope} from '../lib/training/storage';
import {ArrowUpRight, ArrowRight, Plus, X, Settings, ChevronLeft, ChevronRight, ChevronDown, CalendarDays, Leaf, Check, LogOut} from 'lucide-react';
import NutritionOverview from './nutrition-overview';
import HouseholdDashboard from './household-dashboard';
import type {AnalysisRequest,AnalysisResult} from '../lib/nutrition-analysis';
import {type Profile, type Entry, today} from '../lib/data';
import FoodDiary from './food-journal';
import NutritionSettings from './nutrition-settings';

type Weight = {id:string;profile_id:string;date:string;weight:number};
type Setter<T> = Dispatch<SetStateAction<T>>;
type Props = {
  training:Scope; onFitnessSaved:()=>void;
  analyzeNutrition:(args:AnalysisRequest,signal:AbortSignal)=>Promise<AnalysisResult>;
  account:string|null; cloud:boolean; email:string; password:string; error:string;
  setEmail:Setter<string>; setPassword:Setter<string>; setError:Setter<string>;
  auth:(signup:boolean)=>Promise<void>; authPending:boolean; authMessage:string; signOut:()=>unknown;
  localImport:{profiles:number;entries:number;weights:number}|null; importing:boolean; importLocalData:()=>Promise<void>; cloudNotice:string;
  profiles:Profile[]; who:string; setWho:Setter<string>;
  tab:string; setTab:Setter<string>; day:string; setDay:Setter<string>;
  entries:Entry[]; mealHistory:Entry[]; weights:Weight[];
  weight:number; setWeight:Setter<number>;
  saveProfile:(profile:Profile)=>Promise<boolean>; addWeight:()=>Promise<void>;
};

const nutritionChat='https://chatgpt.com/c/6addb2bb-1bdc-83ec-bb70-f24d87244f8d';

export default function Workspace(props:Props) {
  const {account, cloud, email, password, error, setEmail, setPassword, setError, auth, authPending, authMessage, signOut, localImport, importing, importLocalData, cloudNotice,
    profiles, who, setWho, tab, setTab, day, setDay, entries, mealHistory, weights,
    weight, setWeight, saveProfile, addWeight} = props;
  const [online,setOnline]=useState(true);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    update();
    window.addEventListener('online',update);
    window.addEventListener('offline',update);
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)};
  },[]);
  const p = profiles.find(x=>x.id===who)!;
  const dateText = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric'}).format(new Date(day+'T12:00:00'));
  function changeDay(amount:number) {
    const d = new Date(day+'T12:00:00');
    d.setDate(d.getDate()+amount);
    setDay(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
  }
  const dashboard = tab==='Dashboard';
  const hasDay = ['Dashboard','Food diary','Weight log'].includes(tab);
  const mobileTitle = compactTitle(tab,day);
  function selectPerson(id:string) {
    if(who===id)return;
    setWeight(0);setError('');setWho(id);
  }

  if (cloud && !account) return <div className="auth">
    <div className="auth-art"><img src="/illustrations/kitchen-kindness-animated.svg" width="520" height="360" alt="ภาพวาดคนทำอาหารด้วยความใส่ใจ"/><h2>Good food.<br/>Better together.</h2></div>
    <form className="authbox" onSubmit={e=>{e.preventDefault();auth(false)}}>
      <Brand/><small>YOUR DAILY DOSE OF GOOD</small><h1>Welcome home.</h1><p>ใช้บัญชีเดียวกันเพื่อดูมื้ออาหารของนิวและเบ้นได้ทุกอุปกรณ์</p>
      <label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input required minLength={6} type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button disabled={authPending} className="primary" type="submit">{authPending?'Connecting…':'Sign in'} <ArrowRight size={17}/></button>
      <button disabled={authPending} type="button" className="secondary" onClick={()=>auth(true)}>Create account</button><p role="status">{error||authMessage}</p><small className="auth-local-note">ข้อมูลเดิมในอุปกรณ์ยังอยู่ หลังล็อกอินสามารถนำเข้าข้อมูลเดิมได้ใน Settings</small>
    </form>
  </div>;

  return <div className={dashboard?'shell dashboard-shell':'shell'}>
    <header className="topbar">
      <button className="brand-button" aria-label="Daily Fuel home" onClick={()=>setTab('Dashboard')}><Brand/></button>
      <AppNavigation tab={tab} navigate={setTab}/>
      <div className="top-actions">
        {dashboard&&<a className="dashboard-chat" href={nutritionChat} aria-label="บันทึกผ่าน ChatGPT"><span>บันทึกผ่าน ChatGPT</span><ArrowUpRight size={16}/></a>}
        <button className={'icon-button settings-button '+(['Settings','AI usage'].includes(tab)?'active':'')} aria-label="Settings" onClick={()=>setTab('Settings')}><Settings size={20}/></button>
        {!dashboard&&<span className="top-divider"/>}
        {dashboard?null:tab==='AI usage'?<div className="household-people" aria-label="แสดงทั้งสองโปรไฟล์">{profiles.map(profile=><span key={profile.id}><Avatar ben={profile.id==='ben'}/><span>{profile.name}</span></span>)}</div>:<div className="profile-switch" aria-label="Select profile">{profiles.map(profile=><button key={profile.id} aria-label={profile.name} className={who===profile.id?'chosen':''} aria-pressed={who===profile.id} onClick={()=>selectPerson(profile.id)}><Avatar ben={profile.id==='ben'}/><span>{profile.name}</span>{who===profile.id&&<Check size={12}/>}</button>)}</div>}
      </div>
    </header>

    <main className="content">
      {!dashboard&&<div className={`page-heading ${hasDay?'dated-heading':''}`}><div className="desktop-heading">
        <div className="eyebrow"><span/> A LITTLE BETTER, EVERY DAY</div>
        <h1>{tab==='AI usage'?'ค่าใช้จ่าย AI รายเดือน':tab==='Training'?'Training.':tab==='Overview'?'A little progress, every day.':tab==='Food diary'?'Your daily bites.':tab==='Weight log'?'Small steps, real progress.':'A little more about you.'}</h1>
        <p className="sub">{tab==='AI usage'?'ดูยอดการใช้ AI ของบัญชีนี้เทียบกับงบรายเดือน':tab==='Training'?`วางแผนและบันทึกการฝึกของ${p.name}`:tab==='Overview'?`ภาพรวมโภชนาการของ${p.name} ในจังหวะของตัวเอง`:tab==='Food diary'?'ดูมื้ออาหารและสารอาหารที่บันทึกไว้ในแต่ละวัน':tab==='Weight log'?'ค่อยๆ ดูแลตัวเอง ในจังหวะที่เป็นคุณ':'ปรับข้อมูลและเป้าหมายให้เหมาะกับตัวเอง'}</p>
      </div>
        {!hasDay&&<h1 className="mobile-title">{mobileTitle}</h1>}
        {tab==='Food diary'&&<a className="primary chat-action chat-meal-link" href={nutritionChat}>บันทึกผ่าน ChatGPT <ArrowUpRight size={17}/></a>}
      </div>}

      {cloudNotice&&<p className="cloud-notice" role="status">{cloudNotice}</p>}
      {tab==='Settings'&&localImport&&<section className="local-import"><div><span className="eyebrow">BRING YOUR GOOD DAYS WITH YOU</span><h3>นำเข้าข้อมูลเดิมจากอุปกรณ์นี้</h3><p>{localImport.profiles} โปรไฟล์ · {localImport.entries} รายการอาหาร · {localImport.weights} บันทึกน้ำหนัก</p><span>ย้ายสำเนาข้อมูลเดิมทั้งหมดเข้าบัญชีนี้ ต้นฉบับยังอยู่ในเบราว์เซอร์</span></div><button className="primary" disabled={importing} onClick={importLocalData}>{importing?'กำลังนำเข้า…':'นำเข้าข้อมูลเดิม'}</button></section>}
      {error&&<div className="alert" role="alert">{error}<button aria-label="Dismiss error" onClick={()=>setError('')}><X size={16}/></button></div>}
      {hasDay&&<div className="day-toolbar">
        <h1 className="mobile-title" data-weekday={dashboard && day!==today() || undefined}>{mobileTitle}</h1>
        <div className="day-picker">
        <button className="icon-button" aria-label="Previous day" onClick={()=>changeDay(-1)}><ChevronLeft size={17}/></button>
        <label className="date-label">
          {!dashboard&&<CalendarDays size={16}/>}
          <span className="full-date">{dashboard?new Date(day+'T12:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'}):`${day===today()?'Today, ':''}${dateText}`}</span>
          <span className="short-date">{new Date(day+'T12:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'})}</span>
          {dashboard&&<ChevronDown size={16}/>}
          <input aria-label="Select date" type="date" value={day} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/>
        </label>
        <button className="icon-button" aria-label="Next day" onClick={()=>changeDay(1)}><ChevronRight size={17}/></button>
      </div>
        {dashboard?<DashboardWeek day={day} onChange={setDay} entries={mealHistory}/>:<span className="day-note"><Leaf size={14}/> Your pace. Your progress.</span>}
      </div>}
      {tab==='Training'&&<Training key={props.training.person} scope={props.training} person={p} onSaved={props.onFitnessSaved}/>}
      {tab==='Overview'&&<NutritionOverview entries={mealHistory} profile={p} day={day} setDay={setDay} openDay={()=>setTab('Food diary')}/>}
      {dashboard&&<HouseholdDashboard
        profiles={profiles} entries={mealHistory} date={day} account={account} cloud={cloud}
        weights={weights} onAnalyze={props.analyzeNutrition}
        openDiary={person=>{selectPerson(person);setTab('Food diary')}}
        openWeights={person=>{selectPerson(person);setTab('Weight log')}}
        goToToday={()=>setDay(today())}
      />}

      {tab==='Food diary'&&<FoodDiary entries={entries} name={p.name} chatUrl={nutritionChat}/>}

      {tab==='Weight log'&&<section className="panel weight-panel"><div className="section-heading"><div><span className="eyebrow">ONE STEP AT A TIME</span><h2 className="card-title">บันทึกน้ำหนักของ{p.name}</h2><p className="weight-profile-hint">แสดงเฉพาะข้อมูลของ{p.name} · สลับคนได้ที่ด้านบน</p></div><BodyScaleIcon size={27}/></div>
        <form className="weight-form" onSubmit={e=>{e.preventDefault();addWeight()}}><label>น้ำหนักของ{p.name} (kg)<input required min="1" type="number" step="0.1" placeholder={String(p.weight)} value={weight||''} onChange={e=>setWeight(Number(e.target.value))}/></label><button className="primary"><Plus size={17}/> บันทึกน้ำหนัก</button></form>
        {weights.filter(x=>x.profile_id===who).length?weights.filter(x=>x.profile_id===who).sort((a,b)=>b.date.localeCompare(a.date)).map(x=><div className="entry" key={x.id}><span>{x.date}</span><b>{x.weight} <small>kg</small></b></div>):<div className="simple-empty"><Leaf size={30}/><p>เริ่มบันทึกน้ำหนัก แล้วค่อยๆ ดูความเปลี่ยนแปลงไปด้วยกัน</p></div>}
      </section>}

      {tab==='AI usage'&&<AiUsage db={props.training.db} onBack={()=>setTab('Settings')}/>}
      {tab==='Settings'&&<><button type="button" className="panel usage-link" onClick={()=>setTab('AI usage')}><span><b>ค่าใช้จ่าย AI รายเดือน</b><small>ดูยอดแผนฝึกและการวิเคราะห์อาหารของทั้งสองโปรไฟล์</small></span><ArrowRight size={20}/></button><section className="panel gpt-settings-link"><div><span className="eyebrow">ONE CHAT, TWO HAPPY PLATES</span><h2 className="card-title">Daily Fuel Plugin</h2><p>เชื่อม Plugin เพื่อเตรียมและบันทึกมื้อให้นิวกับเบ้น</p></div><a className="secondary" href="/gpt">ตั้งค่าการเชื่อมต่อ <ArrowRight size={16}/></a></section><NutritionSettings key={who} profile={p} onSave={saveProfile}/></>}

      <footer><Brand/><span>A little care goes a long way.</span><div><span className="sync-dot" style={cloud&&!online?{background:'var(--muted)'}:undefined}/><span>{cloud?(online?'Connected':'Offline'):'Saved on this device'}</span>{cloud&&<button className="textbutton" onClick={signOut}><LogOut size={13}/> Sign out</button>}</div></footer>
    </main>

  </div>;
}
