async (page) => {
  const c = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 393, height: 852 },
      locale: 'th-TH',
      timezoneId: 'Asia/Bangkok',
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'no-preference',
      colorScheme: 'light',
    })
  const p = await c.newPage()
  p.setDefaultTimeout(3900)
  const notes = [],
    errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 150))
  })
  try {
    await p.addInitScript(() => {
      const key = 'dailyfuel:training:demo:new:'
      if (localStorage.getItem(key + 'profiles')) return
      const date = (k = 0) =>
        new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(
          new Date(Date.now() + k * 86400000),
        )
      const fitness = {
        id: 'profile1',
        version: 1,
        data: {
          goal: 'เพิ่มความแข็งแรง',
          gym: '',
          experience: 'เริ่มต้น',
          days: 3,
          minutes: 45,
          split: 'Push',
          cardio: 0,
          zones: '',
          health: '',
          references: '',
          gear: ['machine', 'dumbbell', 'cable', 'body'],
          blocked: ['lunge'],
          patterns: [],
        },
      }
      const item = (id, kg, sets = 3) => ({
        sets,
        reps: 10,
        rest: 90,
        rpe: 7,
        note: '',
        options: [{ exercise: id, kg, station: id === 'chest' ? 'A1' : '' }],
      })
      const plan = (id, title, k, items) => ({
        id,
        approved: true,
        fitness_id: 'profile1',
        data: { date: date(k), title, split: 'Push', items },
      })
      const plans = [
        plan('later', 'Full Body', 2, [item('squat', null), item('chest', 35)]),
        plan('now', 'Push Day', 0, [
          item('chest', 40),
          item('db-shoulder', 10),
          item('pushdown', 15),
          item('pec-deck', 15),
        ]),
        plan('past', 'Pull Day', -2, [item('pulldown', 25), item('row', 30), item('curl', 8)]),
      ]
      const completed = {
        id: 'history',
        plan_id: 'past',
        version: 1,
        change_id: 'pastchange',
        started_at: new Date(Date.now() - 174600000).toISOString(),
        ended_at: new Date(Date.now() - 172800000).toISOString(),
        data: {
          restUntil: null,
          blocks: plans[2].data.items.map((it, i) => ({
            id: 'b' + i,
            slot: i,
            state: 'open',
            actual: it.options[0],
            target: it,
            reason: '',
            pain: '',
            severity: '',
            sets: Array.from({ length: 3 }, (_, j) => ({
              id: 's' + i + j,
              kg: String(it.options[0].kg),
              reps: '10',
              rpe: '7',
              other: '',
              done: true,
            })),
          })),
        },
      }
      for (const [name, rows] of Object.entries({ profiles: [fitness], plans, sessions: [completed] }))
        localStorage.setItem(key + name, JSON.stringify(rows))
    })
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    await p.goto('http://127.0.0.1:3317/training')
    await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
    await p.locator('.today-workout').waitFor()
    await p.evaluate(() => document.fonts.ready)

    const check = (ok, msg) => {
      if (!ok) throw Error(msg)
      notes.push(msg)
    }
    const close = async () => {
      await click('ปิด')
      await p.getByRole('dialog').waitFor({ state: 'hidden' })
    }
    const heading = () => p.locator('.today-workout h2').innerText()
    check((await heading()) === 'Push Day', 'right plan despite newer edits')
    await click('ดูทั้งหมด 4 ท่า')
    await p.getByRole('dialog').getByText('Pec Deck Fly', { exact: true }).waitFor()
    await close()
    await click('คลังท่า')
    check(
      (await p.locator('.library-row').count()) ===
        (await p.locator('.library-row .train-movement').count()),
      'complete diagrams',
    )
    await p.getByLabel('ค้นหาท่า').fill('lunge')
    check(
      (await p.locator('.library-row').count()) === 1 &&
        (await p.locator('.library-row .restricted').isVisible()),
      'blocked indicator',
    )
    await click('เฉพาะท่าที่ใช้ได้')
    await p.getByText('ไม่พบท่าที่ตรงกับตัวเลือก').waitFor()
    await click('ล้างตัวกรอง')
    await p.getByLabel('กรองตามอุปกรณ์').selectOption('dumbbell')
    check(
      (await p.locator('.library-row').allInnerTexts()).every((t) => t.includes('ดัมเบล')),
      'gear filter',
    )
    await click('แผนฝึก')
    await click('เริ่มฝึก')
    await p.locator('.live-card').waitFor()
    await p.getByLabel('จบเซ็ต 1', { exact: true }).click()
    const prog = p.locator('.rest-progress')
    const max = await prog.evaluate((n) => n.value)
    await p.waitForFunction((max) => document.querySelector('.rest-progress')?.value < max, max)
    check(await prog.isVisible(), 'rest decreases from deadline')
    await p.emulateMedia({ reducedMotion: 'reduce' })
    check(!(await prog.isVisible()), 'reduced motion keeps numeric timer')
    await p.getByRole('button', { name: /พัก .*ข้าม/ }).click()
    await p.getByText('รายงานอาการเจ็บ', { exact: false }).click()
    await p.getByLabel('ตำแหน่ง', { exact: true }).fill('ทดสอบ')
    await p.getByLabel('ระดับ 0–10').selectOption('2')
    await click('ข้ามเซ็ตที่เหลือของท่านี้')
    await p.getByLabel('เหตุผลที่ข้าม').fill('ทดสอบ')
    await click('ยืนยันข้ามท่า')
    await p.locator('.current-movement h2').filter({ hasText: 'Dumbbell Shoulder Press' }).waitFor()
    await p.locator('.queue-link').click()
    await p.getByLabel('เพิ่มท่าระหว่างฝึก').selectOption('db-row')
    await p.locator('.current-movement h2').filter({ hasText: 'Dumbbell' }).waitFor()
    check(
      await p.getByLabel('ซ้าย เซ็ต 1', { exact: true }).isVisible(),
      'unilateral input for new move',
    )
    await p.getByLabel('กิโลกรัม เซ็ต 1', { exact: true }).fill('10')
    await p.getByLabel('จบเซ็ต 1', { exact: true }).click()
    await click('แผนฝึก')
    await click('ฝึกต่อ')
    check(await p.getByLabel('จบเซ็ต 1', { exact: true }).isChecked(), 'live work survives tab change')
    await click('จบการฝึก')
    await click('ยืนยันจบการฝึก')
    await p.locator('.latest-session').getByText('Push Day').waitFor()
    await click('ผลจริงและแผนที่ยืนยัน')
    check((await p.getByRole('dialog').innerText()).includes('ทดสอบ'), 'pain and skip preserved')
    await close()
    await click('แผนฝึก')
    check((await heading()).includes('จบการฝึกวันนี้แล้ว'), 'completed state')
  } finally {
    await c.close()
  }
  if (errors.length) throw Error(errors.join(', '))
  return notes
}
