import {MathUtils, Object3D, PerspectiveCamera, Vector3} from 'three';

// The anchor is the midpoint between the avatar's eyes. Pitch changes only
// the viewing direction; neither fighter nor the optical centre translates.
export function createEyeCamera(camera:PerspectiveCamera,eyes:Object3D,opponent:Object3D,mount:HTMLElement) {
  const ahead=new Vector3();
  let pitch=14,pointer:number|null=null,pointerY=0;
  function look(){
    eyes.getWorldPosition(camera.position);
    opponent.getWorldPosition(ahead).sub(camera.position).setY(0).normalize();
    ahead.y=-Math.tan(MathUtils.degToRad(pitch));
    camera.lookAt(ahead.add(camera.position));
    camera.updateMatrixWorld();
  }
  function resize(width:number,height:number){
    camera.aspect=width/Math.max(1,height);
    // Preserve the two-hand span on tall phones as well as landscape screens.
    const portraitFov=2*Math.atan(Math.tan(MathUtils.degToRad(26))/camera.aspect);
    camera.fov=MathUtils.clamp(MathUtils.radToDeg(portraitFov),61,102);
    camera.updateProjectionMatrix();look();
  }
  function tilt(degrees:number){
    pitch=MathUtils.clamp(pitch+degrees,3,34);look();
  }
  function wheel(e:WheelEvent){
    e.preventDefault();
    const units=e.deltaMode===1?16:e.deltaMode===2?mount.clientHeight:1;
    tilt(e.deltaY*units*.047);
  }
  function begin(e:PointerEvent){
    if(!e.isPrimary||e.button!==0)return;
    pointer=e.pointerId;pointerY=e.clientY;mount.setPointerCapture(pointer);
  }
  function move(e:PointerEvent){
    if(e.pointerId!==pointer)return;
    tilt((e.clientY-pointerY)*48/Math.max(1,mount.clientHeight));pointerY=e.clientY;
  }
  function end(e:PointerEvent){
    if(e.pointerId!==pointer)return;
    pointer=null;if(mount.hasPointerCapture(e.pointerId))mount.releasePointerCapture(e.pointerId);
  }
  mount.addEventListener('wheel',wheel,{passive:false});
  mount.addEventListener('pointerdown',begin);mount.addEventListener('pointermove',move);
  mount.addEventListener('pointerup',end);mount.addEventListener('pointercancel',end);mount.addEventListener('lostpointercapture',end);
  return {look,resize,dispose(){
    mount.removeEventListener('wheel',wheel);mount.removeEventListener('pointerdown',begin);
    mount.removeEventListener('pointermove',move);mount.removeEventListener('pointerup',end);
    mount.removeEventListener('pointercancel',end);mount.removeEventListener('lostpointercapture',end);
  }};
}
