import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Outgoing email.
 *
 * Real mail goes through Gmail SMTP with a Google *app password*
 * (Google Account → Security → 2-Step Verification → App passwords):
 *
 *   SMTP_HOST="smtp.gmail.com"   SMTP_PORT="587"
 *   SMTP_USER="you@gmail.com"    SMTP_PASS="abcd efgh ijkl mnop"
 *   SMTP_FROM_NAME="PixGallery"
 *
 * Gmail always sends from the signed-in address (or a verified "Send mail as"
 * alias, set with SMTP_FROM_ADDRESS); the display name is what makes it read
 * as "PixGallery" in the inbox. A local catcher such as Mailpit works too
 * (host localhost, port 1025, no user).
 */

type MailConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  fromName: string;
  fromAddress: string;
  replyTo?: string;
};

function config(): MailConfig {
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const user = process.env.SMTP_USER?.trim() || "";
  // Google shows app passwords in groups of four; the spaces aren't part of it.
  const pass = (process.env.SMTP_PASS ?? "").replace(/\s+/g, "");
  if (/gmail\.com$/i.test(host) && (!user || !pass)) {
    throw new Error("Email isn't configured: set SMTP_USER (your Gmail address) and SMTP_PASS (a Google app password) in backend/.env.");
  }
  return {
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    user,
    pass,
    fromName: process.env.SMTP_FROM_NAME?.trim() || "PixGallery",
    fromAddress: process.env.SMTP_FROM_ADDRESS?.trim() || user || "no-reply@pixgallery.local",
    replyTo: process.env.SMTP_REPLY_TO?.trim() || undefined,
  };
}

let cached: { key: string; transporter: Transporter } | null = null;

/** One pooled connection per configuration (rebuilt if the settings change). */
function transporterFor(cfg: MailConfig) {
  const key = `${cfg.host}:${cfg.port}:${cfg.user}`;
  if (cached?.key !== key) {
    cached = {
      key,
      transporter: nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        // 465 = TLS from the start; 587 = STARTTLS, which Gmail requires.
        secure: cfg.port === 465,
        requireTLS: cfg.port === 587,
        auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
        pool: true,
        maxConnections: 2,
      }),
    };
  }
  return cached.transporter;
}

let logo: Buffer | null | undefined;
function logoImage() {
  if (logo === undefined) {
    try {
      logo = readFileSync(path.join(process.cwd(), "src", "assets", "email-logo.png"));
    } catch {
      logo = null;
    }
  }
  return logo;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const frontendUrl = () => process.env.FRONTEND_URL ?? process.env.NEXT_PUBLIC_FRONTEND_URL ?? "http://localhost:3000";

// Brand palette (matches the site).
const C = { ivory: "#f7f5f0", stone: "#eceae5", ink: "#181818", muted: "#6e6d69", bronze: "#9a7b4f", line: "#e2ded6" };
const SERIF = "'Cormorant Garamond', 'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * Wraps content in the PixGallery email layout: logo + wordmark, a card on
 * the site's ivory background, and a footer. Table-based, inline-styled, so
 * it renders the same in Gmail, Outlook and Apple Mail.
 */
function layout({ preheader, body, hasLogo }: { preheader: string; body: string; hasLogo: boolean }) {
  const site = frontendUrl();
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>PixGallery</title>
</head>
<body style="margin:0;padding:0;background:${C.stone};-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${C.stone};">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;">
          <tr>
            <td align="center" style="padding:0 0 28px;">
              <a href="${site}" style="text-decoration:none;color:${C.ink};">
                ${
                  hasLogo
                    ? `<img src="cid:pixgallery-logo" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;border:0;width:44px;height:44px;" />`
                    : ""
                }
                <span style="display:inline-block;vertical-align:middle;margin-left:${hasLogo ? 12 : 0}px;font-family:${SERIF};font-size:30px;line-height:44px;color:${C.ink};letter-spacing:0.5px;">Pix<em style="font-style:italic;">Gallery</em></span>
              </a>
            </td>
          </tr>
          <tr>
            <td style="background:${C.ivory};border:1px solid ${C.line};padding:44px 40px;">
              ${body}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:28px 24px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted};">
              PixGallery · Photography, thoughtfully delivered<br />
              <a href="${site}" style="color:${C.muted};text-decoration:underline;">${escapeHtml(site.replace(/^https?:\/\//, ""))}</a>
              &nbsp;·&nbsp; © ${year} PixGallery
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function send({ to, subject, text, html }: { to: string; subject: string; text: string; html: string }) {
  const cfg = config();
  const image = logoImage();
  await transporterFor(cfg).sendMail({
    from: { name: cfg.fromName, address: cfg.fromAddress },
    to,
    replyTo: cfg.replyTo,
    subject,
    text,
    html,
    attachments: image ? [{ filename: "pixgallery.png", content: image, cid: "pixgallery-logo", contentDisposition: "inline" }] : [],
    headers: {
      // A unique id per message stops Gmail from folding codes into one thread.
      "X-Entity-Ref-ID": randomUUID(),
    },
  });
}

/** The six-digit verification code sent at sign-up and on "resend code". */
export async function sendOtpEmail(to: string, otp: string, name?: string) {
  const firstName = name?.trim().split(/\s+/)[0] || "there";
  const digits = otp
    .split("")
    .map(
      (d) =>
        `<td style="width:46px;height:58px;border:1px solid ${C.line};background:#ffffff;font-family:${SANS};font-size:28px;font-weight:600;color:${C.ink};text-align:center;">${escapeHtml(d)}</td>`,
    )
    .join(`<td style="width:8px;"></td>`);

  const body = `
    <p style="margin:0 0 6px;font-family:${SANS};font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${C.bronze};">Verify your email</p>
    <h1 style="margin:0 0 20px;font-family:${SERIF};font-size:34px;line-height:1.15;font-weight:400;color:${C.ink};">Welcome to <em>PixGallery</em>, ${escapeHtml(firstName)}.</h1>
    <p style="margin:0 0 28px;font-family:${SANS};font-size:15px;line-height:1.6;color:#3d3c39;">Enter this code to confirm it's you and finish setting up your account.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 12px;">
      <tr>${digits}</tr>
    </table>
    <p style="margin:0 0 32px;text-align:center;font-family:${SANS};font-size:13px;color:${C.muted};">The code expires in <strong style="color:${C.ink};">10 minutes</strong>.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</td></tr></table>
    <p style="margin:24px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted};">Didn't try to sign up? You can ignore this email: no account is activated without the code. Never share it with anyone, PixGallery will never ask you for it.</p>`;

  const text = [
    `Hi ${firstName},`,
    "",
    "Welcome to PixGallery. Your verification code is:",
    "",
    `    ${otp}`,
    "",
    "It expires in 10 minutes.",
    "",
    "Didn't try to sign up? You can ignore this email. Never share this code with anyone.",
    "",
    "— PixGallery",
    frontendUrl(),
  ].join("\n");

  await send({
    to,
    subject: `${otp} is your PixGallery verification code`,
    text,
    html: layout({ preheader: `Your verification code is ${otp}. It expires in 10 minutes.`, body, hasLogo: Boolean(logoImage()) }),
  });
}
