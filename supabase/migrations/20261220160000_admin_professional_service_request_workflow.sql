-- Admin workflow for professional service requests: choose category, deduplicate catalogue entries,
-- attach the approved service to the requesting professional, and audit the decision.
create or replace function public.admin_decide_professional_service_request(
  p_request_id uuid,
  p_mode text,
  p_category_id uuid default null,
  p_new_category_name text default null,
  p_existing_service_id uuid default null,
  p_rejection_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.professional_service_requests%rowtype;
  v_category_id uuid;
  v_service_id uuid;
  v_sub_service_id uuid;
  v_category_name text;
  v_service_name text;
  v_sub_service_name text;
  v_category_slug text;
  v_service_slug text;
  v_sub_slug text;
  v_slug_suffix text;
  v_assignment_created boolean := false;
  v_assignment_rows integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  if p_mode not in ('attach_existing_category','create_new_category','reject') then
    raise exception 'Invalid service request decision';
  end if;

  select * into r
  from public.professional_service_requests
  where id = p_request_id
  for update;

  if not found then raise exception 'Service request not found'; end if;
  if r.status <> 'pending' then raise exception 'This request has already been reviewed'; end if;

  if p_mode = 'reject' then
    if coalesce(trim(p_rejection_reason),'') = '' then
      raise exception 'Please provide a rejection reason';
    end if;

    update public.professional_service_requests
       set status='rejected', admin_note=trim(p_rejection_reason),
           reviewed_by=auth.uid(), reviewed_at=now(), updated_at=now()
     where id=p_request_id;

    insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,metadata)
    values(auth.uid(),'reject_professional_service_request','professional_service_request',p_request_id,
      jsonb_build_object('professional_id',r.professional_id,'service_name',r.service_name,'reason',trim(p_rejection_reason)));

    return jsonb_build_object('success',true,'status','rejected');
  end if;

  v_service_name := trim(r.service_name);
  if v_service_name = '' then raise exception 'Requested service name is empty'; end if;

  if p_mode = 'attach_existing_category' then
    if p_category_id is null then raise exception 'Select an active category'; end if;
    select id,name,slug into v_category_id,v_category_name,v_category_slug
      from public.service_categories
     where id=p_category_id and status='active'
     for share;
    if v_category_id is null then raise exception 'Selected category is not active'; end if;
  else
    v_category_name := trim(coalesce(p_new_category_name,''));
    if v_category_name = '' then raise exception 'Enter a new category name'; end if;
    if exists(select 1 from public.service_categories where lower(trim(name))=lower(v_category_name)) then
      raise exception 'A category with this name already exists. Choose the existing category instead.';
    end if;
    v_category_slug := trim(both '-' from regexp_replace(lower(v_category_name),'[^a-z0-9]+','-','g'));
    if v_category_slug = '' then raise exception 'Category name must contain letters or numbers'; end if;
    v_slug_suffix := substr(replace(gen_random_uuid()::text,'-',''),1,8);
    if exists(select 1 from public.service_categories where slug=v_category_slug) then
      v_category_slug := v_category_slug || '-' || v_slug_suffix;
    end if;
    insert into public.service_categories(name,slug,status,description)
    values(v_category_name,v_category_slug,'active','Created after approval of professional service request '||p_request_id::text)
    returning id into v_category_id;
  end if;

  if p_existing_service_id is not null then
    select id,category_id,name into v_service_id,v_category_id,v_service_name
      from public.service_catalogue_services
     where id=p_existing_service_id
       and category_id=v_category_id
       and status='active'
     for share;
    if v_service_id is null then raise exception 'Selected existing service is not active in the selected category'; end if;
    -- Admin explicitly maps the requested service to this active catalogue service.
    -- Keep the selected catalogue service name as the canonical service; the request
    -- name and sub-service remain recorded in the request/audit metadata.
  else
    select id into v_service_id
      from public.service_catalogue_services
     where category_id=v_category_id and lower(trim(name))=lower(v_service_name)
     order by (status='active') desc, created_at
     limit 1
     for update;

    if v_service_id is not null then
      update public.service_catalogue_services set status='active',updated_at=now() where id=v_service_id;
    else
      v_service_slug := v_category_slug || '-' || trim(both '-' from regexp_replace(lower(v_service_name),'[^a-z0-9]+','-','g'));
      if v_service_slug = v_category_slug || '-' then raise exception 'Service name must contain letters or numbers'; end if;
      if exists(select 1 from public.service_catalogue_services where slug=v_service_slug) then
        v_service_slug := v_service_slug || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,8);
      end if;
      insert into public.service_catalogue_services(category_id,name,slug,status,description)
      values(v_category_id,v_service_name,v_service_slug,'active',nullif(trim(r.description),''))
      returning id into v_service_id;
    end if;
  end if;

  -- A professional assignment is stored at sub-service level. Use the requested
  -- sub-service where supplied, otherwise the catalogue's existing General / Any option.
  v_sub_service_name := coalesce(nullif(trim(r.sub_service_name),''),'General / Any');
  select id into v_sub_service_id
    from public.service_catalogue_sub_services
   where service_id=v_service_id and lower(trim(name))=lower(v_sub_service_name)
   order by (status='active') desc, created_at
   limit 1
   for update;

  if v_sub_service_id is null then
    v_sub_slug := (select slug from public.service_catalogue_services where id=v_service_id)
      || '-' || trim(both '-' from regexp_replace(lower(v_sub_service_name),'[^a-z0-9]+','-','g'));
    if exists(select 1 from public.service_catalogue_sub_services where slug=v_sub_slug) then
      v_sub_slug := v_sub_slug || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,8);
    end if;
    insert into public.service_catalogue_sub_services(service_id,name,slug,status,description)
    values(v_service_id,v_sub_service_name,v_sub_slug,'active',nullif(trim(r.description),''))
    returning id into v_sub_service_id;
  else
    update public.service_catalogue_sub_services set status='active',updated_at=now() where id=v_sub_service_id;
  end if;

  insert into public.professional_sub_services(professional_id,sub_service_id,years_experience,is_primary)
  values(r.professional_id,v_sub_service_id,0,
    not exists(select 1 from public.professional_sub_services where professional_id=r.professional_id))
  on conflict (professional_id,sub_service_id) do nothing;
  get diagnostics v_assignment_rows = row_count;
  v_assignment_created := v_assignment_rows > 0;

  update public.professional_service_requests
     set status='approved',admin_note=null,reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now()
   where id=p_request_id;

  insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(auth.uid(),'approve_professional_service_request','professional_service_request',p_request_id,
    jsonb_build_object(
      'mode',p_mode,
      'professional_id',r.professional_id,
      'category_id',v_category_id,
      'category_name',v_category_name,
      'service_id',v_service_id,
      'service_name',v_service_name,
      'sub_service_id',v_sub_service_id,
      'sub_service_name',v_sub_service_name,
      'assignment_created',v_assignment_created
    ));

  return jsonb_build_object('success',true,'status','approved',
    'category_id',v_category_id,'service_id',v_service_id,'sub_service_id',v_sub_service_id,
    'professional_id',r.professional_id,'assignment_created',v_assignment_created);
end;
$$;

revoke all on function public.admin_decide_professional_service_request(uuid,text,uuid,text,uuid,text) from public,anon;
grant execute on function public.admin_decide_professional_service_request(uuid,text,uuid,text,uuid,text) to authenticated;
