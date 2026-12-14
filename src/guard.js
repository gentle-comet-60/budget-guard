export function evaluate(profile, req, spentToday=0){
 const reasons=[];
 if(!profile||typeof profile!=='object') return {approved:false,reasons:['no profile sealed']};
 if(!(req.amount>0)) reasons.push('amount must be positive');
 if(req.amount>profile.maxPerPurchase) reasons.push('over per-purchase limit');
 if(spentToday+req.amount>profile.dailyLimit) reasons.push('over daily limit');
 if(profile.blockedCategories?.includes(req.category)) reasons.push('category blocked');
 if(profile.allowedCategories?.length && !profile.allowedCategories.includes(req.category)) reasons.push('category not allowed');
 if(req.recurring && !profile.allowRecurring) reasons.push('recurring not allowed');
 return {approved:reasons.length===0,reasons};
}
export function hashId(id){let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return h.toString(16).padStart(8,'0')}
