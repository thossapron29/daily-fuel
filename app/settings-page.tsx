'use client';

import { useState } from 'react';
import { ArrowUpRight, ChartColumn, Check, ChevronRight, CloudUpload, LogOut, MessageCircle, SlidersHorizontal, Target, UserRound } from 'lucide-react';
import { goalOption, macroOption, macroTargets, target, type Profile } from '../lib/nutrition';
import { nutritionNumber as number } from '../lib/nutrition-insights';
import { useAppearance } from './appearance';
import Avatar from './avatar';
import NutritionSettings, { type EditorTab } from './nutrition-settings';

type Props = {
  profile: Profile;
  onSave: (profile: Profile) => Promise<boolean>;
  openUsage: () => void;
  localImport: {profiles: number; entries: number; weights: number} | null;
  importing: boolean;
  importLocalData: () => Promise<void>;
  cloud: boolean;
  online: boolean;
  signOut: () => unknown;
};

const themes = [
  { id: 'system', label: 'ตามระบบ' },
  { id: 'light', label: 'สว่าง' },
  { id: 'dark', label: 'มืด' },
] as const;

function AppearancePicker() {
  const {mode, choose} = useAppearance();
  return (
    <section aria-labelledby="appearance-title">
      <h2 id="appearance-title">การแสดงผล</h2>
      <div className="settings-group theme-options" role="group" aria-labelledby="appearance-title">
        {themes.map(({id, label}) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => choose(id)}>
            <span aria-hidden="true" className={`theme-preview preview-${id}`}>
              <span className="sample-screen"><i/><i/></span>
              {id === 'system' && <span className="sample-screen sample-night"><i/><i/></span>}
            </span>
            <span>{label}</span>
            <span className="theme-check" aria-hidden="true">{mode === id && <Check size={14} strokeWidth={3}/>}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function ProfileSettings({ profile, onSave }: Pick<Props, 'profile' | 'onSave'>) {
  const [editor, setEditor] = useState<EditorTab | null>(null);
  const [saved, setSaved] = useState(false);
  const macros = macroTargets(profile);
  const plan = macroOption(profile.macro_plan);
  const goal = goalOption(profile.goal);
  const options = [
    { id: 'body', label: 'ข้อมูลส่วนตัว', icon: UserRound, value: `${profile.age} ปี · ${profile.weight} kg · ${profile.height} cm` },
    { id: 'goal', label: 'เป้าหมายพลังงาน', icon: Target, value: goal.description },
    { id: 'macros', label: 'สัดส่วนสารอาหาร', icon: SlidersHorizontal, value: plan.description },
  ] as const;
  return (
    <section aria-labelledby="settings-person">
      <div className="settings-group profile-group">
        <div className="profile-summary">
          <Avatar ben={profile.id === 'ben'}/>
          <div>
            <h2 id="settings-person">{profile.name}</h2>
            <strong>{number(target(profile))}</strong> <small>kcal / วัน</small>
          </div>
        </div>
        <dl className="profile-macros">
          <div><dt>โปรตีน</dt><dd>{number(macros.protein)} <small>g</small></dd></div>
          <div><dt>คาร์บ</dt><dd>{number(macros.carbs)} <small>g</small></dd></div>
          <div><dt>ไขมัน</dt><dd>{number(macros.fat)} <small>g</small></dd></div>
        </dl>
        {options.map(({id, label, value, icon: Icon}) => (
          <button key={id} className="settings-row" aria-haspopup="dialog"
            onClick={() => {setSaved(false); setEditor(id);}}>
            <span className={`settings-icon icon-${id}`}><Icon size={19}/></span>
            <span className="settings-label">{label}</span>
            <small>{value}</small>
            <ChevronRight size={18}/>
          </button>
        ))}
      </div>
      <p className="settings-success" role="status">{saved && `บันทึกเป้าหมายของ${profile.name} แล้ว`}</p>
      {editor && <NutritionSettings profile={profile} onSave={onSave} initialTab={editor}
        dismiss={() => setEditor(null)} onSaved={() => {setEditor(null); setSaved(true);}}/>}
    </section>
  );
}

export default function SettingsPage({profile, onSave, openUsage, localImport, importing, importLocalData, cloud, online, signOut}: Props) {
  return (
    <div className="settings-page">
      <h1>ตั้งค่า</h1>
      <div className="settings-columns">
        <ProfileSettings key={profile.id} profile={profile} onSave={onSave}/>
        <div className="settings-general">
          <AppearancePicker/>
          <section aria-labelledby="connections-title">
            <h2 id="connections-title">บัญชีและการเชื่อมต่อ</h2>
            <div className="settings-group">
              <a className="settings-row" href="/gpt">
                <span className="settings-icon icon-plugin"><MessageCircle size={19}/></span>
                <span className="settings-label">เชื่อมต่อ ChatGPT</span><small>Daily Fuel Plugin</small>
                <ArrowUpRight size={18}/>
              </a>
              <button className="settings-row" onClick={openUsage}>
                <span className="settings-icon icon-usage"><ChartColumn size={19}/></span>
                <span className="settings-label">ค่าใช้จ่าย AI รายเดือน</span>
                <ChevronRight size={18}/>
              </button>
              {cloud && <button className="settings-row sign-out" onClick={signOut}>
                <span className="settings-icon"><LogOut size={19}/></span>
                <span className="settings-label">ออกจากระบบ</span>
              </button>}
            </div>
            <p className="settings-connection"><span className="sync-dot" data-offline={cloud && !online || undefined}/>
              {cloud ? (online ? 'Connected' : 'Offline') : 'Saved on this device'}
            </p>
          </section>
          {localImport && <section className="settings-group backup-import">
            <h2>นำเข้าข้อมูลเดิม</h2>
            <p>{localImport.profiles} โปรไฟล์ · {localImport.entries} รายการอาหาร · {localImport.weights} บันทึกน้ำหนัก</p>
            <small>ย้ายสำเนาข้อมูลทั้งหมดเข้าบัญชีนี้ ต้นฉบับยังอยู่ในเบราว์เซอร์</small>
            <button className="primary" disabled={importing} onClick={importLocalData}>
              <CloudUpload size={18}/>{importing ? 'กำลังนำเข้า…' : 'นำเข้าข้อมูลจากอุปกรณ์นี้'}
            </button>
          </section>}
        </div>
      </div>
    </div>
  );
}
