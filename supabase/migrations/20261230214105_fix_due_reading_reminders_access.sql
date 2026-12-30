-- service_role may not read user_docs directly; only this function, callable by the server alone,
-- looks whether something was read today.
alter function public.due_reading_reminders() security definer;
