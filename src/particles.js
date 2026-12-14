import { CatmullRomCurve3, Vector3, MathUtils } from 'three'
import { pointBatch } from './pointBatch'

// 车身纵向剖面。x 为车长，y 为高度，z 为半车宽。
function bodyCloud(random) {
  const curves = []
  function line(weight,...points) {
    const spline = new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
    const path = spline.getSpacedPoints(120)
    for(let i=0;i<weight;i++) curves.push(path)
  }
  line(7,[-1.63,-.13,0],[-1.57,.02,0],[-1.26,.105,0],[-.78,.16,0],[-.22,.46,0],[.37,.5,0],[.69,.45,0],[1.25,.18,0],[1.6,.12,0])
  line(8,[-1.61,-.11,.46],[-1.53,.015,.51],[-1.16,.10,.56],[-.74,.14,.53],[-.22,.405,.39],[.36,.45,.395],[.69,.39,.42],[1.23,.16,.52],[1.59,.11,.5])
  line(6,[-.76,.117,.51],[-.17,.118,.53],[.48,.134,.54],[1.14,.169,.51])
  line(5,[-1.59,-.09,.5],[-1.12,.015,.596],[-.8,.024,.59],[-.05,.005,.57],[.81,.073,.58],[1.2,.09,.6],[1.58,.065,.54])
  line(4,[-1.585,-.27,.53],[-1.34,-.3,.55])
  line(5,[-.708,-.305,.57],[-.32,-.315,.575],[.49,-.304,.58],[.76,-.26,.59])
  line(4,[1.39,-.29,.55],[1.6,-.222,.492],[1.597,.096,.516])
  line(3,[-.69,-.235,.563],[-.12,-.222,.557],[.39,-.17,.56],[.82,-.11,.59])
  line(3,[.145,.43,.4],[.204,.132,.53],[.206,-.028,.57],[.162,-.292,.574])
  line(2,[-.655,.105,.507],[-.69,-.01,.56],[-.635,-.271,.558])
  line(2,[.65,.39,.427],[.92,.153,.55],[.904,.036,.558],[.71,-.187,.58])
  line(5,[-1.634,-.1,0],[-1.63,-.092,.31],[-1.57,-.069,.515],[-1.383,-.034,.575])
  line(4,[-1.636,-.28,0],[-1.626,-.283,.282],[-1.589,-.264,.53])
  line(3,[-1.599,-.262,.46],[-1.64,-.14,.36],[-1.66,-.136,0])
  line(4,[1.607,.056,0],[1.608,.064,.45],[1.426,.057,.569])
  line(3,[-.52,.131,.513],[-.473,.162,.639],[-.385,.154,.647],[-.427,.12,.582])
  line(2,[-.788,.136,0],[-.74,.124,.301],[-.711,.11,.51])
  line(2,[-.17,.473,0],[-.16,.461,.26],[-.177,.413,.39])
  line(2,[-.08,.048,.584],[.028,.052,.584])
  line(2,[.61,.077,.568],[.737,.08,.568])
  return () => {
    const side = random() < .5 ? 1 : -1
    if(random()<.32) {
      const center = random()<.5 ? -1.025 : 1.071
      let a = random()*Math.PI*2
      const type = random()
      let radius = type<.28?.255:type<.57?.194:type<.72?.165:.035
      if(type>.76) {
        radius = .047+random()*.134
        a = Math.floor(random()*10)*Math.PI/5+radius*1.65
      } else if(type<.135) {
        radius = .302
        a = Math.PI * random()
      }
      return [center+Math.cos(a)*radius,-.234+Math.sin(a)*radius,side*(.572+random()*.026)]
    }
    const path=curves[Math.floor(random()*curves.length)]
    const p=path[Math.floor(random()*path.length)]
    if(random()<.21) return [p.x,p.y+.022*(1-random()),p.z*random()*side]
    return [p.x,p.y,p.z*side]
  }
}

// 粒子沿扭曲的环面分布，保留各自的车辆目标坐标，滚动可逆。
function points(n) {
  const random=()=>MathUtils.seededRandom()
  MathUtils.seededRandom(9032)
  const car=bodyCloud(random)
  const values = new Float32Array(n*10)
  for(let i=0;i<n;i++) {
    const angle=random()*Math.PI*2
    const band=Math.floor(9*random())
    const twist=angle*3+band*.698+Math.sin(angle*2)*.65
    const dust=random()<.26
    const width=dust? .28+(random()**3)*.63 : .10+random()*.245
    const spread=dust?.13:random()<.47?.036:.16
    const r=1+.095*Math.sin(angle*3)+Math.cos(twist)*width+(random()-.5)*spread
    const [x,y,z]=car()
    const fuzz=dust?random()**3*.51:.012
    values.set([Math.cos(angle)*r,Math.sin(angle)*r,Math.sin(twist)*width+.18*Math.sin(2*angle)+(random()-.5)*spread,
      x+(random()-.5)*fuzz,y+(random()-.5)*fuzz,z+(random()-.5)*fuzz,random(),random(),random(),random()],i*10)
  }
  return values
}

function light(color) {
  const stamp = document.createElement('canvas')
  stamp.width=stamp.height=48
  const ctx=stamp.getContext('2d')
  const glow = ctx.createRadialGradient(24,24,0,24,24,24)
  for (const [at,opacity] of [[0,1],[.09,.92],[.21,.48],[.42,.13],[1,0]])
    glow.addColorStop(at,'rgba('+color+','+opacity+')')
  ctx.fillStyle=glow
  ctx.fillRect(0,0,48,48)
  return stamp
}

let cloud
const smooth = (n,a,b) => MathUtils.smoothstep(n,a,b)
export function animateCloud(canvas,stage,reduced) {
  const gl=canvas.getContext('webgl',{depth:false,antialias:false,failIfMajorPerformanceCaveat:true})
  let batch=gl && pointBatch(gl)
  const ctx=!gl && canvas.getContext('2d')
  const sprites=!gl && ['255,239,205','255,162,72','255,82,35','240,62,24'].map(light)
  let data,vertices,cursor,target=0
  let w,h,cx,cy,unit,mobile,dpr,limit,frame,visible=false,progress=0
  let aimX=0,aimY=0,tiltX=0,tiltY=0,burst=0,last=0,time=0

  function scroll(){
    target=Math.max(0,-stage.getBoundingClientRect().top/h)
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    mobile=w<=700
    limit=gl?(mobile?4800:12200):(mobile?1900:3400)
    if(!cloud || limit*10>cloud.length) cloud=points(limit)
    data=cloud
    if(gl && vertices?.length!==limit*5) vertices=new Float32Array(limit*5)
    dpr=Math.min(gl?1.5:1,window.devicePixelRatio)
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    if(gl) batch.resize(w,h,dpr)
    else ctx.globalCompositeOperation='lighter'
    cx=w*(mobile?.5:.722)
    cy=h*(mobile?.622:.45)
    unit=mobile?Math.min(w*.257,h*.124):Math.min(w*.145,h*.247)
    scroll()
    if(reduced) draw(0)
  }
  function point(x,y,size,color,alpha){
    if(!gl){
      const diameter=size*(mobile?1.35:1.55)
      ctx.globalAlpha=alpha
      ctx.drawImage(sprites[color],x-diameter/2,y-diameter/2,diameter,diameter)
      return
    }
    vertices[cursor++]=x
    vertices[cursor++]=y
    vertices[cursor++]=size
    vertices[cursor++]=color
    vertices[cursor++]=alpha
  }
  function mouse(e) {
    if(e.pointerType!=='mouse') return
    aimX=e.clientX/w-.5
    aimY=e.clientY/h-.5
  }
  function impulse(e) {
    if(!e.target.closest('a,button,input') && Math.hypot(e.clientX-cx,e.clientY-cy)<unit*1.62) burst=1
  }
  function draw(now) {
    const elapsed=Math.min(50,now-last)
    last=now
    time+=elapsed/1000
    const t=time
    progress=reduced?0:MathUtils.damp(progress,target,18,elapsed/1000)
    const morph=smooth(progress,.035,.46)
    const scatter=Math.sin(Math.PI*morph)
    const fire=smooth(progress,.69,1.39)
    const arrival=reduced?0:1-smooth(t,0,.39)
    tiltX+=(aimX-tiltX)*.12
    tiltY+=(aimY-tiltY)*.12
    burst=Math.max(0,burst-elapsed/395)
    const energy=scatter*.95+fire*2.4+arrival*.9+Math.sin(burst*Math.PI)*.33
    const spin=t*.29+progress*1.7
    const cs=Math.cos(spin),ss=Math.sin(spin)
    const pitch=.47+.25*Math.sin(t*.46)+tiltY*.6
    const cp=Math.cos(pitch),sp=Math.sin(pitch)
    const yaw=.39+Math.sin(t*.39)*.21+tiltX*.53
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const auto=.36+Math.sin(t*.49)*.18+tiltX*.56
    const ca=Math.cos(auto),sa=Math.sin(auto)
    const scale=unit*(1+fire*.8+.021*Math.sin(t*1.86))
    cursor=0
    if(ctx) ctx.clearRect(0,0,w,h)
    for(let i=0;i<limit*10;i+=10){
      const a=data[i+6],b=data[i+7],k=data[i+8],seed=data[i+9]
      if(seed<.026) {
        const size=(1.8+k*4)*(mobile?.7:1)
        point(w*a+tiltX*k*35,h*b+tiltY*k*35+9*Math.sin(t*.45+a*20),size,k>.6?0:1,(.34+.26*Math.sin(t*2+k*30))*(1-fire))
        continue
      }
      const rx=data[i]*cs-data[i+1]*ss
      const ry=data[i]*ss+data[i+1]*cs
      const rz=data[i+2]+.095*Math.sin(4*rx+t*1.6+ry)
      const ringX=rx*c+rz*s,depth=rz*c-rx*s
      const ringY=ry*cp-depth*sp
      const ringZ=ry*sp+depth*cp
      const carX=(data[i+3]*ca+data[i+5]*sa)*.934
      const carZ=data[i+5]*ca-data[i+3]*sa
      const carY=data[i+4]-.18*carZ
      const x=ringX+(carX-ringX)*morph+(a-.5)*energy*3
      const y=ringY+(carY-ringY)*morph+(b-.5)*energy*2.05
      const z=ringZ+(carZ-ringZ)*morph+(k-.5)*energy*2
      const lens=5.1/(5.1-z)
      const px=cx+x*lens*scale
      const py=cy-y*lens*scale
      if(px<0||px>w||py<0||py>h)continue
      const pulse=.66+.34*Math.cos(seed*321+t*(1.2+a*3))
      const diameter=(3.5+seed*6+(k>.978?9:0))*lens*(mobile?.84:1)*(1-.28*morph+.24*fire)
      const heat=.58+.2*y-.14*x+.48*(seed-.5)+.11*Math.sin(ry*4+t)
      const alpha=Math.min(1,(.5+.58*pulse)*(.96+.2*z))*(1-fire*.92)*(1-arrival*.76)*(1-.2*morph)
      point(px,py,diameter,heat>.79?0:heat>.49?1:heat>.17?2:3,alpha)
    }
    if(batch) batch.draw(vertices,cursor/5)
  }
  function tick(now){
    if(now-last>=(gl?14:30))draw(now)
    frame=requestAnimationFrame(tick)
  }
  function start(){
    cancelAnimationFrame(frame)
    if(visible && !document.hidden && !reduced && !gl?.isContextLost())frame=requestAnimationFrame(tick)
  }
  function lost(e){
    e.preventDefault()
    cancelAnimationFrame(frame)
  }
  function restore(){
    batch=pointBatch(gl)
    resize()
    start()
  }
  const view = new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.16
    start()
  },{threshold:.16})
  const size = new ResizeObserver(resize)
  size.observe(canvas)
  view.observe(canvas)
  canvas.addEventListener('webglcontextlost',lost)
  canvas.addEventListener('webglcontextrestored',restore)
  window.addEventListener('scroll',scroll,{passive:true})
  stage.addEventListener('pointermove',mouse)
  stage.addEventListener('pointerdown',impulse)
  document.addEventListener('visibilitychange',start)
  return ()=>{
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll',scroll)
    canvas.removeEventListener('webglcontextlost',lost)
    canvas.removeEventListener('webglcontextrestored',restore)
    batch?.dispose()
    size.disconnect()
    view.disconnect()
    stage.removeEventListener('pointermove',mouse)
    stage.removeEventListener('pointerdown',impulse)
    document.removeEventListener('visibilitychange',start)
  }
}
