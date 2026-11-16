import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Server-authenticated API route for creating and deleting wishlist items.
 * Enforces ownership and RLS directly using the authenticated user's session.
 * Does NOT use service-role privileges for ordinary user operations.
 */

interface WishlistItemPayload {
  product_url?: string
  title?: string
  image_url?: string | null
  price?: string | null
  price_amount?: number | null
  price_currency?: string | null
  currency?: string | null
  category?: string | null
  sort_order?: number
}

function isValidHttpUrl(stringUrl: string): boolean {
  try {
    const parsed = new URL(stringUrl)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required to add wishlist items.' },
        { status: 401 }
      )
    }

    const body = (await req.json().catch(() => null)) as WishlistItemPayload | null
    if (!body || !body.title || typeof body.title !== 'string') {
      return NextResponse.json({ error: 'Product title is required.' }, { status: 400 })
    }

    const title = body.title.trim().substring(0, 250)
    if (title.length < 1) {
      return NextResponse.json({ error: 'Product title cannot be empty.' }, { status: 400 })
    }

    const rawUrl = body.product_url ? body.product_url.trim() : 'https://wishlink.me'
    if (!isValidHttpUrl(rawUrl)) {
      return NextResponse.json(
        { error: 'Invalid product URL. Only HTTP and HTTPS URLs are accepted.' },
        { status: 400 }
      )
    }

    // Canonical currency mapping (supports currency and price_currency aliases)
    const currency = (body.price_currency || body.currency || 'USD').trim().toUpperCase().substring(0, 10)

    // Parse numeric price amount safely
    let priceAmount: number | null = null
    if (typeof body.price_amount === 'number' && !isNaN(body.price_amount) && body.price_amount >= 0) {
      priceAmount = Math.round(body.price_amount * 100) / 100
    } else if (typeof body.price === 'string') {
      const match = body.price.replace(/,/g, '').match(/\d+(\.\d{1,2})?/)
      if (match) {
        const parsed = parseFloat(match[0])
        if (!isNaN(parsed) && parsed >= 0) {
          priceAmount = Math.round(parsed * 100) / 100
        }
      }
    }

    const rawPrice = body.price ? String(body.price).trim().substring(0, 50) : null
    const category = body.category ? String(body.category).trim().substring(0, 50) : 'All Gifts'
    const imageUrl = body.image_url && isValidHttpUrl(body.image_url) ? body.image_url.trim() : null
    const sortOrder = typeof body.sort_order === 'number' && !isNaN(body.sort_order) ? body.sort_order : 0

    const payload = {
      user_id: user.id,
      product_url: rawUrl,
      title,
      image_url: imageUrl,
      price: rawPrice,
      price_amount: priceAmount,
      price_currency: currency,
      category,
      sort_order: sortOrder,
      status: 'available',
    }

    // Insert under authenticated user's RLS policy
    const { data, error: insertError } = await supabase
      .from('wishlist_items')
      .insert(payload)
      .select()
      .single()

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message || 'Failed to insert wishlist item.' },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true, item: data }, { status: 201 })
  } catch (err: unknown) {
    const error = err as Error
    return NextResponse.json(
      { error: error?.message || 'Server error processing wishlist item.' },
      { status: 500 }
    )
  }
}

export async function DELETE(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required to delete wishlist items.' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const itemId = searchParams.get('id')

    if (!itemId) {
      return NextResponse.json({ error: 'Item ID is required.' }, { status: 400 })
    }

    // Delete item with strict owner equality enforced by query and RLS
    const { error: delError } = await supabase
      .from('wishlist_items')
      .delete()
      .eq('id', itemId)
      .eq('user_id', user.id)

    if (delError) {
      return NextResponse.json(
        { error: delError.message || 'Failed to delete wishlist item.' },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err: unknown) {
    const error = err as Error
    return NextResponse.json(
      { error: error?.message || 'Server error deleting wishlist item.' },
      { status: 500 }
    )
  }
}
