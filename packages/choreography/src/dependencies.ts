type Edge={from:string;to:string;group?:number};

// Longest incoming path determines the earliest causal frontier. A physical
// loop is legal. Without an explicit schedule, traverse it in author order.
export function frontiers(ids:string[],edges:readonly Edge[]) {
  const remaining=new Set(ids);
  const levels:string[][]=[];
  while(remaining.size){
    const next=[...remaining].filter(id=>!edges.some(e=>e.to===id && remaining.has(e.from)));
    if(!next.length)return undefined;
    levels.push(next);
    for(const id of next)remaining.delete(id);
  }
  return levels;
}

export function scheduleRoutes(routes:readonly Edge[],structure?:string) {
  const sequential=routes.map((_,i)=>i);
  if(!structure || !routes.length)return sequential;
  if(routes.every(r=>r.group!==undefined)){
    const order=[...new Set(routes.map(r=>r.group!))].sort((a,b)=>a-b);
    return routes.map(r=>order.indexOf(r.group!));
  }
  if(structure==="cycle")return sequential;
  const levels=frontiers(routes.flatMap(r=>[r.from,r.to]),routes);
  if(!levels)return sequential;
  return routes.map(r=>levels.findIndex(level=>level.includes(r.from)));
}
