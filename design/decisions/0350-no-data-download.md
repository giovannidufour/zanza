# 0350 — No "Your data" section in the account

`2026-12-29` · accepted (Gio: "togli, senza neanche la frase che suggerisci. basta che sia incluso nel privacy") · amends [0101](0101-customer-account.md) · Figma: `Account - desktop, details`, `Account - mobile, details`

**Context.** Account → Details had a "Your data" block: a line ("We keep your email and your orders…") and a "Download my data" button that saved the orders as JSON. GDPR requires answering access and portability requests (usually within a month), not a self-service download. With few customers, an email is enough; the button was one more thing to keep in step with every new field, and the line repeated the Privacy page in the old "we" voice.
**Decision.** The block is removed: no heading, no text, no button, no replacement line. Access, deletion and portability are covered by Privacy → "Your rights" (write to the shop email). Delete account stays.
**Rule.** Data rights live in the Privacy page only; the account does not repeat them.
**Where.** `apps/storefront/pages/account.js` (Details), `apps/storefront/scripts/account.js`.
