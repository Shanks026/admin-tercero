-- Migration: admin_get_client_detail RPC — full subscription row for one workspace
-- Run this in the Supabase SQL editor for project ockvcyevnozuczzngrwg.
--
-- WHY: agency_subscriptions has exactly one RLS policy —
--   agency_subscriptions_workspace_scoped: user_id = get_my_agency_user_id()
-- — with no superadmin path. So the admin portal's direct
--   .from('agency_subscriptions').select('*').eq('user_id', <other user>)
-- returns HTTP 200 with an empty array (RLS filters silently, it is not an
-- error), fetchClientDetail's maybeSingle() yields null, and the detail page
-- renders "Failed to load client." with nothing in the network tab.
--
-- The clients LIST works because it goes through admin_get_clients() (SECURITY
-- DEFINER, bypasses RLS). The detail page needs the same treatment, but it needs
-- every column — feature flags, limits, billing_cycle, scheduled_for_deletion_at,
-- industry/mobile_number/description — not the 13 admin_get_clients returns.
--
-- Returns jsonb (to_jsonb of the whole row) so new agency_subscriptions columns
-- show up with no migration here, matching admin_get_client_onboarding.
-- Null return = no such workspace, which the client turns into "Client not found".
--
-- Read-only and superadmin-gated. Deliberately NOT an RLS policy on the table:
-- the existing policy is FOR ALL, so widening it would also hand superadmins
-- direct write access and bypass the guard rails in admin_update_subscription.

CREATE OR REPLACE FUNCTION public.admin_get_client_detail(target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
begin
  if not is_superadmin() then
    raise exception 'Access denied';
  end if;

  return (
    select to_jsonb(s) from agency_subscriptions s where s.user_id = target_user_id
  );
end;
$$;

REVOKE ALL ON FUNCTION public.admin_get_client_detail(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.admin_get_client_detail(uuid) TO authenticated;
