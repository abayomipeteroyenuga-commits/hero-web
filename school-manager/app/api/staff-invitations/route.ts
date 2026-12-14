import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const allowedRoles = new Set(['admin', 'principal', 'teacher', 'accountant', 'librarian', 'bursar']);
const leadershipRoles = new Set(['proprietor', 'super_admin', 'admin', 'principal']);

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const accessToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!accessToken) return NextResponse.json({ error: 'Sign in before inviting staff.' }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return NextResponse.json({ error: 'Staff invitations are not configured yet. Add the server-only SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) to the Vercel project.' }, { status: 503 });
    }

    const publicClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await publicClient.auth.getUser(accessToken);
    if (authError || !authData.user) return NextResponse.json({ error: 'Your session is invalid or has expired. Sign in again.' }, { status: 401 });

    const body = await request.json();
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const role = String(body.role || '').trim().toLowerCase();
    if (!fullName || !email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || !allowedRoles.has(role)) {
      return NextResponse.json({ error: 'Enter a valid staff name, email address and permitted access role.' }, { status: 400 });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: membership, error: membershipError } = await admin
      .from('school_memberships').select('school_id, role').eq('user_id', authData.user.id).maybeSingle();
    if (membershipError || !membership || !leadershipRoles.has(membership.role)) {
      return NextResponse.json({ error: 'Only authorised school leadership can invite staff.' }, { status: 403 });
    }

    const { data: invitation, error: invitationError } = await admin
      .from('staff_invitations')
      .insert({ school_id: membership.school_id, email, full_name: fullName, role, invited_by: authData.user.id })
      .select('id,email,full_name,role,status,created_at').single();
    if (invitationError) {
      const message = invitationError.code === '23505' ? 'A pending invitation already exists for this email address.' : invitationError.message;
      return NextResponse.json({ error: message }, { status: 409 });
    }

    const redirectTo = new URL('/set-password', request.nextUrl.origin).toString();
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
      redirectTo
    });
    if (inviteError) {
      await admin.from('staff_invitations').update({ status: 'cancelled' }).eq('id', invitation.id);
      return NextResponse.json({ error: inviteError.message }, { status: 400 });
    }

    return NextResponse.json({ invitation, invited_user_id: invited.user?.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to send the staff invitation.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
