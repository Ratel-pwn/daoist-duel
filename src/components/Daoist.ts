import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Gesture} from '../types';
import {createDaoistHead} from './DaoistHead';
import {makeHand,HandShape} from './DaoHands';
import type {HandFrame} from './handTracking';
import {makeVestments,makeSleeve} from './DaoRobes';
import faceDimensions from './model/DaoistFaces.json';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
// Keep a single static batch per fabric. Sleeves, head and hands retain their own transforms.
function batchVestment(group:T.Group){
  const pieces=new Map<T.Material,T.BufferGeometry[]>();
  group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert(),partMatrix=new T.Matrix4();
  group.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||Array.isArray(obj.material))return;
    const g=obj.geometry.clone();
    g.applyMatrix4(partMatrix.multiplyMatrices(inv,obj.matrixWorld));
    const list=pieces.get(obj.material)??[];list.push(g);pieces.set(obj.material,list);
    obj.geometry.dispose();
  });
  group.clear();pieces.forEach((geometries,material)=>{
    const geo=mergeGeometries(geometries);
    if(geo)group.add(new T.Mesh(geo,material));
    geometries.forEach(g=>g.dispose());
  });
}

export function createDaoist(enemy=false,eyeView=false){
  const body=new T.Group();body.name=enemy?'Chixia, senior Daoist':'Qinglan, Daoist in indigo';
  const robes=new T.Group();robes.name='Tailored robes and cloth shoes';body.add(robes);
  const fabrics=makeVestments(robes,enemy);batchVestment(robes);
  const head=createDaoistHead(enemy);head.position.y=2.19;body.add(head);
  const eyes=new T.Object3D(),eye=enemy?faceDimensions.elderEye:faceDimensions.adultEye;
  eyes.name='Eye midpoint';eyes.position.set(0,eye[1],eye[2]);head.add(eyes);
  if(eyeView)head.traverse(part=>part.layers.set(2));
  let compact=0;
  function fitHands(aspect:number){compact=T.MathUtils.clamp((1.18-aspect)/.65,0,1);}
  const arms=[1,-1].map(side=>{
    const hand=makeHand(body,side,enemy);
    return {...hand,side,sleeve:makeSleeve(body,fabrics),shoulder:v(side*.308,1.984,.002),elbow:v(side*.43,1.57,.06)};
  });
  const castOrigin=new T.Object3D();castOrigin.name='Centre of the hand seal';body.add(castOrigin);
  const goal=v(),targetElbow=v(),wristBase=v(),q=new T.Quaternion(),euler=new T.Euler(0,0,0,'YXZ');
  const wrists:[T.Object3D,T.Object3D]=[arms[0].wrist,arms[1].wrist];
  let initialized=false;
  function pose(gesture:Gesture,time:number,dt:number,castAge:number,hands?:HandFrame,camera?:T.PerspectiveCamera){
    const weight=initialized?1-Math.exp(-19*Math.min(.2,Math.max(0,dt))):1;
    let push=castAge>=0&&castAge<.56?Math.sin(Math.PI*castAge/.56)*.092:0;
    let lift=0;
    if(eyeView && castAge>=-.19 && castAge<.60){
      const pull=T.MathUtils.smoothstep(castAge,-.19,0);
      const extend=T.MathUtils.smoothstep(castAge,0,.14);
      const settle=1-T.MathUtils.smoothstep(castAge,.14,.60);
      push=(-.032*pull+.154*extend)*settle;
      lift=(.029*pull+.010*extend)*settle;
    }
    const breath=Math.sin(time*1.85+(enemy?.34:0));
    head.rotation.x=-.018+breath*.009-(eyeView?0:push*.22);head.rotation.y=breath*.008;
    let trackedCount=0;
    castOrigin.position.set(0,0,0);
    for(const arm of arms){
      const {side,wrist}=arm;
      const sample=side===1?hands?.left:hands?.right;
      if(sample && camera && arm.track(sample,camera)){
        targetElbow.copy(arm.shoulder).lerp(wrist.position,.48);
        targetElbow.x+=side*.12;targetElbow.y-=.17;
        arm.elbow.lerp(targetElbow,weight);
        wristBase.set(0,-.10,0).applyQuaternion(wrist.quaternion).add(wrist.position);
        arm.sleeve(arm.shoulder,arm.elbow,wristBase);
        castOrigin.position.add(wrist.position);trackedCount++;
        continue;
      }
      // A missing hand relaxes independently when its partner is tracked.
      const armGesture=hands?.left||hands?.right?Gesture.NONE:gesture;
      let spread=.259,y=1.43+breath*.008,z=.318,yaw=-side*.39,roll=side*.24,pitch=.98;
      let elbowX=.443,elbowY=1.59,elbowZ=.058,shape:HandShape='relaxed';
      switch(armGesture){
        case Gesture.HANDS_PRAYER:
          spread=.030;y=1.968;z=.497;yaw=-side*Math.PI/2;roll=0;pitch=-.035;
          elbowX=.489;elbowY=1.66;elbowZ=.166;shape='prayer';break;
        case Gesture.TRIANGLE:
          spread=.139;y=1.960;z=.552;yaw=0;roll=side*.34;pitch=-.09;
          elbowX=.501;elbowY=1.67;elbowZ=.191;shape='triangle';break;
        case Gesture.FIST:
          spread=.32;y=1.788;z=.361;yaw=-side*.17;roll=side*.22;pitch=.11;
          elbowX=.447;elbowY=1.56;elbowZ=.10;shape='fist';break;
        case Gesture.PALM:
          spread=.344;y=1.92;z=.518;yaw=-side*.20;roll=-side*.095;pitch=-.10;
          elbowX=.481;elbowY=1.60;elbowZ=.183;shape='palm';break;
        case Gesture.FIST_SWORD:
        case Gesture.SWORD:
          if(gesture===Gesture.FIST_SWORD&&side===1){
            spread=.203;y=1.75;z=.410;yaw=-side*.39;roll=side*.33;pitch=.19;shape='fist';
          }else{
            spread=side===-1?.277:.230;y=side===-1?2.035:1.87;z=side===-1?.520:.44;
            yaw=-side*.10;roll=side*.12;pitch=.02;shape='sword';
          }
          elbowX=.458;elbowY=1.60;elbowZ=.178;break;
      }
      if(eyeView){
        // Raise the actual wrists to a casting guard. Paired fingertips keep
        // their shared spacing even when the elbows tuck in on a phone.
        if(armGesture===Gesture.NONE){
          spread=.285;y=2.02+breath*.011;z=.70;
          pitch=.57;roll=side*.35;yaw=-side*.44;
        }else{
          y+=gesture===Gesture.FIST?.29:.105;
          z+=gesture===Gesture.FIST?.27:.18;
          if((gesture===Gesture.FIST_SWORD||gesture===Gesture.SWORD)&&side===1){
            y+=gesture===Gesture.FIST_SWORD?.17:.105;
            z+=.09;elbowY+=.065;
          }
        }
        if(gesture!==Gesture.HANDS_PRAYER&&gesture!==Gesture.TRIANGLE)spread*=1-.38*compact;
        z+=.13*compact;elbowX*=1-.15*compact;elbowY+=.115;elbowZ+=.16;
      }
      if(armGesture!==Gesture.NONE){z+=push;y+=lift+breath*.003;}
      goal.set(side*spread,y,z);
      wrist.position.lerp(goal,weight);
      q.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));wrist.quaternion.slerp(q,weight);
      targetElbow.set(side*elbowX,elbowY+lift*.48,elbowZ+push*.38);
      arm.elbow.lerp(targetElbow,weight);
      wristBase.set(0,-.087,0).applyQuaternion(wrist.quaternion).add(wrist.position);
      arm.sleeve(arm.shoulder,arm.elbow,wristBase);arm.shape(shape,weight);
    }
    if(trackedCount)castOrigin.position.divideScalar(trackedCount);
    else castOrigin.position.copy(wrists[0].position).lerp(wrists[1].position,.5);
    castOrigin.position.y+=.068;castOrigin.position.z+=.09;
    initialized=true;
  }
  pose(Gesture.NONE,0,0,Infinity);
  return {body,castOrigin,wrists,eyes,fitHands,pose};
}


