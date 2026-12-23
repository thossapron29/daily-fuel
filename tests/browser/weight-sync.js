async page => {
  // Run against the local mock Supabase URL on port 3379. No real account traffic.
  const ctx = await page.context().browser().newContext({
    viewport:{width:393,height:852}, timezoneId:'Asia/Bangkok', locale:'th-TH',
    reducedMotion:'reduce', serviceWorkers:'block',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(7000)
  const owner = '10000000-0000-4000-8000-000000000001'
  const profiles = ['new','ben'].map((slot,i) => ({
    slot, id:'p'+i, owner_id:owner, name:i?'เบ้น':'นิว', sex:i?'male':'female',
    age:30, height:170, weight:65, activity:1.2, goal:'maintain', adjustment:0, macro_plan:'moderate',
  }))
  const records = [], calls = [], errors = []
  const check = (ok, name) => { if (!ok) throw Error(name) }
  const press = name => p.getByRole('button',{name,exact:true}).click()
  const input = p.locator('#weight-input')
  const submit = () => p.getByRole('dialog').getByRole('button',{name:'บันทึกน้ำหนัก'}).click()
  p.on('pageerror', e => errors.push(e.message))
  await p.route('http://127.0.0.1:3379/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname.split('/').pop()
    const ok = json => route.fulfill({json})
    if (path === 'token') return ok({
      access_token:'fixture', refresh_token:'test', token_type:'bearer', expires_in:3600,
      user:{id:owner, email:'test@example.invalid'},
    })
    if (path === 'profiles' && request.method() === 'GET') return ok(profiles)
    if (path === 'weights' && request.method() === 'GET') return ok(records)
    if (path === 'log_weight') {
      const payload = request.postDataJSON()
      const {p_id:id, p_profile_id:profile_id, p_date:date, p_weight:weight} = payload
      if (!id || profile_id !== 'p1' || payload.owner_id || request.headers().authorization !== 'Bearer fixture') {
        errors.push('Incorrect RPC scope')
      }
      calls.push({date,weight})
      if (calls.length === 1) return route.fulfill({status:400,json:{message:'fixture failure'}})
      const synced = !records.some(row => row.date > date)
      const recorded_at = new Date().toISOString()
      records.push({id,profile_id,date,weight,recorded_at})
      if (synced) profiles[1].weight = weight
      return ok({recorded_at,profile_weight:profiles[1].weight,synced})
    }
    if (path === 'weights' || request.method() === 'PATCH') errors.push('Separate weight or profile write')
    return ok([])
  })
  try {
    await p.addInitScript(() => {
      sessionStorage.setItem('dailyfuel:selected-profile','ben')
      sessionStorage.setItem('dailyfuel:selected-day','2026-12-23')
    })
    await p.goto('http://127.0.0.1:3317/weight-log')
    await p.addStyleTag({content:'nextjs-portal{display:none!important}'})
    await p.getByLabel('Email',{exact:true}).fill('test@example.invalid')
    await p.getByLabel('Password',{exact:true}).fill('fixture123')
    await press('Sign in')
    await press('บันทึกน้ำหนัก')
    await input.fill('70.6')
    await submit()
    await p.locator('dialog [role=alert]').waitFor()
    check(await input.inputValue() === '70.6' && profiles[1].weight === 65 && records.length === 0,'Failed write must keep draft')
    await submit()
    await p.locator('.weight-saved').filter({hasText:'70.6'}).waitFor()
    await press('Previous day')
    await press('บันทึกน้ำหนัก')
    await input.fill('71')
    await submit()
    await p.getByText(/น้ำหนักโปรไฟล์คงเดิม/).waitFor()
    await press('Settings')
    await p.getByText(/70\.6 kg/).waitFor()
    await p.reload()
    await p.getByText(/70\.6 kg/).waitFor()
    await press('นิว')
    await p.getByText(/65 kg/).waitFor()
    check(records.length === 2 && records[0].date === '2026-12-23' && records[1].date === '2026-12-22','Repeated or misdated record')
    check(!errors.length,errors.join(', '))
    return {calls, errors}
  } finally { await ctx.close() }
}
