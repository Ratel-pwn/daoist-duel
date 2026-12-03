import { Gesture } from '../types';

type Point = { x: number; y: number };
type Hand = Point[];

const distance = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
const extended = (hand: Hand, tip: number, joint: number) => hand[tip].y < hand[joint].y;

function pairedFist(hand: Hand) {
  return !extended(hand, 8, 6) && !extended(hand, 12, 10);
}

function pairedSword(hand: Hand) {
  return extended(hand, 8, 6) && extended(hand, 12, 10) && !extended(hand, 16, 14);
}

export function recognizeGesture(hands: Hand[]): Gesture {
  const [first, second] = hands;
  if (!first || first.length < 21) return Gesture.NONE;

  if (hands.length === 2 && second.length >= 21) {
    const span = distance(first[0], first[9]);
    if (distance(first[0], second[0]) < span * 1.5 && distance(first[12], second[12]) < span * 1.5) {
      return Gesture.HANDS_PRAYER;
    }
    if (distance(first[4], second[4]) < span * 0.8 && distance(first[8], second[8]) < span * 0.8) {
      return Gesture.TRIANGLE;
    }
    if ((pairedFist(first) && pairedSword(second)) || (pairedSword(first) && pairedFist(second))) {
      return Gesture.FIST_SWORD;
    }
  }

  const index = extended(first, 8, 6);
  const middle = extended(first, 12, 10);
  const ring = extended(first, 16, 14);
  const pinky = extended(first, 20, 18);
  if (index && middle && !ring && !pinky) return Gesture.SWORD;
  if (!index && !middle && !ring && !pinky) return Gesture.FIST;
  if (index && middle && ring && pinky) return Gesture.PALM;
  return Gesture.NONE;
}
