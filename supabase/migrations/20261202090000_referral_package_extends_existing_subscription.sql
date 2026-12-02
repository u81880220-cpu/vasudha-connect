-- Referral Package is a one-month extension only. It must not replace the
-- professional's current plan or grant/change connection allowance.

create or replace function public.create_professional_subscription_payment_order(p_plan_id uuid)
returns table(id uuid, amount_inr numeric, plan_name text, billing_interval text)
language plpgsql security definer set search_path=public as $function$
declare
  v_id uuid; v_amount numeric; v_name text; v_interval text;
  v_is_referral boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.user_roles where user_id=auth.uid() and role='professional') then
    raise exception 'Professional account required';
  end if;

  select p.name,p.price_inr,p.billing_interval,
         lower(trim(p.name))='referral package'
    into v_name,v_amount,v_interval,v_is_referral
  from public.professional_subscription_plans p
  where p.id=p_plan_id and p.status='active';
  if v_name is null then raise exception 'Subscription plan is not available'; end if;

  perform 1 from public.professional_subscriptions s
  where s.professional_id=auth.uid()
    and s.status in ('trial','active','past_due')
  order by s.created_at desc limit 1 for update;

  update public.professional_subscriptions
  set status='expired',updated_at=now()
  where professional_id=auth.uid()
    and status in ('active','past_due')
    and current_period_end is not null
    and current_period_end<=now();

  if v_is_referral and not exists(
    select 1 from public.professional_subscriptions s
    where s.professional_id=auth.uid()
      and s.status='active'
      and s.current_period_end>now()
  ) then
    raise exception 'Referral Package can only extend an existing active subscription';
  end if;

  insert into public.professional_subscription_payment_orders(professional_id,plan_id,amount_inr)
  values(auth.uid(),p_plan_id,v_amount)
  returning professional_subscription_payment_orders.id into v_id;

  return query select v_id,v_amount,v_name,v_interval;
end;
$function$;

create or replace function public.finalize_professional_subscription_payment(
  p_order_id uuid,p_provider text,p_provider_order_id text,p_provider_payment_id text
) returns uuid language plpgsql security definer set search_path=public as $function$
declare
  v_prof uuid; v_plan uuid; v_status text; v_interval text;
  v_plan_name text; v_target_limit integer;
  v_sub uuid; v_now timestamptz:=now(); v_end timestamptz;
  v_current_end timestamptz; v_current_start timestamptz;
  v_current_used integer:=0; v_current_granted integer:=0; v_remaining integer:=0;
  v_new_granted integer;
begin
  select o.professional_id,o.plan_id,o.status,p.billing_interval,p.name,p.connection_limit
    into v_prof,v_plan,v_status,v_interval,v_plan_name,v_target_limit
  from public.professional_subscription_payment_orders o
  join public.professional_subscription_plans p on p.id=o.plan_id
  where o.id=p_order_id for update of o;

  if v_prof is null then raise exception 'Subscription payment order not found'; end if;
  if v_status='paid' then
    if lower(trim(coalesce(v_plan_name,'')))='referral package' then
      select s.id into v_sub from public.professional_subscriptions s
      where s.professional_id=v_prof and s.status='active'
      order by s.current_period_end desc limit 1;
      return v_sub;
    end if;
    select id into v_sub from public.professional_subscriptions
    where provider_order_id=p_provider_order_id limit 1;
    return v_sub;
  end if;
  if v_status in ('failed','cancelled','refunded') then
    raise exception 'Payment order cannot be finalized';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_prof::text, 0));

  update public.professional_subscriptions
  set status='expired',updated_at=v_now
  where professional_id=v_prof
    and status in ('active','past_due')
    and current_period_end is not null
    and current_period_end<=v_now;

  select s.id,s.current_period_start,s.current_period_end,
         coalesce(s.connections_used,0),coalesce(s.connections_granted,0)
    into v_sub,v_current_start,v_current_end,v_current_used,v_current_granted
  from public.professional_subscriptions s
  where s.professional_id=v_prof
    and s.status in ('trial','active','past_due')
    and s.current_period_end>v_now
  order by s.created_at desc limit 1 for update of s;

  -- Referral payment adds one month to the current subscription only.
  -- Preserve plan, connection allowance, usage, and existing subscription provider IDs.
  if lower(trim(coalesce(v_plan_name,'')))='referral package' then
    if v_sub is null then
      raise exception 'Referral Package requires an existing active subscription';
    end if;

    v_end:=greatest(v_current_end,v_now)+interval '1 month';

    update public.professional_subscription_payment_orders
    set status='paid',provider=coalesce(p_provider,'razorpay'),
        provider_order_id=p_provider_order_id,provider_payment_id=p_provider_payment_id,
        metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
          'referral_extension_applied',true,'extended_subscription_id',v_sub,
          'extension_months',1
        ),
        updated_at=v_now
    where id=p_order_id;

    update public.professional_subscriptions
    set status='active',current_period_end=v_end,cancelled_at=null,updated_at=v_now
    where id=v_sub;
    return v_sub;
  end if;

  if v_sub is not null then
    v_remaining:=greatest(greatest(v_current_granted,v_target_limit)-v_current_used,0);
    v_new_granted:=v_current_used+v_remaining+v_target_limit;
    v_end:=greatest(v_current_end,v_now)+case v_interval
      when 'monthly' then interval '1 month'
      when 'two_months' then interval '2 months'
      when 'quarterly' then interval '3 months'
      when 'annual' then interval '1 year'
      else null end;
    if v_interval not in ('monthly','two_months','quarterly','annual') then
      raise exception 'Unsupported subscription duration';
    end if;
  else
    v_new_granted:=v_target_limit;
    v_current_start:=v_now;
    v_end:=v_now+case v_interval
      when 'monthly' then interval '1 month'
      when 'two_months' then interval '2 months'
      when 'quarterly' then interval '3 months'
      when 'annual' then interval '1 year'
      else null end;
    if v_interval not in ('monthly','two_months','quarterly','annual') then
      raise exception 'Unsupported subscription duration';
    end if;
  end if;

  update public.professional_subscription_payment_orders
  set status='paid',provider=coalesce(p_provider,'razorpay'),
      provider_order_id=p_provider_order_id,provider_payment_id=p_provider_payment_id,updated_at=v_now
  where id=p_order_id;

  if v_sub is not null then
    update public.professional_subscriptions
    set plan_id=v_plan,status='active',provider=coalesce(p_provider,'razorpay'),
        provider_order_id=p_provider_order_id,provider_payment_id=p_provider_payment_id,
        current_period_start=coalesce(v_current_start,v_now),current_period_end=v_end,
        connections_granted=v_new_granted,cancelled_at=null,updated_at=v_now
    where id=v_sub;
  else
    insert into public.professional_subscriptions(
      professional_id,plan_id,status,provider,provider_order_id,provider_payment_id,
      started_at,current_period_start,current_period_end,connections_used,connections_granted
    ) values(
      v_prof,v_plan,'active',coalesce(p_provider,'razorpay'),p_provider_order_id,p_provider_payment_id,
      v_now,v_now,v_end,0,v_new_granted
    ) returning id into v_sub;
  end if;

  return v_sub;
end;
$function$;

revoke all on function public.create_professional_subscription_payment_order(uuid) from public,anon;
grant execute on function public.create_professional_subscription_payment_order(uuid) to authenticated;
revoke all on function public.finalize_professional_subscription_payment(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.finalize_professional_subscription_payment(uuid,text,text,text) to service_role;

-- Repair the already-paid referral order created for a professional with an active plan.
-- Metadata guard makes this backfill safe to run only once.
do $backfill$
declare
  v_order uuid := '94777097-f018-4f42-8ac9-b537cc0091b1';
  v_prof uuid := '67a46620-0e46-4c84-8ffe-ad5ea664e100';
  v_sub uuid;
begin
  select s.id into v_sub
  from public.professional_subscriptions s
  where s.professional_id=v_prof and s.status='active' and s.current_period_end>now()
  order by s.current_period_end desc limit 1 for update;

  if v_sub is not null and exists(
    select 1 from public.professional_subscription_payment_orders o
    where o.id=v_order and o.status='paid'
      and coalesce(o.metadata->>'referral_extension_applied','false')<>'true'
  ) then
    update public.professional_subscriptions
    set current_period_end=current_period_end+interval '1 month',updated_at=now()
    where id=v_sub;

    update public.professional_subscription_payment_orders
    set metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
      'referral_extension_applied',true,'extended_subscription_id',v_sub,
      'extension_months',1,'backfilled_at',now()
    ),updated_at=now()
    where id=v_order;
  end if;
end;
$backfill$;
