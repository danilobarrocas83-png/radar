-- Novant Prospect: criação de acessos (login e senha) pelo dono
create extension if not exists pgcrypto with schema extensions;

create or replace function public._cria_login(p_usuario text, p_nome text, p_papel text, p_senha text, p_legado text default null)
returns uuid language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_id uuid := gen_random_uuid();
  v_usuario text := lower(trim(p_usuario));
  v_email text;
begin
  if v_usuario !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'Usuário inválido. Use de 3 a 30 letras minúsculas, números, ponto ou hífen.';
  end if;
  if coalesce(length(p_senha), 0) < 8 then
    raise exception 'A senha precisa ter pelo menos 8 caracteres.';
  end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'Informe o nome.'; end if;
  if exists (select 1 from public.perfis where usuario = v_usuario) then
    raise exception 'Esse usuário já existe.';
  end if;
  v_email := v_usuario || '@novantprospect.app';
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email,
    crypt(p_senha, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('nome', trim(p_nome)), now(), now(),
    '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  insert into public.perfis (id, nome, usuario, papel, legado_id) values (v_id, trim(p_nome), v_usuario, p_papel, nullif(trim(coalesce(p_legado, '')), ''));
  return v_id;
end $$;
revoke all on function public._cria_login(text, text, text, text, text) from public, anon, authenticated;

-- Só funciona enquanto não existir nenhum dono: é a primeira abertura do sistema.
create or replace function public.criar_primeiro_dono(p_usuario text, p_nome text, p_senha text)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.perfis where papel = 'dono') then
    raise exception 'O sistema já tem um dono. Peça o seu acesso a ele.';
  end if;
  return public._cria_login(p_usuario, p_nome, 'dono', p_senha, null);
end $$;
grant execute on function public.criar_primeiro_dono(text, text, text) to anon, authenticated;

create or replace function public.criar_acesso(p_usuario text, p_nome text, p_papel text, p_senha text, p_legado text default null)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_dono() then raise exception 'Só um dono pode criar acessos.'; end if;
  if p_papel not in ('dono', 'vendedor') then raise exception 'Perfil inválido.'; end if;
  return public._cria_login(p_usuario, p_nome, p_papel, p_senha, p_legado);
end $$;
revoke all on function public.criar_acesso(text, text, text, text, text) from public, anon;
grant execute on function public.criar_acesso(text, text, text, text, text) to authenticated;

create or replace function public.redefinir_senha(p_id uuid, p_senha text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.sou_dono() then raise exception 'Só um dono pode trocar senhas.'; end if;
  if coalesce(length(p_senha), 0) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now() where id = p_id;
end $$;
revoke all on function public.redefinir_senha(uuid, text) from public, anon;
grant execute on function public.redefinir_senha(uuid, text) to authenticated;

-- Avisos em tempo real para quem está com o sistema aberto.
do $$ begin
  alter publication supabase_realtime add table public.avisos;
exception when duplicate_object then null; when undefined_object then null; end $$;
