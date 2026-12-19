-- Make manual admin subscription activation additive, matching online purchase entitlements.
-- Every manual purchase is separately recorded in payment_orders and audit logs.
create or replace function public.admin_activate_professional_subscription(
  p_professional_id uuid,
  p_plan_id uuid,
  p_payment_mode text,
  p_payment_reference text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_plan public.professional_subscription_plans%rowtype;
  v_current_plan_limit integer := 0;
  v_subscription_id uuid;
  v_payment_order_id uuid;
  v_manual_order_id text;
  v_now timestamptz := now();
  v_end timestamptz;
  v_current_end timestamptz;
  v_current_start timestamptz;
  v_current_used integer := 0;
  v_current_granted integer := 0;
  v_remaining integer := 0;
  v_new_granted integer;
  v_payment_mode text := lower(trim(coalesce(p_payment_mode,'')));
  v_payment_ref text := nullif(trim(coalesce(p_payment_reference,'')), '');
  v_duration interval;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;
  if p_professional_id is null or p_plan_id is null then
    raise exception 'Professional and plan are required';
  end if;
  if not exists (
    select 1 from public.user_roles
    where user_id = p_professional_id and role = 'professional'
  ) then
    raise exception 'Professional account not found';
  end if;

  select * into v_plan
  from public.professional_subscription_plans
  where id = p_plan_id and status = 'active'
  for share;
  if v_plan.id is null then
    raise exception 'Selected plan is not active or does not exist';
  end if;

  if v_payment_mode not in ('cash','upi','bank_transfer','free') then
    raise exception 'Invalid payment mode';
  end if;
  if coalesce(v_plan.price_inr,0) > 0 and v_payment_mode = 'free' then
    raise exception 'Paid plan cannot be activated with Free payment mode';
  end if;
  if coalesce(v_plan.price_inr,0) = 0 and v_payment_mode not in ('free','cash','upi','bank_transfer') then
    raise exception 'Invalid payment mode for free plan';
  end if;

  v_duration := case v_plan.billing_interval
    when 'monthly' then interval '1 month'
    when 'two_months' then interval '2 months'
    when 'quarterly' then interval '3 months'
    when 'six_months' then interval '6 months'
    when 'annual' then interval '1 year'
    else null
  end;
  if v_duration is null then
    raise exception 'Unsupported plan validity: %', v_plan.billing_interval;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_professional_id::text, 0));

  -- Expire old periods before looking for a current entitlement.
  update public.professional_subscriptions
  set status = 'expired', updated_at = v_now
  where professional_id = p_professional_id
    and status in ('active','past_due','trial')
    and current_period_end is not null
    and current_period_end <= v_now;

  -- Lock the one current entitlement row, if any.
  select s.id, s.current_period_start, s.current_period_end,
         coalesce(s.connections_used,0), coalesce(s.connections_granted,0),
         greatest(coalesce(old_plan.connection_limit,0),0)
    into v_subscription_id, v_current_start, v_current_end,
         v_current_used, v_current_granted, v_current_plan_limit
  from public.professional_subscriptions s
  left join public.professional_subscription_plans old_plan on old_plan.id = s.plan_id
  where s.professional_id = p_professional_id
    and s.status in ('trial','active','past_due')
    and s.current_period_end > v_now
  order by s.current_period_end desc, s.created_at desc
  limit 1
  for update of s;

  -- Create a separate paid purchase record for this manual transaction.
  v_manual_order_id := 'admin_manual_' || gen_random_uuid()::text;
  insert into public.professional_subscription_payment_orders (
    professional_id, plan_id, amount_inr, status, provider,
    provider_order_id, provider_payment_id, metadata
  ) values (
    p_professional_id, v_plan.id, v_plan.price_inr, 'paid',
    'admin_manual_' || v_payment_mode,
    v_manual_order_id, v_payment_ref,
    jsonb_build_object(
      'payment_mode', v_payment_mode,
      'payment_reference', v_payment_ref,
      'activated_by_admin', auth.uid(),
      'manual_activation', true
    )
  ) returning id into v_payment_order_id;

  if v_subscription_id is not null then
    -- Carry forward the unused allowance from the CURRENT plan, then add
    -- the full allowance of the newly purchased plan.
    v_remaining := greatest(greatest(v_current_granted, v_current_plan_limit) - v_current_used, 0);
    v_new_granted := v_current_used + v_remaining + greatest(coalesce(v_plan.connection_limit,0),0);
    v_end := greatest(coalesce(v_current_end,v_now),v_now) + v_duration;

    update public.professional_subscriptions
    set plan_id = v_plan.id,
        status = 'active',
        provider = 'admin_manual_' || v_payment_mode,
        provider_order_id = v_manual_order_id,
        provider_payment_id = v_payment_ref,
        current_period_start = coalesce(v_current_start,v_now),
        current_period_end = v_end,
        connections_used = v_current_used,
        connections_granted = v_new_granted,
        cancelled_at = null,
        updated_at = v_now
    where id = v_subscription_id;
  else
    -- No current entitlement: start a fresh subscription from now.
    v_end := v_now + v_duration;
    v_new_granted := greatest(coalesce(v_plan.connection_limit,0),0);

    insert into public.professional_subscriptions (
      professional_id, plan_id, status, provider,
      provider_order_id, provider_payment_id,
      started_at, current_period_start, current_period_end,
      connections_used, connections_granted, cancelled_at
    ) values (
      p_professional_id, v_plan.id, 'active',
      'admin_manual_' || v_payment_mode,
      v_manual_order_id, v_payment_ref,
      v_now, v_now, v_end, 0, v_new_granted, null
    ) returning id into v_subscription_id;
  end if;

  perform public.admin_record_audit(
    'admin_manual_subscription_activation',
    'professional_subscription',
    v_subscription_id,
    jsonb_build_object(
      'professional_id', p_professional_id,
      'plan_id', v_plan.id,
      'plan_name', v_plan.name,
      'amount_inr', v_plan.price_inr,
      'payment_mode', v_payment_mode,
      'payment_reference', v_payment_ref,
      'payment_order_id', v_payment_order_id,
      'connections_granted_after_purchase', v_new_granted,
      'connections_used', case when v_current_start is null then 0 else v_current_used end,
      'current_period_end', v_end,
      'additive_purchase', true
    )
  );

  return v_subscription_id;
end;
$function$;

revoke all on function public.admin_activate_professional_subscription(uuid,uuid,text,text) from public, anon;
grant execute on function public.admin_activate_professional_subscription(uuid,uuid,text,text) to authenticated;
