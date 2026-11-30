import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { getNextAuthSecret, timingSafeEqualString } from '@/lib/security/crypto';
import { checkRateLimitDistributed } from '@/lib/security/rate-limit';
import { normalizeUserRole, type CanonicalRole } from '@/lib/rbac';

export type ViztrRole = CanonicalRole;

const REFRESH_BUFFER_MS = 60_000;

export interface SupabaseRefreshResult {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

/**
 * Trusted server-side Supabase access-token refresh helper.
 * Invoked exclusively from the server-side NextAuth `jwt` callback when
 * the token inside the encrypted HttpOnly session cookie is near expiry.
 */
export async function refreshSupabaseAccessToken(
  refreshToken: string
): Promise<SupabaseRefreshResult | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !supabaseAnon || !refreshToken) {
    return null;
  }

  try {
    const authClient = createClient(supabaseUrl, supabaseAnon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data?.session?.access_token) {
      return null;
    }

    const expiresAt = data.session.expires_at
      ? data.session.expires_at * 1000
      : Date.now() + (data.session.expires_in ?? 3600) * 1000;

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token || refreshToken,
      expiresAt,
    };
  } catch {
    return null;
  }
}

/**
 * Hardcoded demo accounts are permanently disabled in Phase 02.
 * Retained as a null-returning export only for legacy import safety.
 */
export function getDemoAuthUser(_email?: string, _password?: string): null {
  return null;
}

/**
 * NextAuth Configuration
 *
 * Token Storage Architecture (Phase 02 Correction B):
 * - NextAuth `strategy: 'jwt'` stores an encrypted JWE inside a browser-held
 *   `HttpOnly; SameSite=Lax; Secure (prod)` cookie unreadable by client JS.
 * - `supabaseAccessToken`, `supabaseRefreshToken`, and `supabaseExpiresAt` live
 *   strictly inside that encrypted HttpOnly JWT cookie and are refreshed in
 *   trusted server-side code inside the `jwt` callback.
 * - The client-readable `session` callback NEVER exposes `supabaseAccessToken`,
 *   `supabaseRefreshToken`, or any Supabase secret to browser code.
 */
export const authOptions: NextAuthOptions = {
  secret: getNextAuthSecret(),
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 12, // 12 hours
  },
  cookies: {
    sessionToken: {
      name:
        process.env.NODE_ENV === 'production'
          ? '__Secure-next-auth.session-token'
          : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password || !email.includes('@')) {
          return null;
        }

        // Distributed credential-stuffing throttle per email
        const rate = await checkRateLimitDistributed(`auth:login:${email}`, 10, 60_000);
        if (!rate.allowed) {
          return null;
        }

        // 1. Primary path: Verify credentials against real Supabase Auth
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
        const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

        if (supabaseUrl && supabaseAnon) {
          const authClient = createClient(supabaseUrl, supabaseAnon, {
            auth: { persistSession: false, autoRefreshToken: false },
          });

          const { data, error } = await authClient.auth.signInWithPassword({
            email,
            password,
          });

          if (error || !data?.user) {
            return null;
          }

          let role: ViztrRole =
            typeof data.user.app_metadata?.role === 'string'
              ? normalizeUserRole(data.user.app_metadata.role)
              : 'client';
          if (role === 'public') role = 'client';
          let fullName =
            data.user.user_metadata?.full_name ||
            data.user.user_metadata?.name ||
            email.split('@')[0];

          if (isSupabaseAdminConfigured()) {
            const admin = getSupabaseAdmin();
            const { data: profile } = await admin
              .from('profiles')
              .select('role, full_name, status')
              .eq('id', data.user.id)
              .maybeSingle();

            if (profile?.status && profile.status !== 'active') {
              return null;
            }
            if (profile?.role) {
              role = normalizeUserRole(profile.role);
            } else {
              await admin.from('profiles').upsert(
                {
                  id: data.user.id,
                  email: data.user.email || email,
                  full_name: fullName,
                  role,
                  status: 'active',
                  last_login_at: new Date().toISOString(),
                },
                { onConflict: 'id' }
              );
            }
            if (profile?.full_name) {
              fullName = profile.full_name;
            }
            if (profile) {
              void admin
                .from('profiles')
                .update({ last_login_at: new Date().toISOString() })
                .eq('id', data.user.id);
            }
          }

          const expiresAt = data.session?.expires_at
            ? data.session.expires_at * 1000
            : Date.now() + (data.session?.expires_in ?? 3600) * 1000;

          return {
            id: data.user.id,
            email: data.user.email || email,
            name: fullName,
            role,
            supabaseAccessToken: data.session?.access_token,
            supabaseRefreshToken: data.session?.refresh_token,
            supabaseExpiresAt: expiresAt,
          } as any;
        }

        // 2. Configured server-side bootstrap passcode (only when explicitly set in non-Supabase staging/dev)
        const bootstrapPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
        if (
          bootstrapPasscode &&
          bootstrapPasscode.length >= 16 &&
          timingSafeEqualString(password, bootstrapPasscode)
        ) {
          return {
            id: `bootstrap:${email}`,
            email,
            name: email.split('@')[0],
            role: 'super_admin',
          } as any;
        }

        // Fail closed when neither Supabase Auth nor bootstrap passcode matches
        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // Initial sign-in: persist identity + Supabase tokens inside encrypted HttpOnly JWT cookie
      if (user) {
        const u = user as any;
        token.sub = u.id || token.sub;
        (token as any).role = normalizeUserRole(u.role);
        (token as any).authError = undefined;
        if (typeof u.supabaseAccessToken === 'string') {
          (token as any).supabaseAccessToken = u.supabaseAccessToken;
        }
        if (typeof u.supabaseRefreshToken === 'string') {
          (token as any).supabaseRefreshToken = u.supabaseRefreshToken;
        }
        if (typeof u.supabaseExpiresAt === 'number') {
          (token as any).supabaseExpiresAt = u.supabaseExpiresAt;
        }
        return token;
      }

      // Subsequent requests: refresh Supabase access token server-side before expiry
      const expiresAt = (token as any).supabaseExpiresAt;
      const refreshToken = (token as any).supabaseRefreshToken;
      if (
        typeof expiresAt === 'number' &&
        typeof refreshToken === 'string' &&
        Date.now() >= expiresAt - REFRESH_BUFFER_MS
      ) {
        const refreshed = await refreshSupabaseAccessToken(refreshToken);
        if (refreshed) {
          (token as any).supabaseAccessToken = refreshed.accessToken;
          (token as any).supabaseRefreshToken = refreshed.refreshToken;
          (token as any).supabaseExpiresAt = refreshed.expiresAt;
          (token as any).authError = undefined;
        } else {
          // Fail closed on refresh failure: strip stale tokens and flag error
          delete (token as any).supabaseAccessToken;
          delete (token as any).supabaseRefreshToken;
          delete (token as any).supabaseExpiresAt;
          (token as any).authError = 'RefreshAccessTokenError';
        }
      }

      return token;
    },
    async session({ session, token }) {
      // Strictly expose ONLY safe identity fields to browser session (NEVER Supabase tokens!)
      if (session.user) {
        (session.user as any).id = token.sub;
        (session.user as any).role = normalizeUserRole((token as any).role);
        delete (session.user as any).supabaseAccessToken;
        delete (session.user as any).supabaseRefreshToken;
      }
      delete (session as any).supabaseAccessToken;
      delete (session as any).supabaseRefreshToken;
      if ((token as any).authError) {
        (session as any).error = (token as any).authError;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
};
