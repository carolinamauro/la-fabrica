import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "lafabrica_session";
const SESSION_DAYS = 30;

// Public keys Firebase uses to sign ID tokens.
const firebaseKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

/** `demo`: the public demo (see lib/demo), which never reads or writes the real sheets or Firestore. */
export type Session = { email: string; name?: string; demo?: true };
// A demo visit lasts a day; then the visitor starts a new one from the login page.
const DEMO_DAYS = 1;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const sessionKey = () => new TextEncoder().encode(requireEnv("SESSION_SECRET"));

/** Checks a Firebase ID token from the browser and returns who signed in. */
export async function verifyFirebaseIdToken(idToken: string): Promise<Session> {
  const projectId = requireEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  const { payload } = await jwtVerify(idToken, firebaseKeys, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });
  if (typeof payload.email !== "string" || payload.email_verified !== true) {
    throw new Error("Firebase token has no verified email");
  }
  return { email: payload.email, name: typeof payload.name === "string" ? payload.name : undefined };
}

export async function createSessionCookie(session: Session): Promise<string> {
  return new SignJWT({ name: session.name, ...(session.demo && { demo: true }) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.email)
    .setIssuedAt()
    .setExpirationTime(`${session.demo ? DEMO_DAYS : SESSION_DAYS}d`)
    .sign(sessionKey());
}

export async function readSessionCookie(value: string | undefined): Promise<Session | null> {
  if (!value) return null;
  try {
    const { payload } = await jwtVerify(value, sessionKey(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const session: Session = { email: payload.sub, name: typeof payload.name === "string" ? payload.name : undefined };
    if (payload.demo === true) session.demo = true;
    return session;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  return readSessionCookie((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Whether this request comes from the public demo (false outside a request). */
export async function isDemoSession(): Promise<boolean> {
  try {
    return (await getSession())?.demo === true;
  } catch {
    return false;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DAYS * 24 * 60 * 60,
};

export const demoSessionCookieOptions = { ...sessionCookieOptions, maxAge: DEMO_DAYS * 24 * 60 * 60 };
