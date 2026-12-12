const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");
const routes = [
  "assets", "cong-dong", "tra-cuu-don", "account", "ad", "admin", "builder", "dat-dich-vu", "chinh-sach-bao-mat", "chinh-sach-dat-coc",
  "dieu-khoan-dich-vu", "home", "ky-hop-dong", "order_smm", "payment-cancel",
  "payment-success", "showcase", "web3"
];
const files = [
  "index.html", "home-hero.png", "legacy-home.html", "404.html", "404.css", "home-v4.css",
  "main.js", "style.css", "script.js", "auth-bridge.html", "contract-template.js",
  "vn-font-data.js", "favicon.svg", "favicon.png", "favicon-32.png", "icon-192.png",
  "icon-512.png", "icon-maskable-512.png", "og-image.png", "manifest-admin.json",
  "manifest-account.json", "Sitemap.xml", "sw.js"
];

// Sync the shared public footer into static pages before packaging.
const sharedFooter = fs.readFileSync(path.join(root, "assets/components/site-footer.html"), "utf8").trimEnd();
for (const relative of ["index.html", "tra-cuu-don/index.html", "dat-dich-vu/index.html", "showcase/index.html", "chinh-sach-bao-mat/index.html", "chinh-sach-dat-coc/index.html", "dieu-khoan-dich-vu/index.html"]) {
  const target = path.join(root, relative);
  const html = fs.readFileSync(target, "utf8");
  const next = html.replace(/<footer class="site-footer"[\s\S]*?<\/footer>/, () => sharedFooter);
  if (next !== html) fs.writeFileSync(target, next);
}

if (fs.existsSync(output)) {
  const stats = fs.lstatSync(output);
  if (stats.isSymbolicLink() || !stats.isDirectory() || fs.realpathSync(output) !== output) {
    throw new Error("dist must be a directory inside the project");
  }
  if (!fs.existsSync(path.join(output, ".pda-build"))) {
    throw new Error("dist already exists and was not created by this script");
  }
  fs.rmSync(output, { recursive: true });
}
fs.mkdirSync(output);
fs.writeFileSync(path.join(output, ".pda-build"), "");
function isPublic(source) {
  const name = path.basename(source);
  return !name.startsWith(".") && !/\.(sql|md|ts|toml)$/i.test(name);
}
for (const route of routes) {
  fs.cpSync(path.join(root, route), path.join(output, route), { recursive: true, filter: isPublic });
}
for (const file of files) fs.copyFileSync(path.join(root, file), path.join(output, file));
console.log("Prepared site in dist/");
