# ShopSure skill installation and sources

Repository skills live in `.agents/skills/<name>/SKILL.md`. Existing ShopSure, ReUI and PostgreSQL guidance takes precedence. The nine `shopsure-*` skills are original project instructions. The P0 entries below are text-only ShopSure adaptations, with no upstream executable files or dependencies.

Codex CLI 0.177.3 reported 40 of 40 repository skills enabled through
`skills/list` with a forced reload, with no manifest errors. This includes
the three existing skills, 28 adapted P0 skills and nine ShopSure skills.
The Windows Tessl installer was unavailable through WinGet in this
workspace. These manifests use native Codex discovery.

Upstream repository: [finsilabs/awesome-ecommerce-skills](https://github.com/finsilabs/awesome-ecommerce-skills/tree/fa38550a7fa27626246146dd856a5c4775fb3254). The exact upstream license is reproduced below. Platform packages, automatic payout models, US address rules and carrier-specific examples were left out. Verify any provider-specific instructions against approved ShopSure contracts.

| Skill | Pinned upstream path | Blob |
| --- | --- | --- |
| `product-data-modeling` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/catalog-inventory/product-data-modeling/SKILL.md) | `26a748b2aae976b644c305e4c7b66137669e15d4` |
| `variant-matrix` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/catalog-inventory/variant-matrix/SKILL.md) | `0b652ce56fad13b416494f2276d4dea3557a485a` |
| `inventory-tracking` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/catalog-inventory/inventory-tracking/SKILL.md) | `253824f22d96be0d47979f206d7906a68b68b239` |
| `cart-logic` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/payments-checkout/cart-logic/SKILL.md) | `068889af91fb04704827510a9d114eeb1205c6cd` |
| `checkout-flow-optimization` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/payments-checkout/checkout-flow-optimization/SKILL.md) | `497427dc96013e9dba69f4db0f52e013d6706ca0` |
| `order-processing-pipeline` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/payments-checkout/order-processing-pipeline/SKILL.md) | `367e399e749eccb7182b001810f273cb1d260b53` |
| `order-management-system` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/business-operations/order-management-system/SKILL.md) | `7caebdd23915915833ef2cb19b3d6d58c27ad34a` |
| `secure-checkout` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/security-compliance/secure-checkout/SKILL.md) | `a5fd949a2abc1ca5e320d2bdf67ef0fc5c7a6a5d` |
| `webhook-architecture` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/integrations-apis/webhook-architecture/SKILL.md) | `b6f8e331e59a4023725a00a19bef4a31531a2182` |
| `multi-currency` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/payments-checkout/multi-currency/SKILL.md) | `a20d32280079b3b2c7f54ad0b1c06ed5b27ce753` |
| `payment-reconciliation-automation` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/payments-checkout/payment-reconciliation-automation/SKILL.md) | `ad095af15e4b1787910b5ab7c41788504025959f` |
| `returns-management` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/fulfillment-shipping/returns-management/SKILL.md) | `47bebdc374b3d95b44a9abcff04b32190d6d4f11` |
| `marketplace-building` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/business-operations/marketplace-building/SKILL.md) | `d15d66bcc24b1119f346ca605fe8f3f30d752023` |
| `vendor-management` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/business-operations/vendor-management/SKILL.md) | `338c2fff3e3b6febfebb20b5e8138092ecfed747` |
| `order-fulfillment-workflow` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/fulfillment-shipping/order-fulfillment-workflow/SKILL.md) | `37734e414af0246645cfed22419352c9caff54a4` |
| `same-day-delivery` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/fulfillment-shipping/same-day-delivery/SKILL.md) | `daca2e0e22b95b7988da237a7227e8d607705425` |
| `shipment-tracking` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/fulfillment-shipping/shipment-tracking/SKILL.md) | `75ebe1cdcdcb4504cb74e11c140103bc021a03f0` |
| `shipping-rate-calculator` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/fulfillment-shipping/shipping-rate-calculator/SKILL.md) | `c5377e8d20451fc983dfc6f623f7bfabd6fa37c6` |
| `fraud-detection` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/security-compliance/fraud-detection/SKILL.md) | `ce46546e2e7eb082e14568c809b446f3657f84b3` |
| `account-security` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/security-compliance/account-security/SKILL.md) | `1a44859e4423bfdfa6673e0c48743ec911bc3732` |
| `bot-protection` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/security-compliance/bot-protection/SKILL.md) | `caee11ae9762c70539c7071d29efa49640d61ebb` |
| `data-retention-policies` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/security-compliance/data-retention-policies/SKILL.md) | `e9eff9fc445c0c2b3a79e0d3ec1b95df640445ce` |
| `monitoring-alerting-commerce` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/infrastructure-performance/monitoring-alerting-commerce/SKILL.md) | `dd25b75ccf4f5da5e099d61939d92cb61e56b020` |
| `load-testing-commerce` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/infrastructure-performance/load-testing-commerce/SKILL.md) | `1652e0959e9bc50bd28e39da93931a748f672b11` |
| `database-optimization-commerce` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/infrastructure-performance/database-optimization-commerce/SKILL.md) | `d9c4abc5de0888989488452601175e1de58235e1` |
| `ecommerce-caching` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/infrastructure-performance/ecommerce-caching/SKILL.md) | `ecaee1c3244ac77053b21f3390dc9b63227debc2` |
| `flash-sale-scaling` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/infrastructure-performance/flash-sale-scaling/SKILL.md) | `208277de6a88f3322c38af594c6b951d829b2fa5` |
| `email-service-integration` | [SKILL.md](https://github.com/finsilabs/awesome-ecommerce-skills/blob/fa38550a7fa27626246146dd856a5c4775fb3254/skills/integrations-apis/email-service-integration/SKILL.md) | `f6330f4761f860e76b6abc1665641d60104d69b9` |

## Upstream license

```text
MIT License

Copyright (c) 2026 awesome-ecommerce-skills contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
