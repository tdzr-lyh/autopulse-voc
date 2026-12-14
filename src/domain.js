export const topics = ['动力', '价格', '内饰', '配置', '安全性', '外观', '操控', '油耗', '空间', '舒适性']
export const tones = ['正向', '中立', '负向']
export const format = n => n.toLocaleString('zh-CN')
export const percent = (count, total) => total === 0 ? '—' : (count * 100 / total).toFixed(1) + '%'

export function summarize(rows) {
  const counts = () => ({ 总数: 0, 正向: 0, 中立: 0, 负向: 0 })
  const all = counts()
  const groups = Object.fromEntries(topics.map(t => [t, { name: t, ...counts() }]))
  let multi = 0
  for (const row of rows) {
    if (row.views.length > 1) multi++
    for (const { topic, tone } of row.views) {
      all.总数++
      all[tone]++
      groups[topic].总数++
      groups[topic][tone]++
    }
  }
  return { count: rows.length, multi, all, groups: Object.values(groups).sort((a, b) => b.总数 - a.总数) }
}

export function filterRows(rows, topic, tone, keyword = '') {
  const q = keyword.trim().toLowerCase()
  return rows.filter(row => (!q || row.text.toLowerCase().includes(q) || row.id.toLowerCase().includes(q)) &&
    ((!topic && !tone) || row.views.some(v => (!topic || v.topic === topic) && (!tone || v.tone === tone))))
}
