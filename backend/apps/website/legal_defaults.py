"""Starting text for the legal pages. The admin edits these under Website → Legal pages, and can restore them from here.

Format: a blank line starts a new paragraph, "## " starts a heading, "- " starts a bullet, **text** is bold.
Placeholders are filled in on the website from Website → Company & contact:
{business_name} {owner_name} {address} {phone} {email} {contact}
({contact} becomes "email … or call …", using whichever of the two is set.)
"""

PRIVACY_TITLE = "Privacy *Policy.*"
PRIVACY_INTRO = "How {business_name} collects, uses and protects the details you share with us."
PRIVACY_BODY = """## 1. Who we are

This website belongs to **{business_name}**, {address}. We design and install UPVC and Plywood interiors. In this policy, "we", "us" and "our" mean {business_name}, and "you" means anyone who visits the website or contacts us.

## 2. What we collect

We only collect what we need to answer your enquiry and do the work you ask for.

- **When you send an enquiry** (the contact form or the enquiry assistant): your name and phone number, and anything else you choose to add — email, location, the service you're interested in, property type, budget, timeline and your message. We also note which page you sent it from.
- **When you talk to us** by phone, WhatsApp or during a site visit: the details you share about your home and requirements, and our notes of the conversation.
- **When you become a customer**: your billing and site address, GSTIN if you give one, and records of quotations, invoices and payments (amount, date, payment mode and reference — never card numbers or banking passwords).

The website does not have visitor accounts, does not take online payments, and does not use advertising or analytics trackers. If you enter your phone number again later, we update your existing enquiry instead of creating a duplicate.

## 3. How we use your information

- To reply to your enquiry and arrange calls, site visits and consultations.
- To prepare quotations, carry out the work, and issue invoices and payment receipts.
- To keep the accounting and tax records the law requires.
- To follow up on your project, warranty or service requests.

We don't sell your information, and we don't send marketing messages unless you ask for updates.

## 4. Who can see it

- Our own team, only as far as they need it for your enquiry or project.
- The company that hosts our website and database, which stores it on our behalf.
- Our accountant and the tax authorities, for invoices and GST returns.
- Anyone the law requires us to share it with, such as a court or government authority.

## 5. Other services on this website

Some parts of the website are provided by other companies, and your browser connects to them directly when you view those parts:

- **Google Fonts**, for the website's typefaces, and **Google Maps**, for the map on the contact page.
- **Instagram**, when you watch our reels.
- **WhatsApp**, if you tap a WhatsApp button — this opens a chat in the WhatsApp app or website.

These companies may receive technical details such as your IP address and browser type, and handle them under their own privacy policies.

## 6. Cookies and storage

The website doesn't set cookies for visitors. It keeps one small note in your browser for the current visit, so the opening animation plays only once. It is cleared when you close the tab. The services in section 5 may use their own cookies when you use them.

## 7. How long we keep it

We keep enquiry details for as long as we need them to respond and follow up, and delete them on request when there is no ongoing work. Quotations, invoices and payment records are kept for as long as Indian tax and accounting law requires.

## 8. Keeping it safe

Your details are stored on secured servers and are available only to our team through a password-protected admin panel. No system is perfectly secure, but we take reasonable care to protect your information, and we will tell you if a breach affects your data, as the law requires.

## 9. Your rights

Under India's Digital Personal Data Protection Act, 2023, you can ask us to:

- tell you what personal data we hold about you and how we use it;
- correct or update it;
- delete it, unless we must keep it by law (for example, invoices);
- stop using it for anything you previously agreed to.

To make a request or raise a concern, {contact}. We will reply within a reasonable time.

## 10. Children

The website is meant for adults planning work on their homes. We don't knowingly collect information from children under 18.

## 11. Changes to this policy

If we change this policy, we will update it on this page and change the "last updated" date above."""

TERMS_TITLE = "Terms & *Conditions.*"
TERMS_INTRO = "The terms that apply when you use this website or ask {business_name} for a quotation or work."
TERMS_BODY = """## 1. About these terms

These terms apply to this website and to the interior work {business_name} ({address}) carries out for you. Your quotation may set out further terms for your project; where the two differ, the quotation you accepted applies.

## 2. Using this website

- The photos, designs and text on this website belong to {business_name} and may not be copied for commercial use without our permission.
- Photos and illustrations show the kind of work we do. Finishes, colours and layouts for your home are agreed in your quotation.
- We try to keep the website accurate, but information on it is general and may change. Prices are given only in a written quotation.

## 3. Enquiries and quotations

- Sending an enquiry doesn't commit you to anything.
- Quotations are based on the site measurements and requirements discussed. Final quantities are confirmed before production.
- A quotation is valid for the period stated on it. After that, prices may change with material costs.
- Any change in design, size or material after you approve the quotation will be quoted separately.

## 4. Orders and payments

- Work starts once you approve the quotation and pay the advance shown in its payment schedule.
- Payments are due at the stages set out in your quotation. GST is charged as shown on the quotation and invoice.
- We issue a receipt for every payment. Please pay only to the bank account or UPI ID printed on our invoice.

## 5. Your site

- Civil, electrical, plumbing and painting work are not included unless they are listed in your quotation.
- Please make sure the site is ready, safe and accessible on the agreed installation dates.
- Delays caused by site readiness, access or changes you request may move the timeline.

## 6. Timelines

We give an estimated installation timeline in your quotation. We do our best to keep to it, but it can be affected by material supply, site conditions, weather, holidays and other things outside our control. We will keep you informed of any delay.

## 7. Materials and finishes

- Colours and textures can vary slightly from shade cards, samples and screen images.
- UPVC and Plywood should be kept away from direct high heat, Plywood away from standing water, and heavy loads need proper support.

## 8. Warranty

The warranty on materials and workmanship is as stated in your quotation; hardware is covered by the brand's own warranty. The warranty does not cover damage from misuse, accidents, fire, flooding, alterations by others or normal wear and tear.

## 9. Cancellation

If you cancel after approving a quotation, we may keep the part of the advance that covers design work done and materials already ordered or produced for your project. Anything beyond that is refunded.

## 10. Liability

We are responsible for the work we carry out as described in your quotation. We are not responsible for losses we could not reasonably foresee, or for delays and problems caused by things outside our control.

## 11. Law and disputes

These terms are governed by the laws of India. If a disagreement can't be settled by talking to us first, it will be decided by the courts in Coimbatore, Tamil Nadu.

## 12. Changes to these terms

We may update these terms from time to time. The version on this page, with the "last updated" date above, is the current one. Work already agreed follows the terms in your accepted quotation.

For any questions about these terms, {contact}."""

DEFAULTS = {
    "privacy-policy": {"title": PRIVACY_TITLE, "intro": PRIVACY_INTRO, "body": PRIVACY_BODY},
    "terms-and-conditions": {"title": TERMS_TITLE, "intro": TERMS_INTRO, "body": TERMS_BODY},
}
