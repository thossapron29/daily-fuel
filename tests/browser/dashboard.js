async (page) => {
  // Run against the local demo only. No actual account, AI calls or writes.
  const ctx = await page.context().browser().newContext({
    locale: 'th-TH', timezoneId: 'Asia/Bangkok', reducedMotion: 'reduce',
    isMobile: true, hasTouch: true, viewport: {width: 390, height: 844},
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(5000)
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  const checks = []
  const check = (condition, message) => {
    if (!condition) throw Error(message)
    checks.push(message)
  }
  const sheet = p.getByRole('dialog')
  const close = async () => {
    await sheet.getByRole('button', {name:'ปิด', exact:true}).click()
    await sheet.waitFor({state:'hidden'})
  }
  const meals = p.locator('.meal-row')
  const filter = name => p.getByRole('group', {name:'กรองมื้ออาหาร'}).getByRole('button', {name}).click()
  try {
    await p.addInitScript(() => {
      const profiles = ['new','ben'].map((id,i) => ({
        id, name: i ? 'เบ้น' : 'นิว', sex: i ? 'male' : 'female', age: 30,
        weight: 65, height: 170, activity: 1.2, goal: 'maintain', adjustment: 0,
      }))
      const base = {date:'2026-12-23', meal:'Lunch', protein:30, carbs:50, fat:20, total_sugar_g:8}
      const entries = [
        {...base,id:'a',name:'มื้อกลางวัน',profile_id:'new',calories:530,nutrition_source:'chatgpt_estimate',sodium_mg:2100},
        {...base,id:'b',name:'มื้อเช้า',profile_id:'ben',meal:'Breakfast',calories:480,sodium_mg:0,free_sugar_g:0},
        {...base,id:'c',name:'นม',profile_id:'new',meal:'Snack',calories:120,free_sugar_g:0,nutrition_source:'label'},
        {...base,id:'d',name:'มื้อใหญ่',profile_id:'ben',date:'2026-12-22',calories:3000},
      ]
      const weights = [{id:'w',profile_id:'ben',date:'2026-12-20',weight:72.3}]
      localStorage.setItem('dailyfuel',JSON.stringify({profiles,entries,weights}))
      sessionStorage.setItem('dailyfuel:selected-day','2026-12-23')
    })
    await p.goto('http://127.0.0.1:3317/')
    await p.getByText('Saved on this device').waitFor()
    await p.addStyleTag({content:'nextjs-portal{display:none!important}'})
    await meals.first().waitFor()
    const nav = p.getByRole('navigation', {name:'Main navigation'})
    const first = await meals.first().boundingBox()
    check(first.y + first.height < (await nav.boundingBox()).y, 'First meal visible above mobile navigation')
    check(await meals.count() === 3 && (await meals.first().innerText()).includes('เบ้น'), 'Combined journal in meal order')
    check(await p.locator('.mobile-week [data-logged]').count() === 2, 'Logged dates')
    check(await p.getByRole('link',{name:'บันทึกผ่าน ChatGPT'}).count() === 1, 'Single ChatGPT entry')
    await filter('นิว')
    check(await meals.count() === 2 && await p.locator('.person-ben strong').innerText() === '480', 'Filter only changes the journal')
    await meals.first().click()
    await sheet.getByText('ไม่ทราบ',{exact:true}).waitFor()
    check((await sheet.innerText()).includes('ประมาณจาก ChatGPT'), 'Unknown nutrient and estimate')
    await p.keyboard.press('Escape')
    await sheet.waitFor({state:'hidden'})
    check(await meals.first().evaluate(e => e === document.activeElement), 'Keyboard focus returns to meal')
    await filter('เบ้น')
    await meals.first().click()
    await sheet.getByText('0 mg',{exact:true}).waitFor()
    await close()
    await p.locator('.household-coverage button').first().click()
    await sheet.getByText(/ยอดเท่าที่ทราบ · มีข้อมูล 1\/2/).first().waitFor()
    check((await sheet.innerText()).includes('แตะเกณฑ์วางแผน') && await sheet.locator('.coverage-missing b').count() === 2, 'Partial totals, limits and missing items')
    await sheet.locator('summary').click()
    await close()
    await p.getByRole('button',{name:/วิเคราะห์มื้อด้วย AI/}).click()
    await sheet.getByRole('button',{name:/นิว/}).click()
    check(await sheet.getByRole('button',{name:'วิเคราะห์วันที่เลือก'}).isDisabled(), 'Analysis unavailable offline')
    await close()
    await p.getByRole('button',{name:/น้ำหนักและเป้าหมาย/}).click()
    check((await sheet.innerText()).includes('ล่าสุด 2026-12-20') && (await sheet.innerText()).includes('จากโปรไฟล์'), 'Weight sources')
    await sheet.getByRole('button',{name:/เบ้น/}).click()
    await p.getByRole('region',{name:'น้ำหนักของเบ้น',exact:true}).waitFor()
    await nav.getByRole('button',{name:'หน้าหลัก'}).click()
    await p.getByLabel('Previous day').click()
    check((await p.locator('.person-ben').innerText()).includes('เกินเป้า') &&
      await p.locator('.person-new strong').innerText() === '—', 'Over target and empty profile')
    await p.getByLabel('Select date').fill('2026-12-24')
    await p.getByText('ยังไม่มีมื้อที่บันทึก',{exact:true}).waitFor()
    await p.getByLabel('Select date').fill('2026-12-23')
    await p.setViewportSize({width:1440,height:960})
    await meals.first().click()
    await sheet.getByRole('button',{name:'ดูมื้อทั้งหมดของเบ้น'}).click()
    await p.getByText('มื้อของเบ้น',{exact:true}).waitFor()
    check(p.url().endsWith('/food-diary') && await p.getByRole('button',{name:'เลือกวันที่ 2026-12-23'}).isVisible(),'Desktop diary keeps profile and date')
    check(!errors.length, 'No browser errors ' + errors.join(', '))
    return checks
  } finally {
    await ctx.close()
  }
}
