// Frozen pilot stimuli. Each is an invented routing rule, never live evidence.
export const tasks=[
  ["Patch delivery","Patch","Test","Sign","Check","Release","Queue"],
  ["Glassworks","Blank","Kiln","Etch","Polish","Case","Crate"],
  ["Seed library","Sample","Sort","Dry","Chill","Shelf","Vault"],
  ["Beacon relay","Pulse","Relay","North","South","Mast","Buoy"],
  ["Map workshop","Survey","Plot","Print","Tile","Atlas","Globe"],
  ["Sound archive","Reel","Scan","Clean","Index","Disk","Tape"]
];
export const conditions=["replace","instant","motion"] as const;
export type Mode=typeof conditions[number];
const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
export const protocol="dyui-interruption-1";
export const duration=2800;
export const stop=.55;
export function schedule(slot:number){
  if(!Number.isInteger(slot) || slot<0 || slot>=36)throw Error("Use an allocation from 0 to 35.");
  const order=orders[slot%6];
  return tasks.map((_,i)=>({task:(Math.floor(slot/6)+i)%6,mode:conditions[order[i%3]]}));
}

export function stimulus(task:number){
  const [title,...names]=tasks[task];
  const actors=names.map((label,i)=>({label,id:"p"+i}));
  const flipped=[false,true,true,false,false,false][task];
  const finish=(branch:number)=>branch===(flipped?3:2)?4:5;
  const branch=[3,2,3,2,2,3][task];
  const path=(k:number)=>{
    const stops=[0,1,k,finish(k)];
    return stops.slice(1).map((to,i)=>({from:actors[stops[i]].id,to:actors[to].id}));
  };
  const pair={title,actors,reference:path(5-branch),alternative:path(branch)};
  // Fixed per task, independent of arm. Neither side of the response row
  // nor a single grid cell should be a shortcut to the correct answer.
  const slots=[[0,2,5,4,1,3],[1,0,3,2,4,5],[2,3,1,4,5,0],[5,0,3,1,4,2],[4,2,0,3,5,1],[5,1,2,0,3,4]][task];
  const grid=(replace:boolean)=>slots.map((_,i)=>actors[slots[(i+(replace?1:0))%6]]);
  const rule=[2,3].map(i=>names[i]+" → "+names[finish(i)]).join("     /     ");
  return {pair,rule,grid,options:[actors[4],actors[5]],recall:[actors[2],actors[3]]};
}

export type Answer={id:string;ms:number};
export type Trial={task:number;mode:Mode;prediction:Answer;tracking:Answer;recall:Answer;
  interruptionMs:number;firstMotionMs:number|null;exposureMs:number;hidden:boolean;ease:number;delayMs:number};
export type RecordSet={protocol:string;slot:number;reduced:boolean;trials:Trial[]};

export function score(trial:Trial){
  const {alternative}=stimulus(trial.task).pair;
  return {prediction:trial.prediction.id===alternative[2].to,
    tracking:trial.tracking.id===alternative[0].to,recall:trial.recall.id===alternative[1].to};
}

// One matched decision interval for all arms. Only the animated condition
// interpolates the handoff. Both instantaneous conditions show the same end.
export function decision(mode:Mode,reduced:boolean,progress:number){
  return mode==="motion" && !reduced?progress:1;
}
