-- Postausgang jede Minute statt alle 5 Minuten (Product Owner 02.01.2027, ersetzt den Takt aus E7): Mitglieder warten nach
-- dem Reservieren auf der Homepage auf den Link zum Bestätigen. Grenzen, Wiederholungen und Sperre bleiben gleich (R7, R13).
-- Der Name besteht schon: cron.schedule ändert dann nur den Zeitplan.
select cron.schedule('sc-dispatch', '* * * * *', 'select public.sc_dispatch()');

-- pg_cron protokolliert jeden Lauf und löscht nichts: Läufe dieses Jobs nach 7 Tagen entfernen, die der anderen Jobs
-- bleiben für den monatlichen Betriebs-Check.
select cron.schedule('sc-dispatch-log', '5 3 * * *',
  $$delete from cron.job_run_details d
     using cron.job j
     where j.jobid = d.jobid and j.jobname = 'sc-dispatch' and d.end_time < now() - interval '7 days'$$);
