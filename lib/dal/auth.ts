import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

export interface OwnerProfileDTO {
  id: string
  username: string
  pet_name: string | null
  avatar_url: string | null
  bio: string | null
  surprise_mode: boolean
  onboarding_completed: boolean
  preferred_locale: 'en' | 'bn'
  visibility: 'public' | 'signed_in' | 'private'
  allow_indexing: boolean
  accepting_gifts: boolean
}

export const getCurrentUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }
  return user
})

export const getCurrentOwnerProfile = cache(async (): Promise<OwnerProfileDTO | null> => {
  const user = await getCurrentUser()
  if (!user) return null

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, username, pet_name, avatar_url, bio, surprise_mode, onboarding_completed, preferred_locale, visibility, allow_indexing, accepting_gifts'
    )
    .eq('id', user.id)
    .maybeSingle()

  if (error || !data) {
    return null
  }

  return {
    id: data.id,
    username: data.username,
    pet_name: data.pet_name ?? null,
    avatar_url: data.avatar_url ?? null,
    bio: data.bio ?? null,
    surprise_mode: Boolean(data.surprise_mode),
    onboarding_completed: Boolean(data.onboarding_completed),
    preferred_locale: data.preferred_locale === 'bn' ? 'bn' : 'en',
    visibility:
      data.visibility === 'private' || data.visibility === 'signed_in'
        ? data.visibility
        : 'public',
    allow_indexing: Boolean(data.allow_indexing),
    accepting_gifts: data.accepting_gifts !== false,
  }
})
