-- Conversion by channel and prior outcome with window-function ranking.
WITH channel_cohorts AS (
    SELECT contact, poutcome, COUNT(*) AS records,
           SUM(CASE WHEN y = 'yes' THEN 1 ELSE 0 END) AS subscriptions,
           AVG(CASE WHEN y = 'yes' THEN 1.0 ELSE 0.0 END) AS conversion_rate
    FROM campaigns
    GROUP BY contact, poutcome
)
SELECT contact, poutcome, records, subscriptions,
       ROUND(100 * conversion_rate, 2) AS conversion_pct,
       DENSE_RANK() OVER (PARTITION BY contact ORDER BY conversion_rate DESC) AS rank_within_channel
FROM channel_cohorts
ORDER BY contact, rank_within_channel;

-- Chronological split audit using source observation number.
SELECT
  CASE WHEN source_row <= 24712 THEN 'train'
       WHEN source_row <= 32950 THEN 'validation'
       ELSE 'test' END AS partition,
  COUNT(*) AS records,
  SUM(CASE WHEN y = 'yes' THEN 1 ELSE 0 END) AS subscriptions,
  ROUND(100 * AVG(CASE WHEN y = 'yes' THEN 1.0 ELSE 0.0 END), 2) AS conversion_pct
FROM campaigns
GROUP BY partition
ORDER BY MIN(source_row);

-- Frequency bucket + within-channel conversion vs channel benchmark.
WITH segmented AS (
  SELECT contact,
    CASE WHEN campaign = 1 THEN '1'
         WHEN campaign <= 3 THEN '2-3'
         WHEN campaign <= 5 THEN '4-5'
         ELSE '6+' END AS frequency,
    COUNT(*) AS records, SUM(y = 'yes') AS subscriptions
  FROM campaigns
  GROUP BY contact, frequency
), averages AS (
  SELECT *,
    1.0 * SUM(subscriptions) OVER (PARTITION BY contact)
        / SUM(records) OVER (PARTITION BY contact) AS channel_rate
  FROM segmented
)
SELECT contact, frequency, records, subscriptions,
  ROUND(100.0 * subscriptions / records, 2) AS conversion_pct,
  ROUND(100.0 * subscriptions / records - 100 * channel_rate, 2) AS difference_pp
FROM averages
ORDER BY contact, frequency;
