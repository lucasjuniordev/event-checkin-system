export default {
  fetch(request, env) {
    if (!request.headers.get("Cf-Access-Jwt-Assertion")) {
      return new Response("Acesso restrito pelo Cloudflare Access.", { status: 401 });
    }
    return env.ASSETS.fetch(request);
  }
};