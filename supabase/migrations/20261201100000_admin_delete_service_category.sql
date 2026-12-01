create or replace function public.admin_delete_service_category(p_category_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_name text;
  v_service_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;
  if p_category_id is null then
    raise exception 'Category is required';
  end if;
  select name into v_name from public.service_categories where id=p_category_id for update;
  if v_name is null then raise exception 'Category not found'; end if;
  select count(*) into v_service_count from public.service_catalogue_services where category_id=p_category_id;
  if v_service_count>0 then
    raise exception 'This category contains % service(s). Move or delete those services before deleting the category.',v_service_count;
  end if;
  delete from public.service_categories where id=p_category_id;
end;
$function$;
revoke all on function public.admin_delete_service_category(uuid) from public,anon;
grant execute on function public.admin_delete_service_category(uuid) to authenticated;