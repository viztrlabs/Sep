import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { getNextAuthSecret, timingSafeEqualString } from '@/lib/security/crypto';
import { checkRateLimit } from '@/lib/security/rate-limit';

export type ViztrRole =
  | 'super_admin'
  | 'admin'
  | 'editor'
  | 'team'
  | 'client'
  | 'viewer'
  | 'public';

const VALID_ROLES = new Set<ViztrRole>([
  'super_admin',
  'admin',
  'editor',
  'team',
  'client',
  'viewer',
  'public',
]);

function normalizeRole(value: unknown): ViztrRole {
  if (typeof value === 'string' && VALID_ROLES.has(value as ViztrRole)) {
    return value as ViztrRole;
  }
  return 'viewer';
}

export const authOptions: NextAuthOptions = {
  secret: getNextAuthSecret(),
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 12, // 12 hours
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

        // Throttle credential stuffing per email
        const rate = checkRateLimit(`auth:login:${email}`, 10, 60_000);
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

          let role: ViztrRole = 'viewer';
          let fullName = data.user.user_metadata?.full_name || email.split('@')[0];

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
              role = normalizeRole(profile.role);
            }
            if (profile?.full_name) {
              fullName = profile.full_name;
            }
          }

          return {
            id: data.user.id,
            email: data.user.email || email,
            name: fullName,
            role,
          } as any;
        }

        // 2. Configured server-side bootstrap passcode (only when explicitly set in env)
        const bootstrapPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
        if (bootstrapPasscode && timingSafeEqualString(password, bootstrapPasscode)) {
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
      if (user) {
        token.sub = (user as any).id || token.sub;
        (token as any).role = normalizeRole((user as any).role);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.sub;
        (session.user as any).role = normalizeRole((token as any).role);
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
};
