// Spending-limit rules. Pure and dependency-free so the same code runs
// in the local mirror and (via src/t3-adapter.js) behind the Terminal 3
// boundary. Reasons are plain labels: they never echo profile values,
// so a caller learns the decision and why, never the sealed limits.

function isPositiveFinite(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function evaluate(profile, req, spentToday = 0) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    return { approved: false, reasons: ['no profile sealed'] };
  }
  // A sealed profile with missing or malformed limits must fail closed:
  // comparing against undefined would otherwise approve everything.
  if (!isPositiveFinite(profile.maxPerPurchase) ||
      !isPositiveFinite(profile.dailyLimit)) {
    return { approved: false, reasons: ['profile limits not sealed'] };
  }
  if (!req || typeof req !== 'object' || Array.isArray(req)) {
    return { approved: false, reasons: ['no purchase request'] };
  }
  const reasons = [];
  if (!isPositiveFinite(req.amount)) reasons.push('amount must be positive');
  if (typeof spentToday !== 'number' || !Number.isFinite(spentToday) ||
      spentToday < 0) {
    reasons.push('spent today must be a non-negative amount');
  }
  if (isPositiveFinite(req.amount)) {
    if (req.amount > profile.maxPerPurchase) {
      reasons.push('over per-purchase limit');
    }
    if (Number.isFinite(spentToday) && spentToday >= 0 &&
        spentToday + req.amount > profile.dailyLimit) {
      reasons.push('over daily limit');
    }
  }
  if (Array.isArray(profile.blockedCategories) &&
      profile.blockedCategories.includes(req.category)) {
    reasons.push('category blocked');
  }
  if (Array.isArray(profile.allowedCategories) &&
      profile.allowedCategories.length &&
      !profile.allowedCategories.includes(req.category)) {
    reasons.push('category not allowed');
  }
  if (req.recurring && !profile.allowRecurring) {
    reasons.push('recurring not allowed');
  }
  return { approved: reasons.length === 0, reasons };
}

// Short stable pseudonym for counting unique callers in stats. The raw
// identifier never appears in the output.
export function hashId(id) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(16).padStart(8, '0');
}
