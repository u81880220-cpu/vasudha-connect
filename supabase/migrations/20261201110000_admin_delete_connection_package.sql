create or replace function public.admin_delete_connection_package(p_code public.connection_package_code)
returns void
language plpgsql
security definer
set search_path=public
as $function$
declare
  v_name text;
  v_purchase_count integer;
  v_order_count integer;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_code is null then raise exception 'Package code is required'; end if;
  select name into v_name from public.connection_packages where code=p_code for update;
  if v_name is null then raise exception 'Package not found'; end if;
  select count(*) into v_purchase_count from public.connection_purchases where package_code=p_code;
  select count(*) into v_order_count from public.connection_payment_orders where package_code=p_code;
  if v_purchase_count>0 or v_order_count>0 then
    raise exception 'This package has purchase or payment history (% purchases, % payment orders). Disable it instead to preserve records.',v_purchase_count,v_order_count;
  end if;
  delete from public.connection_packages where code=p_code;
  perform public.admin_record_audit(p_action=>'delete_connection_package',p_entity_type=>'connection_package',p_entity_id=>null,p_metadata=>jsonb_build_object('code',p_code::text,'name',v_name));
end;
$function$;
revoke all on function public.admin_delete_connection_package(public.connection_package_code) from public,anon;
grant execute on function public.admin_delete_connection_package(public.connection_package_code) to authenticated;