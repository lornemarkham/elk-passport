import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo/site";

/**
 * `/robots.txt`. Crawlers may read the public product; they are kept out of
 * everything that is private, personal or an endpoint. A share link is a
 * capability: whoever holds the token can open it, so it must never be
 * something a crawler follows or indexes. (Pages also say `noindex`
 * themselves; this is the belt to that pair of braces.)
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/auth",
          "/account",
          "/admin",
          "/invite/",
          "/adventures",
          "/adventure/",
          "/night/",
          "/day/",
          "/saved",
          "/boards",
          "/snow/day/",
          "/snow/join",
          "/snow/new",
          "/hockey/join",
          "/hockey/my-nights",
          "/hockey/api/",
          "/explorer",
          "/passport/",
          "/fairview3",
          "/christmas/api/",
          "/christmas/lights/review",
        ],
      },
    ],
    sitemap: [siteUrl("/sitemap.xml"), siteUrl("/hockey/sitemap.xml")],
  };
}
