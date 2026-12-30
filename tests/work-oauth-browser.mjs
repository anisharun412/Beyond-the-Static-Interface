// Run separately with Node 24, Edge and OpenSSL. Only the child process and
// disposable browser context trust this test certificate. No user profile.
import {strict as assert} from "node:assert";
import {execFileSync,spawn} from "node:child_process";
import {once} from "node:events";
import {createInterface} from "node:readline";
import {DatabaseSync} from "node:sqlite";
import {createHash,randomBytes,X509Certificate} from "node:crypto";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {createServer} from "node:https";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {chromium} from "playwright-core";
import {oauthConnection} from "../services/scene-controller/work-oauth.mjs";
import {remoteTool} from "../services/scene-controller/remote-tools.mjs";

if(process.argv[2]!=="--fixture"){
  const root=mkdtempSync(join(tmpdir(),"dyui-oauth-"));
  try{
    const openssl=process.env.OPENSSL??(process.platform==="win32"?join(process.env.ProgramFiles,"Git","usr","bin","openssl.exe"):"openssl");
    execFileSync(openssl,["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=127.0.0.1",
      "-addext","subjectAltName=IP:127.0.0.1","-keyout","key.pem","-out","cert.pem"],{cwd:root,windowsHide:true,stdio:"ignore"});
    execFileSync(process.execPath,[process.argv[1],"--fixture",root],{windowsHide:true,stdio:"inherit",timeout:90000,
      env:{...process.env,NODE_EXTRA_CA_CERTS:join(root,"cert.pem")}});
  }finally{rmSync(root,{recursive:true,force:true});}
}else{
  const cert=readFileSync(join(process.argv[3],"cert.pem"));
  const pin=createHash("sha256").update(new X509Certificate(cert).publicKey.export({type:"spki",format:"der"})).digest("base64");
  const browser=await chromium.launch({channel:process.env.DYUI_BROWSER||"msedge",headless:true,
    args:["--ignore-certificate-errors-spki-list="+pin]});
  const code=randomBytes(24).toString("hex"),token=randomBytes(24).toString("hex");
  let origin,resource,redirect,challenge,callback,problem;
  const seen=[];
  const server=createServer({key:readFileSync(join(process.argv[3],"key.pem")),cert},async(req,res)=>{
    const url=new URL(req.url,origin);
    const json=(data,status=200)=>{res.writeHead(status,{"content-type":"application/json"});res.end(JSON.stringify(data));};
    try{
      let body="";
      for await(const chunk of req)body+=chunk;
      if(url.pathname!=="/mcp")assert.equal(req.headers.authorization,undefined);
      if(url.pathname.startsWith("/.well-known/oauth-protected-resource"))
        return json({resource,authorization_servers:[origin]});
      if(url.pathname.startsWith("/.well-known/oauth-authorization-server"))
        return json({issuer:origin,authorization_endpoint:origin+"/authorize",registration_endpoint:origin+"/register",
          token_endpoint:origin+"/token",authorization_response_iss_parameter_supported:true,code_challenge_methods_supported:["S256"],
          response_types_supported:["code"],token_endpoint_auth_methods_supported:["none"]});
      if(url.pathname==="/register"){
        const client=JSON.parse(body);
        assert.equal(client.token_endpoint_auth_method,"none");
        redirect=client.redirect_uris[0];
        assert.match(redirect,/^http:\/\/127\.0\.0\.1:\d+\/callback$/);
        seen.push("registration");
        return json({...client,client_id:"test-client"},201);
      }
      if(url.pathname==="/authorize"){
        const q=url.searchParams;
        assert.equal(q.get("client_id"),"test-client");
        assert.equal(q.get("redirect_uri"),redirect);
        assert.equal(q.get("code_challenge_method"),"S256");
        challenge=q.get("code_challenge");
        callback=new URL(redirect);
        callback.search=new URLSearchParams({iss:origin,state:q.get("state"),code}).toString();
        res.writeHead(200,{"content-type":"text/html"});
        return res.end('<form method="post" action="/consent"><button>Approve test client</button></form>');
      }
      if(url.pathname==="/consent" && req.method==="POST"){
        seen.push("consent");res.writeHead(303,{location:callback.href});return res.end();
      }
      if(url.pathname==="/token"){
        const q=new URLSearchParams(body);
        assert.equal(q.get("code"),code);
        assert.equal(q.get("redirect_uri"),redirect);
        assert.equal(createHash("sha256").update(q.get("code_verifier")).digest("base64url"),challenge);
        seen.push("exchange");
        return json({token_type:"Bearer",access_token:token,expires_in:120});
      }
      if(url.pathname==="/mcp"){
        assert.equal(req.headers.authorization,"Bearer "+token);
        const {method,id,params}=JSON.parse(body);
        if(method==="notifications/initialized"){res.writeHead(202);return res.end();}
        const respond=result=>json({jsonrpc:"2.0",id,result});
        if(method==="initialize")return respond({protocolVersion:params.protocolVersion,serverInfo:{name:"test",version:"1"},capabilities:{tools:{}}});
        seen.push(method);
        if(method==="tools/list")return respond({tools:[{name:"status",inputSchema:{type:"object"}}]});
        assert.equal(method,"tools/call");
        assert.equal(params.name,"status");
        return respond({content:[{type:"text",text:"Ready"}]});
      }
      res.writeHead(404);res.end();
    }catch(e){problem=e;res.writeHead(500);res.end();}
  });
  try{
    await new Promise(r=>server.listen(0,"127.0.0.1",r));
    origin="https://127.0.0.1:"+server.address().port;
    resource=origin+"/mcp";
    const page=await browser.newPage();
    const open=async url=>{
      assert.equal(url.origin,origin);
      await page.goto(url.href);
      await page.getByRole("button",{name:"Approve test client"}).click();
      await page.getByText("Return to DyUI to finish connecting.").waitFor();
    };
    const approvals=[],approve=async detail=>{approvals.push(detail);return true;};
    const signal=AbortSignal.timeout(45000);
    const oauth=oauthConnection(resource,"",approve,signal,{open});
    const list=await remoteTool(resource,{},approve,signal,fetch,oauth);
    assert.deepEqual(list.names,["status"]);
    const call=await remoteTool(resource,{name:"status"},approve,signal,fetch,oauth);
    assert.match(call.text,/Ready/);
    assert.deepEqual(seen,["registration","consent","exchange","tools/list","tools/call"]);
    assert.deepEqual(approvals.map(a=>a.name),["mcp","oauth","mcp"]);
    for(const secret of [code,token])assert.ok(!JSON.stringify({list,call,approvals}).includes(secret));
    console.log("HTTPS loopback, dynamic registration, Edge consent, PKCE, issuer, authenticated tools/list and tools/call passed.");
    if(process.env.DYUI_TEST_INSTALLED_WORK==="1"){
      // Test the installed broker as a separate credential-free process. Only
      // this child gets the ephemeral CA. No change to the desktop trust store.
      const root=process.argv[3],dir=join(process.env.LOCALAPPDATA,"DyUI","controller");
      const file=join(root,"work.sqlite3");
      const child=spawn(join(dir,"node.exe"),[join(dir,"work-runner.mjs")],{
        env:{SystemRoot:process.env.SystemRoot,NODE_EXTRA_CA_CERTS:join(root,"cert.pem")},
        windowsHide:true,timeout:25000,stdio:["pipe","pipe","inherit"]
      });
      const exited=once(child,"close");
      const write=value=>child.stdin.write(JSON.stringify(value)+"\n");
      write({action:"connect",readOnly:false,mcp:resource,chat:"fixture",project:"test",root,file});
      const events=[];
      for await(const line of createInterface({input:child.stdout})){
        const event=JSON.parse(line);
        events.push(event);
        if(event.type==="approval"){
          assert.equal(event.name,"mcp");
          assert.equal(event.detail,resource+"\nList tools");
          write({id:event.id,answer:"bearer:"+token});
        }
      }
      assert.equal((await exited)[0],0);
      assert.deepEqual(events.map(e=>e.type),["approval","result"]);
      assert.deepEqual(events[1].tools,["status"]);
      assert.ok(!JSON.stringify(events).includes(token));
      const db=new DatabaseSync(file,{readOnly:true});
      try{assert.equal(db.prepare("SELECT COUNT(*) AS n FROM work").get().n,0);}
      finally{db.close();}
      console.log("Installed Work broker listed authenticated tools without a provider key or Work session.");
    }
  }finally{
    server.close();server.closeAllConnections();await browser.close();
    if(problem)throw problem;
  }
}
