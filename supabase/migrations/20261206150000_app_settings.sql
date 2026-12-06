-- Viewer settings used by Settings → General and the upload dialog.
-- Watermark, color-conversion, and unauthenticated-page keys are not stored here.

CREATE TABLE IF NOT EXISTS public.app_settings (
  key         text        PRIMARY KEY,
  value       text        NOT NULL,
  description text,
  updated_at  timestamptz DEFAULT now(),
  updated_by  uuid        REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read settings"
  ON public.app_settings FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Service role can write settings"
  ON public.app_settings FOR ALL TO service_role
  USING (true) WITH CHECK (true);

INSERT INTO public.app_settings (key, value, description) VALUES
  ('max_video_size_mb', '5000', 'Maximum video upload size in megabytes'),
  ('allowed_video_types', 'video/mp4,video/quicktime,video/x-msvideo,video/webm', 'Video types accepted after a .saivd file is opened'),
  ('max_image_size_mb', '500', 'Maximum image upload size in megabytes'),
  ('min_image_size_kb', '0', 'Minimum image upload size in kilobytes. 0 disables the minimum'),
  ('allowed_image_types', 'image/jpeg,image/png,image/webp', 'Image types accepted after a .saivd file is opened')
ON CONFLICT (key) DO NOTHING;
