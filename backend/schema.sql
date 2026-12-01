-- Ejecuta esto en Supabase > SQL Editor
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  created_at timestamptz not null default now(),
  status text not null default 'pendiente' check (status in ('pendiente','pagado','rechazado')),
  items jsonb not null,
  subtotal integer not null,
  name text not null,
  phone text not null,
  email text not null,
  dept text not null,
  city text not null,
  address text not null,
  coupon text,
  paid_at timestamptz,
  receipt_sent_at timestamptz
);

alter table public.orders enable row level security;

-- Solo el administrador (Amaya) puede ver y cambiar pedidos desde admin.html.
-- Cambia el correo por el de Amaya, el mismo con el que creas su usuario en Authentication.
create policy "admin lee pedidos" on public.orders
  for select to authenticated
  using ((auth.jwt() ->> 'email') = 'amayacafedeorigen@gmail.com');

-- No hay política de insert/update pública: los pedidos entran solo por las Edge Functions (service role).
