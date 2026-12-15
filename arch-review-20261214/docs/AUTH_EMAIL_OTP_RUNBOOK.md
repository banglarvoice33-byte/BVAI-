# Email OTP authentication runbook

The login page now uses Supabase email OTP in the same browser context:

1. In Supabase Dashboard → Authentication → Email Templates → Magic Link, replace the link-only template body with a template that displays `{{ .Token }}` as the six-digit code. Keep the project’s approved Bengali/English copy and do not expose any service secret.
2. Confirm email provider delivery and rate limits in the production Supabase project.
3. Test `/login`: submit an existing email, receive the six-digit code, submit it, and verify the redirect and session cookie in the same browser.
4. Keep `/auth/callback` enabled for existing confirmation/reset links and older sessions; it remains backward-compatible.

The repository cannot safely mutate Supabase email-template content without an authenticated dashboard/API configuration operation, so template deployment must be verified as an external configuration step rather than claimed from source code alone.
