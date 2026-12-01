-- Optional demo seed after schema.sql.
-- This is only for testing the public page.

insert into public.houses (id, owner_name, address, latitude, longitude)
values ('00000000-0000-0000-0000-000000000001','Smith House','123 Maple Rd, City, ST',33.7488,-84.3880)
on conflict (id) do nothing;

insert into public.houses (id, owner_name, address, latitude, longitude)
values ('00000000-0000-0000-0000-000000000002','Johnson House','10 Main Street, City, ST',33.7550,-84.3900)
on conflict (id) do nothing;
