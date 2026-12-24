'use client';

import { useState } from 'react';
import { ChevronRight, Search, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import {
  exercises,
  conventions,
  equipment,
  allowed,
  alternatives,
  type Exercise,
} from '../../lib/training/catalog';
import type { Fitness } from '../../lib/training/profile';
import DashboardSheet from '../dashboard-sheet';
import { Movement } from './movement';

export default function Library({ profile }: { profile: Fitness }) {
  const [search, setSearch] = useState('');
  const [gear, setGear] = useState('');
  const [eligible, setEligible] = useState(false);
  const [selected, select] = useState<Exercise | null>(null);
  const items = exercises.filter((item) => {
    if (gear && item.gear !== gear) return false;
    if (eligible && !allowed(item, profile)) return false;
    return [item.name, item.alias, item.pattern, item.primary, item.secondary, equipment[item.gear]]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  });
  const replacements = selected ? alternatives(selected, profile) : [];
  return (
    <div className="train-single library-view">
      <label className="exercise-search">
        <Search size={19} />
        <input
          type="search"
          aria-label="ค้นหาท่า"
          placeholder="ค้นหาท่า กล้ามเนื้อ หรืออุปกรณ์"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="library-tools">
        <label>
          <SlidersHorizontal size={15} />
          <select aria-label="กรองตามอุปกรณ์" value={gear} onChange={(e) => setGear(e.target.value)}>
            <option value="">ทุกอุปกรณ์</option>
            {Object.entries(equipment).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <button className="library-limit" aria-pressed={eligible} onClick={() => setEligible(!eligible)}>
          เฉพาะท่าที่ใช้ได้
        </button>
      </div>
      <section className="panel movement-library" aria-label="คลังท่า">
        <h2 aria-live="polite">{items.length} ท่า</h2>
        {items.map((item) => (
          <button
            key={item.id}
            className="daily-row library-row"
            aria-haspopup="dialog"
            onClick={() => select(item)}
          >
            <Movement item={item} />
            <span className="row-copy">
              <b>{item.name}</b>
              <small>
                {item.primary} · {equipment[item.gear]}
                {item.unilateral ? ' · ทีละข้าง' : ''}
              </small>
              {!allowed(item, profile) && (
                <small className="restricted">
                  <ShieldAlert size={14} />
                  งดหรือไม่มีอุปกรณ์
                </small>
              )}
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
        {!items.length && (
          <div className="journal-empty">
            <p>ไม่พบท่าที่ตรงกับตัวเลือก</p>
            <button
              className="textbutton"
              onClick={() => {
                setSearch('');
                setGear('');
                setEligible(false);
              }}
            >
              ล้างตัวกรอง
            </button>
          </div>
        )}
      </section>
      {selected && (
        <DashboardSheet title={selected.name} onDismiss={() => select(null)}>
          <div className="movement-detail">
            {!allowed(selected, profile) && (
              <p className="restricted">
                <ShieldAlert size={16} />
                งดหรือไม่มีอุปกรณ์ในโปรไฟล์นี้
              </p>
            )}
            <Movement item={selected} />
            <b>
              {selected.alias} · {selected.primary}
            </b>
            <p>{selected.instruction}</p>
            <dl>
              <div>
                <dt>อุปกรณ์</dt>
                <dd>{equipment[selected.gear]}</dd>
              </div>
              <div>
                <dt>การนับน้ำหนัก</dt>
                <dd>
                  {conventions[selected.convention]}
                  {selected.unilateral ? ' · ทีละข้าง' : ''}
                </dd>
              </div>
              <div>
                <dt>การเคลื่อนไหว</dt>
                <dd>{selected.pattern}</dd>
              </div>
              <div>
                <dt>กล้ามเนื้อรอง</dt>
                <dd>{selected.secondary}</dd>
              </div>
            </dl>
            <h3>ท่าทดแทนที่ใช้ได้</h3>
            {replacements.length ? (
              replacements.map((item) => (
                <button
                  key={item.id}
                  className="daily-row"
                  onClick={(e) => {
                    e.currentTarget.closest('.sheet-body')?.scrollTo(0, 0);
                    select(item);
                  }}
                >
                  <Movement item={item} />
                  <span className="row-copy">{item.name}</span>
                  <ChevronRight size={17} />
                </button>
              ))
            ) : (
              <small>ยังไม่มีท่าทดแทนที่ตรงกับโปรไฟล์</small>
            )}
          </div>
        </DashboardSheet>
      )}
    </div>
  );
}
