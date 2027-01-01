// Runs with an empty provider environment, no project folder or session.
// Only a public search phrase is transmitted. Returned URLs are constructed
// from revision numbers and never followed by the worker.
export async function lookupReference(query,request=fetch){
  if(typeof query!=="string" || query.trim().length<3 || query.length>96 ||
     !/^[\p{L}\p{M}\d ,()+'-]+$/u.test(query) || /\b(?:sk-|ghp-|bearer |password |api key)/i.test(query))
    throw Error("phrase");
  const url=new URL("https://en.wikipedia.org/w/api.php");
  url.search=new URLSearchParams({action:"query",format:"json",formatversion:"2",
    generator:"search",gsrsearch:query.trim(),gsrnamespace:"0",gsrlimit:"3",
    prop:"info|extracts",exintro:"1",explaintext:"1",exchars:"720",exlimit:"3"}).toString();
  const response=await request(url,{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(9000),
    headers:{"User-Agent":"DyUI/0.25 (https://github.com/anisharun412/Beyond-the-Static-Interface)"}});
  if(!response.ok || !response.body || !response.headers.get("content-type")?.includes("application/json"))
    throw Error("lookup");
  const chunks=[];
  let size=0;
  for await(const chunk of response.body){
    if((size+=chunk.length)>65536)throw Error("size");
    chunks.push(chunk);
  }
  const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if(data.error)throw Error("lookup");
  const clean=(s,length)=>typeof s==="string"?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\s]+/g," ").trim().slice(0,length):"";
  return (data.query?.pages??[]).slice(0,3).sort((a,b)=>a.index-b.index).flatMap(p=>{
    const title=clean(p.title,110),extract=clean(p.extract,720);
    if(!title || !extract || p.ns!==0 || !Number.isSafeInteger(p.lastrevid) || p.lastrevid<1)return [];
    return [{title,extract,url:"https://en.wikipedia.org/w/index.php?oldid="+p.lastrevid}];
  });
}
