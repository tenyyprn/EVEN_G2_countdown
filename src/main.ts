import {
  waitForEvenAppBridge,
  TextContainerProperty,
  CreateStartUpPageContainer,
  RebuildPageContainer,
} from '@evenrealities/even_hub_sdk'

const EVENTS_KEY = 'countdown_events_v1'
const CONTAINER_ID = 1
const CONTAINER_NAME = 'main'

// OsEventTypeList: CLICK=0 SCROLL_TOP=1 SCROLL_BOTTOM=2 DOUBLE_CLICK=3
// FOREGROUND_ENTER=4 FOREGROUND_EXIT=5 ABNORMAL_EXIT=6 SYSTEM_EXIT=7 IMU=8
const EV = {
  CLICK: 0,
  SCROLL_TOP: 1,
  SCROLL_BOTTOM: 2,
  DOUBLE_CLICK: 3,
  FG_ENTER: 4,
  FG_EXIT: 5,
  ABNORMAL_EXIT: 6,
  SYSTEM_EXIT: 7,
} as const

// Preset event names (no text input on G2, so names are chosen from a list).
const NAME_PRESETS: { ja: string; en: string }[] = [
  { ja: 'イベント', en: 'Event' },
  { ja: '試験', en: 'Exam' },
  { ja: '締切', en: 'Deadline' },
  { ja: '旅行', en: 'Trip' },
  { ja: '誕生日', en: 'Birthday' },
  { ja: '記念日', en: 'Anniversary' },
  { ja: '給料日', en: 'Payday' },
  { ja: '会議', en: 'Meeting' },
  { ja: '発売日', en: 'Release' },
  { ja: '休暇', en: 'Holiday' },
]

interface CountdownEvent {
  nameIdx: number // index into NAME_PRESETS
  y: number // target year
  m: number // 1-12
  d: number // 1-31
}

type View = 'list' | 'editor'
type EditField = 'name' | 'year' | 'month' | 'day' | 'save'

const EDIT_FIELDS: EditField[] = ['name', 'year', 'month', 'day', 'save']

let view: View = 'list'
let events: CountdownEvent[] = []
let listIdx = 0 // selected event in list (== events.length means "add new")
let editing: CountdownEvent = { nameIdx: 0, y: 2026, m: 1, d: 1 }
let editFieldIdx = 0 // index into EDIT_FIELDS
let editingExisting = false // true if editing an existing event, false if new

// ---- date helpers (local time) ----

const now = (): Date => new Date()

const startOfDay = (dt: Date): number => {
  const d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate())
  return d.getTime()
}

const daysInMonth = (y: number, m: number): number =>
  new Date(y, m, 0).getDate() // m is 1-12; day 0 of next month

const clampDay = (e: CountdownEvent): void => {
  const max = daysInMonth(e.y, e.m)
  if (e.d > max) e.d = max
  if (e.d < 1) e.d = 1
}

// Whole-day difference: target day minus today. >0 future, 0 today, <0 past.
const dayDiff = (e: CountdownEvent): number => {
  const today = startOfDay(now())
  const target = startOfDay(new Date(e.y, e.m - 1, e.d))
  return Math.round((target - today) / 86400000)
}

// ---- persistence ----

const loadEvents = async (b: any): Promise<CountdownEvent[]> => {
  try {
    const raw = await b.getLocalStorage(EVENTS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (e) =>
              e &&
              typeof e.nameIdx === 'number' &&
              typeof e.y === 'number' &&
              typeof e.m === 'number' &&
              typeof e.d === 'number',
          )
          .map((e) => ({
            nameIdx: Math.max(0, Math.min(NAME_PRESETS.length - 1, e.nameIdx)),
            y: e.y,
            m: e.m,
            d: e.d,
          }))
      }
    }
  } catch {
    // ignore
  }
  return []
}

const saveEvents = async (b: any): Promise<void> => {
  try {
    await b.setLocalStorage(EVENTS_KEY, JSON.stringify(events))
  } catch {
    // ignore
  }
}

// ---- rendering ----

const pad2 = (n: number): string => n.toString().padStart(2, '0')

const nameOf = (e: CountdownEvent): string => {
  const p = NAME_PRESETS[e.nameIdx] ?? NAME_PRESETS[0]
  return `${p.ja} / ${p.en}`
}

const dateStr = (e: CountdownEvent): string =>
  `${e.y}-${pad2(e.m)}-${pad2(e.d)}`

const remainingStr = (e: CountdownEvent): string => {
  const diff = dayDiff(e)
  if (diff > 0) return `残り ${diff}日 / ${diff}d left`
  if (diff === 0) return `本日 / Today! 🎉`
  return `${-diff}日経過 / ${-diff}d ago`
}

const listContent = (): string => {
  const lines: string[] = []
  lines.push('Event Countdown / カウントダウン')
  lines.push('')

  if (events.length === 0) {
    lines.push('No events yet / イベントなし')
    lines.push('')
    lines.push('Tap: add new / タップ: 新規追加')
    lines.push('Double tap: exit / 2回: 終了')
    return lines.join('\n')
  }

  // "add new" slot lives at index == events.length
  const onAddSlot = listIdx >= events.length

  if (onAddSlot) {
    lines.push('▶ + Add new / 新規追加')
    lines.push('')
    lines.push(`(${events.length} event(s) saved)`)
    lines.push('')
    lines.push('Tap: create / タップ: 作成')
    lines.push('Scroll: browse / スクロール: 一覧')
    return lines.join('\n')
  }

  const e = events[listIdx]
  lines.push(`▶ ${nameOf(e)}`)
  lines.push(`   ${dateStr(e)}`)
  lines.push('')
  lines.push(`   ${remainingStr(e)}`)
  lines.push('')
  lines.push(`(${listIdx + 1}/${events.length})  Scroll: next`)
  lines.push('Tap: edit / タップ: 編集')
  return lines.join('\n')
}

const editorContent = (): string => {
  const lines: string[] = []
  const field = EDIT_FIELDS[editFieldIdx]
  lines.push(editingExisting ? 'Edit event / 編集' : 'New event / 新規')
  lines.push('')

  const cursor = (f: EditField): string => (f === field ? '▶ ' : '  ')

  lines.push(`${cursor('name')}Name : ${nameOf(editing)}`)
  lines.push(`${cursor('year')}Year : ${editing.y}`)
  lines.push(`${cursor('month')}Month: ${pad2(editing.m)}`)
  lines.push(`${cursor('day')}Day  : ${pad2(editing.d)}`)
  lines.push(`${cursor('save')}${editingExisting ? '[Save/Delete→dbl]' : '[Save / 保存]'}`)
  lines.push('')
  lines.push('Scroll: change / Tap: next field')
  return lines.join('\n')
}

const currentContent = (): string =>
  view === 'list' ? listContent() : editorContent()

const buildTextContainer = (): TextContainerProperty =>
  new TextContainerProperty({
    xPosition: 0,
    yPosition: 0,
    width: 576,
    height: 288,
    borderWidth: 0,
    paddingLength: 4,
    containerID: CONTAINER_ID,
    containerName: CONTAINER_NAME,
    content: currentContent(),
    isEventCapture: 1,
  })

const bridge = await waitForEvenAppBridge()

events = await loadEvents(bridge)
listIdx = 0

await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [buildTextContainer()],
  }),
)

const render = async (): Promise<void> => {
  try {
    await bridge.rebuildPageContainer(
      new RebuildPageContainer({
        containerTotalNum: 1,
        textObject: [buildTextContainer()],
      }),
    )
  } catch {
    // swallow
  }
}

// ---- list view actions ----

const listScroll = async (dir: 1 | -1): Promise<void> => {
  // slots: 0..events.length-1 are events, events.length is "add new"
  const slots = events.length + 1
  listIdx = (listIdx + dir + slots) % slots
  await render()
}

const openEditorForNew = async (): Promise<void> => {
  const n = now()
  editing = { nameIdx: 0, y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }
  editingExisting = false
  editFieldIdx = 0
  view = 'editor'
  await render()
}

const openEditorForExisting = async (): Promise<void> => {
  const e = events[listIdx]
  editing = { ...e }
  editingExisting = true
  editFieldIdx = 0
  view = 'editor'
  await render()
}

// ---- editor actions ----

const editorScroll = async (delta: 1 | -1): Promise<void> => {
  const field = EDIT_FIELDS[editFieldIdx]
  if (field === 'name') {
    const n = NAME_PRESETS.length
    editing.nameIdx = (editing.nameIdx + delta + n) % n
  } else if (field === 'year') {
    editing.y = Math.max(1970, Math.min(2200, editing.y + delta))
    clampDay(editing)
  } else if (field === 'month') {
    editing.m = ((editing.m - 1 + delta + 12) % 12) + 1
    clampDay(editing)
  } else if (field === 'day') {
    const max = daysInMonth(editing.y, editing.m)
    editing.d = ((editing.d - 1 + delta + max) % max) + 1
  } else if (field === 'save') {
    // scrolling on save row does nothing meaningful
  }
  await render()
}

const editorTap = async (): Promise<void> => {
  const field = EDIT_FIELDS[editFieldIdx]
  if (field === 'save') {
    // commit
    if (editingExisting) {
      events[listIdx] = { ...editing }
    } else {
      events.push({ ...editing })
      listIdx = events.length - 1
    }
    await saveEvents(bridge)
    view = 'list'
    await render()
    return
  }
  // advance to next field
  editFieldIdx = Math.min(EDIT_FIELDS.length - 1, editFieldIdx + 1)
  await render()
}

const deleteEditingEvent = async (): Promise<void> => {
  if (editingExisting) {
    events.splice(listIdx, 1)
    if (listIdx > events.length) listIdx = events.length
    await saveEvents(bridge)
  }
  view = 'list'
  await render()
}

// ---- event predicates ----

const isScroll = (t: number | undefined): boolean =>
  t === EV.SCROLL_TOP || t === EV.SCROLL_BOTTOM
const scrollDelta = (t: number | undefined): 1 | -1 =>
  t === EV.SCROLL_TOP ? 1 : -1
const isClickType = (t: number | undefined): boolean =>
  t === undefined || t === EV.CLICK
const isDoubleClickType = (t: number | undefined): boolean =>
  t === EV.DOUBLE_CLICK

bridge.onEvenHubEvent(async (event) => {
  const sysType = event.sysEvent?.eventType
  const textType = event.textEvent?.eventType

  if (sysType === EV.FG_ENTER) {
    await render()
    return
  }
  if (
    sysType === EV.FG_EXIT ||
    sysType === EV.ABNORMAL_EXIT ||
    sysType === EV.SYSTEM_EXIT
  ) {
    return
  }

  const dbl =
    (event.sysEvent && isDoubleClickType(sysType)) ||
    (event.textEvent && isDoubleClickType(textType))
  const scroll = isScroll(sysType) || isScroll(textType)
  const click =
    (event.sysEvent && isClickType(sysType)) ||
    (event.textEvent && isClickType(textType))

  if (view === 'list') {
    if (dbl) {
      await bridge.shutDownPageContainer(1)
      return
    }
    if (scroll) {
      const t = isScroll(sysType) ? sysType : textType
      await listScroll(scrollDelta(t))
      return
    }
    if (click) {
      if (listIdx >= events.length) {
        await openEditorForNew()
      } else {
        await openEditorForExisting()
      }
    }
    return
  }

  // view === 'editor'
  if (dbl) {
    // On the save field of an existing event, double tap deletes it.
    // Elsewhere double tap cancels editing back to the list.
    if (editingExisting && EDIT_FIELDS[editFieldIdx] === 'save') {
      await deleteEditingEvent()
    } else {
      view = 'list'
      await render()
    }
    return
  }
  if (scroll) {
    const t = isScroll(sysType) ? sysType : textType
    await editorScroll(scrollDelta(t))
    return
  }
  if (click) {
    await editorTap()
  }
})
