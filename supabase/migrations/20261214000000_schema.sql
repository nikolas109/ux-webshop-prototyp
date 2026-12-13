-- Schema für Produkte und Varianten (#8).
-- Im Supabase-SQL-Editor einmal ausführen, danach supabase/seed.sql (siehe README, „Datenbank einrichten“).
-- Voraussetzung: Postgres 15 oder neuer (unique nulls not distinct, security_invoker).

-- Trigramme für die Suche nach Wortteilen („Schuh“ findet „Laufschuh“) mit ilike.
create extension if not exists pg_trgm with schema extensions;

-- Produkte -------------------------------------------------------------------

create table public.products (
  id bigint generated always as identity primary key,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  beschreibung text not null,
  kategorie text not null
    check (kategorie in ('laufschuhe', 'wanderschuhe', 'jacken', 'funktionsshirts', 'rucksaecke', 'zubehoer')),
  marke text not null,
  preis_cent integer not null check (preis_cent > 0),
  bewertung numeric(2, 1) not null check (bewertung between 0 and 5),
  anzahl_bewertungen integer not null default 0 check (anzahl_bewertungen >= 0),
  bild_url text not null,
  bild_alt text not null check (length(trim(bild_alt)) > 0),
  hervorgehoben boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.products is 'Produkte des Shops. Preise in Cent, Kategorie als Schlüssel (Anzeigename im Code).';
comment on column public.products.hervorgehoben is 'Auf der Startseite zeigen (#11).';

-- Varianten ------------------------------------------------------------------
-- Jedes Produkt hat mindestens eine Variante. Produkte ohne Auswahl haben genau eine
-- Variante ohne Größe und Farbe (geprüft in den Seed-Tests).

create table public.product_variants (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  groesse text,
  farbe text,
  lagerbestand integer not null default 0 check (lagerbestand >= 0),
  sku text not null unique,
  -- dieselbe Kombination aus Größe und Farbe nur einmal je Produkt, auch „ohne Auswahl“ (null, null)
  constraint product_variants_kombination_eindeutig unique nulls not distinct (product_id, groesse, farbe)
);

comment on table public.product_variants is 'Varianten (Größe, Farbe) mit Lagerbestand. Bestellungen ändern den Bestand nicht.';

-- Indizes --------------------------------------------------------------------

create index products_kategorie_idx on public.products (kategorie);
create index products_marke_idx on public.products (marke);
create index products_preis_cent_idx on public.products (preis_cent);
create index product_variants_product_id_idx on public.product_variants (product_id);

-- Suche mit ilike '%wort%' über Name, Beschreibung und Marke
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index products_beschreibung_trgm_idx on public.products using gin (beschreibung extensions.gin_trgm_ops);
create index products_marke_trgm_idx on public.products using gin (marke extensions.gin_trgm_ops);

-- Verfügbarkeit --------------------------------------------------------------
-- Ein Produkt ist verfügbar, wenn mindestens eine Variante Lagerbestand hat.
-- security_invoker: Die View prüft die Rechte und RLS der aufrufenden Rolle.
-- p.* wird beim Anlegen festgeschrieben: Neue Spalten in products erst nach create or replace view sichtbar.

create view public.products_mit_verfuegbarkeit
with (security_invoker = true) as
select
  p.*,
  exists (
    select 1
    from public.product_variants v
    where v.product_id = p.id and v.lagerbestand > 0
  ) as verfuegbar
from public.products p;

comment on view public.products_mit_verfuegbarkeit is 'Produkte mit Spalte verfuegbar (eine Variante hat Lagerbestand).';

-- Rechte ---------------------------------------------------------------------
-- RLS an allen Tabellen. anon darf nur lesen; authenticated bekommt nichts (keine Anmeldung im Shop).
-- Supabase vergibt in älteren Projekten Standardrechte an anon und authenticated: erst alles entziehen,
-- dann nur SELECT ausdrücklich erlauben (bei neuen Projekten Pflicht).

alter table public.products enable row level security;
alter table public.product_variants enable row level security;

create policy "anon darf Produkte lesen" on public.products
  for select to anon using (true);

create policy "anon darf Varianten lesen" on public.product_variants
  for select to anon using (true);

revoke all on table public.products, public.product_variants, public.products_mit_verfuegbarkeit
  from anon, authenticated;

grant select on table public.products, public.product_variants, public.products_mit_verfuegbarkeit
  to anon;
