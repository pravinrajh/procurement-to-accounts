/**
 * Budget kill-switch for project viyan-p2p.
 * Triggered by Pub/Sub budget notifications and/or Cloud Scheduler HTTP.
 * At >= 100% of ₹1000 monthly budget: stop Cloud SQL, scale Cloud Run to 0, unlink billing.
 */
const { CloudBillingClient } = require('@google-cloud/billing');
const functions = require('@google-cloud/functions-framework');

const PROJECT_ID = process.env.GCP_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'viyan-p2p';
const PROJECT_NAME = `projects/${PROJECT_ID}`;
const BILLING_ACCOUNT = process.env.BILLING_ACCOUNT || '01E359-BD888B-5BDDBF';
const BUDGET_ID = process.env.BUDGET_ID || '7a1e8a5f-af49-41ff-84d9-5ee19805c24e';
const REGION = process.env.REGION || 'asia-south1';
const SQL_INSTANCE = process.env.SQL_INSTANCE || 'p2p-mysql';
const CLOUD_RUN_SERVICE = process.env.CLOUD_RUN_SERVICE || 'p2p-backend';

async function getAccessToken() {
  const res = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
    headers: { 'Metadata-Flavor': 'Google' },
  });
  if (!res.ok) throw new Error(`metadata token failed: ${res.status}`);
  const json = await res.json();
  return json.access_token;
}

async function fetchBudgetSpendRatio(token) {
  const url = `https://billingbudgets.googleapis.com/v1/billingAccounts/${BILLING_ACCOUNT}/budgets/${BUDGET_ID}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`budget get failed: ${res.status} ${text}`);
  }
  const budget = await res.json();
  const amount = Number(budget?.amount?.specifiedAmount?.units || 0);
  // amountInfo may include spent amounts in newer APIs; fall back to Pub/Sub payload path
  return { amount, budget };
}

function parsePubSubSpend(message) {
  try {
    const raw = message?.data
      ? Buffer.from(message.data, 'base64').toString('utf8')
      : typeof message === 'string'
        ? message
        : JSON.stringify(message || {});
    const data = JSON.parse(raw);
    const cost = Number(data.costAmount ?? data.cost_amount ?? NaN);
    const budget = Number(data.budgetAmount ?? data.budget_amount ?? NaN);
    const threshold = Number(
      data.alertThresholdExceeded ?? data.alert_threshold_exceeded ?? NaN
    );
    return { cost, budget, threshold, data };
  } catch {
    return { cost: NaN, budget: NaN, threshold: NaN, data: null };
  }
}

async function stopCloudSql(token) {
  const url = `https://sqladmin.googleapis.com/v1/projects/${PROJECT_ID}/instances/${SQL_INSTANCE}`;
  const patch = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ settings: { activationPolicy: 'NEVER' } }),
  });
  const text = await patch.text();
  return { ok: patch.ok, status: patch.status, body: text.slice(0, 500) };
}

async function scaleCloudRunToZero(token) {
  // Fetch service, set scaling max/min to 0 via replace
  const getUrl = `https://run.googleapis.com/v2/projects/${PROJECT_ID}/locations/${REGION}/services/${CLOUD_RUN_SERVICE}`;
  const getRes = await fetch(getUrl, { headers: { Authorization: `Bearer ${token}` } });
  if (!getRes.ok) {
    return { ok: false, status: getRes.status, body: (await getRes.text()).slice(0, 300) };
  }
  const svc = await getRes.json();
  svc.scaling = { ...(svc.scaling || {}), minInstanceCount: 0, maxInstanceCount: 0 };
  if (svc.template?.scaling) {
    svc.template.scaling.minInstanceCount = 0;
    svc.template.scaling.maxInstanceCount = 0;
  }
  const putRes = await fetch(getUrl, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(svc),
  });
  return { ok: putRes.ok, status: putRes.status, body: (await putRes.text()).slice(0, 500) };
}

async function disableBilling() {
  const client = new CloudBillingClient();
  const [info] = await client.getProjectBillingInfo({ name: PROJECT_NAME });
  if (!info.billingEnabled) {
    return { alreadyDisabled: true };
  }
  const [updated] = await client.updateProjectBillingInfo({
    name: PROJECT_NAME,
    projectBillingInfo: { billingAccountName: '' },
  });
  return { alreadyDisabled: false, billingEnabled: updated.billingEnabled };
}

async function enforceCap(reason) {
  const token = await getAccessToken();
  const results = {
    reason,
    at: new Date().toISOString(),
    sql: null,
    run: null,
    billing: null,
  };
  try {
    results.sql = await stopCloudSql(token);
  } catch (err) {
    results.sql = { error: err.message };
  }
  try {
    results.run = await scaleCloudRunToZero(token);
  } catch (err) {
    results.run = { error: err.message };
  }
  try {
    results.billing = await disableBilling();
  } catch (err) {
    results.billing = { error: err.message };
  }
  console.log('KILL_SWITCH', JSON.stringify(results));
  return results;
}

function shouldTripFromPubSub(parsed) {
  if (Number.isFinite(parsed.threshold) && parsed.threshold >= 1) return true;
  if (Number.isFinite(parsed.cost) && Number.isFinite(parsed.budget) && parsed.budget > 0) {
    return parsed.cost >= parsed.budget;
  }
  return false;
}

async function shouldTripFromBudgetApi(token) {
  // Best-effort: if Pub/Sub didn't fire, scheduler can still stop when spend is high.
  // Budget GET does not always include live spend; use Cloud Monitoring isn't wired here.
  // We trip only when Pub/Sub says so OR env FORCE_KILL=true.
  if (process.env.FORCE_KILL === 'true') return true;
  await fetchBudgetSpendRatio(token); // validates access
  return false;
}

functions.cloudEvent('budgetKillswitch', async (cloudEvent) => {
  const message = cloudEvent.data?.message || cloudEvent.data || {};
  const parsed = parsePubSubSpend(message);
  console.log('budget event', JSON.stringify({ parsed: { cost: parsed.cost, budget: parsed.budget, threshold: parsed.threshold } }));
  if (!shouldTripFromPubSub(parsed)) {
    console.log('Below 100% — no kill');
    return;
  }
  await enforceCap(`pubsub threshold=${parsed.threshold} cost=${parsed.cost}/${parsed.budget}`);
});

functions.http('budgetKillswitchHttp', async (req, res) => {
  try {
    if (req.method === 'POST' && req.body?.force === true) {
      const out = await enforceCap('manual force');
      return res.status(200).json(out);
    }
    const message = req.body?.message || req.body || {};
    const parsed = parsePubSubSpend(message);
    if (shouldTripFromPubSub(parsed)) {
      const out = await enforceCap('http pubsub-shaped');
      return res.status(200).json(out);
    }
    const token = await getAccessToken();
    if (await shouldTripFromBudgetApi(token)) {
      const out = await enforceCap('scheduler/api');
      return res.status(200).json(out);
    }
    return res.status(200).json({
      status: 'ok',
      action: 'none',
      note: 'Under cap or spend not reported; emails still fire from budget thresholds.',
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});
