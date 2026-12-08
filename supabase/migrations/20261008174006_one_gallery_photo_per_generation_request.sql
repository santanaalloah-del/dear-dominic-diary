create unique index if not exists diario_generated_photo_request_once on public.diario_items ((data->>'generation_request_id')) where kind='photo' and data->>'generation_request_id' is not null;
