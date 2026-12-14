import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowLeft, ArrowRight, Download, Search, ChevronDown, X, RotateCcw, MessageSquareText } from 'lucide-react'
import { Select, Tags, rise, pages as publicSite } from './ui'
import { topics, tones, format, filterRows } from './domain'

function exportCsv(rows) {
  function quote(text) {
    const safe = /^[=+@\-\t\r]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"','""') + '"'
  }
  const csv = [['评论编号','评论原文','各主题情感'], ...rows.map(r=>[r.id,r.text,r.views.map(v=>v.topic+' · '+v.tone).join(' / ')])]
  const blob = new Blob(['\uFEFF'+csv.map(row=>row.map(quote).join(',')).join('\r\n')], {type:'text/csv;charset=utf-8'})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = '汽车评论-'+rows.length+'条.csv'
  link.click()
  setTimeout(()=> URL.revokeObjectURL(link.href), 1000)
}

export function Reviews({rows, initial, analyze}) {
  const [topic,setTopic] = useState(initial.topic)
  const [tone,setTone] = useState(initial.tone)
  const [query,setQuery] = useState(initial.id)
  const [page,setPage] = useState(1)
  const [expanded,setExpanded] = useState('')
  const filtered = useMemo(()=>filterRows(rows,topic,tone,query),[rows,topic,tone,query])
  const pages = Math.ceil(filtered.length/10)
  function change(fn,value) { fn(value); setPage(1); setExpanded('') }
  function reset() { change(setTopic,'');setTone('');setQuery('') }
  return <section className="card reviews">
    <div className="filters">
      <label className="search"><Search size={17}/><input type="search" aria-label="搜索评论" placeholder="搜索评论内容或编号" value={query} onChange={e=>change(setQuery,e.target.value)}/></label>
      <Select label="筛选主题" value={topic} options={[{key:'',label:'全部主题'},...topics]} change={v=>change(setTopic,v)} align="left"/>
      <Select label="筛选情感" value={tone} options={[{key:'',label:'全部情感'},...tones]} change={v=>change(setTone,v)} align="left"/>
      <button className="icon" onClick={reset} title="重置筛选" aria-label="重置筛选"><RotateCcw size={16}/></button>
      <button className="secondary export" onClick={()=>exportCsv(filtered)} disabled={!filtered.length}><Download size={16}/>导出 CSV</button>
    </div>
    <div className="result-head"><span>共 {format(filtered.length)} 条评论</span><span>主题与情感</span></div>
    <AnimatePresence mode="wait">
      <motion.div key={[topic,tone,page].join('-')} {...rise}>
        {filtered.slice((page-1)*10,page*10).map(r=><article className={'review'+(expanded===r.id?' expanded':'')} key={r.id}>
          <button className="review-line" aria-expanded={expanded===r.id} onClick={()=>setExpanded(expanded===r.id?'':r.id)}>
            <span>{r.text}</span><Tags views={r.views}/><ChevronDown size={16}/>
          </button>
          {expanded===r.id && <motion.div className="detail" {...rise}><span>评论编号　{r.id}</span><button className="link" onClick={()=>analyze(r.text)}>{publicSite?'分析这条评论':'用模型分析'} <ArrowRight size={15}/></button></motion.div>}
        </article>)}
        {!filtered.length && <div className="empty"><MessageSquareText size={32}/>没有符合条件的评论<button className="link" onClick={reset}><X size={14}/>清除筛选</button></div>}
      </motion.div>
    </AnimatePresence>
    {pages>1 && <div className="pager">
      <button aria-label="上一页" className="icon" disabled={page===1} onClick={()=>change(setPage,page-1)}><ArrowLeft size={17}/></button>
      {page} / {pages}
      <button aria-label="下一页" className="icon" disabled={page===pages} onClick={()=>change(setPage,page+1)}><ArrowRight size={17}/></button>
    </div>}
  </section>
}
