import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowUpRight, Mouse } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { animateCloud } from './particles'
import { ease,Count } from './ui'

function Reveal({text}) {
  const reduced=useReducedMotion()
  return <span className="word" aria-label={text}>{reduced?text:Array.from(text,(ch,i)=>
    <motion.span key={i} aria-hidden="true" initial={{y:'110%',opacity:0}} animate={{y:0,opacity:1}}
      transition={{duration:.265,delay:i*.021,ease}}>{ch}</motion.span>)}</span>
}

export function Intro({stats, label, dashboard, analyze}) {
  const section=useRef(null)
  const canvas=useRef(null)
  const reduced=useReducedMotion()
  const { scrollYProgress }=useScroll({target:section,offset:['start start','end start']})
  const lift=useTransform(scrollYProgress,[0,.34,.69],[0,-12,-85])
  const opacity=useTransform(scrollYProgress,[.37,.62],[1,0])
  const light=useTransform(scrollYProgress,[0,.3,.75],[1,.57,0])
  useEffect(()=>animateCloud(canvas.current,section.current,reduced),[reduced])
  const lead=stats.groups[0]
  const headline=!lead.总数?'观点分析':lead.总数===stats.groups[1].总数?'多主题并列第一':lead.name+'最受关注'
  return <section ref={section} className="intro" aria-label="汽车客户之声">
    <div className="stage">
      <motion.div className="aura" style={{opacity:reduced?1:light}}/>
      <canvas aria-hidden="true" ref={canvas}/>
      <motion.div className="intro-body wrap" style={reduced?undefined:{y:lift,opacity}}>
        <div className="intro-copy">
          <div className="masthead" lang="en">Voice of Customer</div>
          <h1><Reveal text="汽车客户之声"/><Reveal text={headline}/></h1>
          <p>从车主评论中识别主题与情感，追溯评价原文。</p>
          <div className="intro-actions">
            <button onClick={dashboard}>查看数据看板 <ArrowDown size={17}/></button>
            <button onClick={analyze}>分析新评论 <ArrowUpRight size={18}/></button>
          </div>
        </div>
        <div className="readouts">
          <div><Count n={stats.count}/><span>评论总量</span></div>
          <div><Count n={stats.all.总数}/><span>观点总量</span></div>
          <div><Count n={stats.multi}/><span>多主题评论</span></div>
          <div><Count n={stats.groups.filter(g=>g.总数).length}/><span>涉及主题</span></div>
        </div>
        <div className="scroll-line">
          <span>{label.startsWith('本次分析')?'': 'BDCI 2018 · '}{label}</span>
          <button onClick={dashboard}><Mouse size={16}/>向下滚动</button>
        </div>
      </motion.div>
    </div>
  </section>
}
