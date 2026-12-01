create or replace function public.admin_professional_verification_documents(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;
  if p_user_id is null then
    raise exception 'Professional is required';
  end if;

  select jsonb_build_object(
    'skill_verification_status', pp.skill_verification_status,
    'identity_verification_status', pp.verification_status,
    'documents', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', vd.id,
          'document_type', vd.document_type,
          'document_path', vd.document_url,
          'status', vd.status,
          'reviewer_note', vd.reviewer_note,
          'reviewer_id', vd.reviewer_id,
          'submitted_at', vd.submitted_at,
          'reviewed_at', vd.reviewed_at
        )
        order by vd.submitted_at desc
      )
      from public.verification_documents vd
      where vd.professional_id = p_user_id
    ), '[]'::jsonb)
  )
  into v_result
  from public.professional_profiles pp
  where pp.user_id = p_user_id;

  if v_result is null then
    raise exception 'Professional not found';
  end if;

  return v_result;
end;
$function$;

revoke all on function public.admin_professional_verification_documents(uuid) from public, anon;
grant execute on function public.admin_professional_verification_documents(uuid) to authenticated;
