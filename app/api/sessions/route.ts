import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { workoutState } from "../../../db/schema";

const STATE_ID = 1;

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected error";
  return Response.json({ error: message }, { status: 500 });
}

export async function GET() {
  try {
    const [row] = await getDb()
      .select()
      .from(workoutState)
      .where(eq(workoutState.id, STATE_ID))
      .limit(1);

    return Response.json({
      sessions: row ? JSON.parse(row.sessions) : null,
      updatedAt: row?.updatedAt ?? null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const payload = (await request.json()) as { sessions?: unknown };
    if (!Array.isArray(payload.sessions)) {
      return Response.json({ error: "sessions must be an array" }, { status: 400 });
    }

    const sessions = JSON.stringify(payload.sessions);
    if (sessions.length > 1_000_000) {
      return Response.json({ error: "workout history is too large" }, { status: 413 });
    }

    const updatedAt = Date.now();
    await getDb()
      .insert(workoutState)
      .values({ id: STATE_ID, sessions, updatedAt })
      .onConflictDoUpdate({
        target: workoutState.id,
        set: { sessions, updatedAt },
      });

    return Response.json({ ok: true, updatedAt });
  } catch (error) {
    return errorResponse(error);
  }
}
