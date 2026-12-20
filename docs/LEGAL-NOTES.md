# Legal notes

The Terms and Privacy texts are professional templates tailored for Arcorbit's digital studio services. They must be reviewed by a qualified lawyer before launch.

## Values to fill in `site_settings`

- `governing_law`: the governing law name to show on the Terms page.
- `dispute_venue`: the dispute venue or forum to show on the Terms page.
- Contact details used by the site/portal (support email/phone/channel) should be confirmed.

If `governing_law` or `dispute_venue` is empty, the Terms page shows the fallback: "as stated in the written agreement of each project".

## Request consent

Project requests should store:

- `terms_version` (current: `2026-05-18`)
- `consent_at` (timestamp when the client accepted Terms and Privacy)

Add/confirm these columns in `supabase/setup.sql` before launch. Keep the consent checkbox required in the start form.
