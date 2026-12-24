async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 375, height: 820 }, serviceWorkers: 'block' })
  const p = await ctx.newPage()
  p.setDefaultTimeout(5000)
  const owner = '11111111-1111-4111-8111-111111111111'
  const people = ['new', 'ben'].map((slot, i) => ({
    id: '33333333-3333-4333-8333-33333333333' + i,
    slot,
    owner_id: owner,
    name: i ? 'เบ้น' : 'นิว',
    age: 30,
    activity: 1.2,
    body_fat: null,
    goal: 'maintain',
    macro_plan: 'moderate',
    adjustment: 0,
    sex: 'male',
    height: 170,
    weight: 70,
  }))
  const tables = {
    profiles: people,
    entries: [],
    weights: [],
    import_receipts: [],
    fitness_history: [
      {
        owner_id: owner,
        profile_id: people[0].id,
        kind: 'pt',
        source_key: 'synthetic-book',
        source_page: 8,
        verification: 'transcribed',
        observed_on: '2024-04-02',
        local_time: '12:34',
        payload: {
          name: 'Sample Push',
          exercises: [
            {
              name: 'Sample press',
              exercise_id: 'chest',
              weight_convention: 'total',
              status: 'transcribed',
              sets: [{ weight_kg: 12, reps: 7 }],
            },
          ],
        },
      },
      {
        owner_id: owner,
        profile_id: people[1].id,
        kind: 'pt',
        source_key: 'synthetic-other',
        source_page: 6,
        verification: 'attendance',
        observed_on: '2024-03-12',
        payload: { name: 'Other profile', exercises: [] },
      },
      {
        owner_id: owner,
        profile_id: people[0].id,
        kind: 'inbody',
        source_key: 'synthetic-device',
        verification: 'logged',
        observed_on: '2024-03-19',
        payload: {
          device: 'Example',
          weight_kg: 63,
          muscle_kg: 25,
          fat_pct: 23,
          fields: { test: 'demo column' },
        },
      },
    ],
    fitness_profile_versions: [],
    workout_plans: [],
    workout_sessions: [],
  }
  let patches = 0,
    loseReply = false
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('http://127.0.0.1:3379/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      table = url.pathname.split('/').pop(),
      method = req.method()
    const ok = (value, status = 200) => route.fulfill({ json: value, status })
    if (table === 'token')
      return ok({
        access_token: 'fixture',
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'test',
        user: { id: owner, email: 'training@example.invalid' },
      })
    if (!tables[table]) {
      errors.push(table)
      return ok({}, 400)
    }
    if (table === 'entries' && method !== 'GET') {
      errors.push('Unexpected direct diary write')
      return ok({}, 403)
    }
    const rows = tables[table],
      params = url.searchParams
    function match(r) {
      return Array.from(params).every(([k, v]) =>
        v.startsWith('eq.')
          ? String(r[k]) === v.slice(3)
          : v === 'is.null'
            ? r[k] == null
            : v === 'not.is.null'
              ? r[k] != null
              : true,
      )
    }
    let records = rows.filter(match)
    if (method === 'POST') {
      if (table === 'profiles') return ok([])
      const body = req.postDataJSON()
      rows.unshift(body)
      records = [body]
    } else if (method === 'PATCH') {
      const body = req.postDataJSON()
      records.forEach((r) => Object.assign(r, body))
      if (table === 'workout_sessions') {
        patches++
        if (loseReply) {
          loseReply = false
          return route.abort('failed')
        }
      }
    } else if (table === 'workout_sessions' && params.get('ended_at') === 'not.is.null') {
      records = records.map((r) => ({
        ...r,
        plan: tables.workout_plans.find((plan) => plan.id === r.plan_id),
      }))
    }
    return ok(req.headers().accept?.includes('vnd.pgrst.object') ? records[0] : records)
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const see = (text) => p.getByText(text, { exact: true }).first().waitFor()
  try {
    await p.goto('http://127.0.0.1:3317/training')
    await p.route('**/auth/v1/**', (route) =>
      route.request().url().startsWith('http://127.0.0.1:3379/') ? route.fallback() : route.abort(),
    )
    await p.getByLabel('Email', { exact: true }).fill('training@example.invalid')
    await p.getByLabel('Password', { exact: true }).fill('fixture123')
    await click('Sign in')
    await p.getByLabel('เป้าหมายการฝึก').fill('ฝึกกล้ามเนื้อ')
    await click('บันทึกโปรไฟล์ฝึก')
    await click('ประวัติ')
    await see('ประวัตินำเข้า')
    await p.getByText('Sample Push', { exact: false }).click()
    await see('Sample press')
    if (await p.getByText('Other profile', { exact: false }).count())
      throw Error('History profile mismatch')
    await p.getByLabel('ประเภทข้อมูล').selectOption('inbody')
    await p.getByText('Example ·', { exact: false }).click()
    await see('demo column')
    await click('แผนฝึก')
    let aiRequests = 0
    await p.route('**/api/training-plan', async (route) => {
      const req = route.request()
      const args = req.postDataJSON()
      if (
        req.method() !== 'POST' ||
        req.headers().authorization !== 'Bearer fixture' ||
        args.profileId !== people[0].id ||
        args.fitnessId !== tables.fitness_profile_versions[0].id ||
        args.split !== 'Push' ||
        args.minutes !== 35 ||
        Object.keys(args).length !== 5
      )
        errors.push('Unexpected AI request')
      aiRequests++
      if (aiRequests === 1) {
        if (args.readiness !== 'light') errors.push('Light day missing')
        return route.fulfill({ status: 503, json: { error: 'AI ยังไม่พร้อมใช้งาน' } })
      }
      if (args.readiness !== 'normal') errors.push('Unexpected readiness')
      const plan = {
        origin: 'ai',
        title: 'Push',
        split: 'Push',
        date: '2026-12-18',
        items: [
          {
            sets: 3,
            reps: 10,
            rest: 90,
            rpe: 6,
            note: 'ดันไปด้านหน้าแล้วค่อย ๆ ผ่อนกลับ',
            options: [
              { exercise: 'chest', station: 'A1', kg: 40 },
              { exercise: 'db-chest', station: '', kg: 10 },
            ],
          },
        ],
      }
      return route.fulfill({
        json: {
          plan,
          estimatedMinutes: 6,
          historyCount: 0,
          evidence: {
            sources: { pt: 1, strength: 0, app: 0 },
            days: 1,
            cardioMinutes: 0,
            bodyUsed: false,
            excluded: 0,
            byExercise: { chest: { source: 'pt', page: 8, on: '2024-04-02', sets: 1, reps: [7] } },
          },
        },
      })
    })
    await click('ให้ AI จัดแผน')
    await p.getByLabel('รูปแบบการฝึก').selectOption('Push')
    await p.getByLabel('เวลาที่มี (นาที)').fill('35')
    await click('วันนี้ขอเบา ๆ')
    await click('สร้างแผนด้วย AI')
    await see('AI ยังไม่พร้อมใช้งาน')
    await click('ฝึกปกติ')
    await click('สร้างแผนด้วย AI')
    await see('ตรวจแผนก่อนยืนยัน')
    await p.getByText('สมุด PT หน้า 8', { exact: false }).waitFor()
    if (tables.workout_plans.length || tables.workout_sessions.length)
      throw Error('AI saved without confirmation')
    await click('แก้ไขแผน')
    await p.getByLabel('ชื่อแผน').fill('Push · แก้ไข')
    await click('ตรวจแผน')
    await click('ยืนยันและเริ่มฝึก')
    await see('บันทึกแล้ว')
    if (
      aiRequests !== 2 ||
      tables.workout_plans.length !== 1 ||
      tables.workout_plans[0].data.title !== 'Push · แก้ไข' ||
      !tables.workout_plans[0].approved
    )
      throw Error('AI review flow failed')
    await ctx.setOffline(true)
    await p.getByLabel('จบเซ็ต 1', { exact: true }).click()
    await p.getByLabel('จบเซ็ต 2', { exact: true }).click()
    await see('รอซิงก์ · เก็บไว้บนเครื่องแล้ว')
    await see('Offline')
    if (patches) throw Error('Unexpected write while offline')
    const warning = p.waitForEvent('dialog')
    const logout = click('Sign out')
    const dialog = await warning
    await dialog.dismiss()
    await logout
    if (!dialog.message().includes('รอซิงก์')) throw Error('No sign-out warning for pending workout')
    await p.evaluate(() => window.scrollTo(0, 0))
    await p.screenshot({ path: 'output/playwright/offline.png' })
    await ctx.setOffline(false)
    await see('บันทึกแล้ว')
    await p.reload()
    await see('นิว · 2 เซ็ต')
    await p.getByText('เปลี่ยนท่า / เครื่องไม่ว่าง').click()
    await p.getByRole('button', { name: /Dumbbell Bench Press/ }).click()
    loseReply = true
    await p.getByLabel('จบเซ็ต 1', { exact: true }).click()
    await see('รอซิงก์ · เก็บไว้บนเครื่องแล้ว')
    await click('ลองซิงก์อีกครั้ง')
    await see('บันทึกแล้ว')
    await click('จบการฝึก')
    await p.getByLabel('บันทึกหลังฝึก').fill('จบครบทุกเซ็ต')
    await ctx.setOffline(true)
    await click('ยืนยันจบการฝึก')
    await see('รอซิงก์ · เก็บไว้บนเครื่องแล้ว')
    await ctx.setOffline(false)
    await see('1,000')
    await click('เบ้น')
    await see('การฝึกของเบ้น')
    const session = tables.workout_sessions[0]
    if (
      !session.ended_at ||
      tables.workout_sessions.length !== 1 ||
      session.data.blocks.flatMap((x) => x.sets).filter((s) => s.done).length !== 3 ||
      errors.length
    )
      throw Error('wrong result')
    return {
      patches,
      errors,
      version: session.version,
      sets: session.data.blocks.map((b) => b.sets.length),
    }
  } catch (e) {
    throw Error([e.message, ...errors].join(' '))
  } finally {
    await ctx.close()
  }
}
