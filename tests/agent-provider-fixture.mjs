// Loaded only by the offline integration test in its trusted provider runner.
import assert from "node:assert/strict";
const model = "claude-sonnet-4-6";
globalThis.fetch = async (url, request) => {
  assert.equal(url, "https://api.anthropic.com/v1/messages");
  assert.equal(request.headers["x-api-key"], "fixture-only");
  const body = JSON.parse(request.body);
  assert.equal(body.model, model);
  assert.match(JSON.stringify(body.messages), /Apples ripen in September/);
  const message = { id: "msg_fixture_"+body.messages.length, type: "message", role: "assistant", model,
    content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 20, output_tokens: 0 } };
  const scoped = JSON.stringify(body.messages).includes("Read the selection");
  const toolName = "mcp__scene__read_selection";
  const secret = "Orchard number seven.";
  let block = { type: "text", text: "In September." };
  if (JSON.stringify(body.messages).includes("Draft a harvest note")) {
    assert.match(JSON.stringify(body.system), /spawn_prose/);
    block.text = JSON.stringify({ type: "spawn_prose", text: "Local harvest" });
  }
  if (JSON.stringify(body.messages).includes("Show the harvest process")) {
    assert.match(JSON.stringify(body.system), /spawn_flow/);
    block.text = JSON.stringify({ type: "spawn_flow", steps: ["Pick", "Sort", "Pack"] });
  }
  if(JSON.stringify(body.messages).includes("Animate an eclipse")){
    assert.deepEqual(body.output_config,{effort:"high"});
    if(process.env.NODE_DEBUG)console.error("Offline provider received",body.messages.length,"messages");
    const name="mcp__scene__submit_beat";
    assert.deepEqual(body.tools.map(t=>t.name),[name]);
    const commits=body.messages.filter(m=>Array.isArray(m.content) && m.content[0]?.type==="tool_result");
    if(commits.length===2)block.text="The Moon crosses the Sun.";
    else {
      const baseRev=commits.length?JSON.parse(commits[0].content[0].content).revision:7;
      const op=commits.length?{type:"update",id:"@orbit",content:{type:"spawn_flow",steps:["Approach","Overlap"]}}:
        {type:"create",alias:"orbit",content:{type:"spawn_flow",steps:["Earth","Moon"]}};
      block={type:"tool_use",name,id:"toolu_eclipse_"+commits.length,input:{version:1,beatNo:commits.length+1,baseRev,ops:[op]}};
    }
  }else if (scoped) {
    assert.deepEqual(body.tools.map(t => t.name), [toolName]);
    assert.ok(!JSON.stringify(body.messages[0]).includes(secret));
    const result = body.messages.at(-1).content[0];
    if (result.type === "tool_result") {
      assert.equal(result.tool_use_id, "toolu_fixture");
      assert.ok(JSON.parse(result.content).text.endsWith(secret));
      block.text = secret;
    } else {
      block = { type: "tool_use", name: toolName, id: "toolu_fixture", input: {} };
    }
  } else assert.equal(body.tools, undefined);
  const stop_reason = block.type === "tool_use" ? "tool_use" : "end_turn";
  if (!body.stream) return Response.json({ ...message, content: [block], stop_reason });
  const events = [
    { type: "message_start", message },
    { type: "content_block_start", index: 0, content_block: block.type === "text" ? { type: "text", text: "" } : {...block,input:{}} },
    { type: "content_block_delta", index: 0, delta: block.type === "text" ?
      { type: "text_delta", text: block.text } : { type: "input_json_delta", partial_json: JSON.stringify(block.input) } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 4 } },
    { type: "message_stop" },
  ];
  // SSE comments are ignored by the CLI. Exercise a valid response whose
  // quotation marks would exceed the pipe limit if escaped twice as JSON.
  const comment = ": " + '"'.repeat(540 * 1024) + "\n\n";
  return new Response(comment + events.map(e => "event: " + e.type + "\ndata: " + JSON.stringify(e) + "\n\n").join(""));
};
