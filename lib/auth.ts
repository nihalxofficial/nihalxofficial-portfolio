import { betterAuth } from "better-auth";
import { MongoClient, ObjectId, type Document, type Filter } from "mongodb";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import nodemailer from "nodemailer";

const mongoUri =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/nihalxofficial";

/**
 * One client per process: Next.js hot reloads and serverless instances would
 * otherwise open a new connection pool on every module evaluation.
 */
const globalForMongo = globalThis as unknown as { portfolioMongoClient?: MongoClient };
const client = globalForMongo.portfolioMongoClient ?? new MongoClient(mongoUri);
globalForMongo.portfolioMongoClient = client;

const dbName =
  process.env.MONGODB_DATABASE || process.env.DATABASE || "nihalxofficial";
const db = client.db(dbName);

/** The public site origin. Single source for auth URLs and OAuth callbacks. */
const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

const adminEmails = (
  process.env.ADMIN_EMAILS ||
  process.env.ADMIN_EMAIL ||
  "mdnihaluddinbijoy@gmail.com"
)
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/**
 * Sessions are signed with this value. It must come from the environment: a
 * repository default would be public knowledge and would silently be used by
 * any deployment that forgot to set the variable.
 */
const secret = process.env.BETTER_AUTH_SECRET;
if (!secret) {
  throw new Error(
    "BETTER_AUTH_SECRET is not set. Add it to portfolio/.env.local (and to the web container environment) — dashboard sessions cannot be signed or verified without it.",
  );
}

let transporter: nodemailer.Transporter | null = null;

/** SMTP transport for account mail, or null when SMTP is not configured. */
function getMailer(): nodemailer.Transporter | null {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!host || !user || !pass) return null;

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user, pass },
    });
  }
  return transporter;
}

const isAllowlisted = (email?: string | null) =>
  Boolean(email) && adminEmails.includes(String(email).toLowerCase());

function escapeHtml(value: string) {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (char) => entities[char] ?? char);
}

/**
 * Turns the allowlist entry into an actual admin role — but only after the
 * address has been verified, which is what proves the account owns it.
 */
async function promoteVerifiedAdmin(userId: string) {
  const filter = (ObjectId.isValid(userId)
    ? { _id: new ObjectId(userId) }
    : { _id: userId }) as Filter<Document>;

  await db
    .collection("user")
    .updateOne(filter, { $set: { role: "admin", roles: ["admin"], activeRole: "admin" } });
}

export const auth = betterAuth({
  baseURL: siteUrl,
  secret,
  database: mongodbAdapter(db, {
    client,
  }),
  // Browser requests must come from the public site origin; anything else
  // (a preview URL or an unlisted domain) is rejected.
  trustedOrigins: [siteUrl],
  plugins: [jwt()],
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // A fresh email/password signup never gets the admin role: anyone can
          // type an allowlisted address, so ownership is proven by verifying it
          // (see afterEmailVerification). OAuth providers report a verified
          // email, so those accounts are trusted at creation.
          const isVerifiedAdmin =
            user.emailVerified === true && isAllowlisted(user.email);
          return {
            data: {
              ...user,
              role: isVerifiedAdmin ? "admin" : user.role || "user",
            },
          };
        },
      },
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Sign-in must not depend on SMTP being reachable: the dashboard is gated
    // by the stored role, and verification still upgrades an allowlisted
    // account on signup.
    sendOnSignIn: false,
    expiresIn: 60 * 60,
    async sendVerificationEmail({ user, url }) {
      const mailer = getMailer();
      const subject = "Verify your email address";
      const text = [
        `Hi ${user.name || "there"},`,
        "",
        "Confirm this address to activate your portfolio dashboard account:",
        url,
        "",
        "The link expires in one hour. If you did not create this account, ignore this email.",
      ].join("\n");

      if (!mailer) {
        // Sign-in must not depend on SMTP: the dashboard is gated by the stored
        // role. Without SMTP a new account simply stays unverified (and so never
        // self-promotes to admin); configure SMTP to deliver the link.
        console.warn(
          `[auth] SMTP not configured — verification email for ${user.email} was not sent.`,
        );
        if (process.env.NODE_ENV !== "production") {
          console.info(`[auth] verification link for ${user.email}: ${url}`);
        }
        return;
      }

      await mailer.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject,
        text,
        html: [
          `<p>Hi ${escapeHtml(user.name || "there")},</p>`,
          "<p>Confirm this address to activate your portfolio dashboard account.</p>",
          `<p><a href="${escapeHtml(url)}">Verify email</a></p>`,
          "<p>The link expires in one hour. If you did not create this account, ignore this email.</p>",
        ].join(""),
      });
    },
    async afterEmailVerification(user) {
      if (isAllowlisted(user.email)) await promoteVerifiedAdmin(user.id);
    },
  },
  emailAndPassword: {
    enabled: true,
    // Access is decided by the account role, not the verification flag: a
    // fresh signup is always created as "user", and only a verified address
    // that is on the allowlist is promoted to "admin" (see the hooks above).
    requireEmailVerification: false,
  },
  socialProviders: {
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
    ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? {
          github: {
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
          },
        }
      : {}),
  },
  user: {
    deleteUser: {
      enabled: true,
    },
    additionalFields: {
      role: {
        type: "string",
        input: false,
        defaultValue: "user",
      },
      roles: {
        type: "string[]",
        input: false,
        defaultValue: ["user"],
      },
      activeRole: {
        type: "string",
        input: false,
        defaultValue: "user",
      },
    },
  },
});
