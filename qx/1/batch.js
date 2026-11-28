/**
 * Quantumult X  script-response-body
 * 目标：POST /{date}/batch
 *
 * 与旧版差异：
 *   1. 不再假设 profile 在 responses[0]，按内容识别（id 与 gems 均为数字的用户对象）
 *   2. 只改命中的那一段，其余子响应原样返回
 *   3. 幂等：重复执行不会出现第二条 gold_subscription
 *   4. 任何异常 $done({}) 原样放行，不再抛错
 */

var GOLD_SHOP_ITEM = {
  "purchaseId": "123xxx321yyy1234567890",
  "purchaseDate": 1758267353,
  "purchasePrice": 249,
  "id": "gold_subscription",
  "itemName": "gold_subscription",
  "subscriptionInfo": {
    "currency": "USD",
    "expectedExpiration": 2758872153,
    "isFreeTrialPeriod": true,
    "isIntroOfferPeriod": false,
    "isInBillingRetryPeriod": false,
    "periodLength": 12,
    "price": 99999,
    "productId": "com.duolingo.DuolingoMobile.subscription.Gold.TwelveMonth.25Q2WB7D.Trial7.240",
    "renewer": "APPLE",
    "renewing": true,
    "tier": "twelve_month",
    "type": "gold",
    "vendorPurchaseId": "123456789012345",
    "promotionalOfferId": ""
  },
  "familyPlanInfo": {
    "ownerId": 1234567890,
    "secondaryMembers": [],
    "inviteToken": "1-AAAA-1234-MMMM-BBBB",
    "pendingInvites": [],
    "pendingInviteSuggestions": []
  }
};

var GOLD_CONFIG = {
  "vendorPurchaseId": "123456789012345",
  "isInBillingRetryPeriod": false,
  "isInGracePeriod": false,
  "pauseStart": 2758872153,
  "pauseEnd": null,
  "productId": "com.duolingo.DuolingoMobile.subscription.Gold.TwelveMonth.25Q2WB7D.Trial7.240",
  "receiptSource": 1,
  "expirationTimestamp": 2758872153000,
  "isFreeTrialPeriod": true,
  "itemType": "gold_subscription"
};

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// 只认“本人完整用户对象”：id 和 gems 都是数字。
// 好友资料没有 gems，天然被排除；等级查询只有 subscriberLevel，也不会命中。
function isSelfProfile(o) {
  return isObj(o) && typeof o.id === 'number' && typeof o.gems === 'number';
}

function hasItem(arr, key, val) {
  if (!Array.isArray(arr)) return false;
  for (var i = 0; i < arr.length; i++) {
    if (isObj(arr[i]) && arr[i][key] === val) return true;
  }
  return false;
}

function goldify(o) {
  if (!Array.isArray(o.shopItems)) o.shopItems = [];
  if (!Array.isArray(o.subscriptionConfigs)) o.subscriptionConfigs = [];
  if (!isObj(o.trackingProperties)) o.trackingProperties = {};
  if (!isObj(o.timerBoostConfig)) o.timerBoostConfig = {};

  if (!hasItem(o.shopItems, 'id', 'gold_subscription')) {
    o.shopItems.push(GOLD_SHOP_ITEM);
  }
  if (!hasItem(o.subscriptionConfigs, 'itemType', 'gold_subscription')) {
    o.subscriptionConfigs.push(GOLD_CONFIG);
  }

  o.subscriberLevel = 'GOLD';
  o.trackingProperties.has_item_gold_subscription = true;
  o.trackingProperties.monetizable_status = 'free_trial_owner_max';
  o.timerBoostConfig.timerBoosts = 8;
  o.timerBoostConfig.hasPurchasedTimerBoost = true;
}

(function () {
  var outer;
  try {
    outer = JSON.parse($response.body);
  } catch (e) {
    return $done({});
  }

  if (!isObj(outer) || !Array.isArray(outer.responses)) {
    return $done({});
  }

  var changed = false;
  for (var i = 0; i < outer.responses.length; i++) {
    var r = outer.responses[i];
    if (!isObj(r) || typeof r.body !== 'string') continue;

    var inner;
    try {
      inner = JSON.parse(r.body);
    } catch (e) {
      continue; // 非 JSON 子响应，跳过
    }

    if (!isSelfProfile(inner)) continue;

    try {
      goldify(inner);
      r.body = JSON.stringify(inner);
      changed = true;
    } catch (e) {
      // 单段失败不影响其它段
    }
  }

  $done(changed ? { body: JSON.stringify(outer) } : {});
})();
