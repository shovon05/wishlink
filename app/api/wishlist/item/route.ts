import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parsePriceString } from '@/lib/currency'
import { isValidUuid } from '@/lib/username-utils'

/**
 * Server-authenticated API route for creating, updating, and deleting wishlist items.
 * Enforces ownership and RLS directly using the authenticated user's session.
 * Does NOT use service-role privileges for ordinary user operations.
 */

interface WishlistItemPayload {
  id?: string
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

function getSafeDbErrorMessage(
  dbError: { code?: string; message?: string },
  fallback: string
): string {
  if (dbError.code === '42501') {
    return 'Permission denied for this wishlist operation.'
  }
  if (dbError.code === '23505') {
    return 'A duplicate record conflict occurred.'
  }
  if (dbError.code === 'PGRST116') {
    return 'Wishlist item not found.'
  }
  if (process.env.NODE_ENV !== 'production' && dbError.message) {
    return dbError.message
  }
  return fallback
}

function normalizePriceAndCurrency(body: WishlistItemPayload) {
  const rawPrice = body.price ? String(body.price).trim().substring(0, 50) : null
  const explicitCurrency = (body.price_currency || body.currency || '').trim().toUpperCase().substring(0, 10)
  const parsedPrice = parsePriceString(rawPrice)

  let priceAmount: number | null = null
  if (typeof body.price_amount === 'number' && !isNaN(body.price_amount) && body.price_amount >= 0) {
    priceAmount = Math.round(body.price_amount * 100) / 100
  } else if (parsedPrice.amount !== null) {
    priceAmount = Math.round(parsedPrice.amount * 100) / 100
  }

  const currency = explicitCurrency || parsedPrice.currency || 'USD'

  return { rawPrice, priceAmount, currency }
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

    const rawUrl = body.product_url && body.product_url.trim()
      ? body.product_url.trim()
      : 'https://wishlink.me'
    if (!isValidHttpUrl(rawUrl)) {
      return NextResponse.json(
        { error: 'Invalid product URL. Only HTTP and HTTPS URLs are accepted.' },
        { status: 400 }
      )
    }

    const { rawPrice, priceAmount, currency } = normalizePriceAndCurrency(body)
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

    const { data, error: insertError } = await supabase
      .from('wishlist_items')
      .insert(payload)
      .select()
      .single()

    if (insertError) {
      return NextResponse.json(
        { error: getSafeDbErrorMessage(insertError, 'Failed to insert wishlist item.') },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true, item: data }, { status: 201 })
  } catch {
    return NextResponse.json(
      { error: 'Server error processing wishlist item.' },
      { status: 500 }
    )
  }
}

export async function PATCH(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required to update wishlist items.' },
        { status: 401 }
      )
    }

    const body = (await req.json().catch(() => null)) as WishlistItemPayload | null
    if (!body || !body.id || typeof body.id !== 'string' || !isValidUuid(body.id)) {
      return NextResponse.json({ error: 'Valid item ID is required.' }, { status: 400 })
    }

    if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json({ error: 'Product title is required.' }, { status: 400 })
    }

    const title = body.title.trim().substring(0, 250)
    const rawUrl = body.product_url && body.product_url.trim()
      ? body.product_url.trim()
      : 'https://wishlink.me'
    if (!isValidHttpUrl(rawUrl)) {
      return NextResponse.json(
        { error: 'Invalid product URL. Only HTTP and HTTPS URLs are accepted.' },
        { status: 400 }
      )
    }

    const { rawPrice, priceAmount, currency } = normalizePriceAndCurrency(body)
    const category = body.category ? String(body.category).trim().substring(0, 50) : 'All Gifts'
    const imageUrl = body.image_url && isValidHttpUrl(body.image_url) ? body.image_url.trim() : null

    const { data, error: updateError } = await supabase
      .from('wishlist_items')
      .update({
        title,
        product_url: rawUrl,
        image_url: imageUrl,
        price: rawPrice,
        price_amount: priceAmount,
        price_currency: currency,
        category,
      })
      .eq('id', body.id)
      .eq('user_id', user.id)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json(
        { error: getSafeDbErrorMessage(updateError, 'Failed to update wishlist item.') },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true, item: data }, { status: 200 })
  } catch {
    return NextResponse.json(
      { error: 'Server error updating wishlist item.' },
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

    if (!itemId || !isValidUuid(itemId)) {
      return NextResponse.json({ error: 'Valid item ID is required.' }, { status: 400 })
    }

    const { error: delError } = await supabase
      .from('wishlist_items')
      .delete()
      .eq('id', itemId)
      .eq('user_id', user.id)

    if (delError) {
      return NextResponse.json(
        { error: getSafeDbErrorMessage(delError, 'Failed to delete wishlist item.') },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch {
    return NextResponse.json(
      { error: 'Server error deleting wishlist item.' },
      { status: 500 }
    )
  }
}
