import { useId, useEffect, useRef, useState } from 'react'
import { ChevronDown, Check, X, LoaderCircle, CircleHelp } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { format } from './domain'
import { browserApi } from './browser'

export const ease = [0.22, 0.76, 0.25, 1]
export const rise = {
  initial: { opacity:0, y:9 }, animate:{ opacity:1, y:0 },
  exit:{opacity:0, y:-6}, transition:{ duration:0.25, ease }
}
export const pages=import.meta.env.MODE==='pages'
export async function api(url, body, signal) {
  if(pages) return browserApi(url,body,signal)
  const response = await fetch('/api/' + url, body ? { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal } : { signal })
  if (!response.ok) throw new Error((await response.json()).error)
  return url === 'agent' ? response.body : response.json()
}

export function Loader({children}) {
  return <span className="loader"><LoaderCircle className="spin" size={17}/>{children}</span>
}

export function Count({n}) {
  const reduced = useReducedMotion()
  const digits = format(n).split('')
  return <span className="number" aria-label={format(n)}>{digits.map((d,i) =>
    <span className="digit" key={i} aria-hidden="true">{reduced || d === ',' ? d :
      <motion.span key={d} initial={{y:'-75%'}} animate={{y:0}} transition={{duration:.26+i*.024,ease}}>
        {d}<br/>{(+d+7)%10}<br/>{(+d+4)%10}<br/>{(+d+1)%10}
      </motion.span>}</span>)}</span>
}

export function Segment({options, value, change}) {
  const id = useId()
  return <div className="segment">{options.map(o =>
    <button key={o} aria-pressed={value === o} onClick={()=>change(o)}>
      {value === o && <motion.span className="selected" layoutId={id} transition={{ duration:.23, ease }}/>}
      <span>{o}</span>
    </button>)}</div>
}

export function Select({value, options, change, icon:Icon, label, align='right'}) {
  const [open,set] = useState(false)
  const ref = useRef(null)
  const name = o => typeof o === 'string' ? o : o.label
  const key = o => typeof o === 'string' ? o : o.key
  useEffect(()=>{
    if(!open) return
    const close = e => { if (!ref.current.contains(e.target) || e.key === 'Escape') set(false) }
    document.addEventListener('pointerdown',close)
    document.addEventListener('focusin',close)
    document.addEventListener('keydown',close)
    return ()=>{
      document.removeEventListener('pointerdown',close)
      document.removeEventListener('focusin',close)
      document.removeEventListener('keydown',close)
    }
  },[open])
  return <div className="select" ref={ref}>
    <button className="select-toggle" aria-expanded={open} aria-label={label + '，' + name(options.find(o=>key(o)===value))} onClick={()=>set(!open)}>
      {Icon && <Icon size={16}/>} {name(options.find(o=>key(o)===value))}
      <ChevronDown className={open?'rotated':''} size={15}/>
    </button>
    <AnimatePresence>{open && <motion.div {...rise} className={'menu '+align}>
      {options.map(o=><button key={key(o)} className={value===key(o)?'current':''} onClick={()=>{ change(key(o)); set(false); ref.current.firstElementChild.focus() }}>
        {name(o)}{value===key(o) && <Check size={16}/>}
      </button>)}
    </motion.div>}</AnimatePresence>
  </div>
}

export function Panel({close, title, children, side=false, icon:Icon=CircleHelp}) {
  const ref = useRef(null)
  useEffect(()=>{
    const dialog = ref.current
    dialog.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return ()=>{ dialog.close(); document.body.style.overflow = previous }
  },[])
  return <motion.dialog className={side?'drawer':'modal'} ref={ref} aria-label={title}
    initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.18}}
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current) close()}}>
    <motion.div className="panel" initial={side?{x:'100%'}:{scale:.96,y:8}} animate={{x:0,y:0,scale:1}} exit={side?{x:'100%'}:{scale:.96,y:8}} transition={{duration:.29,ease}}>
      <div className="panel-top"><h2><Icon size={21}/>{title}</h2><button className="icon" aria-label="关闭" onClick={close}><X size={20}/></button></div>
      {children}
    </motion.div>
  </motion.dialog>
}

export function Tags({views}) {
  return <div className="tags">{views.length ? views.map(v=><span className={'tag tone'+v.tone} key={v.topic}>{v.topic} · {v.tone}</span>) : <span className="muted">未识别到相关主题</span>}</div>
}
