import * as T from 'three';
import {Gesture} from '../types';
import {sealNames} from './handSeals';

// A front close-up of the very same animated actor, inside the main renderer.
// The fight camera remains behind the player while the thumb and finger contact is visible here.
export function sealCloseup(renderer:T.WebGLRenderer,scene:T.Scene,body:T.Group,wrists:T.Object3D[],frame:HTMLElement,label:HTMLElement){
  const layer=1;
  body.traverse(object=>object.layers.enable(layer));
  const camera=new T.PerspectiveCamera(28,1,.05,12);
  camera.layers.set(layer);
  const fill=new T.HemisphereLight(0xf1f4f5,0x9a8171,1.15);
  const key=new T.DirectionalLight(0xffe6d0,1.85);
  fill.layers.set(layer);key.layers.set(layer);scene.add(fill,key,key.target);
  const left=new T.Vector3(),right=new T.Vector3(),center=new T.Vector3(),offset=new T.Vector3();
  const viewport=new T.Vector4(), scissor=new T.Vector4(), previousColor=new T.Color(),rotation=new T.Quaternion();
  let x=0,y=0,w=1,h=1,lastSeal=Gesture.NONE;
  function measure(){
    const box=frame.getBoundingClientRect(),screen=renderer.domElement.getBoundingClientRect();
    x=Math.round(box.left-screen.left);y=Math.round(screen.bottom-box.bottom);
    w=Math.max(1,Math.round(box.width));h=Math.max(1,Math.round(box.height));
    camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(measure);observer.observe(frame);observer.observe(renderer.domElement);measure();
  function draw(seal:Gesture){
    if(seal!==lastSeal){
      lastSeal=seal;frame.dataset.active=String(seal!==Gesture.NONE);
      label.textContent=sealNames[seal];
      if(seal!==Gesture.NONE)measure();
    }
    if(seal===Gesture.NONE)return;
    wrists[0].getWorldPosition(left);wrists[1].getWorldPosition(right);
    center.copy(left).lerp(right,.5);center.y+=.10;
    const span=left.distanceTo(right);
    const distance=Math.max(1.32,(span+.52)/(2*Math.tan(T.MathUtils.degToRad(14))*camera.aspect));
    body.getWorldQuaternion(rotation);
    offset.set(.045,.20,1).normalize().applyQuaternion(rotation);
    camera.position.copy(center).addScaledVector(offset,distance);camera.lookAt(center);
    key.target.position.copy(center);key.position.copy(camera.position);key.position.y+=.88;key.position.x-=.72;
    renderer.getViewport(viewport);renderer.getScissor(scissor);
    const oldScissor=renderer.getScissorTest(), alpha=renderer.getClearAlpha(), background=scene.background;
    renderer.getClearColor(previousColor);
    renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.setScissorTest(true);
    scene.background=null;renderer.setClearColor(0x142527,1);
    renderer.render(scene,camera);
    scene.background=background;renderer.setClearColor(previousColor,alpha);
    renderer.setScissorTest(oldScissor);renderer.setScissor(scissor);renderer.setViewport(viewport);
  }
  return {draw,dispose(){observer.disconnect();scene.remove(fill,key,key.target);fill.dispose();key.dispose();}};
}
