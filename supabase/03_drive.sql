-- توثيق المراحل بالصور على Google Drive
-- شغّل هذا الملف مرة واحدة من SQL Editor بعد 01_schema.sql. إعادة تشغيله آمنة.

-- ---------- سجل مجلدات Drive ----------
-- لكل مستوى من الشجرة سطر واحد فقط (المفتاح فريد)، فلا يُنشأ المجلد نفسه مرتين مهما تكرر الرفع أو تزامن.
-- المفاتيح: root | g:<اسم المشروع> | p:<معرّف العمارة> | ph:<معرّف العمارة>:<المرحلة> | t:<معرّف المهمة>
-- الربط برقم المجلد في Drive لا باسمه، فتغيير الاسم يدويًا لا يكسر شيئًا.
create table if not exists public.drive_folders (
  key        text primary key,
  name       text not null,
  folder_id  text,                                  -- فارغ أثناء إنشاء المجلد
  claimed_at timestamptz not null default now(),    -- وقت حجز الإنشاء (لتجاوز حجز تعطّل صاحبه)
  created_at timestamptz not null default now()
);
alter table public.drive_folders enable row level security;
-- لا توجد سياسات: الجدول لا تقرؤه ولا تكتبه إلا دالة الخادم (service_role)
revoke all on public.drive_folders from anon, authenticated;

-- ---------- سجل الملفات المرفوعة ----------
create table if not exists public.task_media (
  id            bigint generated always as identity primary key,
  task_id       uuid references public.tasks(id) on delete set null,
  project_id    uuid references public.projects(id) on delete set null,
  drive_file_id text not null unique,
  folder_id     text not null,
  name          text not null,
  mime          text not null default '',
  size          bigint not null default 0,
  user_id       uuid,
  user_name     text not null default '',
  created_at    timestamptz not null default now()
);
create index if not exists task_media_task on public.task_media(task_id, created_at desc);
create index if not exists task_media_project on public.task_media(project_id, created_at desc);
alter table public.task_media enable row level security;
-- القراءة لمن يرى العمارة. الإضافة من دالة الخادم فقط، ولا يوجد تعديل ولا حذف من التطبيق.
drop policy if exists task_media_select on public.task_media;
create policy task_media_select on public.task_media for select to authenticated
  using (project_id is not null and public.can_see_project(project_id));
revoke insert, update, delete on public.task_media from anon, authenticated;
grant select on public.task_media to authenticated;
grant all on public.drive_folders, public.task_media to service_role;
-- دالة الخادم تقرأ هذه الجداول بمفتاح الخدمة. المشاريع الجديدة في Supabase لا تمنح هذه الصلاحية تلقائيًا
grant usage on schema public to service_role;
grant select on public.profiles, public.projects, public.tasks to service_role;

-- ---------- هل يحق لهذا المستخدم الرفع على هذه العمارة؟ ----------
-- نفس قاعدة تحديث المهام (can_update_project) لكن لمستخدم محدد، لأن دالة الخادم تعمل بمفتاح الخدمة.
create or replace function public.drive_can_upload(p_user uuid, p_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles pr
    where pr.id = p_user and pr.active and (
      -- إذن خاص للمستخدم على هذه العمارة
      exists (select 1 from public.project_members m
              where m.project_id = p_project and m.user_id = pr.id and m.can_update)
      -- أو صلاحية الدور «تحديث المهام» على عمارة يراها
      or ((pr.role = 'admin' or exists (select 1 from public.role_permissions rp
                                        where rp.role = pr.role and rp.perm = 'tasks.update' and rp.allowed))
          and (pr.role = 'admin'
               or exists (select 1 from public.role_permissions rp
                          where rp.role = pr.role and rp.perm = 'projects.view_all' and rp.allowed)
               or exists (select 1 from public.project_members m
                          where m.project_id = p_project and m.user_id = pr.id)))
    )
  );
$$;
revoke all on function public.drive_can_upload(uuid, uuid) from public, anon, authenticated;
grant execute on function public.drive_can_upload(uuid, uuid) to service_role;
