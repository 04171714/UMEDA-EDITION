// GitHubで許可したあとに戻ってくる場所。
// 受け取ったコードをGitHubのログイン情報（トークン）に交換し、編集画面に渡す。
// 必要な環境変数（Cloudflare Pages の設定で登録）: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookie = request.headers.get("Cookie") || "";
  const saved = (cookie.match(/(?:^|;\s*)cms_oauth_state=([^;]+)/) || [])[1];

  let status = "error";
  let content = { message: "" };

  if (url.searchParams.get("error")) {
    content.message = "GitHubでの許可がキャンセルされました（" + url.searchParams.get("error") + "）";
  } else if (!code || !state || !saved || state !== saved) {
    content.message = "ログインの確認に失敗しました。編集画面からもう一度ログインしてください。";
  } else if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    content.message = "GITHUB_CLIENT_ID または GITHUB_CLIENT_SECRET が設定されていません。";
  } else {
    try {
      const res = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { "Accept": "application/json", "Content-Type": "application/json", "User-Agent": "umeda-edition-cms" },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: url.origin + "/callback"
        })
      });
      const data = await res.json();
      if (data.access_token) {
        status = "success";
        content = { token: data.access_token, provider: "github" };
      } else {
        content.message = "GitHubからログイン情報を受け取れませんでした（" + (data.error_description || data.error || res.status) + "）";
      }
    } catch (e) {
      content.message = "GitHubとの通信に失敗しました。";
    }
  }

  // Decap CMS の決まった手順で、開いた元の編集画面（同じサイト）にだけ結果を渡す
  const message = "authorization:github:" + status + ":" + JSON.stringify(content);
  const safe = JSON.stringify(message).replace(/</g, "\\u003c");
  const shown = status === "success" ? "ログインしました。この画面は自動で閉じます。" : content.message;
  const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>ログイン</title></head>
<body style="font-family:sans-serif;padding:24px;line-height:1.8">
<p id="msg"></p>
<script>
(function () {
  var message = ${safe};
  document.getElementById("msg").textContent = ${JSON.stringify(shown).replace(/</g, "\\u003c")};
  if (!window.opener) { return; }
  function receive(e) {
    if (e.origin !== window.location.origin) return;
    window.opener.postMessage(message, e.origin);
    window.removeEventListener("message", receive, false);
    ${status === "success" ? "setTimeout(function(){ window.close(); }, 800);" : ""}
  }
  window.addEventListener("message", receive, false);
  window.opener.postMessage("authorizing:github", window.location.origin);
})();
</script></body></html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": "cms_oauth_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"
    }
  });
}
