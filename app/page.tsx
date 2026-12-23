'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import Workspace from './workspace';
import { localWeightResult, withProfileWeight, type Weight, type WeightResult } from '../lib/weight-log';
import {pendingStore} from '../lib/training/outbox';
import {scopeKey} from '../lib/training/storage';
import {defaultProfiles,Profile,Entry,today,uid,getSupabase} from '../lib/data';
import {validateNutritionProfile} from '../lib/nutrition';
import {parseLocalBackup,updateLocalSettings, type LocalBackup} from '../lib/local-backup';
import {tabFromPath,tabPaths,validSelectedDay} from '../lib/tab-paths';
import type {AnalysisRequest,AnalysisResult} from '../lib/nutrition-analysis';
const db=getSupabase();
const messageOf=(error:unknown,fallback:string)=>error&&typeof error==='object'&&'message' in error&&typeof error.message==='string'?error.message:fallback;
export default function Home(){
 const [account,setAccount]=useState<string|null>(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState('');
 const [profiles,setProfiles]=useState<Profile[]>(defaultProfiles),[who,setWho]=useState('new'),[tab,setTabState]=useState('Dashboard'),[day,setDay]=useState(today());
 const [selectionReady,setSelectionReady]=useState(false);
 useEffect(()=>{
  setTabState(tabFromPath(window.location.pathname));
  try{const storedWho=sessionStorage.getItem('dailyfuel:selected-profile'),storedDay=sessionStorage.getItem('dailyfuel:selected-day');if(storedWho==='new'||storedWho==='ben')setWho(storedWho);if(storedDay&&validSelectedDay(storedDay))setDay(storedDay)}catch{}
  setSelectionReady(true);
  const onPop=()=>setTabState(tabFromPath(window.location.pathname));window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop);
 },[]);
 useEffect(()=>{if(!selectionReady)return;try{sessionStorage.setItem('dailyfuel:selected-profile',who);sessionStorage.setItem('dailyfuel:selected-day',day)}catch{}},[selectionReady,who,day]);
 const setTab:React.Dispatch<React.SetStateAction<string>>=useCallback(value=>{const next=typeof value==='function'?value(tab):value;const path=tabPaths[next];if(!path)return;if(window.location.pathname!==path)window.history.pushState(null,'',path);setTabState(next);window.scrollTo(0,0)},[tab]);
 const weightRevision = useRef(0);
 const [entries,setEntries]=useState<Entry[]>([]),[weights,setWeights]=useState<Weight[]>([]);
 const list=entries.filter(x=>x.profile_id===who&&x.date===day);
 const [authReady,setAuthReady]=useState(!db),[loadedAccount,setLoadedAccount]=useState<string|null>(null);
 const [loadFailure,setLoadFailure]=useState(''),[reloadVersion,setReloadVersion]=useState(0);
 const [localBackup,setLocalBackup]=useState<LocalBackup|null>(null),[importing,setImporting]=useState(false),[cloudNotice,setCloudNotice]=useState('');
 const [authPending,setAuthPending]=useState(false),[authMessage,setAuthMessage]=useState('');
 useEffect(()=>{
  if(!db){
   try{const x=parseLocalBackup(localStorage.getItem('dailyfuel'));if(x){setProfiles(x.profiles);setEntries(x.entries);setWeights(x.weights);}}catch{setError('อ่านข้อมูลในอุปกรณ์ไม่สำเร็จ ข้อมูลต้นฉบับยังอยู่ในเบราว์เซอร์')}
   return;
  }
  const {data:{subscription}}=db.auth.onAuthStateChange((_,session)=>{setAccount(session?.user?.id??null);setAuthReady(true)});
  return()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
  if(!db)return;
  if(!account){setProfiles(defaultProfiles);setEntries([]);setWeights([]);setLocalBackup(null);setLoadedAccount(null);return}
  let cancelled=false;
  const loadingRevision=weightRevision.current;
  setLoadFailure('');
  (async()=>{
   try{
    const defaults=defaultProfiles.map(profile=>({owner_id:account,slot:profile.id,name:profile.name,sex:profile.sex,age:profile.age,weight:profile.weight,height:profile.height,activity:profile.activity,body_fat:profile.body_fat,goal:profile.goal,adjustment:profile.adjustment,macro_plan:profile.macro_plan??'moderate'}));
    const bootstrap=await db.from('profiles').upsert(defaults,{onConflict:'owner_id,slot',ignoreDuplicates:true});
    if(bootstrap.error)throw bootstrap.error;
    // Fetch complete histories, including when an account exceeds the API page size.
    const client = db;
    async function loadHistory<T extends {id:string}>(table:'weights'|'entries',fields:string){
     const rows:T[]=[];
     let cursor:string|null=null;
     for(;;){
      let query=client.from(table).select(fields).eq('owner_id',account).order('id').limit(500);
      if(cursor)query=query.gt('id',cursor);
      const result=await query;
      if(result.error)throw result.error;
      const page=(result.data??[]) as unknown as T[];
      rows.push(...page);
      if(page.length<500)return rows;
      cursor=page[page.length-1].id;
     }
    }
    const [ps,es,ws]=await Promise.all([
     db.from('profiles').select('*').eq('owner_id',account),
     loadHistory<Entry>('entries','id,profile_id,date,meal,name,calories,protein,carbs,fat,nutrition_source,sodium_mg,total_sugar_g,free_sugar_g,portion_amount,portion_unit,ingredient_items'),
     loadHistory<Weight>('weights','*'),
    ]);
    if(ps.error)throw ps.error;
    if(cancelled)return;
    // A focus refresh started before the measurement committed. Read both tables again.
    if(loadingRevision!==weightRevision.current){setReloadVersion(value=>value+1);return}
    const lookup=new Map((ps.data||[]).map(profile=>[profile.id,profile.slot]));
    const loadedProfiles=(ps.data||[]).map(profile=>({...profile,id:profile.slot,dbid:profile.id}));
    if(!loadedProfiles.some(profile=>profile.id==='new')||!loadedProfiles.some(profile=>profile.id==='ben'))throw new Error('โหลดโปรไฟล์ไม่ครบ กรุณาลองอีกครั้ง');
    setProfiles(loadedProfiles);
    setEntries(es.map(entry=>({...entry,profile_id:lookup.get(entry.profile_id)||entry.profile_id})));
    setWeights(ws.map(entry=>({...entry,profile_id:lookup.get(entry.profile_id)||entry.profile_id})));
    // Only check legacy tables when this browser has a backup to migrate.
    let candidate:LocalBackup|null=null;
    if(!es.length&&!ws.length){
     try{
      const backup=parseLocalBackup(localStorage.getItem('dailyfuel'));
      if(backup){
       const checks=await Promise.all([
        db.from('import_receipts').select('fingerprint').eq('owner_id',account).limit(1),
        db.from('fitness_profile_versions').select('id').eq('owner_id',account).limit(1),
        db.from('recipes').select('id').eq('owner_id',account).limit(1),
        db.from('pantry_items').select('id').eq('owner_id',account).limit(1),
       ]);
       if(checks.every(check=>!check.error&&!check.data?.length))candidate=backup;
      }
     }catch{setCloudNotice('ข้อมูลเดิมในอุปกรณ์นี้ยังอยู่ แต่ยังอ่านเพื่อนำเข้าไม่ได้')}
    }
    if(cancelled)return;
    setLocalBackup(candidate);
    setLoadedAccount(account);
   }catch(error){if(!cancelled)setLoadFailure(messageOf(error,'โหลดข้อมูลจาก Supabase ไม่สำเร็จ'))}
  })();
  return()=>{cancelled=true};
 },[account,reloadVersion]);
 useEffect(()=>{
  if(!db||!account)return;
  let last=0;
  const refresh=()=>{if(document.visibilityState!=='visible'||Date.now()-last<5000)return;last=Date.now();setReloadVersion(value=>value+1)};
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[account]);
 async function importLocalData(){
  if(!db||!account||!localBackup||importing)return;
  setImporting(true);setError('');
  try{
   const {error}=await db.rpc('import_local_data',{payload:localBackup});
   if(error)throw error;
   setLocalBackup(null);setCloudNotice('นำเข้าข้อมูลเดิมแล้ว ข้อมูลต้นฉบับในอุปกรณ์ยังเก็บไว้');
   setLoadedAccount(null);setReloadVersion(value=>value+1);
  }catch(error){setError(messageOf(error,'นำเข้าข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง'))}
  finally{setImporting(false)}
 }
 async function analyzeNutrition(args:AnalysisRequest,signal:AbortSignal):Promise<AnalysisResult>{
  if(!db)throw new Error('กรุณาเข้าสู่ระบบเพื่อวิเคราะห์มื้อในบัญชี');
  const {data,error}=await db.auth.getSession();
  if(error||!data.session)throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
  const response=await fetch('/api/nutrition-analysis',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${data.session.access_token}`},body:JSON.stringify(args),signal});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'วิเคราะห์ไม่สำเร็จ กรุณาลองอีกครั้ง');
  return result;
 }
 async function signOut(){
  if(!db)return;
  if(account&&loadedAccount===account){
   try{
    const pending=await Promise.all(profiles.map(profile=>pendingStore.get(scopeKey({db,owner:account,person:dbid(profile.id)??profile.id}))));
    if(pending.some(Boolean)&&!window.confirm('ยังมีการฝึกรอซิงก์ ข้อมูลจะเก็บอยู่ในเครื่องนี้จนกว่าคุณจะเข้าสู่บัญชีเดิมและเปิด Training ของคนนั้นอีกครั้ง ออกจากระบบต่อไหม?'))return;
   }catch{
    if(!window.confirm('ตรวจสอบรายการรอซิงก์ในเครื่องไม่ได้ ต้องการออกจากระบบหรือไม่?'))return;
   }
  }
  setError('');setCloudNotice('');setPassword('');
  const {error}=await db.auth.signOut();if(error)setError(error.message);
 }
 const dbid=(slot:string)=>(profiles.find(x=>x.id===slot) as Profile&{dbid?:string})?.dbid;
 async function saveProfile(x:Profile):Promise<boolean>{
  const issues=validateNutritionProfile(x);
  if(Object.keys(issues).length){setError(Object.values(issues)[0]||'Please check your profile');return false}
  setError('');
  try{
   if(db){
    const {error}=await db.from('profiles').update({name:x.name,sex:x.sex,age:x.age,weight:x.weight,height:x.height,activity:x.activity,body_fat:x.body_fat,goal:x.goal,adjustment:x.adjustment,macro_plan:x.macro_plan??'moderate'}).eq('id',dbid(x.id)).select('id').single();
    if(error){setError(error.message);return false}
   }
   const a=profiles.map(y=>y.id===x.id?x:y);
   if(!db)updateLocalSettings(a,weights);
   setProfiles(a);
   return true;
  }catch{setError('บันทึกเป้าหมายไม่สำเร็จ กรุณาลองอีกครั้ง');return false}
 }
 async function addWeight(value:number):Promise<WeightResult>{
  const profile=profiles.find(p=>p.id===who);
  if(!profile||!Number.isFinite(value)||value<1||value>500||!Number.isInteger(value*10)){
   throw new Error('กรอกน้ำหนัก 1–500 kg ทศนิยมไม่เกิน 1 ตำแหน่ง');
  }
  const id=uid();
  let result:WeightResult;
  if(db){
   const profileId=dbid(who);
   if(!account||!profileId)throw new Error('กรุณาเข้าสู่ระบบอีกครั้ง');
   const {data,error}=await db.rpc('log_weight',{p_id:id,p_profile_id:profileId,p_date:day,p_weight:value});
   if(error||!data)throw new Error('บันทึกน้ำหนักไม่สำเร็จ กรุณาลองอีกครั้ง');
   if(typeof data.synced!=='boolean'||!Number.isFinite(data.profile_weight)||!data.recorded_at){
    throw new Error('ไม่สามารถตรวจสอบผลการบันทึกน้ำหนักได้');
   }
   result=data;
   weightRevision.current++;
  }else{
   result=localWeightResult(weights,profile,day,value);
  }
  const entry={id,profile_id:who,date:day,weight:value,recorded_at:result.recorded_at};
  if(!db){
   updateLocalSettings(withProfileWeight(profiles,who,result.profile_weight),[...weights,entry]);
  }
  setProfiles(previous=>withProfileWeight(previous,who,result.profile_weight));
  setWeights(previous=>previous.some(row=>row.id===id)?previous:[...previous,entry]);
  return result;
 }
 async function auth(signup:boolean){
  if(!db||authPending)return;
  setError('');setAuthMessage('');
  if(!email.trim()||password.length<6){setError('กรอกอีเมลและรหัสผ่านอย่างน้อย 6 ตัวอักษร');return}
  setAuthPending(true);
  try{
   if(signup){
    const {data,error}=await db.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}});
    if(error)throw error;
    setAuthMessage(data.session?'สร้างบัญชีแล้ว':'ตรวจอีเมลเพื่อยืนยันบัญชี แล้วกลับมาล็อกอินที่หน้านี้');
   }else{
    const {error}=await db.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;setPassword('');
   }
  }catch(error){setError(messageOf(error,'เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง'))}
  finally{setAuthPending(false)}
 }
 if(db&&(!authReady||(account&&loadedAccount!==account))){
  return <div className="cloud-state"><div className="cloud-state-card"><span className="eyebrow">DAILY FUEL · YOUR SHARED SPACE</span><h1>{loadFailure?'ยังโหลดข้อมูลไม่ได้':'กำลังเปิด Daily Fuel'}</h1><p role={loadFailure?'alert':'status'}>{loadFailure||'กำลังโหลดข้อมูลจาก Supabase'}</p>{loadFailure&&<div><button className="primary" onClick={()=>setReloadVersion(value=>value+1)}>ลองอีกครั้ง</button><button className="textbutton" onClick={signOut}>Sign out</button></div>}</div></div>;
 }


 return <Workspace training={{db,owner:account??'demo',person:dbid(who)??who}} onFitnessSaved={()=>{if(db)setLocalBackup(null)}} key={account??'local'} analyzeNutrition={analyzeNutrition} account={account} cloud={!!db} email={email} password={password} error={error} setEmail={setEmail} setPassword={setPassword} setError={setError} auth={auth} authPending={authPending} authMessage={authMessage} signOut={signOut} localImport={localBackup?{profiles:localBackup.profiles.length,entries:localBackup.entries.length,weights:localBackup.weights.length}:null} importing={importing} importLocalData={importLocalData} cloudNotice={cloudNotice} profiles={profiles} who={who} setWho={setWho} tab={tab} setTab={setTab} day={day} setDay={setDay} entries={list} mealHistory={entries} weights={weights} saveProfile={saveProfile} addWeight={addWeight}/>
}
