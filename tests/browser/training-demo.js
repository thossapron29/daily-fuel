async (page) => {
  const context = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 375, height: 820 } })
  const p = await context.newPage()
  p.setDefaultTimeout(4500)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const see = (text) => p.getByText(text, { exact: true }).first().waitFor()
  const widths = []
  async function size(stage) {
    const result = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth])
    widths.push([stage, ...result])
    if (result[1] > result[0] + 1) throw Error('overflow ' + stage + ' ' + result)
  }
  try {
    await p.goto('http://127.0.0.1:3317/training')
    await see('Saved on this device')
    await size('Profile')
    await p.getByLabel('เป้าหมายการฝึก').fill('ฝึกกล้ามเนื้อ')
    await click('บันทึกโปรไฟล์ฝึก')
    await click('สร้างแผนฝึก')
    await p.getByLabel('เพิ่มท่า').selectOption('chest')
    await size('Plan')
    await p.getByPlaceholder('ระบุภายหลัง').first().fill('40')
    await p.getByPlaceholder('เช่น A1').first().fill('A1')
    await p.getByText('ท่าสำรอง (', { exact: false }).first().click()
    await p.getByPlaceholder('ระบุภายหลัง').nth(1).fill('10')
    await click('บันทึกร่าง')
    await click('แก้ไขร่าง')
    await click('ตรวจแผน')
    await click('ยืนยันแผน')
    await click('เริ่มฝึก')
    await p.getByLabel('จบเซ็ต 1', { exact: true }).click()
    await p.getByLabel('จบเซ็ต 2', { exact: true }).click()
    await see('บันทึกแล้ว')
    await p.reload()
    await see('นิว · 2 เซ็ต')
    await p.getByText('เปลี่ยนท่า / เครื่องไม่ว่าง').click()
    await p.getByRole('button', { name: /Dumbbell Bench Press/ }).click()
    await p.getByLabel('จบเซ็ต 1', { exact: true }).click()
    await see('นิว · 3 เซ็ต')
    await size('Live')
    await p.screenshot({ path: 'output/playwright/live.png' })
    await click('จบการฝึก')
    await p.getByLabel('บันทึกหลังฝึก').fill('จบครบทุกเซ็ต')
    await click('ยืนยันจบการฝึก')
    await see('1,000')
    await p.getByText('ผลจริงและแผนที่ยืนยัน').click()
    await see('จบครบทุกเซ็ต')
    await size('History')
    await click('เบ้น')
    await see('การฝึกของเบ้น')
    await click('นิว')
    await click('ประวัติ')
    await see('1,000')
    for (const width of [768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 920 })
      await size('History')
    }
    await p.screenshot({ path: 'output/playwright/history.png' })
    await click('Food diary')
    await click('เพิ่มมื้อเอง')
    await p.locator('dialog input[role=combobox]').fill('อาหารทดสอบ')
    for (const [k, v] of Object.entries({ calories: 300, protein: 20, carbs: 30, fat: 10 })) {
      await p.locator('#meal-' + k).fill(String(v))
    }
    await click('บันทึกมื้ออาหาร')
    await see('อาหารทดสอบ')
    await click('สูตรอาหาร')
    await click('ตู้วัตถุดิบ')
    if (errors.length) throw Error(errors.join(','))
    return widths
  } catch (e) {
    throw Error([e.message, ...errors].join(' '))
  } finally {
    await context.close()
  }
}
