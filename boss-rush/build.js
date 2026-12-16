import fs from "node:fs";
import { build } from "vite";
const history = fs.existsSync("build-history.json")
  ? JSON.parse(fs.readFileSync("build-history.json"))
  : [];
const version = "2.0." + history.length;
await build({ base: "./", define: { __VERSION__: JSON.stringify(version) } });
const entry = { version, builtAt: new Date().toISOString() };
fs.writeFileSync("dist/version.json", JSON.stringify(entry));
fs.writeFileSync(
  "build-history.json",
  JSON.stringify([...history, entry], null, 2),
);
console.log(version);
