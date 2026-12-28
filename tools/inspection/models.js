import * as T from 'three'
import {Lighting} from '/web/light.js'
import {Film} from '/web/film.js'
import {Form,zero} from '/web/form.js'
import {machine,regionalKind} from '/web/machines/catalog.js'
const render=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
render.outputColorSpace=T.LinearSRGBColorSpace;render.setSize(innerWidth,innerHeight)
render.info.autoReset=false
document.body.appendChild(render.domElement)
let scene=new T.Scene(),camera=new T.PerspectiveCamera(39,innerWidth/innerHeight,.2,1550),film=new Film()
const l=await new Lighting().init(scene)
// No landscape survey in the isolated model inspector.
const sky={...l.u,inField:{value:0}}
const mat=l.moving
let b=new Form()
b.disk([0,-.51,0],103,1.,0x5b5151,9,32)
for(let y of [3,6,11,18,30])b.ring([0,.02,0],y,.09,.045,0xa46e42,1,60)
b.build(scene,mat)
let last,crate
window.fly=async(id,phase=1,charge=0,t=7,yaw=.56,pitch=.16,scale=1,birth=1,night=.27,change=0,mode='hammer')=>{
 if(last!==id){
   if(crate){scene.remove(crate.root);crate.root.traverse(c=>c.geometry?.dispose())}
   crate=machine(id,mat,id%3)
   scene.add(crate.root);last=id
 }
 const center=new T.Vector3(0,crate.tall*.48,0)
 let d=crate.tall*(innerWidth/innerHeight>1.1?1.91:2.29)*scale
 camera.position.set(Math.sin(yaw)*d,center.y+Math.sin(pitch)*d,Math.cos(yaw)*d)
 camera.lookAt(center);camera.updateMatrixWorld()
 const e={id:8,kind:id,phase,change,hit:0,charge,timing:charge?[t*30+charge-34,t*30+charge]:null,pattern:charge?mode:null,vulnerable:0,break_left:0}
 crate.update(e,{since:0,tick:Math.floor(t*30),hazards:[]},t*30,t,birth,0)
 l.set(regionalKind(id)?Math.max(0,id-47):id<32?1:Math.min(10,id-27),night,t,20)
 l.u.contacts.value[0].set(0,0,crate.tall*.81)
 render.info.reset()
 l.shade(render,scene,center,Math.max(12,crate.tall*1.7))
 film.draw(render,scene,camera,1,null,sky)
 const box=new T.Box3().setFromObject(crate.root,true)
 return {...render.info.render,min:box.min.toArray(),max:box.max.toArray(),tall:crate.tall}
}
window.ready=true
