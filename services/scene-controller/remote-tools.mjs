import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StreamableHTTPClientTransport} from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// Bind a discovery or invocation to one user-entered endpoint and one approval.
// Only the approved server receives the scoped token. No redirects.
export async function remoteTool(endpoint,input,approve,signal,request=fetch,oauth){
  const url=new URL(endpoint);
  if(url.protocol!=="https:" || url.username || url.password || url.search || url.hash ||
    url.href.length>1024)throw Error("Invalid MCP URL");
  const name=input.name;
  const operation=input.operation??"tools";
  if(!["tools","resources","read"].includes(operation) ||
    (operation!=="tools" && (name!==undefined || input.arguments!==undefined)) ||
    (operation==="read" ? typeof input.uri!=="string" || !/^[a-z][a-z0-9+.-]*:\S+$/i.test(input.uri) ||
       input.uri.length>1024 || /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(input.uri) : input.uri!==undefined))
    throw Error("Invalid MCP operation");
  const args=JSON.parse(input.arguments??"{}");
  if((name!==undefined && !/^[\w.-]{1,100}$/.test(name)) || !args || typeof args!=="object" || Array.isArray(args))
    throw Error("Invalid tool request");
  const description=url.href+"\n"+(operation==="resources"?"List resources":operation==="read"?"Read resource\n"+input.uri:
    name?"Invoke "+name+"\n"+JSON.stringify(args,null,2):"List tools");
  if(description.length>12000)throw Error("Tool description too long");
  const grant=await approve({name:"mcp",detail:description});
  // Only the approval channel can supply a single-operation credential.
  // Never accept auth material from a tool argument or provider settings.
  if(grant!==true && !grant?.bearer)throw Error("Declined");
  const token=oauth?await oauth():grant?.bearer;
  if((oauth || grant!==true) && (typeof token!=="string" || !/^[A-Za-z0-9._~+/-]{1,4096}={0,2}$/.test(token)))
    throw Error("Not approved");
  const project=value=>{
    const text=JSON.stringify(value);
    if(token && text.includes(token))throw Error("Reflected credential");
    return text.slice(0,12000);
  };
  signal.throwIfAborted();
  const stop=AbortSignal.any([signal,AbortSignal.timeout(20000)]);
  let count=0,received=0;
  const transport=new StreamableHTTPClientTransport(url,{
    requestInit:{redirect:"error"},reconnectionOptions:{maxRetries:0,initialReconnectionDelay:100,maxReconnectionDelay:100,reconnectionDelayGrowFactor:1},
    fetch:async(target,init)=>{
      if(++count>6 || new URL(target).href!==url.href || init?.method!=="POST")throw Error("Unexpected MCP request");
      const headers=new Headers(init.headers);
      headers.delete("authorization");headers.delete("cookie");
      if(token)headers.set("authorization","Bearer "+token);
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
    if(operation==="resources"){
      const page=await client.listResources(undefined,{signal:stop});
      return {text:project(page.resources.slice(0,40).map(({uri,name,mimeType})=>({uri,name,mimeType})))};
    }
    if(operation==="read"){
      // A resource URI is an identifier on this server. Never dereference it locally.
      const result=await client.readResource({uri:input.uri},{signal:stop});
      if(!result.contents.length || result.contents.some(c=>c.uri!==input.uri || typeof c.text!=="string"))
        throw Error("Expected matching text resource");
      return {text:project(result.contents.map(c=>c.text))};
    }
    if(!name){
      const page=await client.listTools(undefined,{signal:stop});
      const tools=page.tools.slice(0,40);
      return {text:project(tools.map(({name,description,inputSchema})=>({name,description,inputSchema}))),
        names:tools.map(t=>t.name.slice(0,100))};
    }
    const result=await client.callTool({name,arguments:args},undefined,{signal:stop});
    return {text:project(result.structuredContent??result.content.filter(c=>c.type==="text").map(c=>c.text)),error:!!result.isError};
  }finally{await client.close();}
}
