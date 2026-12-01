-- Skema awal untuk memindahkan AgriMap ke database online (Supabase/PostgreSQL).
-- Jalankan di SQL Editor Supabase, lalu hubungkan lewat supabase-js (lihat README).

create table petani (
  id text primary key,               -- PET-001
  auth_user_id uuid unique references auth.users(id),
  nama text not null, wilayah text, luas_ha numeric, komoditas text, varietas text,
  jadwal_tanam date, panen_pertama date, status text default 'Aktif'
);
create table catatan_panen (
  id bigint generated always as identity primary key,
  petani_id text not null references petani(id),
  tanggal date not null, kg numeric not null check (kg > 0),
  mitra text not null, harga_per_kg numeric not null
);
create table catatan_biaya (
  id bigint generated always as identity primary key,
  petani_id text not null references petani(id),
  tanggal date not null, kategori text not null, nominal numeric not null check (nominal > 0)
);

alter table petani enable row level security;
alter table catatan_panen enable row level security;
alter table catatan_biaya enable row level security;

-- Petani hanya boleh melihat dan mengubah data miliknya sendiri.
create policy petani_sendiri on petani for select using (auth_user_id = auth.uid());
create policy panen_sendiri on catatan_panen for all
  using (petani_id in (select id from petani where auth_user_id = auth.uid()))
  with check (petani_id in (select id from petani where auth_user_id = auth.uid()));
create policy biaya_sendiri on catatan_biaya for all
  using (petani_id in (select id from petani where auth_user_id = auth.uid()))
  with check (petani_id in (select id from petani where auth_user_id = auth.uid()));
-- Admin: beri peran lewat klaim JWT (app_metadata.role = 'admin') dan tambahkan policy serupa.
