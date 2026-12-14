import { useState } from 'react'
import { arc, pie } from 'd3-shape'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Info, ChevronRight, ArrowDownWideNarrow, Gauge, Coins, Armchair, ShieldCheck, SlidersHorizontal, CarFront, Fuel, MoveHorizontal, Sofa, CircleGauge } from 'lucide-react'
import { Count, Segment, Select, rise, ease } from './ui'
import { format, tones, percent, topics } from './domain'

export const icons = { 动力: Gauge, 价格: Coins, 油耗:Fuel, 操控:CircleGauge, 舒适性:Sofa, 配置:SlidersHorizontal, 安全性:ShieldCheck, 内饰:Armchair, 外观:CarFront, 空间:MoveHorizontal }
export const colors = { 正向:'var(--positive)', 中立:'var(--neutral)', 负向:'var(--negative)' }
export function ChartTitle({children, info}) {
  return <h2>{children}{info && <button className="info" aria-label={children+'说明'} onClick={info}><Info size={16}/></button>}</h2>
}
export function Bars({groups, info, onTopic, topic}) {
  const reduced = useReducedMotion()
  const [mode, setMode] = useState('关注量')
  const [hover, setHover] = useState('')
  const rate = mode === '负向率'
  const value = g => rate ? g.负向 / g.总数 * 100 : g.总数
  const data = groups.filter(g => g.总数).sort((a,b)=>value(b)-value(a))
  const max = Math.max(...data.map(value))
  const base = 10 ** Math.floor(Math.log10(Math.max(max / 4, 1)))
  const step = [1,1.5,2,2.5,3,4,5,6,7,8,9,10].map(n=>n*base).find(n=>n*4>=max)
  const ceiling = step * 4
  return <section className="card bars">
    <div className="card-head">
      <ChartTitle info={info}>主题关注排行</ChartTitle>
      <Segment options={['关注量','负向率']} value={mode} change={setMode}/>
    </div>
    {!data.length ? <p className="empty">这批评论没有识别到相关观点</p> :
    <div className="plot">
      {[4,3,2,1,0].map(n=><div className="gridline" key={n}><span>{format(n*step)}{rate?'%':''}</span></div>)}
      <div className="columns" onMouseLeave={()=>setHover('')}>
        {data.map((g,i)=>{
          const active = (hover || topic) === g.name
          const height = value(g)/ceiling
          return <motion.button key={g.name} layout="position" transition={{duration:.32,ease}} className={'column'+(active || (!hover && !topic && !i)?' active':'')}
            aria-label={g.name+'，'+mode+(rate?percent(g.负向,g.总数):g.总数)} aria-pressed={topic===g.name}
            onMouseEnter={()=>setHover(g.name)} onFocus={()=>setHover(g.name)} onBlur={()=>setHover('')}
            onClick={()=>onTopic(topic===g.name?'':g.name)}>
            <motion.span className={'bar'+(rate?' coral':'')} initial={{scaleY:0}} animate={{scaleY:height}} transition={{duration:.32,delay:i*.007,ease}}/>
            <motion.span className="value" animate={{y:(1-height)*100+'%'}} initial={false} transition={{duration:.32,ease}}>
              <span>{rate?percent(g.负向,g.总数):format(g.总数)}</span>
            </motion.span>
            <span className="x-label">{g.name}</span>
            <span className="mobile-track"><motion.span className={'bar'+(rate?' coral':'')} initial={{scaleX:reduced?height:0}} animate={{scaleX:height}} transition={{duration:.32,delay:i*.007,ease}}/></span>
            <b className="mobile-value">{rate?percent(g.负向,g.总数):format(g.总数)}</b>
            <AnimatePresence>{hover===g.name && <motion.span {...rise} className={'tooltip '+(i<data.length/2?'to-right':'to-left')}>
              <b>{g.name} <small>{format(g.总数)} 条观点</small></b>
              {tones.map(t=><span key={t}><i style={{background:colors[t]}}/>{t}<strong>{percent(g[t],g.总数)}</strong></span>)}
            </motion.span>}</AnimatePresence>
          </motion.button>
        })}
      </div>
    </div>}
  </section>
}

const slices = pie().value(d=>d.value).sort(null).padAngle(.024)
const sector = arc().innerRadius(74).outerRadius(100).cornerRadius(1.4)
export function Donut({stats, topic, onTopic, select, info}) {
  const [hover, set] = useState(null)
  const group = topic ? stats.groups.find(g=>g.name===topic) : stats.all
  const arcs = slices(tones.map(t=>({name:t,value:group[t]})).filter(d=>d.value>0))
  return <section className="card donut">
    <div className="card-head">
      <ChartTitle info={info}>情感分布</ChartTitle>
      <Select label="情感分布主题" value={topic} options={[{key:'',label:'全部主题'},...topics]} change={onTopic}/>
    </div>
    <div className="donut-body">
      <div className="wheel">
        <AnimatePresence mode="wait">
          <motion.svg key={topic} viewBox="-105 -105 210 210" initial={{opacity:0,rotate:-22,scale:.86}} animate={{opacity:1,rotate:0,scale:1}} exit={{opacity:0,scale:.9}} transition={{duration:.26,ease}} aria-hidden="true" onMouseLeave={()=>set(null)}>
            {!group.总数 && <circle r="87" stroke="var(--line)" strokeWidth="26" fill="none"/>}
            {arcs.map(a=><motion.path key={a.data.name} d={sector(a)} fill={colors[a.data.name]} onMouseEnter={()=>set(a.data.name)}
              animate={{scale:hover===a.data.name?1.04:1,opacity:hover && hover!==a.data.name?.55:1}}
              style={{transformOrigin:'0px 0px',transformBox:'view-box'}} transition={{duration:.15}} onClick={()=>select(topic,a.data.name)}/>)}
          </motion.svg>
        </AnimatePresence>
        <div className="center"><Count n={hover?group[hover]:group.总数}/><span>{hover?hover+'观点':'观点总量'}</span></div>
      </div>
      <div className="legend" onMouseLeave={()=>set(null)}>{tones.map(t=>
        <button key={t} onClick={()=>select(topic,t)} onMouseEnter={()=>set(t)} onFocus={()=>set(t)} onBlur={()=>set(null)} disabled={!group[t]}>
          <i style={{background:colors[t]}}/>{t}<strong>{format(group[t])}</strong><span>{percent(group[t],group.总数)}</span>
        </button>
      )}</div>
    </div>
  </section>
}

export function Matrix({stats, select, limit, more}) {
  const [sort,setSort] = useState('关注量')
  const metric = g => sort==='负向率'?(g.总数?g.负向/g.总数:-1):sort==='负向量'?g.负向:g.总数
  const list = stats.groups.toSorted((a,b)=>metric(b)-metric(a)).slice(0,limit)
  return <section className="card matrix">
    <div className="card-head">
      <h2>主题情感对比</h2>
      {more?<button className="link" onClick={more}>查看全部 <ChevronRight size={16}/></button>:
        <Select label="排序" value={sort} options={['关注量','负向量','负向率']} icon={ArrowDownWideNarrow} change={setSort}/>}
    </div>
    <div className="matrix-row headings"><span>主题</span><span>观点数</span><span>情感占比</span>{tones.map(t=><span key={t}><i style={{background:colors[t]}}/>{t}</span>)}<span>负向率</span></div>
    {list.map(g=>{
      const Icon = icons[g.name]
      return <motion.button className="matrix-row data-row" key={g.name} layout="position" transition={{duration:.3,ease}} onClick={()=>select(g.name)}>
        <span><Icon size={17}/>{g.name}</span><b>{format(g.总数)}</b>
        <motion.span className="stack" initial={{opacity:0,scaleX:.7}} animate={{opacity:1,scaleX:1}} transition={{duration:.34,ease}}>{!!g.总数 && tones.map(t=><i key={t} style={{background:colors[t],width:(g[t]/g.总数*100)+'%'}}/>)}</motion.span>
        {tones.map(t=><span key={t}>{format(g[t])}</span>)}<span>{percent(g.负向,g.总数)}</span><ChevronRight size={15}/>
      </motion.button>
    })}
  </section>
}
