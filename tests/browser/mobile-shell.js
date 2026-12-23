async (page) => {
  // Playwright CLI expression. Run only against the isolated local demo.
  const context = await page
    .context()
    .browser()
    .newContext({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      locale: 'th-TH',
      timezoneId: 'Asia/Bangkok',
      reducedMotion: 'reduce',
    })
  const p = await context.newPage()
  const client = await context.newCDPSession(p)
  const results = []
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  p.setDefaultTimeout(6000)
  const nav = p.getByRole('navigation', { name: 'Main navigation' })
  const button = (name) => p.getByRole('button', { name, exact: true })
  const press = (name) => button(name).click()
  const verify = (value, why) => {
    if (!value) throw Error(why)
  }
  const select = async (name, path) => {
    await nav.getByRole('button', { name, exact: true }).click()
    await p.waitForURL('**' + path)
    verify((await nav.locator('[aria-current=page]').innerText()) === name, 'Active tab for ' + path)
    verify(await p.evaluate(() => scrollY === 0), 'Scroll on ' + path)
  }
  async function check(label, phone = true, inset = 0) {
    const metrics = await nav.evaluate((node) => {
      const r = node.getBoundingClientRect()
      const buttons = [...node.querySelectorAll('button')]
      return {
        position: getComputedStyle(node).position,
        gap: innerHeight - r.bottom,
        top: r.top,
        count: buttons.length,
        minSize: Math.min(...buttons.flatMap((b) => [b.offsetWidth, b.offsetHeight])),
        width: innerWidth,
        content: document.documentElement.scrollWidth,
      }
    })
    verify(metrics.minSize >= 44 && metrics.count === 5, label + ' tap areas ' + JSON.stringify(metrics))
    verify(metrics.content <= metrics.width + 1, label + ' page overflow ' + JSON.stringify(metrics))
    if (phone)
      verify(
        metrics.position === 'fixed' && metrics.gap >= inset && metrics.gap <= Math.max(inset, 12) + 1,
        label + ' bottom inset',
      )
    else verify(metrics.position !== 'fixed' && metrics.top < 170, 'Desktop navigation')
    results.push(label)
  }
  try {
    await client.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 44, bottom: 34 } })
    // Start with a confirmed ChatGPT meal and a historical ingredient entry.
    await p.addInitScript(() => {
      if (localStorage.getItem('dailyfuel')) return
      const profiles = ['new', 'ben'].map((id, i) => ({
        id,
        name: i ? 'เบ้น' : 'นิว',
        sex: i ? 'male' : 'female',
        age: 30,
        weight: 70,
        height: 170,
        activity: 1.2,
        goal: 'maintain',
        adjustment: 0,
      }))
      const common = { meal: 'Lunch', profile_id: 'ben', calories: 360, protein: 22, carbs: 42, fat: 11 }
      const entries = [
        {
          ...common,
          id: 'a',
          date: '2026-12-18',
          name: 'มื้อทดสอบ',
          nutrition_source: 'chatgpt_estimate',
          sodium_mg: 0,
        },
        {
          ...common,
          id: 'b',
          date: '2026-12-17',
          name: 'เมนูเดิม',
          portion_amount: 1,
          portion_unit: 'servings',
          ingredient_items: [
            { id: 'i', grams: 12, unit: 'ml', food: { name: 'ซอส', state: 'as_sold' } },
          ],
        },
      ]
      localStorage.setItem('dailyfuel', JSON.stringify({ profiles, entries }))
    })
    await p.goto('http://127.0.0.1:3317/')
    await p.getByText('Saved on this device', { exact: true }).waitFor()
    await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
    await check('Home', true, 34)
    const lastCard = await p.locator('.person-snapshot').last().boundingBox()
    verify(
      lastCard.y + lastCard.height <= (await nav.boundingBox()).y,
      'Second summary obscured on 390 × 844',
    )
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await check('Scrolled', true, 34)
    const footer = await p.locator('footer').boundingBox()
    const bar = await nav.boundingBox()
    verify(footer.y + footer.height <= bar.y, 'Last action covered by dock')
    await select('หน้าหลัก', '/')
    await p.getByLabel('Select date').fill('2026-12-17')
    const week = p.locator('.mobile-week button')
    await week.nth(4).click()
    verify((await p.getByLabel('Select date').inputValue()) === '2026-12-18', 'Unexpected selected date')
    verify((await p.locator('.snapshot-add,dialog').count()) === 0, 'Dashboard editor still present')
    await p.locator('.person-ben .person-energy-ring strong').filter({ hasText: '360' }).waitFor()
    verify(
      (await p.locator('.person-new .person-energy-ring strong').innerText()) === '—',
      'Wrong person in shared dashboard',
    )
    await press('ดูบันทึกอาหารของเบ้น 1 รายการ')
    await p.getByText('มื้อทดสอบ', { exact: true }).waitFor()
    await check('Food', true, 34)
    const diary = p.locator('.diary-panel')
    const details = p.getByRole('dialog')
    await diary.getByText('มื้อทดสอบ',{exact:true}).click()
    await details.getByText('ประมาณจาก ChatGPT').waitFor()
    await details.getByText('0 mg', { exact: true }).waitFor()
    verify(await details.locator('form,input,select,textarea').count() === 0, 'Editable meal details')
    await press('ปิด')
    verify(
      (await diary.locator('button:not([aria-haspopup="dialog"]),input,form,select,textarea').count()) === 0,
      'Diary contains a write control',
    )
    verify(
      (await p.getByRole('link', { name: 'บันทึกผ่าน ChatGPT' }).count()) === 1,
      'Missing ChatGPT route',
    )
    await press('Previous day')
    await diary.getByText('เมนูเดิม', { exact: true }).waitFor()
    await diary.getByText('เมนูเดิม', { exact: true }).click()
    await details.getByText('12 ml', { exact: true }).waitFor()
    await details.locator('.entry-ingredients summary').click()
    await details.getByText('12 ml', { exact: true }).waitFor({state:'hidden'})
    await press('ปิด')
    await press('นิว')
    await diary.getByText('ยังไม่มีมื้อในวันที่เลือก').waitFor()
    for (const path of ['recipes', 'pantry']) {
      await p.goto('http://127.0.0.1:3317/' + path)
      await p.waitForURL('**/food-diary')
      await diary.waitFor()
      verify(
        (await p.getByRole('button', { name: /เพิ่มมื้อ|สูตรอาหาร|ตู้วัตถุดิบ|Delete/ }).count()) === 0,
        'Old food controls accessible',
      )
    }
    await select('น้ำหนัก', '/weight-log')
    await check('Weight', true, 34)
    // Simulate the visual viewport shrinking while the numeric keypad is open.
    await press('บันทึกน้ำหนัก')
    await p.locator('.weight-form input').focus()
    await p.evaluate(() => {
      Object.defineProperty(window.visualViewport, 'height', {
        configurable: true,
        value: innerHeight - 300,
      })
      window.visualViewport.dispatchEvent(new Event('resize'))
    })
    await nav.waitFor({ state: 'hidden' })
    await p.evaluate(() => {
      delete window.visualViewport.height
      window.visualViewport.dispatchEvent(new Event('resize'))
    })
    await nav.waitFor({ state: 'visible' })
    await press('ปิด')
    await select('ฝึก', '/training')
    await p.getByLabel('เป้าหมายการฝึก').waitFor()
    await check('Training', true, 34)
    await select('สถิติ', '/overview')
    await check('Overview', true, 34)
    await press('ดูมื้ออาหารวันที่เลือก')
    await p.waitForURL('**/food-diary')
    await diary.getByText('มื้อของนิว').waitFor()
    verify(
      await p.getByRole('button',{ name: 'เลือกวันที่ 2026-12-17' }).isVisible(),
      'Overview changed the date',
    )
    await p.goBack()
    await p.waitForURL('**/overview')
    await p.goBack()
    await p.waitForURL('**/training')
    await nav.locator('button[aria-current="page"]').filter({ hasText: 'ฝึก' }).waitFor()
    await select('หน้าหลัก', '/')
    await client.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0 } })
    for (const [width, height] of [
      [320, 680],
      [375, 812],
      [430, 932],
      [768, 1024],
      [844, 390],
      [1024, 768],
      [1440, 920],
    ]) {
      await p.setViewportSize({ width, height })
      await check(width + ' × ' + height, width <= 1024)
    }
    verify(!errors.length, errors.join(', '))
    return results
  } finally {
    await context.close()
  }
}
