// Pose data. World units, y points up, ground is y = 0, the penguin is about 180 tall.
// Key: [t, hipX, hipY, lean, nearFootX, nearFootY, farFootX, farFootY, nearHandX, nearHandY, farHandX, farHandY]
// lean is the body angle in degrees: 0 upright, 90 prone facing right, -90 on its back.
// In the front view "near" is screen left and "far" is screen right.
// cycle = beats per loop, reps = reps per loop. kind 'time' counts seconds.
export interface Move {
  id: string; zh: string; en: string; kind: 'reps' | 'time'; n: number; cycle: number; reps: number;
  keys: number[][]; front?: boolean; wall?: number; foot?: number; calm?: boolean;
}

const STAND = [0,72,0, 8,6,-6,6, 18,80,-4,78];
export const MOVES: Move[] = [
 {id:'burpee',zh:'波比跳',en:'Burpees',kind:'reps',n:15,cycle:8,reps:1,keys:[
  [0,...STAND],[.10,-22,40,52, 6,6,-6,6, 38,6,30,6],[.25,-19,46,80, -89,15,-82,15, 38,6,30,6],
  [.39,-17,34,87, -89,15,-82,15, 38,6,30,6],[.53,-19,46,80, -89,15,-82,15, 38,6,30,6],
  [.67,-22,40,52, 6,6,-6,6, 38,6,30,6],[.82,2,116,0, 6,46,-8,42, -6,228,30,218],[.93,-10,58,16, 8,6,-6,6, 26,72,6,70],[1,...STAND]]},
 {id:'squat',zh:'深蹲',en:'Squats',kind:'reps',n:50,cycle:4,reps:1,keys:[
  [0,0,72,2, 10,6,-6,6, 42,102,36,98],[.45,-32,41,36, 10,6,-6,6, 58,74,52,72],[.55,-32,41,36, 10,6,-6,6, 58,74,52,72],[1,0,72,2, 10,6,-6,6, 42,102,36,98]]},
 {id:'plank',zh:'平板支撑',en:'Plank',kind:'time',n:45,cycle:8,reps:0,keys:[
  [0,-22,43,84, -92,15,-84,15, 52,8,45,8],[.5,-22,46,84, -92,15,-84,15, 52,8,45,8],[1,-22,43,84, -92,15,-84,15, 52,8,45,8]]},
 {id:'jack',zh:'跳跃击掌',en:'Jumping jacks',kind:'reps',n:100,cycle:2,reps:1,front:true,keys:[
  [0,0,70,0, -13,6,13,6, -48,60,48,60],[.25,0,86,0, -30,18,30,18, -78,116,78,116],[.5,0,64,0, -42,6,42,6, -7,194,7,194],
  [.75,0,86,0, -30,18,30,18, -78,116,78,116],[1,0,70,0, -13,6,13,6, -48,60,48,60]]},
 {id:'situp',zh:'仰卧起坐',en:'Sit-ups',kind:'reps',n:50,cycle:6,reps:1,keys:[
  [0,0,34,-86, 42,6,33,6, 6,64,0,60],[.42,0,34,20, 42,6,33,6, 56,62,50,58],[.56,0,34,20, 42,6,33,6, 56,62,50,58],[.94,0,34,-86, 42,6,33,6, 6,64,0,60],[1,0,34,-86, 42,6,33,6, 6,64,0,60]]},
 {id:'wallsit',zh:'靠墙静蹲',en:'Wall sit',kind:'time',n:60,cycle:8,reps:0,wall:-48,keys:[
  [0,-14,43,0, 27,6,17,6, 24,58,16,56],[.5,-14,41,0, 27,6,17,6, 24,57,16,55],[1,-14,43,0, 27,6,17,6, 24,58,16,56]]},
 {id:'kneepush',zh:'跪姿俯卧撑',en:'Knee push-ups',kind:'reps',n:40,cycle:4,reps:1,foot:150,keys:[
  [0,-28,43,64, -78,36,-70,33, 36,6,29,6],[.5,-24,35,87, -78,36,-70,33, 36,6,29,6],[1,-28,43,64, -78,36,-70,33, 36,6,29,6]]},
 {id:'lunge',zh:'跳跃箭步蹲',en:'Jumping lunges',kind:'reps',n:35,cycle:4,reps:2,keys:[
  [0,2,48,4, 42,6,-46,14, -18,80,38,98],[.12,2,46,6, 42,6,-46,14, -18,80,38,98],[.28,0,96,0, 10,34,-12,34, 26,112,18,110],[.44,2,48,4, -46,14,42,6, 38,98,-18,80],
  [.62,2,46,6, -46,14,42,6, 38,98,-18,80],[.78,0,96,0, -12,34,10,34, 18,110,26,112],[.94,2,48,4, 42,6,-46,14, -18,80,38,98],[1,2,48,4, 42,6,-46,14, -18,80,38,98]]},
 {id:'highknee',zh:'高抬腿',en:'High knees',kind:'time',n:30,cycle:2,reps:0,keys:[
  [0,0,76,-3, 34,50,0,6, -20,90,40,114],[.25,0,84,0, 14,24,4,20, 14,100,14,100],[.5,0,76,-3, 0,6,34,50, 40,114,-20,90],[.75,0,84,0, 4,20,14,24, 14,100,14,100],[1,0,76,-3, 34,50,0,6, -20,90,40,114]]}
];

// Poses outside the workout. They are never counted.
export const IDLE: Move = { id: 'idle', zh: '', en: '', kind: 'time', n: 0, cycle: 4, reps: 0, front: true, calm: true, keys: [
  [0, 0,70,0, -13,6,13,6, -46,62,46,62], [.5, 0,66,0, -13,6,13,6, -50,64,50,64], [1, 0,70,0, -13,6,13,6, -46,62,46,62]] };
export const WAVE: Move = { id: 'wave', zh: '', en: '', kind: 'time', n: 0, cycle: 2, reps: 0, front: true, calm: true, keys: [
  [0, 0,70,0, -13,6,13,6, -66,136,46,62], [.5, 0,69,0, -13,6,13,6, -84,118,46,62], [1, 0,70,0, -13,6,13,6, -66,136,46,62]] };
export const CHEER: Move = { id: 'cheer', zh: '', en: '', kind: 'time', n: 0, cycle: 2, reps: 0, front: true, keys: [
  [0, 0,60,0, -20,6,20,6, -60,86,60,86], [.4, 0,104,0, -24,38,24,38, -58,186,58,186], [.8, 0,62,0, -20,6,20,6, -64,120,64,120], [1, 0,60,0, -20,6,20,6, -60,86,60,86]] };
export const SLEEP: Move = { id: 'sleep', zh: '', en: '', kind: 'time', n: 0, cycle: 8, reps: 0, calm: true, keys: [
  [0, 0,34,-86, 62,8,54,8, 6,64,0,60], [.5, 0,36,-86, 62,8,54,8, 8,68,2,64], [1, 0,34,-86, 62,8,54,8, 6,64,0,60]] };
