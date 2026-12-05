-- Run once in the Supabase SQL Editor to allow the public coverage planner
-- to save customer requests. Anonymous visitors can insert constrained
-- request rows, but cannot read, update, or delete enquiry records.
grant insert on table public.enquiries to anon, authenticated;

drop policy if exists "public submit quote requests" on public.enquiries;
create policy "public submit quote requests" on public.enquiries
  for insert to anon, authenticated
  with check (
    customer_id is null
    and status = 'new'
    and quote_details ->> 'source' = 'website_builder'
    and jsonb_typeof(quote_details) = 'object'
    and jsonb_typeof(quote_details -> 'lines') = 'array'
    and char_length(quote_details::text) <= 20000
    and char_length(trim(name)) between 2 and 100
    and char_length(trim(email)) <= 254
    and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and char_length(trim(phone)) between 7 and 24
    and phone ~ '^[+0-9() -]+$'
    and event_type is not null
    and char_length(trim(event_type)) between 2 and 60
    and event_days between 1 and 30
    and estimated_total between 0 and 50000000
    and char_length(coalesce(notes, '')) <= 2000
  );

notify pgrst, 'reload schema';
