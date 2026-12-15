import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const [
      { data: profile, error: profileErr },
      { data: items, error: itemsErr },
      { data: addresses, error: addrErr },
      { data: notifications, error: notifErr },
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, username, pet_name, avatar_url, bio, surprise_mode, onboarding_completed, preferred_locale, visibility, allow_indexing, accepting_gifts, created_at'
        )
        .eq('id', user.id)
        .maybeSingle(),
      supabase
        .from('wishlist_items')
        .select(
          'id, product_url, title, image_url, price, price_amount, price_currency, category, priority, notes, sort_order, status, created_at'
        )
        .eq('user_id', user.id)
        .order('sort_order', { ascending: true }),
      supabase
        .from('addresses')
        .select(
          'id, label, full_address, recipient_name, street_line_1, street_line_2, city, region, postal_code, country, phone, delivery_notes, is_default, priority, created_at'
        )
        .eq('user_id', user.id)
        .order('priority', { ascending: true }),
      supabase
        .from('notifications')
        .select(
          'id, reservation_id, notification_type, created_at, read_at, gift_reservations(id, status, is_anonymous, gifter_contact, reserved_at, disclosed_at, sent_at, completed_at, cancelled_at, expires_at)'
        )
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ])

    if (profileErr || itemsErr || addrErr || notifErr) {
      return NextResponse.json(
        { error: 'Unable to compile full account export right now.' },
        { status: 500 }
      )
    }

    const exportPayload = {
      exported_at: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email ?? null,
        created_at: user.created_at ?? null,
      },
      profile: profile ?? null,
      wishlist_items: items ?? [],
      addresses: addresses ?? [],
      gift_activity: notifications ?? [],
    }

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="wishlink-account-export.json"',
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Export failed.' }, { status: 500 })
  }
}
