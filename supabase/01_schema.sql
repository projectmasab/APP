-- =====================================================================
-- إدارة مشاريع مساب: مخطط قاعدة البيانات والصلاحيات (Supabase / PostgreSQL)
-- شغّل هذا الملف مرة واحدة في SQL Editor، ثم شغّل 02_seed.sql
-- كل الصلاحيات مفروضة داخل قاعدة البيانات (Row Level Security)،
-- فلا يستطيع أي مستخدم تجاوزها حتى لو عدّل كود الواجهة.
-- =====================================================================

-- ---------- الجداول ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  full_name  text not null default '',
  phone      text not null default '',
  company    text not null default '',
  role       text not null default 'viewer'
             check (role in ('admin','exec','pm','engineer','contractor','viewer')),
  active     boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  role    text not null,
  perm    text not null,
  allowed boolean not null default false,
  primary key (role, perm)
);

create table if not exists public.projects (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  building_no     integer,
  name            text not null,
  group_name      text not null default '',
  block           integer,
  duration_months integer not null default 8,
  progress        numeric not null default 0 check (progress >= 0 and progress <= 1),
  progress_mode   text not null default 'manual' check (progress_mode in ('manual','auto')),
  stage           integer not null default 0 check (stage between 0 and 7),
  last_stage_text text not null default '',
  ref             text not null default '',
  poly            jsonb,
  start_date      date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  updated_by      uuid
);

-- التكلفة في جدول مستقل حتى تُحجب فعليًا عمّن لا يملك صلاحية رؤية التكاليف
create table if not exists public.project_finance (
  project_id uuid primary key references public.projects(id) on delete cascade,
  cost       numeric not null default 0 check (cost >= 0)
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  can_update boolean not null default false,
  primary key (project_id, user_id)
);
alter table public.project_members add column if not exists can_update boolean not null default false;
create index if not exists project_members_user on public.project_members(user_id);

create table if not exists public.task_templates (
  seq           integer primary key,
  phase         text not null,
  description   text not null,
  duration_days integer not null default 1,
  responsible   text not null default ''
);

create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  seq           integer not null,
  phase         text not null,
  description   text not null,
  duration_days integer not null default 1,
  responsible   text not null default '',
  status        text not null default 'todo' check (status in ('todo','doing','done')),
  progress      integer not null default 0 check (progress between 0 and 100),
  note          text not null default '',
  actual_start  date,
  actual_end    date,
  updated_at    timestamptz,
  updated_by    uuid,
  unique (project_id, seq)
);
create index if not exists tasks_project on public.tasks(project_id, seq);

-- سجل التحديثات: منه تُبنى التقارير اليومية والأسبوعية والشهرية تلقائيًا
create table if not exists public.task_updates (
  id          bigint generated always as identity primary key,
  task_id     uuid not null references public.tasks(id) on delete cascade,
  project_id  uuid not null references public.projects(id) on delete cascade,
  report_date date not null default current_date,
  status      text not null check (status in ('todo','doing','done')),
  progress    integer not null default 0 check (progress between 0 and 100),
  note        text not null default '',
  user_id     uuid,
  user_name   text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists task_updates_date on public.task_updates(report_date, project_id);
create index if not exists task_updates_project on public.task_updates(project_id, report_date);

create table if not exists public.files (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  category      text not null default 'أخرى',
  name          text not null,
  path          text not null unique,
  size          bigint not null default 0,
  mime          text not null default '',
  uploaded_by   uuid,
  uploader_name text not null default '',
  created_at    timestamptz not null default now()
);
create index if not exists files_project on public.files(project_id, created_at desc);

-- ---------- دوال الصلاحيات ----------
create or replace function public.has_perm(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles pr
    where pr.id = auth.uid() and pr.active
      and (pr.role = 'admin' or exists (
        select 1 from public.role_permissions rp
        where rp.role = pr.role and rp.perm = p and rp.allowed))
  );
$$;

create or replace function public.can_see_project(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_perm('projects.view_all') or exists (
    select 1 from public.project_members m
    join public.profiles pr on pr.id = m.user_id
    where m.project_id = pid and m.user_id = auth.uid() and pr.active
  );
$$;

-- تحديث مهام مشروع: بصلاحية الدور على المشاريع المرئية، أو بإذن خاص للمستخدم على هذا المشروع
create or replace function public.can_update_project(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (public.has_perm('tasks.update') and public.can_see_project(pid)) or exists (
    select 1 from public.project_members m
    join public.profiles pr on pr.id = m.user_id
    where m.project_id = pid and m.user_id = auth.uid() and m.can_update and pr.active
  );
$$;
grant execute on function public.can_update_project(uuid) to authenticated;

create or replace function public.try_uuid(t text)
returns uuid language plpgsql immutable as $$
begin
  return t::uuid;
exception when others then
  return null;
end;
$$;

-- ---------- المشغّلات ----------
-- عند تسجيل مستخدم جديد: يُنشأ ملفه غير مفعّل بدور «مشاهد». أول مستخدم في النظام يصبح مدير النظام.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;
  insert into public.profiles (id, email, full_name, phone, company, role, active)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.raw_user_meta_data->>'phone', ''),
          coalesce(new.raw_user_meta_data->>'company', ''),
          case when first_user then 'admin' else 'viewer' end,
          first_user)
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- لا يغيّر الدور أو التفعيل إلا من يملك صلاحية إدارة المستخدمين، ولا يعطّل المدير نفسه
create or replace function public.protect_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;            -- من لوحة Supabase مباشرة
  if not public.has_perm('users.manage') then
    new.role := old.role; new.active := old.active; new.email := old.email;
  elsif old.id = auth.uid() and (new.role <> 'admin' or not new.active) and old.role = 'admin' then
    raise exception 'لا يمكن لمدير النظام تعطيل حسابه أو تغيير دوره بنفسه';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile();

create or replace function public.calc_project_progress(pid uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(round(sum(duration_days * progress)::numeric / nullif(sum(duration_days) * 100, 0), 4), 0)
  from public.tasks where project_id = pid;
$$;

create or replace function public.projects_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  if tg_op = 'UPDATE' and new.progress_mode = 'auto' then
    new.progress := public.calc_project_progress(new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists projects_bw on public.projects;
create trigger projects_bw before insert or update on public.projects
  for each row execute function public.projects_before_write();

-- مشروع جديد: تُنشأ له مهام القالب (182 مهمة) وسجل التكلفة، ويُضاف منشئه عضوًا فيه
create or replace function public.projects_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.tasks (project_id, seq, phase, description, duration_days, responsible)
  select new.id, seq, phase, description, duration_days, responsible from public.task_templates;
  insert into public.project_finance (project_id, cost) values (new.id, 0) on conflict do nothing;
  if auth.uid() is not null then
    insert into public.project_members (project_id, user_id) values (new.id, auth.uid()) on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists projects_ai on public.projects;
create trigger projects_ai after insert on public.projects
  for each row execute function public.projects_after_insert();

-- عند أي تحديث لمهمة: تتحول العمارة إلى الحساب التلقائي، وتُحدَّث نسبتها ومرحلتها وآخر تطوراتها من المهام
create or replace function public.sync_project(pid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare mx integer; txt text;
begin
  select max(seq) into mx from public.tasks where project_id = pid and status <> 'todo';
  if mx is null then return; end if;
  select description into txt from public.tasks
  where project_id = pid and status <> 'todo' order by updated_at desc, seq desc limit 1;
  update public.projects set
    progress_mode = 'auto',
    progress = public.calc_project_progress(pid),
    last_stage_text = coalesce(txt, ''),
    stage = case when mx <= 22 then 0 when mx in (23, 26) then 1 when mx in (24, 25) then 2
                 when mx <= 29 then 3 when mx <= 67 then 4 when mx <= 107 then 5
                 when mx <= 133 then 6 else 7 end
  where id = pid;
end;
$$;
revoke all on function public.sync_project(uuid) from public, anon, authenticated;

create or replace function public.tasks_after_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.sync_project(new.project_id);
  update public.projects set progress = public.calc_project_progress(new.project_id)
  where id = new.project_id and progress_mode = 'auto';
  return new;
end;
$$;
drop trigger if exists tasks_au on public.tasks;
create trigger tasks_au after update of status, progress on public.tasks
  for each row execute function public.tasks_after_update();

-- ---------- تحديث مهمة (يُستدعى من التطبيق) ----------
-- يحدّث المهمة ويكتب سطرًا في سجل التحديثات. الصلاحيات تُفرض عبر RLS لأن الدالة تعمل بصلاحية المستخدم.
create or replace function public.update_task(
  p_task uuid, p_status text, p_progress integer, p_note text, p_date date)
returns public.tasks language plpgsql security invoker set search_path = public as $$
declare t public.tasks; pr integer; nm text;
begin
  if p_status not in ('todo','doing','done') then raise exception 'حالة غير صحيحة'; end if;
  pr := case p_status when 'done' then 100 when 'todo' then 0
        else greatest(0, least(99, coalesce(p_progress, 0))) end;
  update public.tasks set
    status = p_status, progress = pr, note = coalesce(p_note, ''),
    actual_start = case when p_status = 'todo' then null else coalesce(actual_start, p_date) end,
    actual_end   = case when p_status = 'done' then coalesce(actual_end, p_date) else null end,
    updated_at = now(), updated_by = auth.uid()
  where id = p_task
  returning * into t;
  if t.id is null then raise exception 'لا تملك صلاحية تحديث هذه المهمة'; end if;
  select full_name into nm from public.profiles where id = auth.uid();
  insert into public.task_updates (task_id, project_id, report_date, status, progress, note, user_id, user_name)
  values (t.id, t.project_id, coalesce(p_date, current_date), p_status, pr, coalesce(p_note, ''), auth.uid(), coalesce(nm, ''));
  return t;
end;
$$;

-- حذف مستخدم نهائيًا: لمدير النظام فقط، ولا يحذف نفسه
create or replace function public.delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active) then
    raise exception 'لا تملك صلاحية حذف المستخدمين';
  end if;
  if p_user = auth.uid() then raise exception 'لا يمكنك حذف حسابك بنفسك'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then raise exception 'لا يمكن حذف مدير النظام'; end if;
  delete from auth.users where id = p_user;
end;
$$;
revoke all on function public.delete_user(uuid) from public, anon;
grant execute on function public.delete_user(uuid) to authenticated;

-- ---------- تفعيل RLS والسياسات ----------
alter table public.profiles          enable row level security;
alter table public.role_permissions  enable row level security;
alter table public.projects          enable row level security;
alter table public.project_finance   enable row level security;
alter table public.project_members   enable row level security;
alter table public.task_templates    enable row level security;
alter table public.tasks             enable row level security;
alter table public.task_updates      enable row level security;
alter table public.files             enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_perm('users.manage'));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_perm('users.manage'))
  with check (id = auth.uid() or public.has_perm('users.manage'));

create policy perms_select on public.role_permissions for select to authenticated using (true);
create policy perms_insert on public.role_permissions for insert to authenticated with check (public.has_perm('users.manage'));
create policy perms_update on public.role_permissions for update to authenticated
  using (public.has_perm('users.manage')) with check (public.has_perm('users.manage'));

create policy projects_select on public.projects for select to authenticated
  using (public.can_see_project(id));
create policy projects_insert on public.projects for insert to authenticated
  with check (public.has_perm('projects.edit'));
create policy projects_update on public.projects for update to authenticated
  using (public.has_perm('projects.edit') and public.can_see_project(id))
  with check (public.has_perm('projects.edit'));
create policy projects_delete on public.projects for delete to authenticated
  using (public.has_perm('projects.delete') and public.can_see_project(id));

create policy finance_select on public.project_finance for select to authenticated
  using (public.has_perm('costs.view') and public.can_see_project(project_id));
create policy finance_update on public.project_finance for update to authenticated
  using (public.has_perm('costs.view') and public.has_perm('projects.edit') and public.can_see_project(project_id))
  with check (public.has_perm('costs.view') and public.has_perm('projects.edit'));

create policy members_select on public.project_members for select to authenticated
  using (user_id = auth.uid() or public.has_perm('users.manage'));
create policy members_insert on public.project_members for insert to authenticated
  with check (public.has_perm('users.manage'));
create policy members_delete on public.project_members for delete to authenticated
  using (public.has_perm('users.manage'));

create policy templates_select on public.task_templates for select to authenticated using (true);

create policy tasks_select on public.tasks for select to authenticated
  using (public.can_see_project(project_id));
create policy tasks_update on public.tasks for update to authenticated
  using (public.can_update_project(project_id))
  with check (public.can_update_project(project_id));

create policy updates_select on public.task_updates for select to authenticated
  using (public.can_see_project(project_id));
create policy updates_insert on public.task_updates for insert to authenticated
  with check (public.can_update_project(project_id) and user_id = auth.uid());

create policy files_select on public.files for select to authenticated
  using (public.has_perm('files.view') and public.can_see_project(project_id));
create policy files_insert on public.files for insert to authenticated
  with check (public.has_perm('files.upload') and public.can_see_project(project_id) and uploaded_by = auth.uid());
create policy files_delete on public.files for delete to authenticated
  using (public.has_perm('files.delete') and public.can_see_project(project_id));

-- ---------- الامتيازات: للمستخدم المسجّل فقط، ولا شيء للزائر ----------
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.has_perm(text), public.can_see_project(uuid), public.try_uuid(text),
  public.update_task(uuid, text, integer, text, date), public.calc_project_progress(uuid) to authenticated;

-- ---------- مصفوفة الصلاحيات الافتراضية (تُعدَّل لاحقًا من شاشة الصلاحيات) ----------
insert into public.role_permissions (role, perm, allowed)
select r.role, p.perm, (r.role || ':' || p.perm) = any (array[
  'exec:projects.view_all','exec:costs.view','exec:reports.view','exec:reports.export','exec:files.view','exec:map.view','exec:view.overview','exec:view.ranking','exec:view.stages','exec:view.table','exec:view.print',
  'pm:projects.edit','pm:tasks.update','pm:costs.view','pm:reports.view','pm:reports.export','pm:files.view','pm:files.upload','pm:files.delete','pm:map.view','pm:view.overview','pm:view.ranking','pm:view.stages','pm:view.table','pm:view.print',
  'engineer:tasks.update','engineer:reports.view','engineer:files.view','engineer:files.upload',
  'contractor:tasks.update','contractor:files.view','contractor:files.upload',
  'viewer:reports.view','viewer:files.view'])
from (values ('exec'),('pm'),('engineer'),('contractor'),('viewer')) r(role)
cross join (values ('projects.view_all'),('projects.edit'),('projects.delete'),('tasks.update'),('costs.view'),
  ('reports.view'),('reports.export'),('files.view'),('files.upload'),('files.delete'),('map.view'),('users.manage'),
  ('view.overview'),('view.ranking'),('view.stages'),('view.table'),('view.print')) p(perm)
on conflict (role, perm) do nothing;

-- ---------- مكان حفظ ملفات المشاريع (Supabase Storage) ----------
-- مسار كل ملف: <معرّف المشروع>/<اسم الملف> داخل مخزن خاص غير عام
insert into storage.buckets (id, name, public) values ('project-files', 'project-files', false)
on conflict (id) do nothing;

drop policy if exists pf_select on storage.objects;
drop policy if exists pf_insert on storage.objects;
drop policy if exists pf_delete on storage.objects;
create policy pf_select on storage.objects for select to authenticated
  using (bucket_id = 'project-files' and public.has_perm('files.view')
         and public.can_see_project(public.try_uuid((storage.foldername(name))[1])));
create policy pf_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'project-files' and public.has_perm('files.upload')
         and public.can_see_project(public.try_uuid((storage.foldername(name))[1])));
create policy pf_delete on storage.objects for delete to authenticated
  using (bucket_id = 'project-files' and public.has_perm('files.delete')
         and public.can_see_project(public.try_uuid((storage.foldername(name))[1])));
