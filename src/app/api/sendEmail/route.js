import { Resend } from 'resend';

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export async function POST(req) {
  let input;
  try {
    input = await req.json();
  } catch {
    return Response.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const limits = { name: 100, email: 254, message: 5000, captchaToken: 2048 };
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.entries(limits).some(([key, limit]) =>
        typeof input[key] !== 'string' || !input[key].trim() || input[key].length > limit)) {
    return Response.json({ error: 'Nama, email, pesan, dan CAPTCHA wajib diisi sesuai batas panjang.' }, { status: 400 });
  }

  const name = input.name.trim();
  const email = input.email.trim();
  const message = input.message.trim();
  const captchaToken = input.captchaToken.trim();
  if (/[\r\n\u0000]/.test(name) ||
      !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/.test(email)) {
    return Response.json({ error: 'Nama atau alamat email tidak valid.' }, { status: 400 });
  }

  if (!process.env.RESEND_API_KEY || !process.env.TURNSTILE_SECRET_KEY ||
      !process.env.EMAIL_FROM || !process.env.EMAIL_TO) {
    return Response.json({ error: 'Layanan email belum tersedia.' }, { status: 503 });
  }

  try {
    const recaptchaResponse = await fetch(
      `https://challenges.cloudflare.com/turnstile/v0/siteverify`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: process.env.TURNSTILE_SECRET_KEY, response: captchaToken }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!recaptchaResponse.ok) {
      return Response.json({ error: 'Layanan CAPTCHA sedang tidak tersedia.' }, { status: 502 });
    }
    const recaptchaData = await recaptchaResponse.json();

    if (recaptchaData.success !== true) {
      return new Response(JSON.stringify({ error: 'Verifikasi CAPTCHA gagal. Silakan coba lagi.' }), { status: 400 });
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message).replace(/\r?\n/g, '<br />');
    const mailto = escapeHtml(`mailto:${encodeURIComponent(email)}`);
    const html = `
      <div style="background-color: #f9fafb; padding: 40px 10px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #111827;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); border: 1px solid #e5e7eb;">
          
          <!-- Header -->
          <div style="background-color: #111827; padding: 32px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.025em; text-transform: uppercase;">
              New Inquiry
            </h1>
            <p style="color: #9ca3af; margin-top: 8px; font-size: 14px;">Incoming message from your portfolio website</p>
          </div>

          <!-- Body -->
          <div style="padding: 40px;">
            
            <div style="margin-bottom: 32px;">
              <label style="display: block; font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Sender Name</label>
              <div style="font-size: 18px; font-weight: 600; color: #111827;">${safeName}</div>
            </div>

            <div style="margin-bottom: 32px;">
              <label style="display: block; font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Email Address</label>
              <a href="${mailto}" style="font-size: 16px; color: #2563eb; text-decoration: none; font-weight: 500;">
                ${safeEmail}
              </a>
            </div>

            <div style="border-top: 1px solid #f3f4f6; padding-top: 32px;">
              <label style="display: block; font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 12px;">Message Content</label>
              <div style="background-color: #f3f4f6; padding: 24px; border-radius: 12px; font-size: 16px; line-height: 1.6; color: #374151; white-space: pre-wrap;">
                ${safeMessage}
              </div>
            </div>

            <div style="margin-top: 40px; text-align: center;">
              <a href="${mailto}" style="display: inline-block; background-color: #111827; color: #ffffff; padding: 16px 32px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 16px;">
                Reply Directly
              </a>
            </div>

          </div>

          <!-- Footer -->
          <div style="background-color: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #f3f4f6;">
            <p style="margin: 0; font-size: 12px; color: #9ca3af;">
              Sent via nanangmarvin.my.id
            </p>
          </div>

        </div>
      </div>
    `;

    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: process.env.EMAIL_TO,
      subject: `Pesan dari ${name}`,
      html,
    });

    if (error) {
      return Response.json({ error: 'Gagal mengirim email. Silakan coba lagi.' }, { status: 502 });
    }
    return Response.json({ success: true });
  } catch (error) {
    console.error('Email API request failed:', error instanceof Error ? error.name : 'UnknownError');
    return new Response(JSON.stringify({ error: 'Gagal mengirim email' }), { status: 500 });
  }
}
