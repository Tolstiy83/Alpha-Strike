import fs from "node:fs";
import { build } from "vite";
const history = fs.existsSync("build-history.json")
  ? JSON.parse(fs.readFileSync("build-history.json"))
  : [];
const previous = history.at(-1).version.split(".").map(Number);
const version = process.argv.includes("--major")
  ? previous[0] + 1 + ".0.0"
  : process.argv.includes("--minor")
    ? `${previous[0]}.${previous[1] + 1}.0`
    : `${previous[0]}.${previous[1]}.${previous[2] + 1}`;
const options = {
  base: "./",
  define: { __VERSION__: JSON.stringify(version) },
};
await build(options);
const files = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  ...fs.readdirSync("dist/assets").map((f) => "assets/" + f),
];
fs.writeFileSync(
  "dist/sw.js",
  `
const prefix="alpha-rush:"+self.registration.scope+":",key=prefix+"${version}"
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==="GET")e.respondWith(caches.open(key).then(c=>c.match(e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))}
`,
);
const { output } = await build({
  ...options,
  build: { write: false, assetsInlineLimit: () => true },
});
const code = output.find((x) => x.isEntry).code;
const css = output.find((x) => x.fileName.endsWith(".css")).source;
const html = output
  .find((x) => x.fileName === "index.html")
  .source.replace(/<link\s+[^>]*(manifest|apple-touch-icon)[^>]*>/g, "")
  .replace(/<script [^>]*><\/script>/, "")
  .replace(/<link [^>]*stylesheet[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    "</html>",
    () =>
      '<script type="module">' +
      code.replaceAll("</script", "<\\/script") +
      "</script></html>",
  );
if (!html.includes("data:image/webp") || !html.includes(code.slice(0, 40)))
  throw Error("Offline bundle incomplete");
fs.mkdirSync("offline", { recursive: true });
fs.writeFileSync("offline/Boss-Rush-" + version + ".html", html);
const entry = { version, builtAt: new Date().toISOString() };
fs.writeFileSync("dist/version.json", JSON.stringify(entry));
fs.writeFileSync(
  "build-history.json",
  JSON.stringify([...history, entry], null, 2),
);
console.log(version);
