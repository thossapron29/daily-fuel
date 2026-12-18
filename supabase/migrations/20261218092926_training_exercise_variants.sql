-- Catalog projection is checked against lib/training/catalog.ts by the Node suite.
create or replace function dailyfuel_private.exercise_info(key text) returns jsonb
language sql immutable set search_path='' as $$
 select '{"chest":["machine","ดันแนวนอน","total",false],"db-chest":["dumbbell","ดันแนวนอน","perHand",false],"cable-chest":["cable","ดันแนวนอน","total",false],"push-up":["body","ดันแนวนอน","body",false],"shoulder":["machine","ดันเหนือศีรษะ","total",false],"db-shoulder":["dumbbell","ดันเหนือศีรษะ","perHand",false],"row":["machine","ดึงแนวนอน","total",false],"db-row":["dumbbell","ดึงแนวนอน","perHand",true],"cable-row":["cable","ดึงแนวนอน","total",false],"pulldown":["machine","ดึงแนวดิ่ง","total",false],"cable-lat":["cable","ดึงแนวดิ่ง","total",true],"curl":["dumbbell","งอศอก","perHand",false],"cable-curl":["cable","งอศอก","total",false],"pushdown":["cable","เหยียดศอก","total",false],"press":["machine","ย่อเข่า","total",false],"plate-press":["plate","ย่อเข่า","perSide",false],"squat":["body","ย่อเข่า","body",false],"lunge":["body","ย่อเข่า","body",true],"rdl":["dumbbell","พับสะโพก","perHand",false],"bridge":["body","เหยียดสะโพก","body",false],"leg-curl":["machine","งอเข่า","total",false],"wide-lat":["machine","ดึงแนวดิ่ง","total",false],"v-row":["cable","ดึงแนวนอน","total",false],"leg-extension":["machine","เหยียดเข่า","total",false],"face-pull":["cable","ดึงเชือกเข้าหาใบหน้า","total",false],"rope-hammer":["cable","งอศอก","total",false],"pec-deck":["machine","หุบแขนแนวนอน","total",false],"reverse-fly":["cable","กางแขนแนวนอน","perSide",false],"negative-pullup":["body","ลดตัวจากบาร์","body",false]}'::jsonb -> key
$$;

create or replace function dailyfuel_private.exercise_allowed(key text, settings jsonb) returns boolean
language sql immutable set search_path='' as $$
 select coalesce((settings->'gear' ? (info->>0)) and not(settings->'blocked' ? key)
  and not(coalesce(settings->'historyBlocks','[]'::jsonb) ? key)
  and not(settings->'patterns' ? (info->>1)),false)
 from (select dailyfuel_private.exercise_info(key) info) x
$$;
