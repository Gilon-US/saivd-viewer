INSERT INTO public.app_settings (key, value, description) VALUES
  ('licensing_agreement_pdf_key', '', 'Wasabi object key for the current licensing and billing agreement PDF')
ON CONFLICT (key) DO NOTHING;
