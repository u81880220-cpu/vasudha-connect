-- Keep assigned pending requests visible for their full 24-hour lifetime,
-- independent of whether the underlying customer-professional connection later expires.
create or replace function public.get_professional_requests_with_service()
returns table(
  id uuid,
  title text,
  description text,
  preferred_date date,
  preferred_time text,
  budget_min_inr numeric,
  budget_max_inr numeric,
  status public.quote_status,
  created_at timestamptz,
  customer_id uuid,
  service_name text,
  sub_service_name text
)
language sql
stable
security definer
set search_path = public
as $function$
  select r.id,
         r.title,
         r.description,
         r.preferred_date,
         r.preferred_time,
         r.budget_min_inr,
         r.budget_max_inr,
         r.status,
         r.created_at,
         r.customer_id,
         s.name as service_name,
         ss.name as sub_service_name
  from public.service_requests r
  left join public.service_catalogue_services s on s.id = r.service_id
  left join public.service_catalogue_sub_services ss on ss.id = r.sub_service_id
  where auth.uid() is not null
    and r.professional_id = auth.uid()
    and r.status in ('requested'::public.quote_status, 'submitted'::public.quote_status)
    and r.created_at > now() - interval '24 hours'
  order by r.created_at desc
  limit 50;
$function$;

-- Expire pending requests in the database, not merely in the UI.
create or replace function public.expire_pending_service_requests()
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_expired_count integer;
begin
  update public.service_requests
     set status = 'expired'::public.quote_status,
         updated_at = now()
   where status in ('requested'::public.quote_status, 'submitted'::public.quote_status)
     and created_at <= now() - interval '24 hours';

  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$function$;

-- This maintenance function is intended for the scheduled database job only.
revoke all on function public.expire_pending_service_requests() from public, anon, authenticated;

do $block$
begin
  if not exists (
    select 1 from cron.job
    where jobname = 'kampro-expire-pending-service-requests'
  ) then
    perform cron.schedule(
      'kampro-expire-pending-service-requests',
      '*/5 * * * *',
      'select public.expire_pending_service_requests();'
    );
  end if;
end
$block$;
