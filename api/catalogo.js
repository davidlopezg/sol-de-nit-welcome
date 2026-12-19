const CATALOG_API =
  "https://soldenit-web-admin.vercel.app/api/web-soldenit/catalogo";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método no permitido." });
  }

  try {
    const upstream = await fetch(CATALOG_API, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    const body = await upstream.text();
    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "application/json; charset=utf-8",
    );
    return res.status(upstream.status).send(body);
  } catch {
    return res.status(502).json({ error: "No se ha podido consultar el catálogo." });
  }
};
