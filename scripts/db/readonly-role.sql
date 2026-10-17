-- Користувач бази лише для читання (DataGrip, звіти, аналітика): бачить усі таблиці, але нічого не змінює й не видаляє.
-- Запуск (пароль придумайте свій):
--   docker exec -i eiva-db psql -U eiva -d eiva -v ro_password=ваш-пароль < scripts/db/readonly-role.sql
-- Повторний запуск безпечний: оновить пароль і права.

\set ON_ERROR_STOP on

SELECT format('CREATE ROLE eiva_readonly LOGIN PASSWORD %L', :'ro_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eiva_readonly') \gexec

ALTER ROLE eiva_readonly WITH LOGIN PASSWORD :'ro_password';
-- навіть випадковий запит не змінить дані: транзакції цього користувача за замовчуванням лише для читання
ALTER ROLE eiva_readonly SET default_transaction_read_only = on;
-- захист від «важких» запитів, що можуть пригальмувати сайт
ALTER ROLE eiva_readonly SET statement_timeout = '30s';

GRANT CONNECT ON DATABASE eiva TO eiva_readonly;
GRANT USAGE ON SCHEMA public TO eiva_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO eiva_readonly;
-- таблиці, які з'являться в майбутніх міграціях, теж будуть доступні для читання
ALTER DEFAULT PRIVILEGES FOR ROLE eiva IN SCHEMA public GRANT SELECT ON TABLES TO eiva_readonly;
-- службові таблиці з секретами (хеші кодів входу й сесій) читати не потрібно
REVOKE SELECT ON otp_codes, sessions FROM eiva_readonly;
-- співробітники: хеші паролів і секрети входу (таблиці з'являються з міграцією адмінки)
DO $$ BEGIN
  IF to_regclass('public.staff') IS NOT NULL THEN REVOKE SELECT ON staff, staff_sessions FROM eiva_readonly; END IF;
END $$;

\echo 'Готово: користувач eiva_readonly (лише читання)'
