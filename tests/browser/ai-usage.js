async (page) => {
  const ctx = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 375, height: 820 }, serviceWorkers: 'block' })
  const p = await ctx.newPage()
  p.setDefaultTimeout(7000)
  const owner = '10000000-0000-4000-8000-000000000001'
  const errors = []
  let firstMonth,
    fail = false
  const months = []
  const people = ['new', 'ben'].map((slot, i) => ({
    slot,
    id: 'p' + i,
    owner_id: owner,
    name: i ? 'เบ้น' : 'นิว',
    sex: 'male',
    age: 32,
    weight: 65,
    height: 173,
    goal: 'maintain',
    macro_plan: 'moderate',
    activity: 1.375,
    adjustment: 0,
    body_fat: null,
  }))
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('http://127.0.0.1:3379/**', async (route) => {
    const r = route.request(),
      path = new URL(r.url()).pathname.split('/').pop()
    const ok = (json) => route.fulfill({ json })
    if (path === 'token')
      return ok({
        access_token: 'fixture',
        refresh_token: 'test',
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: owner, email: 'example@example.invalid' },
      })
    if (path === 'ai_usage_month') {
      if (r.headers().authorization !== 'Bearer fixture') errors.push('Invalid session')
      const { p_month } = r.postDataJSON()
      months.push(p_month)
      if (fail) return route.fulfill({ status: 400, json: { message: 'fixture outage' } })
      firstMonth ??= p_month
      if (firstMonth !== p_month) return ok([])
      const item = {
        usage_day: p_month,
        feature: 'training',
        model: 'gpt-6.3-astra',
        calls: 5,
        input_tokens: 24500,
        output_tokens: 6200,
        cost_nanos: 830000000,
        unpriced: 0,
      }
      return ok([
        item,
        { ...item, feature: 'nutrition', model: 'gpt-6.2-sol', calls: 12, cost_nanos: 210000000 },
        { ...item, usage_day: p_month.slice(0, 8) + '02', cost_nanos: 1450000000, unpriced: 1 },
      ])
    }
    if (path === 'profiles' && r.method() === 'GET') return ok(people)
    return ok([])
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const see = (name) => p.getByText(name, { exact: true }).first().waitFor()
  const dimensions = []
  try {
    await p.goto('http://127.0.0.1:3317/settings')
    await p.getByLabel('Email', { exact: true }).fill('example@example.invalid')
    await p.getByLabel('Password', { exact: true }).fill('fixture123')
    await click('Sign in')
    await p.getByRole('button', { name: /ค่าใช้จ่าย AI รายเดือน/ }).click()
    await see('$2.49')
    await see('gpt-6.3-astra')
    await see('gpt-6.2-sol')
    await p.locator('.usage-days summary').first().click()
    await p.locator('.usage-item').first().waitFor()
    if (!p.url().endsWith('/ai-usage')) throw Error('direct path')
    for (const width of [320, 375, 768, 1320]) {
      await p.setViewportSize({ width, height: 930 })
      await p.evaluate(()=>window.scrollTo(0,0))
      const widthUsed = await p.evaluate(() => document.documentElement.scrollWidth)
      dimensions.push([width, widthUsed])
      if (widthUsed > width + 1) throw Error('overflow ' + widthUsed)
      if (width === 375 || width === 1320)
        await p.screenshot({ path: 'output/playwright/usage-' + width + '.png',animations:'disabled' })
    }
    await click('เดือนก่อนหน้า')
    await see('ยังไม่มีรายการในเดือนนี้')
    if (months[0] === months.at(-1)) throw Error('month did not change')
    await click('เดือนถัดไป')
    await see('$2.49')
    if (await p.getByRole('button', { name: 'เดือนถัดไป' }).isEnabled()) throw Error('future month')
    fail = true
    await click('รีเฟรชยอดใช้งาน')
    await p.getByRole('alert').waitFor()
    if (await p.getByText('$2.49', { exact: true }).count()) throw Error('stale total')
    fail = false
    await click('รีเฟรชยอดใช้งาน')
    await see('$2.49')
    await p.reload()
    await see('$2.49')
    await click('ตั้งค่า')
    await see('Daily Fuel Plugin')
    if (errors.length) throw Error(errors.join(','))
    return { dimensions, months, errors }
  } catch (e) {
    throw Error([e.message, ...errors, (await p.locator('body').innerText()).slice(0,380)].join(' '))
  } finally {
    await ctx.close()
  }
}
