// Runs with an empty provider environment, no project folder or session.
// Only a public search phrase is transmitted. Returned URLs are constructed
// from revision numbers and never followed by the worker.
function validate(query){
  if(typeof query!=="string" || query.trim().length<3 || query.length>96 ||
     !/^[\p{L}\p{M}\d ,()+'-]+$/u.test(query) || /\b(?:sk-|ghp-|bearer |password |api key)/i.test(query))
    throw Error("phrase");
}
export async function lookupReference(query,request=fetch){
  validate(query);
  const url=new URL("https://en.wikipedia.org/w/api.php");
  url.search=new URLSearchParams({action:"query",format:"json",formatversion:"2",
    generator:"search",gsrsearch:query.trim(),gsrnamespace:"0",gsrlimit:"3",
    prop:"info|extracts",exintro:"1",explaintext:"1",exchars:"720",exlimit:"3"}).toString();
  const data=await fetchData(url,request);
  return (data.query?.pages??[]).slice(0,3).sort((a,b)=>a.index-b.index).flatMap(p=>{
    const title=clean(p.title,110),extract=clean(p.extract,720);
    if(!title || !extract || p.ns!==0 || !Number.isSafeInteger(p.lastrevid) || p.lastrevid<1)return [];
    return [{title,extract,url:"https://en.wikipedia.org/w/index.php?oldid="+p.lastrevid}];
  });
}

const clean=(s,length)=>typeof s==="string"?s.replace(/<[^>]{1,100}>/g," ").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\s]+/g," ").trim().slice(0,length):"";
async function fetchData(url,request){
  const response=await request(url,{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(8000),
    headers:{"User-Agent":"DyUI/0.27 (https://github.com/anisharun412/Beyond-the-Static-Interface)"}});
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
  return data;
}

async function papers(query,request){
  const url=new URL("https://www.ebi.ac.uk/europepmc/webservices/rest/search");
  url.search=new URLSearchParams({query:'TITLE:"'+query.trim()+'" AND OPEN_ACCESS:y AND SRC:MED',
    format:"json",resultType:"core",pageSize:"2"}).toString();
  const data=await fetchData(url,request);
  return (data.resultList?.result??[]).slice(0,2).flatMap(p=>{
    if(p.source!=="MED" || p.isOpenAccess!=="Y" || !/^[1-9]\d{0,9}$/.test(p.pmid) ||
      /retract|withdrawn|correction|erratum/i.test(p.title+" "+p.pubTypeList?.pubType))return [];
    const title=clean(p.title,110),extract=clean(p.abstractText,720);
    if(!title || !extract)return [];
    return [{title,extract,url:"https://europepmc.org/article/MED/"+p.pmid}];
  });
}

export async function researchSources(query,request=fetch){
  validate(query);
  const sources=await Promise.allSettled([lookupReference(query,request),papers(query,request)]);
  if(sources.every(s=>s.status==="rejected"))throw Error("lookup");
  const list=sources.flatMap(s=>s.status==="fulfilled"?s.value:[]);
  // Leave room for the native envelope even with multibyte text.
  while(Buffer.byteLength(JSON.stringify(list))>15500)list.pop();
  return list;
}
