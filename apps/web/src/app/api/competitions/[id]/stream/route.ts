import { forwardStandingsStream } from '@/lib/api/stream-proxy';

/** A competition's live standings, as Server-Sent Events from the API. */
export async function GET(
  request: Request,
  { params }: RouteContext<'/api/competitions/[id]/stream'>,
) {
  return forwardStandingsStream(request, (await params).id);
}
