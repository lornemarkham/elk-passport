import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo/site";

/**
 * `/robots.txt`. Crawlers may read the public product; they are kept out of
 * everything that is private, personal or an endpoint. A share link is a
 * capability: whoever holds the token can open it, so it must never be
 * something a crawler follows or indexes. (Pages also say `noindex`
 * themselves; this is the belt to that pair of braces.)
 */
const PRIVATE = [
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
];

/**
 * Link-preview fetchers, the ones that honour robots.txt. When a person pastes
 * an invitation into a message the app fetches that one URL to draw its card
 * (`inviteCard`: the kind only). They may read the two invitation landings and
 * nothing else private; they do not index, and the pages say `noindex` anyway.
 * A named group replaces `*` for that bot, so it repeats the private list.
 */
const PREVIEW_BOTS = [
  "Twitterbot",
  "Slackbot-LinkExpanding",
  "Discordbot",
  "LinkedInBot",
];
const INVITE_LANDINGS = ["/adventures/join/", "/invite/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      {
        userAgent: PREVIEW_BOTS,
        allow: ["/", ...INVITE_LANDINGS],
        disallow: PRIVATE.filter((path) => path !== "/invite/"),
      },
    ],
    sitemap: [siteUrl("/sitemap.xml"), siteUrl("/hockey/sitemap.xml")],
  };
}
