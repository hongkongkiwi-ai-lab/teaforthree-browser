// Build a self-contained T3 attachment. Only package code runs. Reply data is inert.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { csv } from "../extension/studio/workflows.js";
function asset(file) {
  return readFileSync(new URL("../extension/" + file, import.meta.url), "utf8");
}
function moduleBody(name) {
  const source = asset(name);
  return source
    .replace(/^(?:import .*|export \{.*\});$/gm, "")
    .replace(/^export function /gm, "function ");
}
export function documentFor(text, widgets = null, board = null) {
  if (
    !text.trim() ||
    text.length > 100000 ||
    (!board?.id && text.split("\n").length > 1500)
  )
    throw Error(
      "Supply 1–100000 characters and at most 1500 lines of Markdown.",
    );
  const data = JSON.stringify(text).replaceAll("<", "\\u003c");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <style>
 :root{--brand:var(--primary,#247465);--soft:var(--secondary,#dfeee8);--line:var(--border,#8887);--ink:var(--foreground,CanvasText)}
 body{font:14px/1.5 var(--font-sans,system-ui);overflow-wrap:anywhere;margin:0}
 *{box-sizing:border-box}
 button,select,textarea{background:var(--card,Canvas);color:inherit;border:1px solid var(--line);border-radius:var(--radius,9px);padding:6px;font:inherit;min-width:0;max-width:100%}
 button,select,summary{cursor:pointer} button:hover{border-color:var(--brand)}
 small{opacity:.8} pre{white-space:pre-wrap} textarea{display:block;width:100%}
 ${asset("widgets.css")}
 .comparison i{background:var(--chart-2,#338974)}
 .comparison button[aria-pressed=true]{color:var(--ink)}
 </style></head><body><main></main><label hidden>Draft for the conversation · Review and paste into T3<textarea rows="5"></textarea></label>
 <script>
 (()=>{ "use strict";
 ${csv.toString()}
 const {comparison,parseTable,sourceUrl,boardCheckpoint}=(()=>{
 ${moduleBody("layout.mjs")}
 ${moduleBody("widgets.js")}
 return {comparison,parseTable,sourceUrl,boardCheckpoint};
 })();
 ${moduleBody("chat.js")}
 const choices=JSON.parse(${JSON.stringify(JSON.stringify(widgets ?? {})).replaceAll("<", "\\u003c")});
 const draft=document.querySelector("textarea");
 const prepare=value=>{
 draft.parentElement.hidden=false;draft.value=value;draft.focus();draft.select();
 };
 const store={
   getItem:key=>JSON.stringify(choices[key.split(":").at(-1)]??{}),
   setItem(key,value){
     const state=JSON.parse(value);
     delete state.prices;
     choices[key.split(":").at(-1)]=state;
   }
 };
 const body=${data};
 document.querySelector("main").append(richReply(body,String(Math.random()),prepare,undefined,store));
 const board=${widgets && typeof board?.id === "string" && Number.isSafeInteger(board.revision) ? JSON.stringify({ id: board.id, revision: board.revision }).replaceAll("<", "\\u003c") : "null"};
 if(body.length<=64000){
  const checkpoint=document.createElement("button");
  checkpoint.textContent="Draft board checkpoint";
  checkpoint.onclick=()=>{try{prepare(boardCheckpoint(body,choices))}catch(e){checkpoint.textContent=e.message}};
  document.querySelector("main").append(checkpoint);
 }
 if(board){
   const save=document.createElement("button");
   save.textContent="Draft changes for Tea";
   save.onclick=()=>prepare("Apply these Tea widget choices only if the board revision still matches. "+JSON.stringify({...board,state:JSON.stringify(choices)}));
   const download=document.createElement("button");
   download.textContent="Download choices for Tea";
   download.onclick=()=>saveFile("tea-choices.json",JSON.stringify({format:"tea-choices",...board,widgets:choices}),"application/json");
   document.querySelector("main").append(save,download);
 }
 })();
 </script></body></html>`;
}
if (import.meta.main) {
  const output = resolve(process.argv[2] || "tea-view.html");
  const input = readFileSync(0, "utf8");
  const board =
    process.argv[3] === "--board" ? JSON.parse(input) : { body: input };
  writeFileSync(output, documentFor(board.body, board.widgets, board), {
    flag: "wx",
    mode: 0o600,
  });
  console.log(output);
}
