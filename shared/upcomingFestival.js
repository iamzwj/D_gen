// Accurate upcoming Chinese festivals & 24 solar terms detector (Beijing time UTC+8).

const FIXED_FESTIVALS = [
  { month: 1, day: 1, name: '元旦', theme: '红金烟花与新年焕新灯饰、喜气洋洋迎新年' },
  { month: 3, day: 8, name: '妇女节', theme: '粉橙春花与暖阳柔和光感、致敬职场女性力量' },
  { month: 3, day: 12, name: '植树节', theme: '翠绿春苗与阳光生态社区、生机盎然绿意背景' },
  { month: 5, day: 1, name: '劳动节', theme: '明快暖阳与向日葵花海、致敬拼搏奋斗者' },
  { month: 5, day: 4, name: '青年节', theme: '湛蓝晴空与活力彩带几何光影、绽放青春朝气' },
  { month: 6, day: 1, name: '儿童节', theme: '气球彩旗与童趣云朵公园、明快轻松活力' },
  { month: 9, day: 10, name: '教师节', theme: '暖橙康乃馨与书香秋阳、致敬师徒传帮带' },
  { month: 10, day: 1, name: '国庆节', theme: '盛世中国红与金色阳光烟花、山河锦绣欢庆氛围' },
]

// Major lunar festivals & 24 solar terms (2026-2027 exact Beijing calendar dates).
const DATED_EVENTS = [
  // 2026 remaining
  { date: '2026-12-22', name: '冬至', kind: 'solar_term', theme: '温暖冬日阳光、热腾腾的饺子/汤圆元素与橙色暖光氛围' },
  // 2027
  { date: '2027-01-05', name: '小寒', kind: 'solar_term', theme: '清朗冬日暖阳、红梅初绽与温暖橙色光影' },
  { date: '2027-01-15', name: '腊八节', kind: 'festival', theme: '暖橙国风窗棂、热气腾腾腊八粥意象与年味灯笼' },
  { date: '2027-01-20', name: '大寒', kind: 'solar_term', theme: '瑞雪迎春、红灯笼与温暖冬阳喜庆过渡年味' },
  { date: '2027-01-29', name: '小年', kind: 'festival', theme: '喜庆红橙窗花、福字灯笼与迎新春热闹氛围' },
  { date: '2027-02-04', name: '立春', kind: 'solar_term', theme: '春风迎柳、嫩绿新芽与温暖朝阳生机勃勃' },
  { date: '2027-02-05', name: '除夕', kind: 'festival', theme: '璀璨烟花、红金灯笼与万家灯火阖家团圆年味' },
  { date: '2027-02-06', name: '春节', kind: 'festival', theme: '盛大红金烟花、祥云瑞气灯笼与新春开门红氛围' },
  { date: '2027-02-19', name: '雨水', kind: 'solar_term', theme: '春日微雨润物、新绿嫩枝与清新明亮社区光影' },
  { date: '2027-02-20', name: '元宵节', kind: 'festival', theme: '璀璨暖黄花灯、圆圆汤圆意象与喜庆夜空烟火' },
  { date: '2027-03-06', name: '惊蛰', kind: 'solar_term', theme: '桃花初开、盎然春色与明亮清新天空' },
  { date: '2027-03-21', name: '春分', kind: 'solar_term', theme: '春暖花开、纸鸢迎风与明媚湛蓝晴空' },
  { date: '2027-04-05', name: '清明', kind: 'solar_term', theme: '春风柳绿、踏青晴空与清新柔和自然光' },
  { date: '2027-04-20', name: '谷雨', kind: 'solar_term', theme: '牡丹盛开、翠绿茶园与温润春日光影' },
  { date: '2027-05-06', name: '立夏', kind: 'solar_term', theme: '碧绿树荫、清透夏日蓝天与阳光活力氛围' },
  { date: '2027-05-21', name: '小满', kind: 'solar_term', theme: '金色麦浪、初夏微风与明朗暖阳质感' },
  { date: '2027-06-06', name: '芒种', kind: 'solar_term', theme: '金黄麦田与向阳花海、收获奋斗活力' },
  { date: '2027-06-09', name: '端午节', kind: 'festival', theme: '翠绿粽叶、江岸龙舟彩旗与传统国风明快夏日' },
  { date: '2027-06-21', name: '夏至', kind: 'solar_term', theme: '灿烂盛夏阳光、绿意林荫与澄澈蓝天白云' },
  { date: '2027-07-07', name: '小暑', kind: 'solar_term', theme: '清凉荷塘、明朗夏日蓝天与清爽微风感' },
  { date: '2027-07-23', name: '大暑', kind: 'solar_term', theme: '碧绿荷花、明媚阳光与清透活力夏季氛围' },
  { date: '2027-08-08', name: '立秋', kind: 'solar_term', theme: '秋高气爽、初染暖金树叶与明快晴空' },
  { date: '2027-08-08', name: '七夕节', kind: 'festival', theme: '浪漫星河鹊桥、暖粉橙灯光与轻国风质感' },
  { date: '2027-08-23', name: '处暑', kind: 'solar_term', theme: '淡金秋阳、舒朗白云与清爽舒适社区景色' },
  { date: '2027-09-08', name: '白露', kind: 'solar_term', theme: '晨曦微光、桂花飘香与温润秋日暖色调' },
  { date: '2027-09-15', name: '中秋节', kind: 'festival', theme: '金色圆月、桂花玉兔剪影与温暖国风灯笼' },
  { date: '2027-09-23', name: '秋分', kind: 'solar_term', theme: '金黄丰收麦穗、银杏落叶与明朗温暖秋阳' },
  { date: '2027-10-08', name: '寒露', kind: 'solar_term', theme: '暖橙枫叶、秋菊盛开与清透秋日蓝天' },
  { date: '2027-10-08', name: '重阳节', kind: 'festival', theme: '金秋菊花、暖阳登高远景与温馨传统国风' },
  { date: '2027-10-23', name: '霜降', kind: 'solar_term', theme: '柿柿如意暖橙枝头、金黄秋林与明亮阳光' },
  { date: '2027-11-07', name: '立冬', kind: 'solar_term', theme: '温暖冬日阳光、暖橙围巾氛围与温馨社区光影' },
  { date: '2027-11-22', name: '小雪', kind: 'solar_term', theme: '轻盈初雪、暖阳红梅与温馨暖橙色彩对比' },
  { date: '2027-12-07', name: '大雪', kind: 'solar_term', theme: '银装素裹晴空、暖橙灯饰点缀与明朗冬日' },
  { date: '2027-12-22', name: '冬至', kind: 'solar_term', theme: '温暖冬日阳光、喜庆暖灯笼与团圆暖意氛围' },
]

function beijingMidnightMs(dateStr) {
  return Date.parse(`${dateStr}T00:00:00+08:00`)
}

function beijingTodayStr(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(now))
}

export function getUpcomingFestivals(now = Date.now(), limit = 4) {
  const todayStr = beijingTodayStr(now)
  const todayMs = beijingMidnightMs(todayStr)
  const year = Number(todayStr.slice(0, 4))

  const all = []
  for (const y of [year, year + 1]) {
    for (const f of FIXED_FESTIVALS) {
      const mm = String(f.month).padStart(2, '0')
      const dd = String(f.day).padStart(2, '0')
      all.push({
        date: `${y}-${mm}-${dd}`,
        name: f.name,
        kind: 'festival',
        theme: f.theme,
      })
    }
  }
  for (const ev of DATED_EVENTS) {
    all.push(ev)
  }

  const upcoming = all
    .filter((ev) => ev.kind === 'festival')
    .map((ev) => {
      const daysAway = Math.round((beijingMidnightMs(ev.date) - todayMs) / 86_400_000)
      return { ...ev, daysAway }
    })
    .filter((ev) => ev.daysAway >= 0)
    .sort((a, b) => a.daysAway - b.daysAway)

  const seen = new Set()
  const unique = []
  for (const ev of upcoming) {
    if (seen.has(ev.name)) continue
    seen.add(ev.name)
    unique.push(ev)
    if (unique.length >= limit) break
  }
  return unique
}

export function formatFestivalDateLabel(dateStr, daysAway) {
  const mm = Number(String(dateStr || '').slice(5, 7))
  const dd = Number(String(dateStr || '').slice(8, 10))
  const datePart = mm && dd ? `${mm}月${dd}日` : dateStr
  if (daysAway === 0) return `${datePart}（今天）`
  if (daysAway === 1) return `${datePart}（明天）`
  if (Number.isFinite(daysAway) && daysAway > 1) return `${datePart}（${daysAway}天后）`
  return datePart
}
