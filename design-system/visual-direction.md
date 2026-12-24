# Daily Fuel visual direction

The **Butter & Cobalt** palette pairs a soft yellow header with a cream canvas. Cobalt marks actions and progress. Navy gives headings and numbers the same cool undertone.

## Active palette

| Role | Color | Use |
| --- | --- | --- |
| Canvas | #F4F6FA | Main surface below the header |
| Paper | #FFFFFF | White cards, journals, forms and dialogs |
| Ink | #1B2A45 | Headings, body text and key nutrition values |
| Muted ink | #5A677E | Supporting text on cream and yellow backgrounds |
| Cobalt | #325BB9 | Primary buttons, links, icons and energy visualization |
| Deep cobalt | #29488F | Primary button hover |
| Soft blue | #EAF0FA | Selected controls and supporting icon backgrounds |
| Butter accent | #FFE593 | Rest control, brand mark and illustration details |
| Butter cream | #FFF0BC | Header, browser theme and supporting notes |
| Line | #E7EAF1 | Dividers and card borders |

Overview uses these base theme tokens for its calendar, legend and summary cards. Error, warning, and over-target states retain their semantic warm colors. The generic offline page and PWA theme colors use this palette too.

The light header and the PWA launch color share #FFF0BC. The dark header uses #263551. The document canvas and header have a solid matching color through the top safe area. The page fades into its background below the header. In Training, use that same pale yellow for planned work and soft blue for completed sets. Use warm white for selected navigation on the yellow header. Macro bars use cobalt, gold (#B97B11) and slate blue (#7386B4) on a neutral #EDF0F6 track.

## Illustrations

The editable SVG originals use cobalt clothing and ceramics, a cream apron with a butter pocket, and navy details. Skin, tomatoes and vegetables retain natural colors. Avatars use matching blue clothing with butter or pale-blue backgrounds.

The app uses lightweight `*-animated.svg` variants. The cook's spoon stirs slightly, a heart lifts, and decorative sparkles twinkle; the salad's chopsticks tilt with a small sparkle. Each animation plays twice over four seconds, then settles. All motion is inside `prefers-reduced-motion: no-preference`, so reduced-motion users see the complete static artwork. No animation library, timers, React state or nutrition logic is added. The static source SVGs remain available for editing and reuse.

## Layout and hierarchy

`app/layout-spacing.css` sets shared spacing. `app/household-dashboard.css` owns the Today layout, including the header and week strip on this tab.

- Spacing scale: 4, 8, 12, 16, 24 and 32 px. Section gaps are 24 px, or 20 px on phones. Card padding is 20–28 px; page gutters are 16–48 px.
- Reading order: daily energy, macros, meal journal, then sugar/sodium details and optional insights. Dashboard sections use h2 beneath the page's h1.
- On desktop, give each person an equal column. Show the meal list below, beside the coverage, AI and weight shortcuts. The two summaries share one surface on phones.
- Cook and salad illustrations occupy normal grid cells with explicit image dimensions. Copy, artwork and footers cannot occupy the same space.
- Meal text can wrap. Action buttons, weight values and date controls retain their own space. Form helper text stays in normal flow.
- Overview, forms and the Settings connection card use aligned containers and the same card spacing.
- Verify 375, 768, 1024 and 1440 px, including long meal/profile names and over-goal nutrient values.

### Mobile navigation and the installed app

At widths up to 1024 px, `app/mobile-shell.css` places the five primary destinations in one fixed bottom bar. Keep the selected destination butter on navy, with an icon and a short label. Use the same navigation elements at larger widths in the desktop header. Food displays the selected profile’s meal history. Keep ChatGPT as the entry point for logging meals. Settings and the current profile stay at the top. The PWA uses the same routes and browser history.

Reserve enough space below the final action for the bar and device inset. The OS keyboard and native dialogs take priority during entry. On Today, the Monday-to-Sunday strip, date picker and arrows update the same selected date. Both profiles stay visible. Each meal count opens the corresponding read-only diary. On small screens, show the selected workout section as an underlined tab so it is distinct from the primary navigation.

### Shared dashboard

The Dashboard shows both profiles with each person's energy ring around their avatar. At 720 px and below the summaries stack with a shared divider. Each profile opens its read-only diary. The three macro bars compare logged grams with that person's targets. The selected day and logged-day dots use the same week on phones and desktops.

Group the shared journal by meal type. Filtering it leaves both summaries intact. Selecting a meal opens a read-only detail sheet. Show a short coverage status for each person and keep known amounts, per-nutrient counts, source counts, planning thresholds and the missing-value list in the coverage sheet. Zero is a known value. An absent value stays unknown. The weight sheet distinguishes recent measurements from profile defaults and links to the corresponding weight log.

The Dashboard follows the shared appearance setting. Its dialogs are centered on larger screens and bottom-aligned on phones. Keep native keyboard focus and dismissal, allow dragging from the header and respect reduced motion and transparency.

### Personal nutrition and weight

`app/personal-pages.css` styles Statistics, Food and Weight. A shared date persists between tabs. The date button opens a Monday-first strip and native date picker. Its markers reflect the selected person and data type.

- Statistics leads with the recorded daily average for one selected metric. Switch between energy and protein. The weekly graph shows a goal line, and the calendar sheet and month view retain both rings and over-goal markers. Missing days are excluded from averages. Recorded zeroes are included.
- Food lists meals and the energy total. Open a meal to inspect the original serving, nutrient values, sources and ingredient history. Daily totals, partial coverage and the opt-in analysis live in the daily nutrient sheet. Logging still starts in ChatGPT.
- Weight leads with the selected day's weight or the mean of that day's readings. Each chart point selects a date. Open history to see each individual record. A second reading on the latest day updates the profile to that individual reading. An older date adds history without replacing the current profile weight.

### Settings and PWA appearance

Settings shows the selected profile with daily targets, then three entry points for editing the same draft. Save once to update that profile. Dismissing the sheet discards unsaved edits. The other group contains device appearance, plugin setup, monthly AI spending and account actions. Local backup import still depends on the existing eligibility checks.

Appearance defaults to the system. A manual light or dark choice is stored on the device in `dailyfuel:appearance` independently of profile and account data. The offline document reads the same preference. Check the status area, keyboard and bottom dock in portrait and landscape. Keep the home-screen status bar style at its system default. The document background and theme color follow the active palette.

### Training

Start with the active session or today's dated plan (Asia/Bangkok). The plan card shows the first three movements, set count, approximate duration and a single primary action. Drafts require review before use. Keep AI setup and manual editing one level below an existing plan.

During a workout emphasize the current exercise, the next unchecked set, and the remaining rest time. The bar reads from the same deadline as the numeric timer. Reduced motion keeps the numeric countdown. Protect access to pain reports, exercise changes, manual additions, skips, review and offline recovery. Present archived results, the plan detail, the exercise queue and technique details in the shared drag-to-dismiss sheet. In the library, distinguish restricted moves and filter alternatives through the current profile.

## Shared rules

The AI sheet prompts for a person before analysis. Show the date and selected person, keep the two results independent, and clear stale results when their inputs change. Sending an analysis requires an explicit button press. Keep the privacy message, inline loading and retry states, observations, next step and follow-up questions. The analysis card uses `app/nutrition-analysis.css` with two-column metrics inside the Dashboard sheet.

- Thai uses the prototype’s Sukhumvit Set Text, Medium and Bold at their respective weights with a bundled Noto Sans Thai variable fallback. Latin and numbers use system fonts with tabular figures.
- Hierarchy: daily energy, macros, meal journal. BMR and TDEE are supporting information.
- Original editable SVG illustrations.
- No fabricated nutrition, meals or progress.
- Macro plan cards show Moderate Carb (P/C/F 30/35/35), Lower Carb (40/20/40) and Higher Carb (30/50/20), all based on the selected calorie goal. The saved plan feeds the Dashboard. These are selectable presets, not a claim of a universally optimal diet.
- Responsive grids, native date picker, accessible dialogs, visible keyboard focus and reduced motion.
- Theme changes apply to navigation, profiles, all pages, forms, dialogs and sign-in.

## App icon

The yellow flame above an ivory bowl is the shared Daily Fuel mark. Edit `public/icons/daily-fuel.svg` and run `pnpm icons` to regenerate the browser and install assets. Update the version in `lib/app-icons.ts` when changing the artwork. The header, sign-in, plugin screens and footer use the same SVG. The Apple touch icon and maskable Android asset have edge-to-edge cobalt backgrounds so the device can apply its own mask.
