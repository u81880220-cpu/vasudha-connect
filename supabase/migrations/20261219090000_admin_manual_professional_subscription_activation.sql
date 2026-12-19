-- Admin-only manual activation of a new professional subscription.
-- Uses only existing active plans and preserves prior subscription history.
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
  v_subscription_id uuid;
  v_now timestamptz := now();
  v_end timestamptz;
  v_provider text;
  v_payment_ref text := nullif(trim(coalesce(p_payment_reference,'')), '');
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

  if lower(trim(coalesce(p_payment_mode,''))) not in ('cash','upi','bank_transfer','free') then
    raise exception 'Invalid payment mode';
  end if;
  if coalesce(v_plan.price_inr,0) > 0 and lower(trim(p_payment_mode)) = 'free' then
    raise exception 'Paid plan cannot be activated with Free payment mode';
  end if;
  if coalesce(v_plan.price_inr,0) = 0 and lower(trim(p_payment_mode)) not in ('free','cash','upi','bank_transfer') then
    raise exception 'Invalid payment mode for free plan';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_professional_id::text, 0));

  if exists (
    select 1 from public.professional_subscriptions s
    where s.professional_id = p_professional_id
      and s.status in ('trial','active','past_due')
      and (s.current_period_end is null or s.current_period_end > v_now)
  ) then
    raise exception 'Professional already has an active subscription. Use Extend Subscription instead.';
  end if;

  v_end := v_now + case v_plan.billing_interval
    when 'monthly' then interval '1 month'
    when 'two_months' then interval '2 months'
    when 'quarterly' then interval '3 months'
    when 'six_months' then interval '6 months'
    when 'annual' then interval '1 year'
    else null
  end;
  if v_end is null then
    raise exception 'Unsupported plan validity: %', v_plan.billing_interval;
  end if;

  v_provider := 'admin_manual_' || lower(trim(p_payment_mode));
  insert into public.professional_subscriptions (
    professional_id, plan_id, status, provider,
    provider_order_id, provider_payment_id,
    started_at, current_period_start, current_period_end,
    connections_used, connections_granted, cancelled_at
  ) values (
    p_professional_id, v_plan.id, 'active', v_provider,
    'admin_' || gen_random_uuid()::text, v_payment_ref,
    v_now, v_now, v_end,
    0, v_plan.connection_limit, null
  ) returning id into v_subscription_id;

  perform public.admin_record_audit(
    'admin_manual_subscription_activation',
    'professional_subscription',
    v_subscription_id,
    jsonb_build_object(
      'professional_id', p_professional_id,
      'plan_id', v_plan.id,
      'plan_name', v_plan.name,
      'amount_inr', v_plan.price_inr,
      'payment_mode', lower(trim(p_payment_mode)),
      'payment_reference', v_payment_ref,
      'current_period_end', v_end
    )
  );

  return v_subscription_id;
end;
$function$;

revoke all on function public.admin_activate_professional_subscription(uuid,uuid,text,text) from public, anon;
grant execute on function public.admin_activate_professional_subscription(uuid,uuid,text,text) to authenticated;
