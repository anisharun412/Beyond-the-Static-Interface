import type {Side} from "./contour-contact.ts";
import {RelationError,type Solid} from "./scene-relations.ts";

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
