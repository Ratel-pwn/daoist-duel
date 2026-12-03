import {Gesture} from '../types';

type Point = {x:number; y:number; z?:number};
type Hand = Point[];
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);

function fingerOpen(hand:Hand,tip:number,span:number){
  const knuckle=hand[tip-3], joint=hand[tip-2], end=hand[tip];
  const ax=joint.x-knuckle.x, ay=joint.y-knuckle.y, az=(joint.z??0)-(knuckle.z??0);
  const bx=end.x-joint.x, by=end.y-joint.y, bz=(end.z??0)-(joint.z??0);
  const alignment=(ax*bx+ay*by+az*bz)/Math.max(.000001,Math.hypot(ax,ay,az)*Math.hypot(bx,by,bz));
  return alignment>.42 && distance(end,hand[0])>distance(joint,hand[0])+.055*span;
}

function single(hand:Hand){
  const span=distance(hand[0],hand[9]);
  const [index,middle,ring,little]=[8,12,16,20].map(tip=>fingerOpen(hand,tip,span));
  if(index&&middle&&!ring&&!little)return Gesture.SWORD;
  if(!index&&!middle&&!ring&&!little)return Gesture.FIST;
  if(index&&middle&&ring&&little)return Gesture.PALM;
  return Gesture.NONE;
}

export function recognizeSeal(hands:Hand[]):Gesture {
  const [a,b]=hands;
  if(!a || a.length<21)return Gesture.NONE;
  const first=single(a);
  if(!b || b.length<21)return first;
  const second=single(b);
  if((first===Gesture.FIST&&second===Gesture.SWORD)||(second===Gesture.FIST&&first===Gesture.SWORD))
    return Gesture.FIST_SWORD;
  const scale=Math.max(.001,(gap(a[0],a[9])+gap(b[0],b[9]))*.5);
  const wrists=gap(a[0],b[0])/scale;
  const thumbContact=gap(a[4],b[4])/scale;
  const indexContact=gap(a[8],b[8])/scale;
  const opening=(gap(a[4],a[8])+gap(b[4],b[8]))/(2*scale);
  if(wrists>1.05 && thumbContact<.80 && indexContact<.80 && opening>.60)
    return Gesture.TRIANGLE;
  if(wrists<1.50 && gap(a[12],b[12])/scale<1.25 && first!==Gesture.FIST && second!==Gesture.FIST)
    return Gesture.HANDS_PRAYER;
  return first;
}

export const sealNames:Record<Gesture,string>={
  [Gesture.NONE]:'收势',[Gesture.HANDS_PRAYER]:'合掌',[Gesture.TRIANGLE]:'三角印',
  [Gesture.FIST]:'握拳',[Gesture.SWORD]:'剑指',[Gesture.FIST_SWORD]:'一拳一剑',[Gesture.PALM]:'展掌'
};
