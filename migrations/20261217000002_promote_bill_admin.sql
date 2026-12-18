DO $$
DECLARE
  promoted_count integer;
BEGIN
  UPDATE app_users
  SET role = 'admin', status = 'approved'
  WHERE lower(email) = 'bill.humayun1@gmail.com';

  GET DIAGNOSTICS promoted_count = ROW_COUNT;
  IF promoted_count = 0 THEN
    RAISE EXCEPTION 'No account found for bill.humayun1@gmail.com. Create the account first, then rerun this migration.';
  END IF;
END $$;
