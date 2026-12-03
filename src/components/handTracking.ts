import type {HandLandmarkerResult} from '@mediapipe/tasks-vision';

type Point = {x:number; y:number; z:number};
export interface TrackedHand {
  image: Point[];
  world?: Point[];
  aspect: number;
}
export interface HandFrame {
  left?: TrackedHand;
  right?: TrackedHand;
  time: number;
}

function valid(points?:Point[]): points is Point[] {
  return points?.length === 21 && points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
}

// Input pixels are unmirrored. MediaPipe's selfie labels describe the opposite
// anatomical hand in this feed; the CSS flip affects only the preview.
export function readHandFrame(result:HandLandmarkerResult, aspect:number, time:number, previous:HandFrame|null):HandFrame {
  const frame:HandFrame = {time};
  const candidates = result.landmarks.flatMap((image, index) => {
    if (!valid(image)) return [];
    const world = result.worldLandmarks?.[index];
    const hand:TrackedHand = {image, world:valid(world) ? world : undefined, aspect};
    const label = result.handednesses?.[index]?.[0];
    const wrist = image[0];
    function cost(side:'left'|'right') {
      const last = previous && time-previous.time < 350 ? previous[side]?.image[0] : undefined;
      const oldDistance = last ? Math.min(.75, Math.hypot(wrist.x-last.x, wrist.y-last.y)) : .35;
      const expected = side === 'left' ? 'Right' : 'Left';
      const mismatch = label && label.categoryName !== expected ? Math.max(0, 2*label.score-1) : 0;
      return oldDistance + mismatch + .08*Math.abs(wrist.x-(side==='left' ? .75 : .25));
    }
    return [{hand, left:cost('left'), right:cost('right')}];
  });
  const [a,b] = candidates;
  if (a) {
    const firstLeft = b ? a.left+b.right <= a.right+b.left : a.left <= a.right;
    frame[firstLeft ? 'left' : 'right'] = a.hand;
    if (b) frame[firstLeft ? 'right' : 'left'] = b.hand;
  }
  return frame;
}
