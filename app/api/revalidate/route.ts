import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getUserSession } from "@/lib/core/session";
import { isAdminRole } from "@/lib/core/roles";

/**
 * Admin saves write to portfolio-server directly, so the public site's
 * ISR/fetch cache never heard about them and kept serving stale content
 * (e.g. old social links in the hero) for minutes. The dashboard calls
 * this after every content mutation to purge immediately.
 */
export async function POST() {
  const user = await getUserSession();
  if (!user || !isAdminRole(user)) {
    return NextResponse.json({ revalidated: false }, { status: 401 });
  }
  revalidateTag("portfolio", { expire: 0 });
  revalidatePath("/", "layout");
  return NextResponse.json({ revalidated: true, now: Date.now() });
}
