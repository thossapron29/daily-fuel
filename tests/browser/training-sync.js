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
    await click('สร้างแผนฝึก')
    await p.getByLabel('เพิ่มท่า').selectOption('chest')
    await p.getByPlaceholder('ระบุภายหลัง').first().fill('40')
    await p.getByPlaceholder('เช่น A1').first().fill('A1')
    await p.getByText('ท่าสำรอง (', { exact: false }).first().click()
    await p.getByPlaceholder('ระบุภายหลัง').nth(1).fill('10')
    await click('ตรวจแผน')
    await click('ยืนยันแผน')
    await click('เริ่มฝึก')
    await see('บันทึกแล้ว')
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
