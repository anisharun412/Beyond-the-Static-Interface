import {reviewFigure} from "./figureCritic";

export function checkFigure(parts:unknown){
  reviewFigure(parts,0);
}

export async function reviewDrawings(figures:unknown[],limit:number,cancelled:()=>boolean){
  const orders:number[][]=[];
  let repairs=0;
  for(const [i,parts] of figures.entries()){
    // Give the WebView a turn between drawings for cancellation and input.
    await new Promise(resolve=>setTimeout(resolve,0));
    if(cancelled())throw Error("Cancelled");
    try{
      const result=reviewFigure(parts,limit);
      orders.push(result.order);
      repairs=Math.max(repairs,result.repairs);
    } catch(e){
      const issue=e instanceof Error?e.message:"Unable to check the illustration.";
      throw Error("Drawing "+(i+1)+". "+issue);
    }
  }
  return {orders,repairs};
}
