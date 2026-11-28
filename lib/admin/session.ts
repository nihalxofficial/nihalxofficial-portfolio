import { authClient } from "../auth-client";
import { AdminApiError } from "./client";
import type { AdminSession, AuthStatus } from "./types";

/** The dashboard user as Better Auth reports it (additional fields included). */
interface SessionUser {
  id: string;
  email?: string | null;
  name?: string | null;
  role?: string;
  roles?: string[];
}

async function currentUser(): Promise<SessionUser | null> {
  const res = await authClient.getSession();
  return (res?.data?.user as SessionUser | undefined) ?? null;
}

function isAdmin(user: SessionUser): boolean {
  const roles = Array.isArray(user.roles) ? user.roles : [user.role ?? "user"];
  return roles.includes("admin") || user.role === "admin";
}

/** Throws when the caller is not an admin; used before mutating screens. */
export async function verifySession(): Promise<AdminSession> {
  const user = await currentUser();
  if (!user) throw new AdminApiError("Not signed in", 401);
  if (!isAdmin(user)) {
    throw new AdminApiError("This account does not have admin privileges", 403);
  }

  return {
    uid: user.id,
    email: user.email ?? null,
    name: user.name ?? null,
    role: user.role,
    adminCount: 1,
  };
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const user = await currentUser();
  const admin = user ? isAdmin(user) : false;

  return {
    uid: user?.id ?? "",
    email: user?.email ?? null,
    name: user?.name ?? null,
    isAdmin: admin,
    adminCount: admin ? 1 : 0,
  };
}
