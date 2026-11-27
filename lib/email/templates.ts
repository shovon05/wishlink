/**
 * Wishlink Responsive Email Templates
 * Supports English and Bangla with responsive HTML layout and plain-text fallbacks.
 */

export interface WelcomeEmailParams {
  recipientEmail: string
  displayName?: string | null
  name?: string | null
  dashboardUrl: string
  locale?: 'en' | 'bn' | string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function generateWelcomeEmail(params: WelcomeEmailParams): {
  subject: string
  html: string
  text: string
} {
  const isBangla = params.locale === 'bn'
  const rawName = (params.name || params.displayName)?.trim() || (isBangla ? 'বন্ধু' : 'there')
  const safeHtmlName = escapeHtml(rawName)
  const dashboardUrl = params.dashboardUrl
  const safeHtmlDashboardUrl = escapeHtml(dashboardUrl)

  if (isBangla) {
    const subject = 'উইশলিংকে স্বাগতম — আপনার ইউনিভার্সাল উইশলিস্ট শুরু করুন!'
    const text = `স্বাগতম ${rawName}!

আপনার পছন্দের উপহারগুলো পাওয়ার এক আধুনিক ও গোপনীয় উপায়।

Wishlink-এ আপনার উইশলিস্ট তৈরি করুন, যেকোনো দোকান থেকে আইটেম যোগ করুন এবং বন্ধুদের সাথে একটি সহজ লিংক শেয়ার করুন।

শুরু করার সহজ ৩টি ধাপ:
1. আপনার প্রথম ৩টি পছন্দের পণ্য যোগ করুন।
2. আপনার নিরাপদ ডেলিভারি ঠিকানা সেট করুন।
3. আপনার উইশলিস্ট লিংক শেয়ার করুন।

ড্যাশবোর্ড লিঙ্ক: ${dashboardUrl}

শুভেচ্ছান্তে,
Wishlink টিম`

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; background-color: #F6F8F7; color: #233C4B; margin: 0; padding: 24px; line-height: 1.6;">
  <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; border: 1px solid #D3DFE0; overflow: hidden; box-shadow: 0 4px 16px rgba(35,60,75,0.06);">
    <div style="height: 4px; background: linear-gradient(90deg, #233C4B, #5F9B8C, #A0C382, #FAC846, #FF7D2D);"></div>
    <div style="padding: 32px;">
      <div style="margin-bottom: 24px;">
        <span style="font-family: Georgia, serif; font-size: 24px; font-weight: bold; color: #233C4B;">Wishlink</span>
      </div>
      <h1 style="font-family: Georgia, serif; font-size: 22px; color: #233C4B; margin-top: 0;">স্বাগতম ${safeHtmlName}!</h1>
      <p style="font-size: 14px; color: #325062;">আপনার পছন্দের উপহারগুলো পাওয়ার এক আধুনিক ও গোপনীয় উপায়।</p>
      <div style="background-color: #EAF0F0; border-radius: 16px; padding: 20px; margin: 24px 0; border: 1px solid #D3DFE0;">
        <h3 style="font-size: 14px; margin-top: 0; color: #233C4B;">সহজ ৩টি ধাপ:</h3>
        <ol style="font-size: 13px; color: #325062; padding-left: 20px; margin-bottom: 0;">
          <li style="margin-bottom: 8px;"><strong>পণ্য যোগ করুন:</strong> যেকোনো অনলাইন শপ থেকে ৩টি আইটেম যোগ করুন।</li>
          <li style="margin-bottom: 8px;"><strong>ঠিকানা সেভ করুন:</strong> আপনার আবাসিক ঠিকানা নিরাপদ রাখুন।</li>
          <li><strong>লিংক শেয়ার করুন:</strong> বন্ধুদের সাথে আপনার ইউনিক হ্যান্ডেল শেয়ার করুন।</li>
        </ol>
      </div>
      <div style="text-align: center; margin: 32px 0;">
        <a href="${safeHtmlDashboardUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 14px 28px; border-radius: 14px; text-decoration: none; font-size: 14px; font-weight: 600; display: inline-block; border: 1px solid rgba(95,155,140,0.4);">উইশলিস্ট ড্যাশবোর্ড খুলুন</a>
      </div>
      <hr style="border: none; border-top: 1px solid #D3DFE0; margin: 24px 0;">
      <p style="font-size: 11px; color: #4D6978; text-align: center; margin: 0;">© Wishlink · জিরো-অ্যাড্রেস লিক গ্যারান্টি</p>
    </div>
  </div>
</body>
</html>`

    return { subject, html, text }
  }

  // Default: English
  const subject = 'Welcome to Wishlink — Your universal wishlist starts here!'
  const text = `Welcome to Wishlink, ${rawName}!

Your favorite things deserve a better way to be gifted.

Create your universal wishlist, add products from any store worldwide, and share one simple link with friends and family.

With Wishlink, you avoid duplicate gifts while keeping total control over your home delivery address.

Here is how to get started:
1. Add your first 3 gifts from any online shop or boutique.
2. Save your confidential delivery address in your private settings.
3. Share your unique link with friends and family.

Open your dashboard to start:
${dashboardUrl}

Warmly,
The Wishlink Team`

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; background-color: #F6F8F7; color: #233C4B; margin: 0; padding: 24px; line-height: 1.6;">
  <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; border: 1px solid #D3DFE0; overflow: hidden; box-shadow: 0 4px 16px rgba(35,60,75,0.06);">
    <div style="height: 4px; background: linear-gradient(90deg, #233C4B, #5F9B8C, #A0C382, #FAC846, #FF7D2D);"></div>
    <div style="padding: 32px;">
      <div style="margin-bottom: 24px;">
        <span style="font-family: Georgia, serif; font-size: 24px; font-weight: bold; color: #233C4B; letter-spacing: -0.5px;">Wishlink</span>
      </div>
      <h1 style="font-family: Georgia, serif; font-size: 22px; color: #233C4B; margin-top: 0;">Welcome, ${safeHtmlName}!</h1>
      <p style="font-size: 14px; color: #325062;">Your favorite things deserve a better way to be gifted. Create an organized wishlist with items from any shop in the world, without publicly exposing your home address.</p>

      <div style="background-color: #EAF0F0; border-radius: 16px; padding: 20px; margin: 24px 0; border: 1px solid #D3DFE0;">
        <h3 style="font-size: 14px; margin-top: 0; color: #233C4B;">3 quick steps to your first wishlist:</h3>
        <ol style="font-size: 13px; color: #325062; padding-left: 20px; margin-bottom: 0;">
          <li style="margin-bottom: 8px;"><strong>Add your first 3 items:</strong> Paste links from Amazon, Etsy, Apple, or local boutiques.</li>
          <li style="margin-bottom: 8px;"><strong>Save your delivery address:</strong> Saved privately and disclosed strictly with your per-gift consent.</li>
          <li><strong>Share your universal handle:</strong> Send your link to friends, family, or social bio.</li>
        </ol>
      </div>

      <div style="text-align: center; margin: 32px 0;">
        <a href="${safeHtmlDashboardUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 14px 28px; border-radius: 14px; text-decoration: none; font-size: 14px; font-weight: 600; display: inline-block; border: 1px solid rgba(95,155,140,0.4);">Open My Dashboard</a>
      </div>

      <hr style="border: none; border-top: 1px solid #D3DFE0; margin: 24px 0;">
      <p style="font-size: 11px; color: #4D6978; text-align: center; margin: 0;">
        © Wishlink · Zero-address leak universal registry
      </p>
    </div>
  </div>
</body>
</html>`

  return { subject, html, text }
}

export const getWelcomeEmail = generateWelcomeEmail
