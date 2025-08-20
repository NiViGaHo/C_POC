
DROP TABLE reference_date_formats;

ALTER TABLE scans DROP COLUMN detected_date;
ALTER TABLE scans DROP COLUMN detected_date_format;
ALTER TABLE scans DROP COLUMN is_verified;
