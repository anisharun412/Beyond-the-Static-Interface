// SVG 2 Appendix B, endpoint to centre conversion.
// https://www.w3.org/TR/SVG2/implnote.html#ArcImplementationNotes
// Lower to at most four cubic segments before any shape or contact checks.
export function arcCommands(x:number,y:number,args:number[],relative:boolean,fitIcon=false){
  const invalid=()=>new Error("Invalid local contour");
  if(args.length!==7 || !args.every(Number.isFinite))throw invalid();
  let [rx,ry,rotation,large,sweep,u,v]=args;
  if(![0,1].includes(large) || ![0,1].includes(sweep) ||
    rx<0 || ry<0 || rx>100 || ry>100 || Math.abs(rotation)>360)throw invalid();
  if(relative){u+=x;v+=y;}
  const margin=fitIcon?100:0;
  if(u< -margin || v< -margin || u>100+margin || v>100+margin)throw invalid();
  if(x===u && y===v)return [];
  if(!rx || !ry)return [{verb:"L",values:[u,v]}];
  const angle=rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const dx=(x-u)/2,dy=(y-v)/2;
  let a=(c*dx+s*dy)/rx,b=(c*dy-s*dx)/ry;
  const scale=Math.max(1,Math.hypot(a,b));
  rx*=scale;ry*=scale;a/=scale;b/=scale;
  const factor=(large===sweep?-1:1)*Math.sqrt(Math.max(0,1/(a*a+b*b)-1));
  const cx=b*factor,cy=-a*factor;
  const start=Math.atan2(b-cy,a-cx);
  let span=Math.atan2(-b-cy,-a-cx)-start;
  if(sweep && span<0)span+=2*Math.PI;
  if(!sweep && span>0)span-=2*Math.PI;
  const n=Math.ceil(Math.abs(span)/(Math.PI/2));
  if(!(n>=1 && n<=4))throw invalid();
  const delta=span/n,k=4/3*Math.tan(delta/4);
  function point(t:number,d:number){
    const h=rx*(cx+Math.cos(t)-d*Math.sin(t)),j=ry*(cy+Math.sin(t)+d*Math.cos(t));
    return [(x+u)/2+c*h-s*j,(y+v)/2+s*h+c*j].map(z=>{
      if(!Number.isFinite(z) || z< -margin-1e-6 || z>100.000001+margin)throw invalid();
      return Math.min(100+margin,Math.max(-margin,z));
    });
  }
  return Array.from({length:n},(_,i)=>{
    const t=start+delta*i,end=t+delta;
    return {verb:"C",values:[...point(t,k),...point(end,-k),...(i===n-1?[u,v]:point(end,0))]};
  });
}
