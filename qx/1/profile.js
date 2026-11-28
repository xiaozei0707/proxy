/**
 * Quantumult X  script-response-body
 * 目标：GET /{date}/users/{id}?fields=...subscriberLevel...
 *
 * 两种形态：
 *   A. ?fields=subscriberLevel            → 整个响应就是一个等级对象
 *   B. ?fields=<一长串字段>               → 完整用户对象，只做字段级合并
 *
 * 与旧版 level.js 的差异：
 *   旧版对 B 也直接返回 {"subscriberLevel":"GOLD"}，把几十 KB 的用户对象打成 26 字节；
 *   本版对 B 做“读-改-写”，其余字段原样保留。
 *   好友资料（没有 gems）不匹配 isSelfProfile，直接放行。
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
  var body;
  try {
    body = JSON.parse($response.body);
  } catch (e) {
    return $done({});
  }
  if (!isObj(body)) return $done({});

  var url = '';
  try {
    url = ($request && $request.url) || '';
  } catch (e) {}

  // A. 精确等级查询：请求只要 subscriberLevel，响应也就只有这一个键
  var exactQuery = /[?&]fields=subscriberLevel$/.test(url);
  var onlyLevel = Object.keys(body).length === 1 && body.subscriberLevel !== undefined;
  if (exactQuery || onlyLevel) {
    return $done({ body: JSON.stringify({ subscriberLevel: 'GOLD' }) });
  }

  // B. 完整用户对象：只改订阅相关字段，其余保留
  if (!isSelfProfile(body)) return $done({});

  try {
    goldify(body);
    $done({ body: JSON.stringify(body) });
  } catch (e) {
    $done({});
  }
})();
