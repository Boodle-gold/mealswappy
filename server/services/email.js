const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false, // true for 465, false for other ports (STARTTLS)
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/**
 * Send a verification email with a 6-digit code.
 * @param {string} to   Recipient email address
 * @param {string} code 6-digit verification code
 */
async function sendVerificationEmail(to, code) {
  const mailOptions = {
    from: process.env.EMAIL_FROM || '"MealBood" <noreply@mealbood.com>',
    to,
    subject: 'MealBood — Verify Your Account',
    text: `Your MealBood verification code is: ${code}\n\nThis code expires in 15 minutes.\n\nIf you didn't create an account, you can ignore this email.`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <h2 style="color: #E77500; margin-bottom: 8px;">MealBood</h2>
        <p style="color: #333; font-size: 16px;">Your verification code is:</p>
        <div style="background: #f5f5f5; border-radius: 8px; padding: 24px; text-align: center; margin: 24px 0;">
          <span style="font-size: 36px; font-weight: 700; letter-spacing: 8px; color: #111;">${code}</span>
        </div>
        <p style="color: #666; font-size: 14px;">This code expires in 15 minutes.</p>
        <p style="color: #999; font-size: 12px; margin-top: 32px;">If you didn't create an account, you can safely ignore this email.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

module.exports = { sendVerificationEmail };
