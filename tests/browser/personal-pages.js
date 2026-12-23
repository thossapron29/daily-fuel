async (page) => {
  // Local demo only, isolated from the user's browser storage and cloud account.
  const ctx = await page.context().browser().newContext({
    locale:'th-TH', timezoneId:'Asia/Bangkok', reducedMotion:'reduce', colorScheme:'light',
    isMobile:true, hasTouch:true, viewport:{width:393, height:852},
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(5500)
  const errors = [], checks = []
  p.on('pageerror', error => errors.push(error.message))
  p.on('console', event => { if (event.type() === 'error') errors.push(event.text()) })
  const check = (condition, message) => {
    if (!condition) throw Error(message)
    checks.push(message)
  }
  const press = name => p.getByRole('button',{name,exact:true}).click()
  const go = name => p.getByRole('navigation').getByRole('button',{name,exact:true}).click()
  const selected = date => p.getByRole('button',{name:'เลือกวันที่ '+date}).isVisible()
  const dialog = p.getByRole('dialog')
  const showDates = () => p.locator('.personal-toolbar .date-label').click()
  const close = () => dialog.getByRole('button',{name:'ปิด',exact:true}).click()
  const chooseDate = async date => {
    await showDates()
    await dialog.getByLabel('Select date').fill(date)
    await press('ดูวันที่เลือก')
  }
  const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('dailyfuel')))
  const loggedDays = async () => {
    await showDates()
    const positions = await week.locator('button').evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().x))
    if (!positions.every((x, i) => !i || x > positions[i-1])) throw Error('Week must display Monday to Sunday')
    const count = await week.locator('[data-logged]').count()
    await close()
    return count
  }
  const week = p.locator('.mobile-week')
  const history = p.locator('.weight-history')
  const diary = p.locator('.diary-panel')
  try {
    const client = await ctx.newCDPSession(p)
    await client.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34}})
    await p.addInitScript(() => {
      if (localStorage.getItem('dailyfuel')) return
      const profiles = ['new','ben'].map((id,i) => ({
        id, name:i ? 'เบ้น' : 'นิว', age:30, sex:i ? 'male' : 'female',
        height:165, weight:60, activity:1.2, goal:'maintain', adjustment:0,
      }))
      const common = {date:'2028-02-29', meal:'Lunch', profile_id:'new', protein:20, carbs:20, fat:10}
      const entries = [
        {...common, id:'a', name:'มื้อเที่ยง', calories:2100, sodium_mg:0, nutrition_source:'chatgpt_estimate',
          portion_amount:1.5, portion_unit:'servings', ingredient_items:[{id:'i',grams:12,unit:'ml',food:{name:'นม',state:'as_sold'}}]},
        {...common, id:'b', name:'ของว่าง', calories:0, meal:'Snack', total_sugar_g:0, free_sugar_g:0},
        {...common, id:'c', name:'อีกคน', profile_id:'ben', calories:660},
        {...common, id:'d', name:'วันอื่น', date:'2028-02-28', calories:0, protein:0},
      ]
      const weights = [
        {id:'w1', date:'2028-02-28', profile_id:'new', weight:62.4},
        {id:'w2', date:'2028-02-29', profile_id:'new', weight:62},
        {id:'w3', date:'2028-03-01', profile_id:'ben', weight:72},
      ]
      localStorage.setItem('dailyfuel',JSON.stringify({profiles,entries,weights}))
      sessionStorage.setItem('dailyfuel:selected-day','2028-02-29')
    })
    await p.goto('http://127.0.0.1:3317/overview')
    await p.addStyleTag({content:'nextjs-portal{display:none!important}'})
    const stats = p.locator('.overview-summary')
    await stats.getByText('1,050',{exact:true}).waitFor()
    await press('พลังงานเฉลี่ย')
    await dialog.getByRole('button',{name:/โปรตีนเฉลี่ย/}).click()
    check(await stats.locator('strong').innerText() === '20', 'Averages include recorded zeroes')
    await press('ดูปฏิทินพลังงานและโปรตีน')
    check(await p.locator('.ring-over-dot').count() === 1, 'Over-goal marker')
    await close()
    await press('เดือน')
    check(await p.locator('.overview-date').count() === 29,'Leap year month')
    await press('เดือนถัดไป')
    check(await p.locator('.overview-date').count() === 31 && (await stats.innerText()).includes('—'),'Empty month')
    await press('เดือนก่อนหน้า')
    await p.locator('.overview-date').last().click()
    await press('สัปดาห์')
    await press('สัปดาห์ถัดไป')
    await press('สัปดาห์ก่อนหน้า')
    await press('ดูมื้ออาหารวันที่เลือก')
    await diary.getByText('มื้อของนิว').waitFor()
    check(await selected('2028-02-29'),'Selected day survives diary navigation')
    check(await diary.locator('.diary-item').count() === 2 && !await diary.locator('button:not([aria-haspopup="dialog"]),input,form').count(), 'Read-only meals for one person')
    await diary.getByText('มื้อเที่ยง',{exact:true}).click()
    check((await dialog.innerText()).includes('1.5 เสิร์ฟ') && (await dialog.innerText()).includes('ประมาณจาก ChatGPT'), 'Portion and source')
    check((await dialog.innerText()).includes('0 mg') && (await dialog.innerText()).includes('ไม่ทราบ'), 'Known zero and unknown')
    await dialog.getByText('12 ml').waitFor()
    await close()
    await press('สารอาหารทั้งวัน')
    check((await dialog.innerText()).includes('ยอดเท่าที่ทราบ'), 'Partial daily extra totals')
    await close()
    check(await loggedDays() === 2,'Journal highlights logged days')
    await press('เบ้น')
    check(await loggedDays() === 1 && (await diary.innerText()).includes('อีกคน'),'Diary and markers follow selected person')
    await go('น้ำหนัก')
    await press('ประวัติการชั่ง')
    check(await history.locator('li').count() === 1,'Separate weight history')
    await close()
    check(await loggedDays() === 1,'Weight-only day markers')
    await press('นิว')
    const input = p.locator('.weight-form input')
    await press('บันทึกเพิ่ม')
    await input.fill('60.12')
    await press('บันทึกน้ำหนัก')
    check(!await p.evaluate(()=>document.querySelector('.weight-form').checkValidity()), 'Reject invalid precision')
    await input.fill('61.6')
    await press('บันทึกน้ำหนัก')
    await p.getByText('บันทึกและอัปเดตโปรไฟล์เป็น 61.6 kg แล้ว').waitFor()
    const logged = await data()
    check(logged.weights.length === 4 && logged.profiles[0].weight === 61.6 && logged.profiles[1].weight === 60, 'One atomic profile and history update')
    check(await p.locator('.chart-dot').count() === 2 && await p.locator('.weight-heading strong').innerText() === '61.8', 'Daily average, no invented points')
    await p.locator('.chart-plot button').first().click()
    check(await selected('2028-02-28'), 'Chart selects a date')
    await press('บันทึกเพิ่ม')
    await input.fill('62.9')
    await press('บันทึกน้ำหนัก')
    await p.getByText(/น้ำหนักโปรไฟล์คงเดิม/).waitFor()
    check((await data()).profiles[0].weight === 61.6 && (await data()).weights.length === 5, 'Backfill kept without overwriting profile')
    await press('ประวัติการชั่ง')
    await history.locator('button').first().click()
    check(await selected('2028-02-29'), 'History selects a date')
    await p.reload()
    await press('ประวัติการชั่ง')
    await history.getByText(/61\.6/).waitFor()
    await close()
    await press('Settings')
    await p.getByText(/61\.6 kg/).waitFor()
    await go('หน้าหลัก')
    check((await p.locator('.dashboard-more').innerText()).includes('61.6 kg'), 'Same-day latest value in Dashboard')
    await go('น้ำหนัก')
    await press('เบ้น')
    await press('ประวัติการชั่ง')
    check(!(await history.innerText()).includes('61.6'), 'Separate weight histories after reload')
    await close()
    await press('นิว')
    await chooseDate('2028-03-06')
    check(!await p.locator('.chart-plot').count() && await p.getByRole('button',{name:'บันทึกน้ำหนัก'}).isVisible(), 'Empty week offers logging')
    await chooseDate('2028-02-29')
    for (const name of ['น้ำหนัก', 'อาหาร', 'สถิติ']) {
      await go(name)
      for (const width of [320,375,393,768,1024,1440]) {
        await p.setViewportSize({width,height:852})
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth+1)) throw Error(name+' overflow '+width)
      }
    }
    check(!errors.length, errors.join(' ') || 'No browser errors')
    return checks
  } finally {
    await ctx.close()
  }
}
