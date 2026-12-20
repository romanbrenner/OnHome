// Feed the exact portable build into isolated renderer frames, with temporary per-frame storage.
const fs = require("node:fs");
const path = require("node:path");
const project = path.resolve(process.argv[2] || "..");
fs.mkdirSync("public", { recursive: true });
let source = fs.readFileSync(path.join(project, "OnHome.html"), "utf8");
if (!source.includes("start();")) throw Error("rebuild OnHome.html");
source = source
  .replace(
    "const online=location.protocol!=='file:';",
    "const online=false;const mem=new Map();const localStorage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};",
  )
  .replace("start();", fs.readFileSync("steps.js", "utf8"))
  .replace("const today=()=>stamp(new Date());", "const today=()=>'2026-12-20';")
  .replace(
    /const clientUrl=.*?;/,
    "const clientUrl=(date,id)=>'http://127.0.0.1:8790/visit/'+date+'/'+id;",
  )
  .replace(
    "</style>",
    "*{transition:none!important;caret-color:transparent}html{scrollbar-width:none}::-webkit-scrollbar{display:none}#notice{display:none}</style>",
  );
fs.writeFileSync("src/pages.ts", "export const page=" + JSON.stringify(source) + ";");
for (const part of ["latin", "cyrillic"])
  fs.copyFileSync(
    path.join(project, "assets", "manrope-" + part + ".woff2"),
    "public/" + part + ".woff2",
  );
