/**
 * Wishlink Responsive Email Templates
 * Supports English and Bangla with responsive HTML layout and plain-text fallbacks.
 */

export interface WelcomeEmailParams {
  recipientEmail: string
  displayName?: string | null
  dashboardUrl: string
  locale?: 'en' | 'bn'
}

export function generateWelcomeEmail({
  displayName,
  dashboardUrl,
  locale = 'en',
}: WelcomeEmailParams): { subject: string; html: string; text: string } {
  const isBangla = locale === 'bn'
  const name = displayName?.trim() || (isBangla ? 'বন্ধু' : 'there')

  if (isBangla) {
    const subject = 'উইশলিংকে স্বাগতম — আপনার পছন্দের উইশলিস্ট শুরু হোক!'
    const text = `স্বাগতম ${name}!

আপনার পছন্দের উপহারগুলো পাওয়ার সেরা মাধ্যম উইশলিংক।

যেকোনো আন্তর্জাতিক ও দেশীয় ই-কমার্স শপ থেকে আপনার পছন্দের সামগ্রী যুক্ত করুন, এবং একটি মাত্র নিরাপদ লিংক আপনার প্রিয়জনদের সাথে শেয়ার করুন।

উইশলিংকের মাধ্যমে আপনার সঠিক আবাসিক ঠিকানা কাউকে সরাসরি প্রকাশ না করেই উপহার গ্রহণ করতে পারবেন, এবং উপহারের পুনরাবৃত্তি রোধ হবে।

আপনার উইশলিস্ট শুরু করতে নিচের লিংকে প্রবেশ করুন:
${dashboardUrl}

ধন্যবাদ,
উইশলিংক টিম`

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; background-color: #FAF8F5; color: #1E1B18; margin: 0; padding: 24px; line-height: 1.6;">
  <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; border: 1px solid #E6E0D6; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
    <div style="margin-bottom: 24px;">
      <span style="font-family: Georgia, serif; font-size: 24px; font-weight: bold; color: #1E1B18;">Wishlink</span>
    </div>
    <h1 style="font-family: Georgia, serif; font-size: 22px; color: #1E1B18; margin-top: 0;">স্বাগতম ${name}!</h1>
    <p style="font-size: 14px; color: #4B463E;">আপনার পছন্দের উপহারগুলো পাওয়ার এক আধুনিক ও গোপনীয় উপায়।</p>
    <div style="background-color: #FAF8F5; border-radius: 16px; padding: 20px; margin: 24px 0; border: 1px solid #E6E0D6;">
      <h3 style="font-size: 14px; margin-top: 0; color: #1E1B18;">সহজ ৩টি ধাপ:</h3>
      <ol style="font-size: 13px; color: #4B463E; padding-left: 20px; margin-bottom: 0;">
        <li style="margin-bottom: 8px;"><strong>পণ্য যোগ করুন:</strong> যেকোনো অনলাইন শপ থেকে ৩টি আইটেম যোগ করুন।</li>
        <li style="margin-bottom: 8px;"><strong>ঠিকানা সেভ করুন:</strong> আপনার আবাসিক ঠিকানা নিরাপদ রাখুন।</li>
        <li><strong>লিংক শেয়ার করুন:</strong> বন্ধুদের সাথে আপনার ইউনিক হ্যান্ডেল শেয়ার করুন।</li>
      </ol>
    </div>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${dashboardUrl}" style="background-color: #1E1B18; color: #FFFFFF; padding: 14px 28px; border-radius: 14px; text-decoration: none; font-size: 14px; font-weight: 600; display: inline-block;">উইশলিস্ট ড্যাশবোর্ড খুলুন</a>
    </div>
    <hr style="border: none; border-top: 1px solid #E6E0D6; margin: 24px 0;">
    <p style="font-size: 11px; color: #8C8273; text-align: center; margin: 0;">© Wishlink · জিরো-অ্যাড্রেস লিক গ্যারান্টি</p>
  </div>
</body>
</html>`

    return { subject, html, text }
  }

  // Default: English
  const subject = 'Welcome to Wishlink — Your universal wishlist starts here!'
  const text = `Welcome to Wishlink, ${name}!

Your favorite things deserve a better way to be gifted.

Create your universal wishlist, add products from any store worldwide, and share one simple link with friends and family.

With Wishlink, you avoid duplicate gifts while keeping total control over your home delivery address.

Here is how to get started:
1. Add your first 3 gifts from any online shop or atelier.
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
  <title>${subject}</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; background-color: #FAF8F5; color: #1E1B18; margin: 0; padding: 24px; line-height: 1.6;">
  <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; border: 1px solid #E6E0D6; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
    <div style="margin-bottom: 24px;">
      <span style="font-family: Georgia, serif; font-size: 24px; font-weight: bold; color: #1E1B18; letter-spacing: -0.5px;">Wishlink</span>
    </div>
    <h1 style="font-family: Georgia, serif; font-size: 22px; color: #1E1B18; margin-top: 0;">Welcome, ${name}!</h1>
    <p style="font-size: 14px; color: #4B463E;">Your favorite things deserve a better way to be gifted. Create an aesthetic wishlist with items from any shop in the world, without publicly exposing your home address.</p>
    
    <div style="background-color: #FAF8F5; border-radius: 16px; padding: 20px; margin: 24px 0; border: 1px solid #E6E0D6;">
      <h3 style="font-size: 14px; margin-top: 0; color: #1E1B18;">3 quick steps to your first wishlist:</h3>
      <ol style="font-size: 13px; color: #4B463E; padding-left: 20px; margin-bottom: 0;">
        <li style="margin-bottom: 8px;"><strong>Add your first 3 items:</strong> Paste links from Amazon, Etsy, Apple, or local boutiques.</li>
        <li style="margin-bottom: 8px;"><strong>Save your delivery address:</strong> Saved privately and disclosed strictly with your per-gift consent.</li>
        <li><strong>Share your universal handle:</strong> Send your link to friends, family, or social bio.</li>
      </ol>
    </div>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${dashboardUrl}" style="background-color: #1E1B18; color: #FFFFFF; padding: 14px 28px; border-radius: 14px; text-decoration: none; font-size: 14px; font-weight: 600; display: inline-block;">Open My Dashboard</a>
    </div>

    <hr style="border: none; border-top: 1px solid #E6E0D6; margin: 24px 0;">
    <p style="font-size: 11px; color: #8C8273; text-align: center; margin: 0;">
      © Wishlink · Zero-address leak universal registry
    </p>
  </div>
</body>
</html>`

  return { subject, html, text }
}
