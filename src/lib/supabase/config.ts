export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    '';

  const isConfigured =
    Boolean(url) &&
    Boolean(publishableKey) &&
    !url.includes('your-project-ref') &&
    !publishableKey.includes('your_key_here');

  return { url, publishableKey, isConfigured };
}
