const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { transformSync } = require("esbuild");
const source = require("node:fs").readFileSync("src/page/admin-side/action-centre.tsx","utf8");
const { code } = transformSync(source,{loader:"tsx",format:"cjs"});
const component = {exports:{}};
const mocks = {
  "../../hooks/use-auth": {useAuth:()=>({user:{info:{EmailID:"test"}}})},
  "../../components/ui/dialog": {Dialog:()=>null},
  "../../components/layout/mobile-admin-nav": {},
  "../../components/layout/page-header": {},
  "../../services/HttpService": {},
  "../../common/Urls": {},
  "react-router-dom": {useNavigate:()=>()=>{}},
  "./action-centre.css": {},
};
new Function("require","module","exports",code)(id=>mocks[id]??require(id),component,component.exports);
const cache = new QueryClient();
const render = (queue,compact=false)=>{
  cache.setQueryData(["coach-actions","test"],{queue,history:[]});
  return renderToStaticMarkup(React.createElement(QueryClientProvider,{client:cache},
    React.createElement(component.exports.ActionQueue,{compact})));
};
const queue = [1,2,3,4].map(id=>({id,name:"Student "+id,issues:[
  {kind:"check",key:"check",detail:"Missing update",priority:3,reminded:true},
  {kind:"question",key:"question",detail:"Awaiting reply",priority:2,question:"Help please"},
]}));
const preview = render(queue,true);
assert.match(preview,/Student 3/);
assert.doesNotMatch(preview,/Student 4/);
assert.match(preview,/Reminded today/);
const full = render(queue);
assert.match(full,/Student 4/);
assert.match(full,/8 pending · 4 urgent/);
assert.equal(full.match(/<article/g).length,4);
assert.match(full,/Help please/);
assert.match(full,/Mark followed up/);
assert.match(render([]),/All caught up/);
cache.clear();
console.log("Action centre preview, grouped queue, reminder status and empty state passed");
