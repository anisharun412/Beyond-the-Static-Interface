import type {Side} from "./contour-contact.ts";
import {RelationError,type Solid} from "./scene-relations.ts";
import type {Studio} from "@ls/catalog";
import {pen,round} from "./art.ts";
import {legibleInk} from "./visual-critic.ts";

// Qualitative straight faces only. Numeric geometry must not acquire
// an invented angle. Sign is elevation change with increasing world x.
export function grade(prompt:string){
  if(!/\bstraight\b/i.test(prompt) || !/\b(?:upper|top)\b/i.test(prompt) ||
    /\d|°|\b(?:curved|level|horizontal surface|not|instead|degrees?)\b/i.test(prompt))return;
  const m=/\b(ris(?:es?|ing)|climbs?|falls?|descends?) (?:to(?:wards?)? )?(?:the )?(left|right)\b/i.exec(prompt);
  if(!m)return;
  return (/^(ris|climb)/i.test(m[1])?1:-1)*(m[2].toLowerCase()==="right"?1:-1);
}

// Use the authored envelope as the available rise and the first
// material layer as the supporting face. Keep the other layers inside
// the solid web. All points stay local, so the plate is still editable.
export function straightFace(stock:Solid,tool:Solid,side:Side,direction:number,prompt:string){
  const [x,,w,h]=stock.box;
  if(side!=="top" || stock.turn || tool.turn || stock.boxes.some(b=>b.some((v,i)=>v!==stock.box[i])) ||
    stock.parts.some(p=>"morph" in p && p.morph) || w<tool.box[2]*2 || h<8)
    throw new RelationError("Give the follower a fixed broad support below it with side top and visible rise.");
  const face=stock.parts[0];
  const points=face.start;
  // Retain an already valid single straight working edge and its rise.
  const edge=points[0]?.values,other=points[1]?.values;
  const good=points[1]?.verb==="L" && edge[0]===0 && other[0]===100 && (edge[1]-other[1])*direction>=10;
  const left=good?edge[1]:direction>0?66:0,right=good?other[1]:direction>0?0:66;
  face.stroke=0;
  face.start=[{verb:"M",values:[0,left]},{verb:"L",values:[100,right]},
    {verb:"L",values:[100,100]},{verb:"L",values:[0,100]},{verb:"Z",values:[]}];
  for(const layer of stock.parts.slice(1))for(const c of layer.start){
    for(let k=0;k<c.values.length;k+=2){
      const v=left+(right-left)*c.values[k]/100;
      c.values[k+1]=v+(100-v)*(.08+.92*c.values[k+1]/100);
    }
  }
  const travel=/\bleft to right\b/i.test(prompt)?1:/\bright to left\b/i.test(prompt)?-1:0;
  if(!travel)return;
  const margin=tool.box[2]*.6,low=x+margin,high=x+w-margin;
  const centers=tool.boxes.map(b=>b[0]+b[2]/2);
  if(centers.every((c,k)=>c>=low && c<=high && (!k || travel*(c-centers[k-1])>=0)) &&
      travel*(centers.at(-1)!-centers[0])>=w*.45)return;
  for(const [k,b] of tool.boxes.entries()){
    const u=k/(tool.boxes.length-1);
    b[0]=low+(high-low)*(travel>0?u:1-u)-b[2]/2;
  }
}

// Review literal destinations against solved travel, including an early
// arrival in a middle cue. A movement towards an edge need not reach it.
export function groundGrade(steps:string[],tool:Solid,stock:Solid){
  const [x,,w]=stock.box;
  for(const [i,line] of steps.entries()){
    if(/\?|\b(?:if|would|could|might|until|before|towards?|approach\w*|not|never)\b/i.test(line))continue;
    const [u,v,b,h]=tool.boxes[i];
    const prev=tool.boxes[Math.max(0,i-1)];
    const dy=v+h/2-prev[1]-prev[3]/2;
    const nearLeft=u-x<=Math.max(1,b*.18),nearRight=x+w-u-b<=Math.max(1,b*.18);
    const side=/\b(left|right)(?:[- ]hand)? (?:end|edge|extreme|limit|stop)\b/i.exec(line)?.[1].toLowerCase();
    const falseEdge=side==="left"?!nearLeft:side==="right"?!nearRight:false;
    const falseSpan=/\b(?:full|entire|complete) (?:rise|run|length|span|travel|height)\b/i.test(line) &&
      Math.abs(u-tool.boxes[0][0])+b<w-.01;
    const verb=/\b(?:probe|tip|follower|stylus|roller|it) (?:now )?(?:has )?(ris\w*|rose|climb\w*|fall\w*|fell|drop\w*|descend\w*)\b/i.exec(line)?.[1];
    const reversed=i>0 && verb && (/^(?:ris|rose|climb)/i.test(verb)?dy>.1:dy<-.1);
    if(!falseEdge && !falseSpan && !reversed)continue;
    const position=nearLeft?"near the left edge":nearRight?"near the right edge":"between the edges";
    const motion=Math.abs(dy)<.1?"stays at the same height":dy<0?"rises":"descends";
    steps[i]=i?"The contact point is "+position+". The follower "+motion+" because it tracks the surface with no gap.":
      "The follower starts "+position+", touching the surface. Its starting height is the reference for the motion.";
  }
}

// A changing dimension line compares the same body with its initial
// elevation. Keep every vertex at every cue, even for zero displacement.
export function elevationGuide(view:Studio,tool:Solid,actors:Solid[]){
  const boxes=actors.flatMap(a=>a.boxes);
  const left=Math.min(...boxes.map(b=>b[0])),right=Math.max(...boxes.map(b=>b[0]+b[2]));
  const x=right<=457?right+14:left>=23?left-14:undefined;
  if(x===undefined)return;
  const ink=legibleInk("#0b889e",view.background);
  const heights=tool.boxes.map(b=>round(b[1]+b[3]/2));
  const y0=heights[0],min=Math.min(...heights),max=Math.max(...heights);
  if(max-min<6)return;
  for(const [i,y] of heights.entries()){
    const u=round(x);
    const bar=(v:number)=>"M"+round(u-5)+" "+v+" L"+round(u+5)+" "+v;
    pen(view.frames[i]).path("art-elevation",bar(y0)+" M"+u+" "+y0+" L"+u+" "+y+" "+bar(y),ink,1.6);
  }
  return [x-8,min-3,16,max-min+6] as [number,number,number,number];
}
