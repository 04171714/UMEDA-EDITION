// UMEDA Edition のビルド（Cloudflare Pages が公開のたびに実行）
// 1) content/ の記事・キャスト・広告・設定をまとめて data/site.json を作る
// 2) 公開するファイルだけを dist/ にコピーする（dist/ が公開フォルダ）
const fs = require("fs");
const path = require("path");
const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");

const read = dir => {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter(f => f.endsWith(".json")).map(f => {
    try { return { id: f.replace(/\.json$/, ""), ...JSON.parse(fs.readFileSync(path.join(full, f), "utf8")) }; }
    catch (e) { console.warn("読み込めないファイルを飛ばしました:", dir + "/" + f); return null; }
  }).filter(Boolean);
};
const settingsFile = path.join(ROOT, "content/settings.json");
const site = {
  issues: read("content/issues"),
  people: read("content/people").map(p => ({ ...p, id: p.id || "" })),
  ads: read("content/ads"),
  settings: fs.existsSync(settingsFile) ? JSON.parse(fs.readFileSync(settingsFile, "utf8")) : {},
  builtAt: new Date().toISOString()
};

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "data"), { recursive: true });
for (const f of ["index.html", "app.js", "style.css", "layout.css", "_headers"]) {
  if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}
for (const d of ["admin", "images"]) {
  if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });
}
const json = JSON.stringify(site);
fs.writeFileSync(path.join(OUT, "data/site.json"), json);
// 以前の公開方法（リポジトリ直下を公開）でも動くように、直下にも書き出しておく
fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data/site.json"), json);

console.log(`dist/ を作成：記事${site.issues.length}件、キャスト${site.people.length}人、広告${site.ads.length}件`);
