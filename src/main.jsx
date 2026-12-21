import React, { useState, useMemo, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { MessageCircleMore, CircleHelp, Database, ChevronRight, ArrowUpRight, ArrowRight } from 'lucide-react'
import { motion, MotionConfig, AnimatePresence, useReducedMotion } from 'motion/react'
import { Panel, Select, Count, Loader, api, ease, rise, pages } from './ui'
import { summarize, format } from './domain'
import { Bars, Donut, Matrix } from './charts'
import { Analyze } from './Analyze'
import { Reviews } from './Reviews'
import { Agent, suggestions } from './Agent'
import { Intro } from './Intro'
import './style.css'
import './details.css'
import './mobile.css'
import './intro.css'
import './glass.css'

const tabs = [
  ['overview','数据总览'],['topics','主题洞察'],
  ['reviews','评论明细'],['analyze','智能分析']
]
const hotspot = [['动力',56.5,50],['内饰',72,33],['空间',87,55]]
const empty = {topic:'',tone:'',id:''}

function Hero({stats, selector, select}) {
  const [focus,set] = useState(null)
  const [pin,showPin] = useState(0)
  const reduced = useReducedMotion()
  const track = useRef(null)
  const pending = useRef()
  useEffect(()=>()=>cancelAnimationFrame(pending.current),[])
  useEffect(()=>{
    if (reduced || focus) return
    const tick = setInterval(()=>{
      if (document.hidden) return
      const bounds = track.current.getBoundingClientRect()
      if(bounds.bottom>100 && bounds.top<window.innerHeight) showPin(i=>(i+1)%hotspot.length)
    },4800)
    return ()=>clearInterval(tick)
  },[reduced,focus])
  function move(e) {
    if (reduced || e.pointerType!=='mouse') return
    const {currentTarget,clientX,clientY}=e
    cancelAnimationFrame(pending.current)
    pending.current=requestAnimationFrame(()=>{
      const r = currentTarget.getBoundingClientRect()
      const x = ((clientX-r.left)/r.width-.5)*9
      const y = ((clientY-r.top)/r.height-.5)*5
      track.current.style.transform = 'translate3d('+x+'px,'+y+'px,0)'
    })
  }
  return <motion.section className="hero" onPointerMove={move} onPointerLeave={()=>{cancelAnimationFrame(pending.current);track.current.style.transform='none';set(null)}}>
    <div className="scenery"><div className="scene" ref={track}>
      <img src="./canyon.webp" alt="" loading="lazy" decoding="async"/>
      {hotspot.map(([name,x,y],idx)=>{
        const group = stats.groups.find(g=>g.name===name)
        return <button key={name} className={'pin pin'+idx} style={{left:x+'%',top:y+'%'}} aria-label={'查看'+name+'评论'}
          onMouseEnter={()=>set(name)} onMouseLeave={()=>set(null)} onFocus={()=>set(name)} onBlur={()=>set(null)} onClick={()=>select(name)}>
          <span className="dot" key={focus===name || (!focus && idx===pin)}/>
          {(focus===name || (!focus && idx===pin)) && <motion.span layoutId="pin-label" transition={{duration:.34,ease}} className="pin-label">
            {name}<b>{format(group.总数)}</b><ChevronRight size={13}/>
          </motion.span>}
        </button>
      })}
    </div></div>
    <div className="hero-copy">
      <div className="masthead" lang="en">Voice of Customer</div>
      <h1>数据总览</h1>
      {selector}
      <div className="metrics">
        {[['评论总量',stats.count],['观点总量',stats.all.总数],['多主题评论',stats.multi]].map(([name,n])=>
          <div className="metric" key={name}><span className="metric-key">{name}</span><Count n={n}/></div>)}
      </div>
    </div>
  </motion.section>
}

function App({data}) {
  const getPage = ()=>tabs.find(t=>'#'+t[0]===location.hash)?.[0] || 'overview'
  const [page,setPage] = useState(getPage)
  const [source,setSource] = useState('train')
  const [live,setLive] = useState([])
  const [draft,setDraft] = useState('')
  const [filter,setFilter] = useState(empty)
  const [topic,setTopic] = useState('')
  const [dialog,setDialog] = useState('')
  const [question,setQuestion] = useState('')
  const [messages,setMessages] = useState([])
  const [model,setModel] = useState(pages?{state:'在线',model:'浏览器规则分析'}:{state:'连接中',model:'本地模型'})
  const rows = source==='live'?live:data[source]
  const stats = useMemo(()=>summarize(rows),[rows])
  const reduced = useReducedMotion()
  const board = useRef(null)
  const jump = useRef(false)
  useEffect(()=>{
    const pointer = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
    let pending
    const moveReflection = e=>{
      if(e.pointerType!=='mouse' || !pointer.matches) return
      const option = e.target.closest('button:not(:disabled,.pin,.column), summary')
      if(!option) return
      cancelAnimationFrame(pending)
      pending=requestAnimationFrame(()=>{
        const {left,width} = option.getBoundingClientRect()
        option.style.setProperty('--reflection-x', Math.round(e.clientX-left-width/2)+'px')
      })
    }
    window.addEventListener('pointermove',moveReflection,{passive:true})
    return ()=>{
      cancelAnimationFrame(pending)
      window.removeEventListener('pointermove',moveReflection)
    }
  },[])
  function dashboard(){
    board.current?.scrollIntoView({behavior:reduced?'instant':'smooth', block:'start'})
  }
  function nav(next, nextFilter=empty) {
    if (next==='overview' && page==='overview') return dashboard()
    jump.current = next==='overview'
    setFilter(nextFilter);setDialog('');setPage(next)
    if(getPage()!==next) history.pushState(null,'','#'+next)
    window.scrollTo(0,0)
  }
  function reviews(topic='',tone='',id=''){nav('reviews',{topic,tone,id})}
  function ask(preset=''){setQuestion(preset);setDialog('agent')}
  function changeSource(s){setSource(s);setFilter(empty);setTopic('');setMessages(previous=>previous.filter(m=>m.mode==='自由对话'))}
  useEffect(()=>{
    if(pages) return
    const sync = next=>setModel(prev=>prev.state===next.state && prev.model===next.model ? prev : next)
    const check = ()=>api('status').then(sync,()=>sync({state:'离线',model:'本地服务'}))
    check()
    const timer = setInterval(check,model.state==='在线'?20000:2000)
    return ()=>clearInterval(timer)
  },[model.state])
  useEffect(()=>{
    const back = ()=>nav(getPage())
    window.addEventListener('popstate',back)
    return ()=>window.removeEventListener('popstate',back)
  },[])
  const selector = <Select align="left" label="数据来源" icon={Database} value={source} options={Object.entries(data.labels).filter(([key])=>key!=='live'||live.length).map(([key,label])=>({key,label:(key==='live'?'':'BDCI 2018 · ')+label}))} change={changeSource}/>
  const info = ()=>setDialog('info')
  const close = ()=>setDialog('')
  const charts = <div className="charts">
    <Bars groups={stats.groups} info={info} topic={topic} onTopic={setTopic}/>
    <Donut stats={stats} topic={topic} onTopic={setTopic} select={reviews} info={info}/>
  </div>
  return <>
    <header><div className="wrap header-inner">
      <button className="brand" onClick={()=>{if(page!=='overview') nav('overview');jump.current=false;window.scrollTo({top:0,behavior:reduced?'instant':'smooth'})}} aria-label="AutoPulse 首页"><img src="./symbol.svg" alt=""/>AutoPulse</button>
      <nav>{tabs.map(([key,name])=><button key={key} aria-current={page===key?'page':undefined} onClick={()=>nav(key)}>
        {name}{page===key && <motion.span layoutId="nav" transition={{duration:.3,ease}}/>}
      </button>)}</nav>
      <div className="right-actions"><button className="icon" aria-label="数据说明" onClick={info}><CircleHelp size={20}/></button>
        <button className="primary ai-button" onClick={()=>ask()}><MessageCircleMore size={17}/>AI 助手</button>
      </div>
    </div></header>
    <main>
      <AnimatePresence mode="wait">
        <motion.div key={page} {...rise} className={'page'+(page==='overview'?' landing':'')}>
          {page==='overview' ? <>
            <Intro stats={stats} label={data.labels[source]} dashboard={dashboard} analyze={()=>nav('analyze')}/>
            <div className="dashboard wrap" ref={el=>{
              board.current=el
              if(el && jump.current){
                el.scrollIntoView({behavior:'instant',block:'start'})
                jump.current=false
              }
            }}>
            <Hero stats={stats} selector={selector} select={reviews}/>
            {charts}
            <section className="agent-strip">
              <h2><MessageCircleMore size={20}/>{pages?'数据问答':'问问 AI'}</h2>
              {suggestions.map(q=><button key={q} onClick={()=>ask(q)}>{q}<ArrowUpRight size={15}/></button>)}
              <button className="link" onClick={()=>ask()}>自由提问 <ArrowRight size={16}/></button>
            </section>
            <Matrix stats={stats} select={reviews} limit={5} more={()=>nav('topics')}/>
            </div>
          </> : <>
            <div className="page-head"><h1>{tabs.find(t=>t[0]===page)[1]}</h1>{page!=='analyze' && selector}</div>
            {page==='topics' && <><Matrix stats={stats} select={reviews}/>{charts}</>}
            {page==='reviews' && <Reviews key={JSON.stringify([source,filter])} rows={rows} initial={filter} analyze={text=>{setDraft(text);nav('analyze')}}/>}
            {page==='analyze' && <Analyze draft={draft} setDraft={setDraft} live={live} model={model} update={results=>{setLive(results);if(source==='live') changeSource('live')}} show={()=>{changeSource('live');nav('overview')}}/>}
          </>}
        </motion.div>
      </AnimatePresence>
    </main>
    <footer className="wrap"><span>AutoPulse · 汽车客户之声</span><button onClick={info}>数据说明 <CircleHelp size={14}/></button></footer>
    <AnimatePresence>
      {dialog==='info' && <Panel title="数据与统计说明" close={close}>
        <div className="about">
          <h3>BDCI 2018 汽车评论</h3>
          {pages && <p>公开版重新编排了评论编号，疑似包含联系方式的正文已隐藏，统计保留对应标注。新评论在浏览器内按关键词和情感规则分析，可能漏判反讽或复杂句。车评分析在本页进行。自由对话会将你的问题和最近最多六轮对话发送至 DeepSeek，不会自动上传看板或评论。全站每天共享 100 次云端请求，北京时间零点重置。</p>}
          <p>默认看板使用训练集人工标注。按评论编号去重后有 {format(data.train.length)} 条评论，每个主题对应一条观点。同一条评论可以表达不同的情感。</p>
          <h3>模型分析范围</h3>
          <p>从 {format(data.testCount)} 条无标签测试评论中等距抽取 {data.sample.length} 条，由 DeepSeek-R1 8B 逐条识别。这些预测没有标准答案。切换数据源可单独查看抽样结果或本次输入。</p>
          <h3>怎么看图表</h3>
          <p>关注量按主题观点数排名。负向率为该主题负向观点数除以该主题观点数。点击柱形可联动情感分布，点击色块或图例可查看原文。</p>
          <p>车图仅作示意，车身标记对应整个所选数据集的主题，不代表特定车型。</p>
          <button className="primary" onClick={close}>知道了</button>
        </div>
      </Panel>}
      {dialog==='agent' && <Agent close={close} preset={question} messages={messages} setMessages={setMessages} label={data.labels[source]} source={source} rows={rows} model={model} openRow={reviews}/>}
    </AnimatePresence>
  </>
}

const root = createRoot(document.getElementById('root'))
root.render(<div className="loading"><Loader>正在读取评论</Loader></div>)
api('data').then(data=>root.render(<MotionConfig reducedMotion="user"><App data={data}/></MotionConfig>),
  ()=>root.render(<div className="loading">未能加载评论数据。<button className="link" onClick={()=>location.reload()}>重新加载</button></div>))
