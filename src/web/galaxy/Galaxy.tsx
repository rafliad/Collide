import {Component,lazy,Suspense,useState,type ReactNode} from 'react'
import type {Common} from '../model.js'
import type {Report} from '../../core/index.js'
const Scene=lazy(()=>import('./Scene.js'))
const System=lazy(()=>import('./GalaxySystem.js'))
class Boundary extends Component<{children:ReactNode}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<p>3D unavailable. Use the map and table below.</p>:this.props.children}
}
export function Galaxy(props:Common & {report:Report}){
  const [failed,fail]=useState(false)
  const [reset,setReset]=useState(0)
  const [reduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  return <Boundary>
    <button onClick={()=>setReset(reset+1)}>Reset view</button>
    {failed?<p>WebGL unavailable. Use the table below.</p>:<Suspense fallback={<p>Loading galaxy…</p>}>
      <Scene focus={null} reduced={reduced} reset={reset} failed={()=>fail(true)} clear={()=>props.select(null)}>
        <System {...props}/>
      </Scene>
    </Suspense>}
  </Boundary>
}
