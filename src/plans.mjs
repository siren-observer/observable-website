const copy = {
  en: {
    title: 'Plans & pricing', monthly: 'Monthly', usage: 'Pay as you go',
    period: 'per month', unit: 'per successful request',
    included: '1,000 successful requests included. Each extra request costs $0.01, up to $20 extra per billing cycle.',
    renewal: 'Renews automatically on your billing date until cancelled. Maximum $29 per cycle.',
    prepaid: 'Start with a $5 prepaid balance. Automatic top-ups are optional and require your approval.',
    limit: 'Maximum $20 in usage charges per month.',
    next: 'Continue with monthly', review: 'Review usage plan',
    note: 'All prices in USD. Requests stay available at no extra cost once you reach the cap. Sign in to User Hub to review terms and available payment methods before paying.',
  },
  'zh-CN': {
    title: '套餐与价格', monthly: '月订阅', usage: '按量付费',
    period: '每月', unit: '每次成功请求',
    included: '每期包含 1,000 次成功请求，超出后每次 0.01 美元，额外费用最多 20 美元。',
    renewal: '从购买日起按月自动续订，直至取消。每期总费用最多 29 美元。',
    prepaid: '首次预充 5 美元。自动充值需单独授权，可选择不开启。',
    limit: '每月用量费用最多 20 美元。',
    next: '选择月订阅', review: '查看按量方案',
    note: '价格均以美元计。达到费用上限后仍可免费继续使用。登录 User Hub 即可在付款前核对条款和可用支付方式。',
  },
  'zh-TW': {
    title: '方案與價格', monthly: '月訂閱', usage: '按量付費',
    period: '每月', unit: '每次成功請求',
    included: '每期含 1,000 次成功請求，超出後每次 0.01 美元，額外費用最多 20 美元。',
    renewal: '按購買日每月自動續訂，直到取消。每期最多 29 美元。',
    prepaid: '首次儲值 5 美元。自動儲值須另行授權，可選擇不啟用。',
    limit: '每月用量費用最多 20 美元。',
    next: '選擇月訂閱', review: '查看按量方案',
    note: '價格均以美元計。達上限後仍可免費繼續使用。登入 User Hub 即可在付款前核對條款和可用付款方式。',
  },
  ja: {
    title: '料金プラン', monthly: '月額プラン', usage: '従量課金',
    period: '月額', unit: '成功リクエストごと',
    included: '毎月 1,000 回の成功リクエストを含みます。超過分は 1 回 $0.01、追加料金の上限は $20 です。',
    renewal: '解約まで購入日に合わせて毎月自動更新されます。月額合計は最大 $29 です。',
    prepaid: '初回チャージは $5 です。自動チャージには別途同意が必要です。',
    limit: '従量料金は月額最大 $20 です。',
    next: '月額プランを選択', review: '従量プランを確認',
    note: 'すべて米ドル表示です。上限に達した後も追加料金なしで利用できます。User Hub にログインして、お支払い前に条件と利用可能な決済方法をご確認ください。',
  },
};

export const plansFor = locale => copy[locale] || copy.en;

export function renderPlans(locale, name, contact, inquiry, icons, analytics = true) {
  const p = plansFor(locale);
  const card = (title, price, unit, description, limit, label, plan) => `
    <article>
      <h2>${title}</h2>
      <div class="price"><strong>$${price}</strong> ${unit}</div>
      <p>${description}</p><p>${limit}</p>
      <a href="https://auth.re8ch.com/?plan=${plan}" rel="noreferrer">${label} ↗</a>
    </article>`;
  return `<!doctype html>
<html lang="${copy[locale] ? locale : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${p.title} · ${name} Observer</title>
  ${icons}
  <link rel="stylesheet" href="/theme.css">
  <link rel="stylesheet" href="/plans.css">
  ${analytics ? '<script defer src="/pricing-analytics.js"></script>' : ''}
</head>
<body>
<main>
  <a href="/${locale}/">← ${name} Observer</a>
  <h1>${p.title}</h1>
  <section>
    ${card(p.monthly, '9', p.period, p.included, p.renewal, p.next, 'siren-monthly-v1')}
    ${card(p.usage, '0.01', p.unit, p.prepaid, p.limit, p.review, 'siren-usage-v1')}
  </section>
  <p>${p.note}</p>
  <footer>REACHIEVE LLC · <a href="${inquiry}" lang="${locale}">${contact}</a></footer>
</main>
</body></html>`;
}
