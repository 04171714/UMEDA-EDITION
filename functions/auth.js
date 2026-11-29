// 編集画面の「GitHubでログイン」を押したときの入口。
// GitHubのログイン・許可画面へ移動させる。
// 必要な環境変数（Cloudflare Pages の設定で登録）: GITHUB_CLIENT_ID
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (!env.GITHUB_CLIENT_ID) {
    return new Response("GITHUB_CLIENT_ID が設定されていません（Cloudflare Pages の環境変数を確認してください）", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const state = crypto.randomUUID();
  const scope = url.searchParams.get("scope") || "repo";
  const gh = new URL("https://github.com/login/oauth/authorize");
  gh.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
  gh.searchParams.set("redirect_uri", url.origin + "/callback");
  gh.searchParams.set("scope", scope);
  gh.searchParams.set("state", state);
  return new Response(null, {
    status: 302,
    headers: {
      "Location": gh.toString(),
      "Set-Cookie": `cms_oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "Cache-Control": "no-store"
    }
  });
}
