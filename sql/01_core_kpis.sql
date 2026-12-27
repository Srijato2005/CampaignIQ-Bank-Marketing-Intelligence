-- Channel performance
SELECT contact, COUNT(*) AS records, SUM(y='yes') AS subscriptions, ROUND(100.0*AVG(y='yes'),2) AS conversion_pct FROM campaigns GROUP BY contact ORDER BY conversion_pct DESC;

-- Previous outcome
SELECT poutcome, COUNT(*) AS records, SUM(y='yes') AS subscriptions, ROUND(100.0*AVG(y='yes'),2) AS conversion_pct FROM campaigns GROUP BY poutcome ORDER BY conversion_pct DESC;

-- Contact frequency
SELECT CASE WHEN campaign=1 THEN '1' WHEN campaign<=3 THEN '2–3' WHEN campaign<=5 THEN '4–5' ELSE '6+' END AS frequency, COUNT(*) AS records, ROUND(100.0*AVG(y='yes'),2) AS conversion_pct FROM campaigns GROUP BY frequency ORDER BY MIN(campaign);

-- Class balance
SELECT y AS outcome, COUNT(*) AS records FROM campaigns GROUP BY y ORDER BY records DESC;