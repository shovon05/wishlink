/**
 * Wishlink Responsive Email Templates
 * Supports English and Bangla with responsive HTML layout and plain-text fallbacks.
 * Never embeds residential addresses, phone numbers, or secret bearer tokens.
 */

export interface WelcomeEmailParams {
  recipientEmail: string
  displayName?: string | null
  name?: string | null
  dashboardUrl: string
  locale?: 'en' | 'bn' | string
}

export type ReservationLifecycleEmailType =
  | 'gift_reserved'
  | 'gift_approved'
  | 'gift_declined'
  | 'gift_revoked'
  | 'gift_sent'
  | 'gift_completed'
  | 'pending_reminder_24h'
  | 'pending_reminder_72h'

export interface ReservationLifecycleEmailParams {
  type: ReservationLifecycleEmailType
  recipientEmail: string
  actionUrl: string
  itemTitle?: string | null
  gifterName?: string | null
  recipientName?: string | null
  isSurprise?: boolean
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function wrapEmailLayout(title: string, bodyHtml: string, footerNote: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; background-color: #F6F8F7; color: #233C4B; margin: 0; padding: 24px; line-height: 1.6;">
  <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; border: 1px solid #D3DFE0; overflow: hidden; box-shadow: 0 4px 16px rgba(35,60,75,0.06);">
    <div style="height: 4px; background: linear-gradient(90deg, #233C4B, #5F9B8C, #A0C382, #FAC846, #FF7D2D);"></div>
    <div style="padding: 28px;">
      <div style="margin-bottom: 20px;">
        <span style="font-family: Georgia, serif; font-size: 22px; font-weight: bold; color: #233C4B;">Wishlink</span>
      </div>
      ${bodyHtml}
      <hr style="border: none; border-top: 1px solid #D3DFE0; margin: 24px 0;">
      <p style="font-size: 11px; color: #4D6978; margin: 0;">${escapeHtml(footerNote)}</p>
    </div>
  </div>
</body>
</html>`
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

আপনার পছন্দের উপহারগুলো পাওয়ার এক আধুনিক ও গোপনীয় উপায়।

Wishlink-এ আপনার উইশলিস্ট তৈরি করুন, যেকোনো দোকান থেকে আইটেম যোগ করুন এবং বন্ধুদের সাথে একটি সহজ লিংক শেয়ার করুন।

শুরু করার সহজ ৩টি ধাপ:
1. আপনার প্রথম ৩টি পছন্দের পণ্য যোগ করুন।
2. আপনার ডেলিভারি ঠিকানা প্রাইভেটভাবে সেভ করুন।
3. আপনার উইশলিস্ট লিংক শেয়ার করুন এবং প্রতিটি উপহারের জন্য আলাদাভাবে ঠিকানা অনুমোদন করুন।

ড্যাশবোর্ড লিংক: ${dashboardUrl}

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
      <p style="font-size: 14px; color: #325062;">আপনার পছন্দের উপহারগুলো পাওয়ার এক আধুনিক ও গোপনীয় উপায়।</p>
      <div style="background-color: #EAF0F0; border-radius: 16px; padding: 20px; margin: 24px 0; border: 1px solid #D3DFE0;">
        <h3 style="font-size: 14px; margin-top: 0; color: #233C4B;">সহজ ৩টি ধাপ:</h3>
        <ol style="font-size: 13px; color: #325062; padding-left: 20px; margin-bottom: 0;">
          <li style="margin-bottom: 8px;"><strong>পণ্য যোগ করুন:</strong> যেকোনো অনলাইন শপ থেকে ৩টি আইটেম যোগ করুন।</li>
          <li style="margin-bottom: 8px;"><strong>ঠিকানা সেভ করুন:</strong> আপনার আবাসিক ঠিকানা প্রাইভেটভাবে রাখুন।</li>
          <li><strong>লিংক শেয়ার করুন:</strong> প্রতিটি অনুরোধের পর আপনার অনুমতি সাপেক্ষে ঠিকানা শেয়ার করুন।</li>
        </ol>
      </div>
      <div style="text-align: center; margin: 32px 0;">
        <a href="${safeHtmlDashboardUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 14px 28px; border-radius: 14px; text-decoration: none; font-size: 14px; font-weight: 600; display: inline-block; border: 1px solid rgba(95,155,140,0.4);">উইশলিস্ট ড্যাশবোর্ড খুলুন</a>
      </div>
      <hr style="border: none; border-top: 1px solid #D3DFE0; margin: 24px 0;">
      <p style="font-size: 11px; color: #4D6978; text-align: center; margin: 0;">© Wishlink · অনুমতি-ভিত্তিক প্রাইভেসি প্রোটোকল</p>
    </div>
  </div>
</body>
</html>`

    return { subject, html, text }
  }

  const subject = 'Welcome to Wishlink — Your universal wishlist starts here!'
  const text = `Welcome to Wishlink, ${rawName}!

Your favorite things deserve a better way to be gifted.

Create your universal wishlist, add products from any store worldwide, and share one simple link with friends and family.

With Wishlink, you avoid duplicate gifts while keeping total control over when and with whom your delivery address is shared.

Here is how to get started:
1. Add your first 3 gifts from any online shop or boutique.
2. Save your delivery address in your private settings.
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
      <p style="font-size: 14px; color: #325062;">Your favorite things deserve a better way to be gifted. Create an organized wishlist with items from any shop in the world, without publicly posting your home address.</p>

      <div style="background-color: #EAF0F0; border-radius: 16px; padding: 20px; margin: 24px 0; border: 1px solid #D3DFE0;">
        <h3 style="font-size: 14px; margin-top: 0; color: #233C4B;">3 quick steps to your first wishlist:</h3>
        <ol style="font-size: 13px; color: #325062; padding-left: 20px; margin-bottom: 0;">
          <li style="margin-bottom: 8px;"><strong>Add your first 3 items:</strong> Paste links from Amazon, Etsy, Apple, or local boutiques.</li>
          <li style="margin-bottom: 8px;"><strong>Save your delivery address:</strong> Stored privately and disclosed strictly with your per-gift consent.</li>
          <li><strong>Share your universal handle:</strong> Send your link to friends, family, or social bio.</li>
        </ol>
      </div>

      <div style="text-align: center; margin: 32px 0;">
        <a href="${safeHtmlDashboardUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 14px 28px; border-radius: 14px; text-decoration: none; font-size: 14px; font-weight: 600; display: inline-block; border: 1px solid rgba(95,155,140,0.4);">Open My Dashboard</a>
      </div>

      <hr style="border: none; border-top: 1px solid #D3DFE0; margin: 24px 0;">
      <p style="font-size: 11px; color: #4D6978; text-align: center; margin: 0;">
        © Wishlink · Per-request address privacy
      </p>
    </div>
  </div>
</body>
</html>`

  return { subject, html, text }
}

export function generateReservationLifecycleEmail(params: ReservationLifecycleEmailParams): {
  subject: string
  html: string
  text: string
} {
  const safeUrl = escapeHtml(params.actionUrl)
  const rawTitle = params.isSurprise ? 'a mystery gift' : params.itemTitle?.trim() || 'a wishlist gift'
  const safeTitle = escapeHtml(rawTitle)
  const rawGifter = params.gifterName?.trim() || 'Someone'
  const safeGifter = escapeHtml(rawGifter)
  const rawRecipient = params.recipientName?.trim() || 'the recipient'
  const safeRecipient = escapeHtml(rawRecipient)
  const footer = '© Wishlink · Addresses and secret ticket tokens are never included in emails.'

  switch (params.type) {
    case 'gift_reserved': {
      const subject = 'Someone reserved a gift on your Wishlink!'
      const text = `${rawGifter} reserved ${params.isSurprise ? 'a gift' : `"${rawTitle}"`} from your wishlist. Review the request and approve delivery details in your dashboard (pending requests expire in 7 days): ${params.actionUrl}`
      const html = wrapEmailLayout(
        subject,
        `<h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">Someone reserved a gift!</h2>
         <p style="font-size: 14px; color: #325062;"><strong>${safeGifter}</strong> just reserved <strong>${params.isSurprise ? 'a mystery gift' : `"${safeTitle}"`}</strong> from your wishlist.</p>
         <p style="font-size: 13px; color: #4D6978;">${params.isSurprise ? 'Surprise Mode is active, so the item title stays hidden.' : 'Review their request and choose which delivery fields to approve within 7 days.'}</p>
         <div style="margin-top: 22px;"><a href="${safeUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 12px 22px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 13px; display: inline-block;">Review Request &amp; Choose Address</a></div>`,
        footer
      )
      return { subject, html, text }
    }
    case 'gift_approved': {
      const subject = `${rawRecipient} approved delivery details for your gift`
      const text = `${rawRecipient} approved shipping details for "${rawTitle}". Open your saved Wishlink ticket in the browser you reserved from to view the address and merchant link: ${params.actionUrl}`
      const html = wrapEmailLayout(
        subject,
        `<h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">Delivery details approved</h2>
         <p style="font-size: 14px; color: #325062;"><strong>${safeRecipient}</strong> shared delivery instructions for <strong>&ldquo;${safeTitle}&rdquo;</strong>.</p>
         <p style="font-size: 13px; color: #4D6978;">For privacy, delivery addresses are never placed in emails. Open your saved private ticket link to view the address and purchase link.</p>
         <div style="margin-top: 22px;"><a href="${safeUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 12px 22px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 13px; display: inline-block;">Open Ticket Page</a></div>`,
        footer
      )
      return { subject, html, text }
    }
    case 'gift_declined': {
      const subject = `Update on your gift request for ${rawRecipient}`
      const text = `Your gift request for "${rawTitle}" on ${rawRecipient}'s wishlist was declined or cancelled, and the item was returned to their wishlist. Ticket status: ${params.actionUrl}`
      const html = wrapEmailLayout(
        subject,
        `<h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">Gift request declined</h2>
         <p style="font-size: 14px; color: #325062;"><strong>${safeRecipient}</strong> declined or cancelled the reservation for <strong>&ldquo;${safeTitle}&rdquo;</strong>.</p>
         <p style="font-size: 13px; color: #4D6978;">No address was disclosed, and the item has returned to the wishlist.</p>`,
        footer
      )
      return { subject, html, text }
    }
    case 'gift_revoked': {
      const subject = `Address access revoked on your Wishlink ticket`
      const text = `${rawRecipient} revoked address disclosure for "${rawTitle}". Further address retrieval from Wishlink is now blocked.`
      const html = wrapEmailLayout(
        subject,
        `<h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">Address access revoked</h2>
         <p style="font-size: 14px; color: #325062;"><strong>${safeRecipient}</strong> revoked delivery address access on the ticket for <strong>&ldquo;${safeTitle}&rdquo;</strong>.</p>`,
        footer
      )
      return { subject, html, text }
    }
    case 'gift_sent': {
      const subject = 'Your reserved gift was marked as sent!'
      const text = `${rawGifter} marked ${params.isSurprise ? 'a reserved gift' : `"${rawTitle}"`} as sent. Delivery details were automatically sealed. Confirm receipt once it arrives: ${params.actionUrl}`
      const html = wrapEmailLayout(
        subject,
        `<h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">A gift is on the way!</h2>
         <p style="font-size: 14px; color: #325062;"><strong>${safeGifter}</strong> reported that <strong>${params.isSurprise ? 'your mystery gift' : `"${safeTitle}"`}</strong> has been ordered/sent.</p>
         <p style="font-size: 13px; color: #4D6978;">This is a gifter-reported update. Once your package arrives, mark it received in your dashboard.</p>
         <div style="margin-top: 22px;"><a href="${safeUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 12px 22px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 13px; display: inline-block;">View Gift Activity</a></div>`,
        footer
      )
      return { subject, html, text }
    }
    case 'gift_completed': {
      const subject = `${rawRecipient} confirmed receiving your gift!`
      const text = `${rawRecipient} marked "${rawTitle}" as received. Thank you for gifting with Wishlink!`
      const html = wrapEmailLayout(
        subject,
        `<h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">Gift received — thank you!</h2>
         <p style="font-size: 14px; color: #325062;"><strong>${safeRecipient}</strong> confirmed that <strong>&ldquo;${safeTitle}&rdquo;</strong> arrived safely.</p>`,
        footer
      )
      return { subject, html, text }
    }
    case 'pending_reminder_24h':
    case 'pending_reminder_72h': {
      const hours = params.type === 'pending_reminder_24h' ? '24 hours' : '72 hours'
      const subject = `Reminder: Gift request waiting for your review (${hours})`
      const text = `${rawGifter} reserved ${params.isSurprise ? 'a gift' : `"${rawTitle}"`} over ${hours} ago and is waiting for delivery instructions. Approve or decline in your dashboard before the 7-day hold expires: ${params.actionUrl}`
      const html = wrapEmailLayout(
        subject,
        `<h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">Pending gift request reminder</h2>
         <p style="font-size: 14px; color: #325062;"><strong>${safeGifter}</strong> reserved <strong>${params.isSurprise ? 'a mystery gift' : `"${safeTitle}"`}</strong> over ${hours} ago.</p>
         <p style="font-size: 13px; color: #4D6978;">Unreviewed reservations expire automatically after 7 days. Approve a destination or decline to release the item.</p>
         <div style="margin-top: 22px;"><a href="${safeUrl}" style="background-color: #233C4B; color: #F6F8F7; padding: 12px 22px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 13px; display: inline-block;">Review Request</a></div>`,
        footer
      )
      return { subject, html, text }
    }
  }
}

export const getWelcomeEmail = generateWelcomeEmail
