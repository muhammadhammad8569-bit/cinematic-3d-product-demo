# Client handover checklist

- **Domain and access.** Confirm domain ownership, TLS and the intended review and launch audiences. Verify the canonical domain, mobile navigation and branded 404.
- **Products and fulfilment.** Replace demo prices, product facts, taxes, inventory and shipping with approved values. Confirm returns, warranty, care instructions, contact hours and directions.
- **Enquiries and bookings.** Confirm the owner address and sender domain. Test a viewing request with timezone, an enquiry, an availability alert, and a newsletter signup. Verify storage, owner email, CRM disposition, and the buyer's guide. Agree who follows up, how quickly, and when records should be deleted.
- **Checkout.** Run a full Stripe test purchase using a test payment method, a cancelled session, a declined test payment, and a retry. Check the shipping/tax figures, signed webhook, confirmation and email. Separately authorize and verify live payment and fulfilment before launch.
- **Content and rights.** Replace concept images if needed. Approve every logo, testimonial, image, and policy. Have the client review privacy, terms, returns, and applicable consent requirements.
- **Analytics.** Enter the approved measurement IDs. Test that declining consent keeps analytics and ads off. Verify product view, add-to-bag, checkout, lead and film events. Test revocation and exclude private form input from heatmaps.
- **Quality.** Check at 360, 768, 1024, and 1440 pixels. Test keyboard focus, text contrast, motion preference, touch rotation, bag/checkout and available fallbacks. Run a production mobile Lighthouse pass and record the scores.
- **Search and go-live.** Connect the domain, verify search ownership, enable indexing on the approved build, submit the sitemap and confirm order, bag and other private routes stay excluded. Back up the launch database and confirm who owns rollback and support.
