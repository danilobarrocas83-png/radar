-- Novant Prospect: estrutura do banco (versão 1)
-- Pessoas com acesso. O id é o mesmo do login (auth.users).
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  usuario text not null unique,
  papel text not null default 'vendedor' check (papel in ('dono','vendedor')),
  ativo boolean not null default true,
  cota int not null default 30,
  legado_id text unique,            -- id no sistema antigo (v14, gestor...), usado na importação
  criado_em timestamptz not null default now()
);

-- Cada empresa, já com a etapa em que está no funil.
create table if not exists public.leads (
  id text primary key,
  empresa text not null,
  nicho text, cidade text, uf text,
  wa text, tel text, email text, cnpj text,
  capital bigint, prio text, gancho text, oferta text, fonte text,
  lote date,
  vendedor uuid references public.perfis(id),
  vendedor_legado text,             -- quem atendeu no sistema antigo, quando a pessoa já saiu
  status text not null default 'novo',
  motivo text,
  primeira_em date,                 -- dia da primeira mensagem
  ultima_em date,                   -- dia da última marcação
  nota text,
  reuniao_em timestamptz,
  transferido_para uuid references public.perfis(id),
  transferido_por uuid references public.perfis(id),
  transferido_em timestamptz,
  transf_motivo text, transf_recado text,
  arquivado boolean not null default false,   -- base antiga, fora da fila
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists leads_vendedor_status on public.leads (vendedor, status);
create index if not exists leads_status on public.leads (status) where not arquivado;
create index if not exists leads_transferido on public.leads (transferido_para) where transferido_para is not null;

-- Histórico: cada marcação vira uma linha e nunca é apagada.
create table if not exists public.eventos (
  id bigint generated always as identity primary key,
  lead_id text not null references public.leads(id) on delete cascade,
  autor uuid references public.perfis(id),
  autor_legado text,
  tipo text not null default 'toque' check (tipo in ('toque','transferencia','nota','reuniao')),
  status text, motivo text, texto text,
  dia date not null default (now() at time zone 'America/Fortaleza')::date,
  primeiro boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists eventos_lead on public.eventos (lead_id);
create index if not exists eventos_autor_dia on public.eventos (autor, dia);
create index if not exists eventos_dia on public.eventos (dia);

-- Avisos dentro do sistema.
create table if not exists public.avisos (
  id bigint generated always as identity primary key,
  para uuid not null references public.perfis(id) on delete cascade,
  de uuid references public.perfis(id),
  tipo text not null,
  lead_id text references public.leads(id) on delete cascade,
  texto text not null,
  lido boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists avisos_para on public.avisos (para, lido, criado_em desc);

-- Ajustes gerais (cota, cadência, textos).
create table if not exists public.ajustes (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Quem é dono?
create or replace function public.sou_dono() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'dono' and ativo);
$$;
create or replace function public.estou_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create or replace function public.marca_atualizacao() returns trigger language plpgsql as $$
begin new.atualizado_em = now(); return new; end $$;
drop trigger if exists leads_atualizado on public.leads;
create trigger leads_atualizado before update on public.leads for each row execute function public.marca_atualizacao();

-- Segurança por linha
alter table public.perfis enable row level security;
alter table public.leads enable row level security;
alter table public.eventos enable row level security;
alter table public.avisos enable row level security;
alter table public.ajustes enable row level security;

drop policy if exists perfis_ver on public.perfis;
create policy perfis_ver on public.perfis for select to authenticated using (public.estou_ativo());
drop policy if exists perfis_dono on public.perfis;
create policy perfis_dono on public.perfis for all to authenticated using (public.sou_dono()) with check (public.sou_dono());

drop policy if exists leads_ver on public.leads;
create policy leads_ver on public.leads for select to authenticated
  using (public.sou_dono() or (public.estou_ativo() and (vendedor = auth.uid() or transferido_por = auth.uid())));
drop policy if exists leads_marcar on public.leads;
create policy leads_marcar on public.leads for update to authenticated
  using (public.sou_dono() or (public.estou_ativo() and vendedor = auth.uid()))
  with check (public.sou_dono() or (public.estou_ativo() and vendedor = auth.uid()));
drop policy if exists leads_dono_cria on public.leads;
create policy leads_dono_cria on public.leads for insert to authenticated with check (public.sou_dono());
drop policy if exists leads_dono_apaga on public.leads;
create policy leads_dono_apaga on public.leads for delete to authenticated using (public.sou_dono());

drop policy if exists eventos_ver on public.eventos;
create policy eventos_ver on public.eventos for select to authenticated
  using (public.sou_dono() or (public.estou_ativo() and (autor = auth.uid()
         or exists (select 1 from public.leads l where l.id = lead_id and l.vendedor = auth.uid()))));
drop policy if exists eventos_criar on public.eventos;
create policy eventos_criar on public.eventos for insert to authenticated
  with check (public.sou_dono() or (public.estou_ativo() and autor = auth.uid()));

drop policy if exists avisos_ver on public.avisos;
create policy avisos_ver on public.avisos for select to authenticated using (para = auth.uid());
drop policy if exists avisos_ler on public.avisos;
create policy avisos_ler on public.avisos for update to authenticated using (para = auth.uid()) with check (para = auth.uid());
drop policy if exists avisos_criar on public.avisos;
create policy avisos_criar on public.avisos for insert to authenticated with check (public.estou_ativo() and de = auth.uid());

drop policy if exists ajustes_ver on public.ajustes;
create policy ajustes_ver on public.ajustes for select to authenticated using (public.estou_ativo());
drop policy if exists ajustes_dono on public.ajustes;
create policy ajustes_dono on public.ajustes for all to authenticated using (public.sou_dono()) with check (public.sou_dono());

-- Ranking: todos veem os números do time, sem ver os leads dos outros.
create or replace function public.ranking(de date, ate date)
returns table (autor uuid, primeiras bigint, followups bigint, respostas bigint, reunioes bigint)
language sql stable security definer set search_path = public as $$
  select e.autor,
    count(*) filter (where e.status = 'contatado'),
    count(*) filter (where e.status in ('fup1','fup2','fup3','fup4','ret1','ret2')),
    count(distinct e.lead_id) filter (where e.status in ('conversa','reuniao','proposta','fechado')),
    count(distinct e.lead_id) filter (where e.status = 'reuniao')
  from public.eventos e
  where public.estou_ativo() and e.tipo = 'toque' and e.autor is not null and e.dia between de and ate
  group by e.autor;
$$;

-- Existe algum acesso criado? Usado só na primeira abertura do sistema.
create or replace function public.tem_dono() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where papel = 'dono');
$$;
grant execute on function public.tem_dono() to anon, authenticated;
grant execute on function public.ranking(date, date) to authenticated;

insert into public.ajustes (chave, valor) values
  ('cadencia', '{"cota":30,"followup_dias":2,"retomada_dias":2,"dias_followup":[2,4],"intervalo_seg":30}'::jsonb)
on conflict (chave) do nothing;
