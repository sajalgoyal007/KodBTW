ALTER TABLE profiles ADD COLUMN region_state VARCHAR(100) NULL;
ALTER TABLE profiles ADD COLUMN country VARCHAR(100) NULL;
CREATE INDEX idx_profiles_country_state ON profiles(country, region_state);
