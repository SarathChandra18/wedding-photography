# Atelier Photography Studio

A React + Supabase photography-studio website. Customers can browse the public event journal, watch films, and contact the studio. Pricing, client quotations, and their PDFs are handled inside the private administrator portal. Admins can publish photographs and videos to the public event journal.

## Live application

- Website: https://atelier-photography.sarath9-araveti.workers.dev/
- Public event journal: https://atelier-photography.sarath9-araveti.workers.dev/gallery
- Studio admin: https://atelier-photography.sarath9-araveti.workers.dev/studio-admin
- Quotation builder (admin only): https://atelier-photography.sarath9-araveti.workers.dev/studio-admin/quotation

## Quotation PDF

The quotation PDF is designed as a clean A4 studio document with:
- Atelier letterhead and restrained double-line border.
- Classic serif studio heading with highly readable sans-serif details.
- Customer and celebration information in a compact summary panel.
- Simple services table with quantity, unit rate and line amount.
- Clearly highlighted total, with discount, GST/additional charges, advance and balance when supplied.
- Notes, client acceptance/signature area, consistent footer and page numbers.
- Repeated table heading and page frame when the quotation spans multiple pages.

The PDF is generated in the browser using jsPDF. The same PDF is attached to customer and studio emails through the Edge Function.

## Deploy and configure

### 1. Supabase database

The initial database setup is in `supabase/schema.sql`. For the existing Supabase project, run `supabase/quotation-migration.sql` and `supabase/public-media-gallery.sql` in the SQL Editor. Do not run the retired public quote-request migration.

Quotation records and service rates are admin-only. The public-media migration removes public quote submissions, restricts package and service-rate reads to administrators, allows public reads of the separate contact card and published gallery, and creates the `event-portfolio` storage bucket. Only an administrator can upload, replace, or delete gallery media. Visitors cannot read, create, update, or delete quotation records.

Create your first admin in Supabase Authentication, then assign the role using the user's UUID in SQL:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE id = 'YOUR_AUTH_USER_UUID';
```

Do not make the role editable from the public application.

### 2. Supabase Auth settings

Set the Site URL to the deployed website URL and add this redirect URL:

```
https://atelier-photography.sarath9-araveti.workers.dev/**
```

Use email/password authentication for the private studio administrator. Customers browse the public site and contact the studio; there is no customer sign-in.

The admin sign-in page includes a password-reset email flow. Keep the deployed reset callback URL `https://atelier-photography.sarath9-araveti.workers.dev/studio-admin/reset-password` in Supabase Auth's allowed redirect URLs (the wildcard above also permits it). Signed-in administrators can change their password from the **Password** link in the site header. Reset access is restricted to accounts with the `admin` profile role.

### 3. Frontend build variables

Cloudflare Pages/Workers build settings should use:

- Build command: `npm run build`
- Output directory: `dist`

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Supabase project URL and public/publishable key. Never use a Supabase service-role or secret key in frontend variables.

### 4. Deploy quotation email function

Deploy `supabase/functions/send-quotation-email/index.ts` as the Supabase Edge Function named `send-quotation-email`.

Set these Edge Function secrets in Supabase:

- `RESEND_API_KEY` — private Resend API key.
- `RESEND_FROM_EMAIL` — sender address on a domain verified in Resend.
- `STUDIO_NOTIFICATION_EMAIL` — studio inbox that receives a copy.

The function validates the caller's Supabase session and checks the caller's profile role is `admin` before sending. It sends the PDF attachment to the customer and a notification copy to the studio. Do not expose the Resend API key in the frontend.

### 5. Verify before public launch

1. Run the quotation and public-media SQL migrations.
2. Deploy the Edge Function and add the three Resend secrets.
3. Confirm the sender domain is verified in Resend.
4. Sign in using the studio administrator account.
5. Add studio contact details in the admin portal and upload a small event gallery.
6. Confirm the event media appears in the public gallery while prices and quotation pages remain private.
7. Create a test quotation using an email address you control and check the PDF and email.

## Build validation

GitHub Actions runs `npm install` and `npm run build` on pushes and pull requests to `main`.

## Notes

- PDF creation and download are browser-side; email delivery requires the deployed Supabase Edge Function and Resend secrets.
- Customers use the public site for event photographs, video playback, and studio contact. The site does not display prices or collect quote requests.
- The `/studio-admin/quotation` builder is intended for authenticated studio administrators, not public visitors.
- Add only studio-owned event photos and films to the portfolio before launch.
- Local development is optional; the deployed website can be used from a browser.

