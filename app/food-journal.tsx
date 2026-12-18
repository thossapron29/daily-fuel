import { ArrowUpRight } from 'lucide-react';
import { MealIcon } from './section-icons';
import type { Entry } from '../lib/data';
import { nutritionNumber as n } from '../lib/nutrition-insights';
import { ExtraNutritionSummary } from './nutrition-awareness';

const meals: Record<string, string> = {
  Breakfast: 'เช้า',
  Lunch: 'กลางวัน',
  Dinner: 'เย็น',
  Snack: 'ของว่าง',
};
const states = { raw: 'ดิบ', cooked: 'สุก', as_sold: 'ตามฉลาก / พร้อมใช้' };

export default function FoodDiary({ entries, name, chatUrl }: { entries: Entry[]; name:string; chatUrl: string }) {
  const calories = entries.reduce((total, entry) => total + Number(entry.calories), 0);
  return (
    <section className="panel diary-panel">
      <div className="section-heading">
        <h2 className="card-title">มื้อของ{name}</h2>
        <span className="total-badge">{entries.length ? n(calories) : '—'} kcal</span>
      </div>
      {entries.length ? (
        entries.map((entry) => (
          <article className="entry" key={entry.id}>
            <span className="meal-icon">
              <MealIcon size={20} />
            </span>
            <div className="entry-description">
              <b>{entry.name}</b>
              <span>
                {meals[entry.meal] ?? entry.meal}
                {entry.portion_amount
                  ? ` · ${entry.portion_amount} ${entry.portion_unit === 'grams' ? 'g' : 'เสิร์ฟ'}`
                  : ''}
                {' · '}โปรตีน {n(entry.protein)} g · คาร์บ {n(entry.carbs)} g · ไขมัน {n(entry.fat)} g
              </span>
              {entry.nutrition_source === 'chatgpt_estimate' && (
                <span className="entry-source">ประมาณจาก ChatGPT</span>
              )}
              <ExtraNutritionSummary meal={entry} />
              {!!entry.ingredient_items?.length && (
                <details className="entry-ingredients">
                  <summary>วัตถุดิบ ({entry.ingredient_items.length})</summary>
                  <ul>
                    {entry.ingredient_items.map((item) => (
                      <li key={item.id}>
                        {item.food.name} {states[item.food.state]}{' '}
                        <b>
                          {item.grams} {item.unit || 'g'}
                        </b>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
            <b>
              {n(entry.calories)} <small>kcal</small>
            </b>
          </article>
        ))
      ) : (
        <div className="empty-state">
          <img src="/illustrations/salad-bowl-animated.svg" width="300" height="230" alt="" />
          <h3>ยังไม่มีมื้อในวันที่เลือก</h3>
          <p>ส่งมื้ออาหารใน ChatGPT แล้วเปิดลิงก์ยืนยันเพื่อให้มื้อแสดงที่นี่</p>
        </div>
      )}
      <a className="mobile-chat" href={chatUrl}>
        บันทึกผ่าน ChatGPT <ArrowUpRight size={16} />
      </a>
    </section>
  );
}
