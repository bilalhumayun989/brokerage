import { database, digest, sessionUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createTransport } from "nodemailer";
import { getAppUrl } from "@/lib/site-url";
import { records } from "./records";

const derive = promisify(scrypt);
const random = () => randomBytes(32).toString("hex");
const json = (value: unknown = null) => NextResponse.json(value);
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

function mailSettings() {
  const { SMTP_URL, EMAIL_USER, EMAIL_PASS, MAIL_FROM } = process.env;
  const transport = SMTP_URL
    ? createTransport(SMTP_URL)
    : EMAIL_USER && EMAIL_PASS
      ? createTransport({
          service: "gmail",
          auth: { user: EMAIL_USER, pass: EMAIL_PASS },
        })
      : null;
  const from = MAIL_FROM || (EMAIL_USER && EMAIL_PASS ? EMAIL_USER : "");
  return transport && from ? { transport, from } : null;
}

export async function POST(req: NextRequest) {
  const configuredOrigin = process.env.APP_URL ? getAppUrl().origin : undefined;
  if (
    req.headers.get("content-type") !== "application/json" ||
    (req.headers.has("origin") &&
      req.headers.get("origin") !== req.nextUrl.origin &&
      req.headers.get("origin") !== configuredOrigin)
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
    if (["registerLegacy", "registerAppLegacy", "verifyAppOtpLegacy", "verifyEmailLegacy"].includes(action))
      return fail("Email verification has been removed. New accounts wait for administrator approval.", 410);
    const session = digest(req.cookies.get("brokery")?.value ?? "");
    if (action === "logout") {
      await db`delete from sessions where digest=${session} or expires<=now()`;
      const res = json();
      res.cookies.delete("brokery");
      return res;
    }
    if (
      ["login", "register", "reset", "resetApp", "passwordAppOtp"].includes(action) &&
      (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
        email.length > 254)
    )
      return fail("Enter a valid email address.");
    if (action === "register") {
      const name = String(b.name ?? "").trim();
      if (name.length < 2 || name.length > 100)
        return fail("Enter your name between 2 and 100 characters.");
      if (typeof password !== "string" || password.length < 8 || password.length > 1024)
        return fail("Enter a password between 8 and 1024 characters.");
      const [account] = await db`select id from app_users where email=${email}`;
      if (account)
        return fail("An account already exists for this email. Sign in or reset your password.");
      const salt = random();
      const key = (await derive(password, salt, 64)) as Buffer;
      const passwordHash = salt + ":" + key.toString("hex");
      await db`insert into app_users(email,name,password_hash,status) values(${email},${name},${passwordHash},'pending')`;
      return json({ message: "Account created. Your account is waiting for administrator approval." });
    }

    if (action === "registerLegacy") {
      const mail = mailSettings();
      if (!mail || !process.env.APP_URL)
        return fail("Email verification is not configured. Contact the administrator.", 503);
      await db`delete from pending_registrations where expires<=now()`;
      const [existing] = await db`select id from app_users where email=${email}`;
      if (existing)
        return fail("An account already exists for this email. Sign in or reset your password.");

      const salt = random();
      const key = (await derive(password, salt, 64)) as Buffer;
      const passwordHash = salt + ":" + key.toString("hex");
      const token = random();
      const pending = await db`insert into pending_registrations(email,password_hash,verification_hash,expires)
 values(${email},${passwordHash},${digest(token)},now()+interval '24 hours')
 on conflict (email) do update set password_hash=excluded.password_hash,
 verification_hash=excluded.verification_hash,expires=excluded.expires,created_at=now()
 where pending_registrations.created_at < now()-interval '1 minute' returning email`;
      if (!pending.length)
        return fail("A verification email was sent recently. Wait one minute before requesting another.", 429);
      const verifyUrl = new URL("/verify-email", getAppUrl()).href + "#" + token;
      try {
        await mail.transport.sendMail({
          from: { name: "Brokerage Hisab", address: mail.from },
          to: email,
          subject: "Verify your Brokerage Hisab email",
          text: `Brokerage Hisab\n\nVerify your email to finish creating your account: ${verifyUrl}\n\nThis link expires in 24 hours. If you did not request this, you can ignore this email.`,
          html: `<div style="margin:0;background:#f7f8f7;padding:32px 16px;font-family:Arial,sans-serif;color:#222"><div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:32px"><p style="margin:0 0 24px;color:#1e5b53;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Brokerage Hisab</p><h1 style="margin:0 0 16px;font-size:22px">Verify your email</h1><p style="margin:0 0 24px;line-height:1.6;color:#555">Confirm this email address to finish creating your Brokerage Hisab account.</p><p style="margin:0 0 24px"><a href="${verifyUrl}" style="display:inline-block;border-radius:8px;background:#1e5b53;padding:12px 20px;color:#fff;text-decoration:none;font-weight:700">Verify email address</a></p><p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#666">This link expires in 24 hours. If the button does not work, copy this address into your browser:<br><a href="${verifyUrl}" style="color:#1e5b53;word-break:break-all">${verifyUrl}</a></p><p style="margin:20px 0 0;border-top:1px solid #eee;padding-top:16px;font-size:12px;color:#888">If you did not request this email, you can safely ignore it.</p></div></div>`,
        });
      } catch {
        await db`delete from pending_registrations where email=${email} and verification_hash=${digest(token)}`;
        console.error("Unable to send account verification email.");
        return fail("We could not send the verification email. Check the email settings or try again.", 503);
      }
      return json({ message: "Verification email sent." });
    }
    if (action === "registerAppLegacy") {
      if (typeof password !== "string" || password.length < 8 || password.length > 1024)
        return fail("Enter a password between 8 and 1024 characters.");
      const mail = mailSettings();
      if (!mail) return fail("Email verification is not configured. Contact the administrator.", 503);
      await db`delete from pending_registrations where expires<=now()`;
      const [existing] = await db`select id from app_users where email=${email}`;
      if (existing) return fail("An account already exists for this email. Sign in or reset your password.");
      const salt = random();
      const key = (await derive(password, salt, 64)) as Buffer;
      const passwordHash = salt + ":" + key.toString("hex");
      const otp = String(randomInt(100000, 1000000));
      const otpHash = digest(`${email}:${otp}`);
      const pending = await db`insert into pending_registrations(email,password_hash,verification_hash,expires)
 values(${email},${passwordHash},${otpHash},now()+interval '10 minutes')
 on conflict (email) do update set password_hash=excluded.password_hash,verification_hash=excluded.verification_hash,
 expires=excluded.expires,created_at=now(),attempts=0
 where pending_registrations.created_at<now()-interval '1 minute' returning email`;
      if (!pending.length) return fail("A verification code was sent recently. Wait one minute before requesting another.", 429);
      try {
        await mail.transport.sendMail({
          from: { name: "Brokerage Hisab", address: mail.from }, to: email,
          subject: "Your Brokerage Hisab verification code",
          text: `Your Brokerage Hisab verification code is ${otp}. It expires in 10 minutes. If you did not request this, ignore this email.`,
          html: `<p>Your Brokerage Hisab verification code is:</p><p style="font-size:30px;font-weight:bold;letter-spacing:8px">${otp}</p><p>It expires in 10 minutes. If you did not request this, ignore this email.</p>`,
        });
      } catch {
        await db`delete from pending_registrations where email=${email} and verification_hash=${otpHash}`;
        console.error("Unable to send app verification code.");
        return fail("We could not send the verification code. Check the email settings or try again.", 503);
      }
      return json({ message: "Verification code sent. Enter it in the app." });
    }
    if (action === "verifyAppOtpLegacy") {
      const otp = String(b.otp ?? "");
      if (!/^\d{6}$/.test(otp)) return fail("Enter the 6-digit verification code.");
      const created = await db.begin(async (tx) => {
        const [pending] = await tx`select email,password_hash,verification_hash,attempts from pending_registrations
 where email=${email} and expires>now() for update`;
        if (!pending) return false;
        if (pending.attempts >= 5) return "locked";
        const expected = Buffer.from(pending.verification_hash, "hex");
        const supplied = Buffer.from(digest(`${email}:${otp}`), "hex");
        if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
          await tx`update pending_registrations set attempts=attempts+1 where email=${email}`;
          return false;
        }
        await tx`delete from pending_registrations where email=${email}`;
        await tx`insert into app_users(email,password_hash) values(${email},${pending.password_hash})`;
        return true;
      });
      if (created === "locked") return fail("Too many incorrect codes. Request a new verification code.", 429);
      return created
        ? json({ message: "Email verified. Your account is waiting for administrator approval." })
        : fail("The verification code is invalid or expired.");
    }
    if (action === "verifyEmailLegacy") {
      const token = String(b.token ?? "");
      if (!/^[a-f0-9]{64}$/.test(token))
        return fail("This verification link is invalid or expired.");
      const created = await db.begin(async (tx) => {
        const [pending] = await tx`delete from pending_registrations
 where verification_hash=${digest(token)} and expires>now() returning email,password_hash`;
        if (!pending) return false;
        await tx`insert into app_users(email,password_hash) values(${pending.email},${pending.password_hash})`;
        return true;
      });
      return created
        ? json({ message: "Email verified. Your account is waiting for administrator approval." })
        : fail("This verification link is invalid or expired.");
    }
    if (action === "resetApp") {
      const mail = mailSettings();
      if (!mail) return fail("Password recovery email is not configured.", 503);
      const otp = String(randomInt(100000, 1000000));
      const otpHash = digest(`${email}:${otp}`);
      const rows = await db`update app_users set reset_hash=${otpHash},reset_until=now()+interval '10 minutes',reset_attempts=0
 where email=${email} and (reset_until is null or reset_until<now()+interval '9 minutes') returning id`;
      if (rows.length) {
        try {
          await mail.transport.sendMail({
            from: { name: "Brokerage Hisab", address: mail.from }, to: email,
            subject: "Your Brokerage Hisab password reset code",
            text: `Your Brokerage Hisab password reset code is ${otp}. Enter it in the app within 10 minutes. If you did not request this, ignore this email.`,
            html: `<p>Your Brokerage Hisab password reset code is:</p><p style="font-size:30px;font-weight:bold;letter-spacing:8px">${otp}</p><p>Enter it in the app within 10 minutes. If you did not request this, ignore this email.</p>`,
          });
        } catch {
          await db`update app_users set reset_hash=null,reset_until=null,reset_attempts=0 where email=${email} and reset_hash=${otpHash}`;
          console.error("Unable to send app password reset code.");
          return fail("We could not send the reset code. Check the email settings or try again.", 503);
        }
      }
      return json({ message: "If an account exists for this email, a reset code was sent." });
    }
    if (action === "reset") {
      const mail = mailSettings();
      if (!mail || !process.env.APP_URL)
        return fail("Password recovery email is not configured.");
      const token = random();
      const rows =
        await db`update app_users set reset_hash=${digest(token)},reset_until=now()+interval '30 minutes' where email=${email} and (reset_until is null or reset_until<now()+interval '29 minutes') returning id`;
      if (rows.length) {
        const resetUrl = new URL("/reset-password", getAppUrl()).href + "#" + token;
        try {
          await mail.transport.sendMail({
            from: { name: "Brokerage Hisab", address: mail.from },
            to: email,
            subject: "Reset your Brokerage Hisab password",
            text: `Brokerage Hisab\n\nUse this link within 30 minutes to reset your password: ${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
            html: `<div style="margin:0;background:#f7f8f7;padding:32px 16px;font-family:Arial,sans-serif;color:#222"><div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:32px"><p style="margin:0 0 24px;color:#1e5b53;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Brokerage Hisab</p><h1 style="margin:0 0 16px;font-size:22px">Reset your password</h1><p style="margin:0 0 24px;line-height:1.6;color:#555">We received a request to reset your Brokerage Hisab password. This link is valid for 30 minutes.</p><p style="margin:0 0 24px"><a href="${resetUrl}" style="display:inline-block;border-radius:8px;background:#1e5b53;padding:12px 20px;color:#fff;text-decoration:none;font-weight:700">Reset password</a></p><p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#666">If the button does not work, copy this address into your browser:<br><a href="${resetUrl}" style="color:#1e5b53;word-break:break-all">${resetUrl}</a></p><p style="margin:20px 0 0;border-top:1px solid #eee;padding-top:16px;font-size:12px;color:#888">If you did not request a password reset, you can safely ignore this email.</p></div></div>`,
          });
        } catch {
          await db`update app_users set reset_hash=null,reset_until=null where email=${email} and reset_hash=${digest(token)}`;
          console.error("Unable to send password recovery email.");
          return fail("We could not send the password reset email. Check the email settings or try again.", 503);
        }
      }
      return json();
    }
    if (action === "passwordAppOtp") {
      if (typeof password !== "string" || password.length < 8 || password.length > 1024)
        return fail("Enter a password between 8 and 1024 characters.");
      const otp = String(b.otp ?? "");
      if (!/^\d{6}$/.test(otp)) return fail("Enter the 6-digit password reset code.");
      const changed = await db.begin(async (tx) => {
        const [user] = await tx`select id,reset_hash,reset_attempts from app_users
 where email=${email} and reset_until>now() for update`;
        if (!user) return false;
        if (user.reset_attempts >= 5) return "locked";
        const expected = Buffer.from(user.reset_hash ?? "", "hex");
        const supplied = Buffer.from(digest(`${email}:${otp}`), "hex");
        if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
          await tx`update app_users set reset_attempts=reset_attempts+1 where id=${user.id}`;
          return false;
        }
        const salt = random();
        const key = (await derive(password, salt, 64)) as Buffer;
        const hash = salt + ":" + key.toString("hex");
        await tx`update app_users set password_hash=${hash},reset_hash=null,reset_until=null,reset_attempts=0 where id=${user.id}`;
        await tx`delete from sessions where user_id=${user.id}`;
        return true;
      });
      if (changed === "locked") return fail("Too many incorrect codes. Request a new reset code.", 429);
      return changed
        ? json({ message: "Password updated. Sign in with your new password." })
        : fail("The reset code is invalid or expired.");
    }
    if (["login", "password"].includes(action)) {
      if (
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 1024
      )
        return fail("Enter a password between 8 and 1024 characters.");
      const [existing] =
        action === "login"
          ? await db`select id,password_hash,deleted_at from app_users where email=${email}`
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
      if (existing?.deleted_at)
        return fail("This account has been archived. Contact the administrator.", 403);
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
          (process.env.APP_URL ? getAppUrl().protocol === "https:" : false),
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
    if (["users", "review", "deleteUser", "archiveUser", "restoreUser", "purgeUser"].includes(action)) {
      if (user.role !== "admin")
        return fail("Administrator access required.", 403);
      if (action === "users")
        return json(
          await db`select id,email,role,status,created_at as "createdAt",deleted_at as "archivedAt" from app_users order by created_at desc`,
        );
      const changed = await db.begin(async (tx) => {
        if (action === "review")
          return tx`update app_users set status=${status} where id=${id} and role='user' and deleted_at is null returning id`;
        if (action === "restoreUser")
          return tx`update app_users set deleted_at=null where id=${id} and role='user' and deleted_at is not null returning id`;
        if (action === "purgeUser")
          return tx`delete from app_users where id=${id} and role='user' and deleted_at is not null returning id`;
        const archived = await tx`update app_users set deleted_at=now() where id=${id} and role='user' and deleted_at is null returning id`;
        if (archived.length) await tx`delete from sessions where user_id=${id}`;
        return archived;
      });
      return changed.length ? json() : fail("User unavailable. Refresh and try again.");
    }
    const result = await records(db, user.id, b);
    return result === undefined
      ? fail(
          action === "addRecovery"
            ? "Recovery exceeds the remaining balance or the party is unavailable. Refresh and try again."
            : "Record unavailable. Refresh and try again.",
        )
      : json(result);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23505")
      return fail("This email or party name is already in use.");
    if (code?.startsWith("22") || code?.startsWith("23"))
      return fail("Invalid record details.");
    if (code === "42P01" || code === "42703")
      return fail(
        "The database schema is out of date. Run npm run db:init against the production DATABASE_URL, then retry.",
        503,
      );
    console.error("Brokery request failed", code);
    return fail(
      "Request failed. Check the database and server configuration.",
      500,
    );
  }
}
