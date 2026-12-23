'use client';

import {useEffect,useState, type Dispatch, type SetStateAction} from 'react';
import {AppNavigation, DayStrip, JournalDate, compactTitle} from './app-navigation';
import Avatar from './avatar';
import Brand from './brand';
import WeightLog from './weight-journal';
import {dateAt, shiftDays} from '../lib/overview';
import AiUsage from './monthly-usage';
import Training from './training/training';
import type {Scope} from '../lib/training/storage';
import {ArrowUpRight, ArrowRight, X, Settings, ChevronLeft, ChevronRight, ChevronDown, Check, LogOut} from 'lucide-react';
import NutritionOverview from './nutrition-overview';
import HouseholdDashboard from './household-dashboard';
import type {AnalysisRequest,AnalysisResult} from '../lib/nutrition-analysis';
import {type Profile, type Entry, today} from '../lib/data';
import FoodDiary from './food-journal';
import SettingsPage from './settings-page';
import type { AddWeight, Weight } from '../lib/weight-log';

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
  saveProfile:(profile:Profile)=>Promise<boolean>; addWeight:AddWeight;
};

const nutritionChat='https://chatgpt.com/c/6addb2bb-1bdc-83ec-bb70-f24d87244f8d';

export default function Workspace(props:Props) {
  const {account, cloud, email, password, error, setEmail, setPassword, setError, auth, authPending, authMessage, signOut, localImport, importing, importLocalData, cloudNotice,
    profiles, who, setWho, tab, setTab, day, setDay, entries, mealHistory, weights,
    saveProfile, addWeight} = props;
  const [online,setOnline]=useState(true);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    update();
    window.addEventListener('online',update);
    window.addEventListener('offline',update);
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)};
  },[]);
  const p = profiles.find(x=>x.id===who)!;
  const changeDay = (amount: number) => setDay(shiftDays(day, amount));
  const dashboard = tab==='Dashboard';
  const settings = tab==='Settings';
  const weightLog = tab==='Weight log';
  const hasDay = dashboard || weightLog || tab==='Food diary';
  const dailyPage = hasDay || tab==='Overview';
  const mobileTitle = compactTitle(tab,day);
  function selectPerson(id:string) {
    if(who===id)return;
    setError('');setWho(id);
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

  return <div className={dailyPage?'shell daily-shell':settings?'shell settings-shell':'shell'}>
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
      {!dailyPage&&!settings&&<div className="page-heading">
        <div className="desktop-heading">
          <div className="eyebrow"><span/> A LITTLE BETTER, EVERY DAY</div>
          <h1>{tab==='AI usage'?'ค่าใช้จ่าย AI รายเดือน':'Training.'}</h1>
          <p className="sub">{tab==='AI usage'?'ดูยอดการใช้ AI ของบัญชีนี้เทียบกับงบรายเดือน':`วางแผนและบันทึกการฝึกของ${p.name}`}</p>
        </div>
        <h1 className="mobile-title">{mobileTitle}</h1>
      </div>}

      {cloudNotice&&<p className="cloud-notice" role="status">{cloudNotice}</p>}
      {error&&<div className="alert" role="alert">{error}<button aria-label="Dismiss error" onClick={()=>setError('')}><X size={16}/></button></div>}
      {hasDay&&<div className={dashboard ? "day-toolbar" : "day-toolbar personal-toolbar"}>
        <h1 className="mobile-title" data-weekday={dashboard && day!==today() || undefined}>{mobileTitle}</h1>
        <div className="day-picker">
          <button className="icon-button" aria-label="Previous day" onClick={()=>changeDay(-1)}><ChevronLeft size={17}/></button>
          {dashboard ? <label className="date-label">
            <span className="full-date">{dateAt(day).toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</span>
            <span className="short-date">{dateAt(day).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit',timeZone:'UTC'})}</span>
            <ChevronDown size={16}/>
            <input aria-label="Select date" type="date" value={day} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/>
          </label> : <JournalDate key={tab} day={day} onChange={setDay} records={weightLog ? weights : mealHistory}
            profileId={who} weightLog={weightLog}/>}
          <button className="icon-button" aria-label="Next day" onClick={()=>changeDay(1)}><ChevronRight size={17}/></button>
        </div>
        {dashboard && <DayStrip day={day} onChange={setDay} records={mealHistory}/>}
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

      {tab==='Food diary'&&<FoodDiary key={`${who}:${day}`} entries={entries} profile={p} date={day} chatUrl={nutritionChat}
        account={account} cloud={cloud} onAnalyze={props.analyzeNutrition}/>}

      {weightLog&&<WeightLog key={who} profile={p} weights={weights} day={day} setDay={setDay} addWeight={addWeight}/>}

      {tab==='AI usage'&&<AiUsage db={props.training.db} onBack={()=>setTab('Settings')}/>}
      {settings&&<SettingsPage
        profile={p} onSave={saveProfile} openUsage={()=>setTab('AI usage')}
        localImport={localImport} importing={importing} importLocalData={importLocalData}
        cloud={cloud} online={online} signOut={signOut}
      />}

      {!settings&&<footer><Brand/><span>A little care goes a long way.</span><div><span className="sync-dot" style={cloud&&!online?{background:'var(--muted)'}:undefined}/><span>{cloud?(online?'Connected':'Offline'):'Saved on this device'}</span>{cloud&&<button className="textbutton" onClick={signOut}><LogOut size={13}/> Sign out</button>}</div></footer>}
    </main>

  </div>;
}
