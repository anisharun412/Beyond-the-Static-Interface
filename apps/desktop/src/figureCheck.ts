import {partTree,validFigurePath} from "@ls/catalog";

// Check the topmost painted part at sample points. A label alone should not
// disguise a completely occluded or empty path in the actual illustration.
export function checkFigure(parts:unknown){
  if(!Array.isArray(parts) || parts.length<2 || parts.length>12)
    throw Error("Provide 2 to 12 named drawing parts.");
  const ordered:typeof parts=[];
  const tree=partTree(parts);
  function visit(nodes:typeof tree){
    for(const {part,children} of nodes){ordered.push(part);visit(children);}
  }
  visit(tree);
  const paths=ordered.map((part,i)=>{
    if(typeof part?.path!=="string" || part.path.length>768 || !validFigurePath(part.path))
      throw Error("Part "+(i+1)+" needs a path with absolute M L H V Q C Z commands and coordinates from 0 to 100.");
    return new Path2D(part.path);
  });
  const ctx=document.createElement("canvas").getContext("2d");
  if(!ctx)throw Error("Drawing preview unavailable.");
  ctx.lineWidth=.8;
  ctx.lineCap="round";
  ctx.lineJoin="round";
  const count=paths.map(()=>0);
  for(let y=.5;y<100;y++){
    for(let x=.5;x<100;x++){
      for(let i=paths.length-1;i>=0;i--){
        if(ctx.isPointInPath(paths[i],x,y) || ctx.isPointInStroke(paths[i],x,y)){
          count[i]++;
          break;
        }
      }
    }
    if(count.every(n=>n>=4))return;
  }
  throw Error("Part "+(parts.indexOf(ordered[count.findIndex(n=>n<4)])+1)+" is empty, too small or hidden. Enlarge it or paint it after the enclosing shapes.");
}
