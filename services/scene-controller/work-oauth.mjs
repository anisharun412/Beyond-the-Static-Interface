import {auth} from "@modelcontextprotocol/sdk/client/auth.js";
import {createServer} from "node:http";
import {randomBytes} from "node:crypto";
import {execFile} from "node:child_process";
import {join} from "node:path";

function browser(url){
  // Do not pass authorization URLs through a shell or the model.
  const child=execFile(join(process.env.SystemRoot,"explorer.exe"),[url.href],{windowsHide:true});
  return new Promise((resolve,reject)=>child.once("spawn",resolve).once("error",reject));
}
function https(target){
  const url=new URL(target);
  if(url.protocol!=="https:" || url.username || url.password || url.hash)throw Error("Invalid authorization endpoint");
  return url;
}

// Private callback per sign-in. Tokens and registration data live only in the
// trusted Work process, scoped to this server and discarded at turn end.
export function oauthConnection(endpoint,clientId,approve,signal,{request=fetch,open=browser}={}){
  const resource=https(endpoint);
  const approved=new Set([resource.origin]);
  let saved;
  return async()=>{
    if(saved && Date.now()<saved.until)return saved.token;
    const stop=AbortSignal.any([signal,AbortSignal.timeout(150000)]);
    const state=randomBytes(32).toString("hex");
    const callback=Promise.withResolvers();
    let redirect,info=clientId?{client_id:clientId}:undefined,verifier,tokens,discovery,issuer,requireIssuer;
    const listener=createServer((req,res)=>{
      const reject=()=>res.writeHead(400).end("Invalid authorization callback.");
      if(!redirect || req.method!=="GET" || req.headers.host!==redirect.host || !req.url?.startsWith("/callback?"))return reject();
      const params=new URL(req.url,redirect).searchParams;
      if(params.get("state")!==state || params.getAll("state").length!==1)return reject();
      // RFC 9207 binds this browser response to the discovered authorization
      // server, including errors. Never redeem a code after a mismatch.
      const issuers=params.getAll("iss");
      if(!issuer || issuers.length>1 || (issuers.length?issuers[0]!==issuer:requireIssuer)){
        callback.resolve(null);
        return reject();
      }
      const code=params.get("code");
      res.writeHead(200,{"Content-Type":"text/plain","Cache-Control":"no-store","Referrer-Policy":"no-referrer"});
      if(!code || params.has("error") || params.getAll("code").length!==1){
        res.end("Sign-in declined. Return to DyUI.");callback.resolve(null);
      }else{
        res.end("Return to DyUI to finish connecting.");callback.resolve(code);
      }
    });
    const cancel=()=>callback.resolve(null);
    stop.addEventListener("abort",cancel,{once:true});
    async function trusted(target){
      const url=https(target);
      if(!approved.has(url.origin)){
        if(!await approve({name:"oauth",detail:"Allow OAuth discovery and registration with "+url.origin+" for "+resource.origin+"?"}))throw Error("Issuer denied");
        approved.add(url.origin);
      }
      stop.throwIfAborted();
      return url;
    }
    const provider={
      get redirectUrl(){return redirect;},
      get clientMetadata(){return {client_name:"DyUI Work",redirect_uris:[redirect.href],grant_types:["authorization_code"],response_types:["code"],token_endpoint_auth_method:"none"};},
      state:()=>state,clientInformation:()=>info,saveClientInformation:value=>{info=value;},
      tokens:()=>tokens,saveTokens:value=>{tokens=value;},
      saveCodeVerifier:value=>{verifier=value;},codeVerifier:()=>verifier,
      saveDiscoveryState:value=>{
        const metadata=value.authorizationServerMetadata;
        if(!metadata?.issuer || https(metadata.issuer).href!==https(value.authorizationServerUrl).href ||
          new URL(metadata.issuer).search || !metadata.code_challenge_methods_supported?.includes("S256"))
          throw Error("Unverified authorization server");
        if(issuer && metadata.issuer!==issuer)throw Error("Authorization server changed");
        issuer=metadata.issuer;
        requireIssuer=metadata.authorization_response_iss_parameter_supported===true;
        discovery=value;
      },discoveryState:()=>discovery,
      async redirectToAuthorization(target){
        const url=await trusted(target);
        const params=url.searchParams;
        if(params.get("redirect_uri")!==redirect.href || params.get("state")!==state ||
          params.get("code_challenge_method")!=="S256" || !params.get("code_challenge"))throw Error("Invalid PKCE request");
        if(!await approve({name:"oauth",detail:"Open "+url.origin+" in your browser to authorize "+resource.origin+"?\nScopes: "+(params.get("scope")??"Server default")}))throw Error("Declined");
        stop.throwIfAborted();
        await open(url);
      }
    };
    try{
      stop.throwIfAborted();
      await new Promise((resolve,reject)=>listener.once("error",reject).listen(0,"127.0.0.1",resolve));
      redirect=new URL("http://127.0.0.1:"+listener.address().port+"/callback");
      const options={serverUrl:resource,fetchFn:async(target,init)=>{
        const url=await trusted(target);
        const res=await request(url,{...init,redirect:"error",credentials:"omit",signal:stop});
        if(!res.body)return res;
        let size=0;
        return new Response(res.body.pipeThrough(new TransformStream({transform(bytes,c){
          if((size+=bytes.byteLength)>262144)throw Error("Metadata too large");
          c.enqueue(bytes);
        }})),{status:res.status,headers:res.headers});
      }};
      if(await auth(provider,options)!=="REDIRECT")throw Error("Expected authorization");
      const code=await callback.promise;
      if(!code || await auth(provider,{...options,authorizationCode:code})!=="AUTHORIZED" ||
        !tokens?.access_token || tokens.token_type?.toLowerCase()!=="bearer")throw Error("Sign-in failed");
      saved={token:tokens.access_token,until:Date.now()+Math.max(0,(tokens.expires_in??300)-15)*1000};
      return saved.token;
    }finally{
      stop.removeEventListener("abort",cancel);
      listener.close();listener.closeAllConnections();
    }
  };
}
