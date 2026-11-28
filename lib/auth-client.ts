import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  // Same origin in the browser (the auth server lives in this Next app); the
  // public site URL is the only fallback needed for server-side evaluation.
  baseURL:
    typeof window !== "undefined"
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  plugins: [jwtClient()],
});

export const { signIn, signUp, signOut, useSession } = authClient;

