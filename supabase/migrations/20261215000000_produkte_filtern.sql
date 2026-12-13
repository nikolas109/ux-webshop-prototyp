-- Produktliste filtern, sortieren und seitenweise lesen (#9).
-- Im Supabase-SQL-Editor nach 20261214000000_schema.sql ausführen (siehe README, „Datenbank einrichten“).
--
-- Eine Funktion statt einzelner PostgREST-Filter, weil
--   - Größe, Farbe und „nur verfügbare“ sich auf dieselbe Variante beziehen müssen (Testaufgabe A2),
--   - die Sortierung nach Relevanz eine berechnete Punktzahl braucht,
--   - die Gesamtzahl der Treffer auch bei einer leeren Seite mitkommen soll.
--
-- security invoker: Die Funktion liest mit den Rechten der aufrufenden Rolle (anon), RLS gilt.
-- Alle Parameter sind optional; die App prüft und bereinigt sie vorher (src/lib/produktliste.js).
-- Werte müssen genau den gespeicherten entsprechen (z. B. farbe 'Blau', groesse '43', marke 'Pacevo').
--
-- Rückgabe: { "treffer": <Anzahl aller Treffer>, "produkte": [ { slug, name, … }, … ] }
-- Jede Sortierung endet mit id aufsteigend, damit die Reihenfolge stabil ist und beim Blättern
-- kein Produkt doppelt erscheint oder fehlt.

create function public.produkte_filtern(
  p_woerter text[] default '{}',
  p_kategorie text default null,
  p_marke text default null,
  p_groesse text default null,
  p_farbe text default null,
  p_preis_min_cent integer default null,
  p_preis_max_cent integer default null,
  p_bewertung_min numeric default null,
  p_verfuegbar boolean default false,
  p_sort text default 'neuheit',
  p_limit integer default 24,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with param as (
    select
      coalesce(p_woerter, '{}') as woerter,
      coalesce(p_verfuegbar, false) as verfuegbar,
      -- Relevanz nur mit Suchwörtern, unbekannte Werte wie Neuheit
      case
        when p_sort in ('preis_aufsteigend', 'preis_absteigend', 'bewertung') then p_sort
        when p_sort = 'relevanz' and cardinality(coalesce(p_woerter, '{}')) > 0 then 'relevanz'
        else 'neuheit'
      end as sortierung,
      least(greatest(coalesce(p_limit, 24), 1), 100) as anzahl,
      greatest(coalesce(p_offset, 0), 0) as versatz
  ),
  gefiltert as (
    select
      p.id, p.slug, p.name, p.marke, p.preis_cent, p.bewertung, p.anzahl_bewertungen,
      p.bild_url, p.bild_alt, p.created_at, p.verfuegbar,
      -- je Suchwort: 3 Punkte im Namen, 2 in der Marke, 1 in der Beschreibung
      (
        select coalesce(sum(
            case when p.name ilike '%' || w || '%' then 3 else 0 end
          + case when p.marke ilike '%' || w || '%' then 2 else 0 end
          + case when p.beschreibung ilike '%' || w || '%' then 1 else 0 end
        ), 0)
        from unnest(param.woerter) as w
      ) as relevanz
    from public.products_mit_verfuegbarkeit p
    cross join param
    where (p_kategorie is null or p.kategorie = p_kategorie)
      and (p_marke is null or p.marke = p_marke)
      and (p_preis_min_cent is null or p.preis_cent >= p_preis_min_cent)
      and (p_preis_max_cent is null or p.preis_cent <= p_preis_max_cent)
      and (p_bewertung_min is null or p.bewertung >= p_bewertung_min)
      -- jedes Suchwort steckt in Name, Beschreibung oder Marke (wie src/lib/suche.js)
      and not exists (
        select 1 from unnest(param.woerter) as w
        where not (
          p.name ilike '%' || w || '%'
          or p.beschreibung ilike '%' || w || '%'
          or p.marke ilike '%' || w || '%'
        )
      )
      -- Größe, Farbe und Verfügbarkeit gelten für dieselbe Variante
      and (
        (p_groesse is null and p_farbe is null and not param.verfuegbar)
        or exists (
          select 1 from public.product_variants v
          where v.product_id = p.id
            and (p_groesse is null or v.groesse = p_groesse)
            and (p_farbe is null or v.farbe = p_farbe)
            and (not param.verfuegbar or v.lagerbestand > 0)
        )
      )
  ),
  nummeriert as (
    select
      g.*,
      row_number() over (
        order by
          case when param.sortierung = 'preis_aufsteigend' then g.preis_cent end asc,
          case when param.sortierung = 'preis_absteigend' then g.preis_cent end desc,
          case when param.sortierung = 'bewertung' then g.bewertung end desc,
          case when param.sortierung = 'relevanz' then g.relevanz end desc,
          case when param.sortierung = 'neuheit' then g.created_at end desc,
          g.id asc
      ) as nr
    from gefiltert g
    cross join param
  )
  select jsonb_build_object(
    'treffer', (select count(*) from gefiltert),
    'produkte', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'slug', n.slug,
            'name', n.name,
            'marke', n.marke,
            'preis_cent', n.preis_cent,
            'bewertung', n.bewertung,
            'anzahl_bewertungen', n.anzahl_bewertungen,
            'bild_url', n.bild_url,
            'bild_alt', n.bild_alt,
            'verfuegbar', n.verfuegbar
          )
          order by n.nr
        )
        from nummeriert n
        cross join param
        where n.nr > param.versatz and n.nr <= param.versatz + param.anzahl
      ),
      '[]'::jsonb
    )
  );
$$;

comment on function public.produkte_filtern is
  'Produktliste (#9): filtert, sortiert (immer zuletzt nach id) und liefert eine Seite samt Trefferzahl.';

-- Rechte ---------------------------------------------------------------------
-- Postgres gibt neue Funktionen für PUBLIC frei, Supabase zusätzlich für anon und authenticated.
-- Erst alles entziehen, dann nur anon ausdrücklich erlauben.

revoke all on function public.produkte_filtern(
  text[], text, text, text, text, integer, integer, numeric, boolean, text, integer, integer
) from public, anon, authenticated;

grant execute on function public.produkte_filtern(
  text[], text, text, text, text, integer, integer, numeric, boolean, text, integer, integer
) to anon;
