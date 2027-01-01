-- Repeatable seed script for Request Intake & Ops Console.
-- Safe to run multiple times without creating duplicate provider records.

INSERT INTO public.providers (name, service_type) VALUES
  ('Sharma Plumbing Services', 'plumbing'),
  ('AquaFix Plumbers', 'plumbing'),
  ('VoltCare Electricals', 'electrical'),
  ('BrightSpark Electric', 'electrical'),
  ('SparkleHome Cleaning', 'cleaning'),
  ('FreshSpace Cleaners', 'cleaning'),
  ('CraftWood Carpentry', 'carpentry'),
  ('TimberLine Interiors', 'carpentry'),
  ('CoolBreeze AC Repair', 'ac_repair'),
  ('FrostGuard HVAC', 'ac_repair'),
  ('QuickFix Appliances', 'appliance_repair'),
  ('HomeTech Repairs', 'appliance_repair')
ON CONFLICT (name, service_type) DO NOTHING;

-- Staff accounts are NOT seeded with passwords in this repository.
-- Provision an initial staff user privately via Supabase Auth Dashboard (or Admin API),
-- then link their Auth user UUID in public.staff_profiles:
--
-- INSERT INTO public.staff_profiles (auth_user_id, name)
-- VALUES ('<auth-user-uuid>', 'Operations Lead')
-- ON CONFLICT (auth_user_id) DO NOTHING;
