import { database, digest, sessionUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createTransport } from "nodemailer";
import { records } from "./records";

const derive = promisify(scrypt);
const random = () => randomBytes(32).toString("hex");
const json = (value: unknown = null) => NextResponse.json(value);
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
export async function POST(req: NextRequest) {
  if (
    req.headers.get("content-type") !== "application/json" ||
    (req.headers.has("origin") &&
      req.headers.get("origin") !== req.nextUrl.origin &&
      req.headers.get("origin") !== process.env.APP_URL)
  )
    return fail("Invalid request", 403);
  const db = database();
  if (!db)
    return fail(
      "Configure DATABASE_URL in .env.local and run npm run db:init.",
      503,
    );
  try {
    const b = await req.json();
    if (
      !b ||
      Object.values(b).some(
        (v) => v !== null && !["string", "number"].includes(typeof v),
      )
    )
      return fail("Invalid input");
    const { action, password, id, status } = b;
    const email = String(b.email ?? "")
      .trim()
      .toLowerCase();
    const session = digest(req.cookies.get("brokery")?.value ?? "");
    if (action === "logout") {
      await db`delete from sessions where digest=${session} or expires<=now()`;
      const res = json();
      res.cookies.delete("brokery");
      return res;
    }
    if (
      ["login", "register", "reset"].includes(action) &&
      (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
        email.length > 254)
    )
      return fail("Enter a valid email address.");
    if (action === "reset") {
      const { SMTP_URL, APP_URL, MAIL_FROM } = process.env;
      if (!SMTP_URL || !APP_URL || !MAIL_FROM)
        return fail("Password recovery email is not configured.");
      const token = random();
      const rows =
        await db`update app_users set reset_hash=${digest(token)},reset_until=now()+interval '30 minutes' where email=${email} and (reset_until is null or reset_until<now()+interval '29 minutes') returning id`;
      if (rows.length)
        await createTransport(SMTP_URL).sendMail({
          from: MAIL_FROM,
          to: { name: "", address: email },
          subject: "Reset your Brokery password",
          text:
            "Use this link within 30 minutes: " +
            new URL("/reset-password", APP_URL).href +
            "\x23" +
            token,
        });
      return json();
    }
    if (["login", "register", "password"].includes(action)) {
      if (
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 1024
      )
        return fail("Enter a password between 8 and 1024 characters.");
      const [existing] =
        action === "login"
          ? await db`select id,password_hash from app_users where email=${email}`
          : [];
      const salt = existing?.password_hash.split(":")[0] ?? random();
      const key = (await derive(password, salt, 64)) as Buffer;
      const hash = salt + ":" + key.toString("hex");
      if (action === "password") {
        const changed = await db.begin(async (tx) => {
          const [user] =
            await tx`update app_users set password_hash=${hash},reset_hash=null,reset_until=null where reset_hash=${digest(String(b.token))} and reset_until>now() returning id`;
          if (!user) return false;
          await tx`delete from sessions where user_id=${user.id}`;
          return true;
        });
        return changed
          ? json()
          : fail("This reset link is invalid or expired.");
      }
      if (
        action === "login" &&
        (!existing ||
          !timingSafeEqual(
            key,
            Buffer.from(existing.password_hash.split(":")[1], "hex"),
          ))
      )
        return fail("Incorrect email or password.");
      const token = random();
      await db.begin(async (tx) => {
        const user =
          existing ??
          (
            await tx`insert into app_users(email,password_hash) values(${email},${hash}) returning id`
          )[0];
        await tx`insert into sessions(digest,user_id) values(${digest(token)},${user.id})`;
      });
      const res = json();
      res.cookies.set("brokery", token, {
        httpOnly: true,
        sameSite: "lax",
        secure:
          req.nextUrl.protocol === "https:" ||
          process.env.APP_URL?.startsWith("https://"),
        maxAge: 604800,
        path: "/",
      });
      return res;
    }
    const user = await sessionUser(db, session);
    if (!user) return fail("Please sign in.", 401);
    if (action === "access") return json(user);
    if (action === "deleteAccount") {
      await db`delete from app_users where id=${user.id}`;
      const res = json();
      res.cookies.delete("brokery");
      return res;
    }
    if (user.status !== "approved") return fail("Approval required.", 403);
    if (["users", "review", "deleteUser"].includes(action)) {
      if (user.role !== "admin")
        return fail("Administrator access required.", 403);
      if (action === "users")
        return json(
          await db`select id,email,role,status,created_at as "createdAt" from app_users order by created_at desc`,
        );
      if (action === "review")
        await db`update app_users set status=${status} where id=${id} and role='user'`;
      else await db`delete from app_users where id=${id} and role='user'`;
      return json();
    }
    const result = await records(db, user.id, b);
    return result === undefined
      ? fail("Record unavailable. Refresh and try again.")
      : json(result);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23505")
      return fail("This email or party name is already in use.");
    if (code?.startsWith("22") || code?.startsWith("23"))
      return fail("Invalid record details.");
    console.error("Brokery request failed", code);
    return fail(
      "Request failed. Check the database and server configuration.",
      500,
    );
  }
}
