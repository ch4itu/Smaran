// node svarga/nandana/build.mjs     makes svarga/nandana/quarter.js from the files beside it (ESBUILD=path of esbuild; three 0.170 in NODE_PATH). Then run login/build.py
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nandana-"));
const look = (from, name) => { const f = path.join(tmp, name + ".mjs"); fs.writeFileSync(f, fs.readFileSync(here(from), "utf8") + `\nexport { ${name} };\n`); return f; };
const js = execFileSync(process.env.ESBUILD || "esbuild", [here("view.js"), "--bundle", "--minify", "--format=iife", "--target=es2022", "--legal-comments=inline", `--alias:nandana-look=${look("look.js", "nandanaLook")}`, `--alias:naraka-look=${look("naraka-look.js", "narakaLook")}`], { encoding: "utf8", maxBuffer: 1e8 });
if (/<\/script/i.test(js)) throw new Error("holds </script"); fs.writeFileSync(here("quarter.js"), "// Made by build.mjs from the files beside it. Do not edit.\n" + js); console.log("quarter.js", js.length);
