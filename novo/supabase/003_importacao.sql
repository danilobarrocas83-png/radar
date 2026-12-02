-- Novant Prospect: o dono pode refazer a importação do histórico antigo
drop policy if exists eventos_dono_apaga on public.eventos;
create policy eventos_dono_apaga on public.eventos for delete to authenticated using (public.sou_dono());
