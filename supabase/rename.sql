begin;

update public.site_settings
set value = replace(
  replace(
    replace(
      replace(value::text, 'Quantum Gate', 'Arcorbit'),
      'كوانتم جيت', 'أركوربت'
    ),
    'كوانتم غيت', 'أركوربت'
  ),
  'QuantumGate', 'Arcorbit'
)::jsonb
where value::text ~* '(Quantum Gate|QuantumGate|كوانتم جيت|كوانتم غيت)';

insert into public.site_settings (key, value) values
  ('brand', '{"name_ar":"أركوربت","name_en":"Arcorbit"}'::jsonb),
  ('contact', '{"email":"contact@arcorbit.dev","phone":""}'::jsonb),
  ('social_links', '{"instagram":{"url":"https://instagram.com/","enabled":false},"linkedin":{"url":"https://www.linkedin.com/","enabled":false},"whatsapp":{"url":"","enabled":false},"telegram":{"url":"","enabled":false}}'::jsonb)
on conflict (key) do update
set value = case excluded.key
  when 'brand' then coalesce(public.site_settings.value, '{}'::jsonb)
    || '{"name_ar":"أركوربت","name_en":"Arcorbit"}'::jsonb
  when 'contact' then jsonb_set(
    coalesce(public.site_settings.value, '{}'::jsonb),
    '{email}', to_jsonb('contact@arcorbit.dev'::text), true
  )
  when 'social_links' then coalesce(public.site_settings.value, '{}'::jsonb)
    || '{"instagram":{"url":"https://instagram.com/","enabled":false},"linkedin":{"url":"https://www.linkedin.com/","enabled":false},"whatsapp":{"url":"","enabled":false},"telegram":{"url":"","enabled":false}}'::jsonb
  else public.site_settings.value
end;

update public.blog_posts
set
  author = 'Arcorbit Studio',
  title_ar = replace(replace(replace(replace(title_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  title_en = replace(replace(title_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  description_ar = replace(replace(replace(replace(description_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  description_en = replace(replace(description_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  excerpt_ar = replace(replace(replace(replace(excerpt_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  excerpt_en = replace(replace(excerpt_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  content_ar = replace(replace(replace(replace(content_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  content_en = replace(replace(content_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit');

update public.services
set
  title_ar = replace(replace(replace(replace(title_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  title_en = replace(replace(title_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  description_ar = replace(replace(replace(replace(description_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  description_en = replace(replace(description_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  features_ar = array(select replace(replace(replace(replace(item, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit') from unnest(features_ar) as item),
  features_en = array(select replace(replace(item, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit') from unnest(features_en) as item),
  technologies_ar = array(select replace(replace(replace(replace(item, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit') from unnest(technologies_ar) as item),
  technologies_en = array(select replace(replace(item, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit') from unnest(technologies_en) as item),
  timeline_ar = replace(replace(replace(replace(timeline_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  timeline_en = replace(replace(timeline_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit');

update public.testimonials
set
  title_ar = replace(replace(replace(replace(title_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  title_en = replace(replace(title_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  description_ar = replace(replace(replace(replace(description_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'), 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  description_en = replace(replace(description_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'),
  client_name_ar = replace(replace(client_name_ar, 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت'),
  client_name_en = replace(replace(replace(client_name_en, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'), 'Quantum', 'Arcorbit');

update public.notifications
set
  title = replace(replace(replace(title, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'), 'كوانتم جيت', 'أركوربت'),
  body = replace(replace(replace(replace(body, 'Quantum Gate', 'Arcorbit'), 'QuantumGate', 'Arcorbit'), 'كوانتم جيت', 'أركوربت'), 'كوانتم غيت', 'أركوربت');

commit;
