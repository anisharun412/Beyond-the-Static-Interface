import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StreamableHTTPClientTransport} from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// Bind a discovery or invocation to one user-entered endpoint and one approval.
// No project credentials, CLI environment, OAuth handshakes or redirects.
export async function remoteTool(endpoint,input,approve,signal,request=fetch){
  const url=new URL(endpoint);
  if(url.protocol!=="https:" || url.username || url.password || url.search || url.hash ||
    url.href.length>1024)throw Error("Invalid MCP URL");
  const name=input.name;
  const args=JSON.parse(input.arguments??"{}");
  if((name!==undefined && !/^[\w.-]{1,100}$/.test(name)) || !args || typeof args!=="object" || Array.isArray(args))
    throw Error("Invalid tool request");
  const description=url.href+"\n"+(name?"Invoke "+name+"\n"+JSON.stringify(args,null,2):"List tools");
  if(description.length>12000 || !await approve({name:"mcp",detail:description}))throw Error("Not approved");
  signal.throwIfAborted();
  const stop=AbortSignal.any([signal,AbortSignal.timeout(20000)]);
  let count=0,received=0;
  const transport=new StreamableHTTPClientTransport(url,{
    requestInit:{redirect:"error"},reconnectionOptions:{maxRetries:0,initialReconnectionDelay:100,maxReconnectionDelay:100,reconnectionDelayGrowFactor:1},
    fetch:async(target,init)=>{
      if(++count>6 || new URL(target).href!==url.href || init?.method!=="POST")throw Error("Unexpected MCP request");
      const headers=new Headers(init.headers);
      headers.delete("authorization");headers.delete("cookie");
      const response=await request(url,{...init,headers,redirect:"error",credentials:"omit",signal:AbortSignal.any([stop,...(init.signal?[init.signal]:[])])});
      if(!response.ok){await response.body?.cancel();throw Error("MCP connection failed");}
      if(!response.body)return response;
      return new Response(response.body.pipeThrough(new TransformStream({transform(chunk,ctrl){
        if((received+=chunk.byteLength)>262144)throw Error("MCP response limit");
        ctrl.enqueue(chunk);
      }})),{headers:response.headers,status:response.status});
    }
  });
  const client=new Client({name:"dyui-work",version:"1.0.0"},{capabilities:{}});
  try{
    await client.connect(transport,{signal:stop});
    if(!name){
      const page=await client.listTools(undefined,{signal:stop});
      return {text:JSON.stringify(page.tools.slice(0,40).map(({name,description,inputSchema})=>({name,description,inputSchema}))).slice(0,12000)};
    }
    const result=await client.callTool({name,arguments:args},undefined,{signal:stop});
    return {text:JSON.stringify(result.structuredContent??result.content.filter(c=>c.type==="text").map(c=>c.text)).slice(0,12000),error:!!result.isError};
  }finally{await client.close();}
}
