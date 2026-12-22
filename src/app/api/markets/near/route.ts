import { distanceKm } from "@/lib/environment/geo";
import {
  composeMarket,
  marketIsLive,
  marketNear,
} from "@/domain/markets/markets";
import { townPool } from "@/lib/towns/pool";

export const dynamic = "force-dynamic";

/**
 * **Is this visitor near a market we can actually show them?** The host's
 * network edge states roughly where a request came from; a visitor within
 * `NEAR_MARKET_KM` of Denver, Salt Lake City or Park City is offered one
 * line, and only if that market is live on today's Atlas (`marketIsLive`).
 * Everyone else, and anyone the edge says nothing about, gets `null` and the
 * page is unchanged. No coordinate is returned, stored or logged.
 */
export async function GET(request: Request) {
  const latitude = Number(request.headers.get("x-vercel-ip-latitude"));
  const longitude = Number(request.headers.get("x-vercel-ip-longitude"));
  const none = (): Response =>
    Response.json(
      { market: null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  if (
    request.headers.get("x-vercel-ip-latitude") === null ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  )
    return none();
  const market = marketNear({ latitude, longitude }, distanceKm);
  if (!market) return none();
  const pool = await townPool().catch(() => []);
  if (!marketIsLive(composeMarket(pool, market, new Date()))) return none();
  return Response.json(
    { market: { id: market.id, name: market.name } },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
