import { actor } from "@/lib/insiders/service";
import { contributor, handle, json } from "@/lib/contributions/server";
import { offBeatenBySlug } from "@/domain/featured/offbeaten";
import {
  StoryRefused,
  moderate,
  myStory,
  pendingStories,
  publishedStories,
  removeStory,
  upsertStory,
} from "@/domain/featured/offbeaten/stories";
import { changeStories, newStoryId, readStories } from "@/lib/featured/stories";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

/** Account only: an entry is one person's, so it needs a person. */
async function account(request: Request) {
  const [who, a] = await Promise.all([contributor(request, null), actor()]);
  return {
    key: who.recognisedBy === "account" ? who.primary : null,
    admin: a.role === "admin",
  };
}

async function view(slug: string, request: Request) {
  const { doc } = await readStories(slug);
  const me = await account(request);
  return {
    signedIn: me.key !== null,
    admin: me.admin,
    published: publishedStories(doc),
    mine: me.key ? myStory(doc, me.key) : null,
    ...(me.admin ? { pending: pendingStories(doc) } : {}),
  };
}

/** Reviewed stories for everyone, plus this person's own and (for a reviewer) the waiting ones. */
export async function GET(request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  if (!offBeatenBySlug(slug)) return json({ error: "Not found." }, 404);
  return handle(request, "read", null, async () =>
    json(await view(slug, request)),
  );
}

/** `{action: "save" | "remove" | "publish" | "hide", ...}`. */
export async function POST(request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  if (!offBeatenBySlug(slug)) return json({ error: "Not found." }, 404);
  return handle(request, "write", null, async (body) => {
    const me = await account(request);
    if (!me.key)
      return json(
        {
          error: "signed-out",
          message: "Sign in to say you did this. Browsing needs no account.",
        },
        401,
      );
    try {
      const action = body.action;
      if (action === "save") {
        await changeStories(slug, (doc) => {
          const r = upsertStory(doc, {
            slug,
            authorKey: me.key!,
            id: newStoryId(),
            input: body,
            isAdmin: me.admin,
          });
          return { doc: r.doc, result: r.story };
        });
      } else if (action === "remove") {
        await changeStories(slug, (doc) => {
          const r = removeStory(doc, me.key!);
          return { doc: r.doc, result: r.removed };
        });
      } else if (action === "publish" || action === "hide") {
        if (!me.admin) return json({ error: "Reviewers only." }, 403);
        const id = typeof body.id === "string" ? body.id : "";
        const found = await changeStories(slug, (doc) => {
          const r = moderate(doc, id, action);
          return { doc: r.doc, result: r.found };
        });
        if (!found) return json({ error: "Nothing to review there." }, 404);
      } else {
        return json({ error: "Unknown action." }, 400);
      }
    } catch (e) {
      if (e instanceof StoryRefused)
        return json({ error: e.message }, e.status);
      throw e;
    }
    return json(await view(slug, request));
  });
}
