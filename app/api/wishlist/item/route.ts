import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parsePriceString } from '@/lib/currency'
import { isValidUuid } from '@/lib/username-utils'
import { getSafeHttpUrl } from '@/lib/url-utils'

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
  priority?: 'most_wanted' | 'normal' | 'nice_to_have' | string
  notes?: string | null
  sort_order?: number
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
  const explicitCurrency = (body.price_currency || body.currency || '')
    .trim()
    .toUpperCase()
    .substring(0, 10)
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

function normalizePriority(raw: string | undefined): 'most_wanted' | 'normal' | 'nice_to_have' {
  if (raw === 'most_wanted' || raw === 'nice_to_have') return raw
  return 'normal'
}

export async function GET(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit')) || 100))
    const offset = Math.max(0, Number(searchParams.get('offset')) || 0)

    const { data, count, error } = await supabase
      .from('wishlist_items')
      .select(
        'id, user_id, product_url, title, image_url, price, price_amount, price_currency, category, priority, notes, sort_order, status, created_at',
        { count: 'exact' }
      )
      .eq('user_id', user.id)
      .order('sort_order', { ascending: true })
      .range(offset, offset + limit - 1)

    if (error) {
      return NextResponse.json(
        { error: getSafeDbErrorMessage(error, 'Failed to load wishlist items.') },
        { status: 400 }
      )
    }

    return NextResponse.json({ items: data || [], totalCount: count ?? 0 }, { status: 200 })
  } catch {
    return NextResponse.json({ error: 'Server error loading wishlist items.' }, { status: 500 })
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

    const rawUrl =
      body.product_url && body.product_url.trim()
        ? body.product_url.trim()
        : 'https://wishlink.me'
    const safeUrl = getSafeHttpUrl(rawUrl)
    if (!safeUrl || safeUrl.length > 2048) {
      return NextResponse.json(
        { error: 'Invalid product URL. Only HTTP and HTTPS URLs are accepted.' },
        { status: 400 }
      )
    }

    let safeImageUrl: string | null = null
    if (body.image_url && body.image_url.trim()) {
      safeImageUrl = getSafeHttpUrl(body.image_url)
      if (!safeImageUrl || safeImageUrl.length > 2048) {
        return NextResponse.json(
          { error: 'Invalid image URL. Only HTTP and HTTPS URLs are accepted.' },
          { status: 400 }
        )
      }
    }

    const { rawPrice, priceAmount, currency } = normalizePriceAndCurrency(body)
    const category = body.category ? String(body.category).trim().substring(0, 60) : 'All Gifts'
    const priority = normalizePriority(body.priority)
    const notes =
      typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim().substring(0, 500)
        : null

    let sortOrder =
      typeof body.sort_order === 'number' && !isNaN(body.sort_order) ? body.sort_order : undefined

    if (sortOrder === undefined) {
      const { data: maxItem } = await supabase
        .from('wishlist_items')
        .select('sort_order')
        .eq('user_id', user.id)
        .order('sort_order', { ascending: false })
        .limit(1)
        .maybeSingle()
      sortOrder = maxItem ? maxItem.sort_order + 1 : 0
    }

    const { data, error: insertError } = await supabase
      .from('wishlist_items')
      .insert({
        user_id: user.id,
        product_url: safeUrl,
        title,
        image_url: safeImageUrl,
        price: rawPrice,
        price_amount: priceAmount,
        price_currency: currency,
        category,
        priority,
        notes,
        sort_order: sortOrder,
        status: 'available',
      })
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
    const rawUrl =
      body.product_url && body.product_url.trim()
        ? body.product_url.trim()
        : 'https://wishlink.me'
    const safeUrl = getSafeHttpUrl(rawUrl)
    if (!safeUrl || safeUrl.length > 2048) {
      return NextResponse.json(
        { error: 'Invalid product URL. Only HTTP and HTTPS URLs are accepted.' },
        { status: 400 }
      )
    }

    let safeImageUrl: string | null = null
    if (body.image_url && body.image_url.trim()) {
      safeImageUrl = getSafeHttpUrl(body.image_url)
      if (!safeImageUrl || safeImageUrl.length > 2048) {
        return NextResponse.json(
          { error: 'Invalid image URL. Only HTTP and HTTPS URLs are accepted.' },
          { status: 400 }
        )
      }
    }

    const { rawPrice, priceAmount, currency } = normalizePriceAndCurrency(body)
    const category = body.category ? String(body.category).trim().substring(0, 60) : 'All Gifts'
    const priority = normalizePriority(body.priority)
    const notes =
      typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim().substring(0, 500)
        : null

    const { data, error: updateError } = await supabase
      .from('wishlist_items')
      .update({
        title,
        product_url: safeUrl,
        image_url: safeImageUrl,
        price: rawPrice,
        price_amount: priceAmount,
        price_currency: currency,
        category,
        priority,
        notes,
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
