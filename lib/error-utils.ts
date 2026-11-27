export interface AppErrorInfo {
  title: string
  message: string
  code?: string
  hint?: string
  details?: string
  isDatabaseError: boolean
  suggestion?: string
}

/**
 * Universal error parser for Supabase database errors, network failures,
 * authentication errors, and application runtime exceptions.
 * Keeps full technical diagnostics in non-production environments while
 * withholding raw database hints/internal stack details in production.
 */
export function parseAppError(error: unknown, fallbackMessage = 'An unexpected issue occurred.'): AppErrorInfo {
  const isProd = process.env.NODE_ENV === 'production'

  if (!error) {
    return {
      title: 'Unknown Error',
      message: fallbackMessage,
      isDatabaseError: false,
    }
  }

  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>

    // 0. Unwrap underlying cause (e.g. WebAuthnError with ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY or Error.cause)
    const causeObj = (err.cause || err.originalError) as Record<string, unknown> | Error | string | undefined
    let causeName = ''
    let causeMsg = ''
    if (causeObj && typeof causeObj === 'object') {
      const c = causeObj as Record<string, unknown>
      causeName = String(c.name || '')
      causeMsg = String(c.message || '')
    } else if (typeof causeObj === 'string') {
      causeMsg = causeObj
    }

    const isPassthroughCode =
      err.code === 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY' ||
      String(err.message || '').includes('Non-Webauthn related error')

    const rawMessage = (
      isPassthroughCode && causeMsg
        ? causeMsg
        : (err.message || err.error_description || causeMsg || (typeof err.toString === 'function' ? err.toString() : ''))
    ) as string

    const code = (
      isPassthroughCode && causeName
        ? causeName
        : (err.code || err.statusCode || err.status || undefined)
    ) as string | number | undefined

    const rawHint = (err.hint as string | undefined) || undefined
    const baseDetails = (err.details as string | undefined) || undefined
    const rawDetails = causeMsg && causeMsg !== rawMessage
      ? `Underlying Cause (${causeName || 'Error'}): ${causeMsg}${baseDetails ? `\nDetails: ${baseDetails}` : ''}`
      : (baseDetails || (isPassthroughCode ? `Underlying Cause: ${causeName || 'Unknown'} - ${causeMsg || 'No cause message available'}` : rawMessage))

    const hint = isProd ? undefined : rawHint
    const details = isProd ? undefined : rawDetails

    const lowerMsg = rawMessage.toLowerCase()

    // 1. Supabase Row Level Security (RLS) & Permissions
    if (code === '42501' || lowerMsg.includes('row-level security') || lowerMsg.includes('permission denied')) {
      return {
        title: 'Database Permission Denied (RLS)',
        message: 'Your current session does not have permission to execute this operation on the database. This usually means you need to sign in again or your user role lacks ownership of this record.',
        code: String(code || '42501'),
        hint: isProd ? undefined : (rawHint || 'Check database Row-Level Security policies (RLS).'),
        details: isProd ? undefined : (details || rawMessage),
        isDatabaseError: true,
        suggestion: 'Try signing out and signing back in to refresh your authentication tokens.',
      }
    }

    // 2. Duplicate Record / Unique Constraint Violation
    if (code === '23505' || lowerMsg.includes('unique constraint') || lowerMsg.includes('already exists')) {
      return {
        title: 'Duplicate Record Conflict',
        message: 'A record with this information already exists in the database (e.g. username taken, item already registered, or duplicate key).',
        code: '23505',
        hint: isProd ? undefined : (rawHint || 'Unique database index constraint triggered.'),
        details: isProd ? undefined : (details || rawMessage),
        isDatabaseError: true,
        suggestion: 'Choose a different title, handle, or identifier and try again.',
      }
    }

    // 3. Foreign Key / Record Not Found
    if (code === '23503' || lowerMsg.includes('foreign key constraint')) {
      return {
        title: 'Referenced Record Not Found',
        message: 'The item, user account, or address referenced in this request is not available in the database.',
        code: '23503',
        hint: isProd ? undefined : (rawHint || 'Foreign key reference failed.'),
        details: isProd ? undefined : (details || rawMessage),
        isDatabaseError: true,
        suggestion: 'Refresh the page to make sure you are working with the latest data.',
      }
    }

    // 4. Supabase Single Object Query Failed
    if (code === 'PGRST116') {
      return {
        title: 'Record Not Found',
        message: 'The requested profile, item, or reservation could not be found.',
        code: 'PGRST116',
        hint: isProd ? undefined : 'Query expected a single row but returned 0 rows.',
        details: isProd ? undefined : (details || rawMessage),
        isDatabaseError: true,
        suggestion: 'Verify the link or ID you are trying to access.',
      }
    }

    // 5. Network / Offline / Connection Timeout
    if (
      lowerMsg.includes('failed to fetch') ||
      lowerMsg.includes('networkerror') ||
      lowerMsg.includes('timeout') ||
      lowerMsg.includes('econnrefused')
    ) {
      return {
        title: 'Database Connection Timeout',
        message: 'Unable to reach the cloud database server. Please check your internet connection and try again.',
        code: code ? String(code) : 'NETWORK_OFFLINE',
        details: isProd ? undefined : rawMessage,
        isDatabaseError: true,
        suggestion: 'Check your internet connection and refresh the page.',
      }
    }

    // 6. Supabase Missing Key / Config Error
    if (lowerMsg.includes('supabasekey is required') || lowerMsg.includes('supabaseurl is required')) {
      return {
        title: 'Service Configuration Missing',
        message: 'Required backend environment configuration is missing for this deployment.',
        code: 'CONFIG_MISSING',
        details: isProd ? undefined : rawMessage,
        isDatabaseError: true,
        suggestion: 'Verify deployment environment variables and reload the application.',
      }
    }

    // 7. Reservation concurrency / Gift lock
    if (lowerMsg.includes('no longer available') || lowerMsg.includes('already reserved')) {
      return {
        title: 'Item Already Claimed',
        message: 'Another gifter has reserved this item moments ago to prevent double-gifting.',
        code: 'RESERVATION_LOCKED',
        details: isProd ? undefined : rawMessage,
        isDatabaseError: false,
        suggestion: 'Please pick another lovely item from this registry.',
      }
    }

    // 8. Authentication Errors
    if (lowerMsg.includes('invalid login credentials')) {
      return {
        title: 'Authentication Failed',
        message: 'The email or password you entered is incorrect.',
        code: 'AUTH_INVALID_CREDENTIALS',
        details: isProd ? undefined : rawMessage,
        isDatabaseError: false,
        suggestion: 'Check your email spelling or use password reset.',
      }
    }

    if (lowerMsg.includes('email not confirmed')) {
      return {
        title: 'Email Confirmation Required',
        message: 'Your account requires email verification before signing in. Please check your email inbox.',
        code: 'AUTH_EMAIL_UNCONFIRMED',
        details: isProd ? undefined : rawMessage,
        isDatabaseError: false,
        suggestion: 'Click the verification link sent to your email address.',
      }
    }

    // 9. Biometric Passkey / WebAuthn Errors
    const combinedMsg = `${lowerMsg} ${causeMsg.toLowerCase()} ${causeName.toLowerCase()}`

    if (
      combinedMsg.includes('passkey') ||
      combinedMsg.includes('webauthn') ||
      combinedMsg.includes('notallowederror') ||
      combinedMsg.includes('securityerror') ||
      combinedMsg.includes('operationerror') ||
      combinedMsg.includes('publickeycredential') ||
      combinedMsg.includes('authenticator') ||
      combinedMsg.includes('error_passthrough') ||
      isPassthroughCode
    ) {
      // (a) User cancelled / dismissed / timed out
      if (
        combinedMsg.includes('cancel') ||
        combinedMsg.includes('notallowederror') ||
        combinedMsg.includes('abort') ||
        combinedMsg.includes('timed out') ||
        combinedMsg.includes('denied')
      ) {
        return {
          title: 'Passkey Prompt Dismissed',
          message: causeMsg || 'The biometric prompt (Touch ID, Face ID, Windows Hello, or Security Key) was cancelled or timed out before completion.',
          code: 'WEBAUTHN_CANCELLED',
          details: isProd ? undefined : (details || rawMessage),
          isDatabaseError: false,
          suggestion: 'Click "Add New Passkey" again and touch the sensor or scan Face ID when prompted.',
        }
      }

      // (b) Relying Party / Domain Mismatch
      if (
        combinedMsg.includes('rp id') ||
        combinedMsg.includes('securityerror') ||
        combinedMsg.includes('origin') ||
        combinedMsg.includes('domain') ||
        combinedMsg.includes('insecure')
      ) {
        return {
          title: 'Passkey Domain Configuration Mismatch',
          message: causeMsg || 'The WebAuthn Relying Party (RP ID) does not match this website domain.',
          code: 'WEBAUTHN_DOMAIN_MISMATCH',
          details: isProd ? undefined : (details || rawMessage),
          hint: isProd ? undefined : 'Passkeys must be used on HTTPS or localhost matching the configured WebAuthn origin.',
          isDatabaseError: false,
          suggestion: 'Ensure you are visiting the canonical Wishlink HTTPS URL (e.g. https://wishlink.me) or sign in with Google or an email link.',
        }
      }

      // (c) Operation / Authenticator general error
      if (
        combinedMsg.includes('operationerror') ||
        combinedMsg.includes('operation failed') ||
        combinedMsg.includes('user verification')
      ) {
        return {
          title: 'Biometric Authenticator Notice',
          message: causeMsg || 'Your browser or device authenticator could not verify user presence.',
          code: 'WEBAUTHN_OPERATION_ERROR',
          details: isProd ? undefined : (details || rawMessage),
          isDatabaseError: false,
          suggestion: 'Make sure your finger is placed cleanly on Touch ID, or check that your browser allows WebAuthn.',
        }
      }

      // (d) Server not configured or disabled
      if (
        combinedMsg.includes('not supported') ||
        combinedMsg.includes('disabled') ||
        combinedMsg.includes('unsupported') ||
        combinedMsg.includes('404')
      ) {
        return {
          title: 'Passkeys Unavailable',
          message: causeMsg || 'Passkey / WebAuthn authentication is not currently active for this browser or authentication server.',
          code: 'WEBAUTHN_UNCONFIGURED',
          details: isProd ? undefined : (details || rawMessage),
          isDatabaseError: false,
          suggestion: 'You can continue using Authenticator App (TOTP 2FA) or email magic links right away.',
        }
      }

      // Fallback for any other WebAuthn issue
      return {
        title: 'Passkey Verification Notice',
        message: causeMsg || rawMessage || 'Could not complete passkey verification.',
        code: String(code || causeName || 'WEBAUTHN_NOTICE'),
        details: isProd ? undefined : (details || rawMessage),
        isDatabaseError: false,
        suggestion: 'Check that your browser allows WebAuthn, or use Authenticator App (TOTP) or email sign-in.',
      }
    }

    // 10. Multi-Factor TOTP Errors
    if (lowerMsg.includes('factor') || lowerMsg.includes('mfa') || lowerMsg.includes('totp') || lowerMsg.includes('verification code')) {
      if (lowerMsg.includes('invalid') || lowerMsg.includes('incorrect') || lowerMsg.includes('mismatch')) {
        return {
          title: 'Incorrect Verification Code',
          message: 'The 6-digit one-time code was not accepted. Codes expire every 30 seconds.',
          code: 'MFA_CODE_INVALID',
          details: isProd ? undefined : rawMessage,
          isDatabaseError: false,
          suggestion: 'Wait for a fresh 6-digit code in Google Authenticator or 1Password and re-enter it.',
        }
      }
      return {
        title: '2FA Authentication Notice',
        message: rawMessage || 'Failed to process Two-Factor Authentication.',
        code: code ? String(code) : 'MFA_NOTICE',
        details: isProd ? undefined : rawMessage,
        isDatabaseError: false,
      }
    }

    // Generic object with message
    if (rawMessage) {
      const isDb = Boolean(
        code &&
          (String(code).startsWith('23') ||
            String(code).startsWith('42') ||
            String(code).startsWith('PGRST') ||
            String(code).startsWith('22'))
      )
      return {
        title: isDb ? `Database Error (${code})` : 'Operation Notice',
        message: isProd && isDb ? fallbackMessage : rawMessage,
        code: code ? String(code) : undefined,
        hint,
        details,
        isDatabaseError: isDb,
      }
    }
  }

  if (typeof error === 'string') {
    return {
      title: 'Notice',
      message: error,
      isDatabaseError: false,
    }
  }

  return {
    title: 'Unexpected Issue',
    message: fallbackMessage,
    isDatabaseError: false,
  }
}
