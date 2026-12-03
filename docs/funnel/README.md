# Funnel intake

The three funnel forms on `apps/web` post to one endpoint on `apps/api`, which
writes each submission to Notion and forwards the steward form to an n8n/Baserow
webhook as well. This page follows a submission end to end and records the
Notion database schema and the option maps both sides share. The code is in
[`apps/api/src/app/api/public/afform-submit/route.ts`](../../apps/api/src/app/api/public/afform-submit/route.ts),
[`apps/web/lib/funnel-forms`](../../apps/web/lib/funnel-forms),
[`apps/web/lib/funnel-newsletter-signup.ts`](../../apps/web/lib/funnel-newsletter-signup.ts) and
[`packages/funnel/src`](../../packages/funnel/src). How the endpoint itself
validates, its env vars and CORS are in
[apps/api/docs/architecture.md](../../apps/api/docs/architecture.md).

The standalone [Node Referral Programme email form](../../apps/web/docs/logos-node-referral-programme.md) has its own signup endpoint when configured to use `logos-web-api`.

The [temporary shared newsletter route](../../apps/api/docs/architecture.md#temporary-shared-newsletter-signup) can receive the funnel's newsletter opt-ins and the other shared signup forms while admin-acid is unavailable.

## Forms

| Web page                   | `formName` in POST body       | Notion `Profile` value      |
| -------------------------- | ----------------------------- | --------------------------- |
| `/coalition-partner`       | `afformCoalitionPartner`      | `Coalition Partner`         |
| `/activist-builder`        | `afformActivistBuilder`       | `Activist Builder`          |
| `/activist-leader-steward` | `afformActivistLeaderSteward` | `Activist Leader / Steward` |

Both apps read the profile label through `getProfileForForm` in
`@repo/funnel`. `/contact` (`apps/web/app/[locale]/contact/page.tsx`) only
redirects to the home page and has no form, so the endpoint rejects any other
`formName`, including the old `afformCircleContactForm`.

## End to end flow

```
apps/web (static, ConnectFormSection)
  -> POST { formName, captchaToken, captchaSitekey, ...formFields }
apps/api
  POST /api/public/afform-submit
  -> validates, verifies hCaptcha, forwards to Notion and (steward only) n8n
```

hCaptcha tokens are single-use, so the browser makes one POST and the endpoint
does every write behind a single verification. If verification is unavailable
because the deployed API is missing its hCaptcha secret, the application is not
saved. The endpoint only accepts tokens solved on a site key listed in
`HCAPTCHA_SITEKEYS` (default: the production key), so a staging deployment
with its own key must add it to that list; see [request handling](../../apps/api/docs/architecture.md#request-handling).
Notion is written before n8n, so a Notion failure stops the request before
the steward webhook fires. The endpoint then answers `502` with a generic
"Failed to submit form. Please try again." error and logs the Notion message
instead of returning it. Once the POST succeeds, `apps/web` sends the
[newsletter opt-ins](#newsletter-opt-ins) on its own; they are not part of the
intake request.

The steward webhook is best-effort and cannot indefinitely delay the response. Its timeout is described in the API's
[request handling](../../apps/api/docs/architecture.md#request-handling).

### Steward webhook payload

`buildN8nPayload` (`apps/api/src/lib/n8n/build-payload.ts`) builds the body
posted to the steward webhook from the steward form's own keys only, plus
`formName`: the fields in
`apps/web/lib/funnel-forms/afform-activist-leader-steward.ts`, plus `country`
(set by the city picker) and `hearAbout`. Any other key a client sends
(`status`, `reviewer`, the never-populated `socials` seed) is dropped, so a
scripted POST cannot add a key that n8n might map onto a Baserow column of the
same name.

| Key                                                                                            | Forwarded as                                                                          |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `formName`                                                                                     | Always set                                                                            |
| `name`, `city`, `email`, `affiliatedOrgs`, `backgroundLeader`, `activitiesVision`, `questions` | String, clamped to 2000 chars (`N8N_TEXT_MAX_LENGTH`, equal to the Notion text limit) |
| `wantsEvents`, `wantsNewsletter`                                                               | Boolean                                                                               |
| `website`                                                                                      | List of non-empty strings, at most 5                                                  |
| `country`                                                                                      | `{ id, label }` via `COUNTRY_MAP`, or `''` when empty                                 |
| `skills`, `hearAbout`                                                                          | `{ id, label }` shapes via `SKILLS_MAP` and `HEAR_ABOUT_MAP`                          |
| `chat`                                                                                         | List of `{ handle, service? }`, each handle merged with its `chatService` entry       |

A text or checkbox answer of the wrong type is left out of the payload. The
list and id-based keys are handled item by item instead: an item that is not a
string or number is dropped, but the key is still forwarded when the body has
it, so a bad `website` arrives as `[]` and a bad `country` as `''`.
`chatService` is not forwarded on its own, since `chat` carries the services.
List answers are read up to 20 items before they are resolved and each item is
clamped to 2000 chars.

## Shared values in @repo/funnel

`packages/funnel` (`@repo/funnel`) holds every value the form and the endpoint
must agree on, so a submitted id always resolves to the label the visitor
picked. The rules for changing them are in
[packages/funnel/AGENTS.md](../../packages/funnel/AGENTS.md) and
[apps/api/AGENTS.md](../../apps/api/AGENTS.md).

`src/index.ts` has `HEAR_ABOUT_QUESTION` and `HEAR_ABOUT_OPTIONS`, the "How did
you first hear about Logos?" question and its options, plus
`PROFILE_BY_FORM_NAME` and `getProfileForForm` for the table above. The question
string is also the name of the Notion select property and the labels are its
options, so to reword either you rename the property or option in Notion first.

`src/form-options.ts` has `SKILLS_OPTIONS`, `CHAT_SERVICE_OPTIONS` and
`COUNTRY_OPTIONS`, the option lists all three forms share. `apps/web` reads them
through `AFFORM_OPTIONS` (`lib/funnel-forms/afform-options.ts`); city and country
entry are described under [city suggestions](#city-suggestions). `apps/api`
turns ids back into labels with `SKILLS_MAP`, `CHAT_SERVICE_MAP`, `COUNTRY_MAP`
and `HEAR_ABOUT_MAP`, each built by `toLabelMap()` from the same array. The
maps have a null prototype, so an id such as `constructor` or `__proto__`
resolves to nothing. The
`Skills` labels are also the options of the Notion `Skills` multi_select;
`Country` is rich text in Notion and accepts any label. Each country option is a
`FunnelCountryOption`: besides `value` and `label` it carries `code`, the
ISO 3166-1 alpha-2 code the admin-acid cities API uses, so a
[city suggestion](#city-suggestions) maps back to an option.

Skills options (16): `Developer`, `Web3 builder`, `Privacy domain expert`,
`Website developer`, `Product designer`, `Researcher`, `Activist`,
`Project manager`, `Community builder`, `Thought leader / Influencer`,
`Creative`, `Marketer`, `Fundraiser`, `Educator`, `Policy advocate`,
`Translator`.

Hear-about options (8): `Friend or colleague`, `Social media`, `Search engine`,
`Event or conference`, `Another community or organization`, `Podcast`,
`News/article/blog`, `Other`.

`src/required-fields.ts` has `REQUIRED_FIELDS_BY_FORM`, the only place a funnel
field is marked required. The form pages pass it to `ConnectFormSection`, which
builds the zod schema and the asterisks from it, and the endpoint rejects a
payload that misses any of the fields. The per-form definitions in
`apps/web/lib/funnel-forms/` describe rendering only and have no `required`
flag. Only `skills` may arrive as an array; every other required answer must be
a non-empty string, so a `country` or `email` sent as an array is rejected, and
so is `skills` sent as a string. The endpoint also checks that `email` looks
like an address, with a looser pattern than the client's zod `.email()` so it
never rejects what the form accepted, and that `country` and at least one of
the `skills` are ids from `COUNTRY_OPTIONS` and `SKILLS_OPTIONS`. Unknown ids in
`skills` are dropped as long as one id is known.

## City suggestions

The `city` field in `ConnectFormSection` renders as `CityField`, which suggests
cities as the visitor types. It is built on the
`useCityAutocomplete` hook from `@acid-info/logos-ui/client`; its debounce,
minimum length and keys are described with the
[footer newsletter form](../components.md#newsletter-form), which uses the same
hook.

Suggestions come from `searchCities` in `apps/web/lib/city-search.ts`. It calls
`GET /api/cities` on admin-acid with `q` and no `country`, so every country
is searched. The static export ships no city list,
which is why this is a runtime call. `NEXT_PUBLIC_API_MODE` picks the endpoint
from `CITIES_ENDPOINTS`: `development` is `localhost:3003`, `staging` is
`dev-admin-acid.logos.co`, and `production`, the default, is
`admin-acid.logos.co`. Each result maps back to a `COUNTRY_OPTIONS` entry by its
`countryCode`, and the suggestion carries the option label. Results in a country
the forms don't offer are dropped, because they couldn't set the country, and
same-name places in one country become one suggestion. Any failure, CORS
included, resolves to no suggestions.

The footer submits the label; the funnel forms map it back to the option id for
the intake. Picking a suggestion sets both `city` and `country`, and the field
then reads `LAGOS NIGERIA`, the city in caps and the country in grey caps as in
the list. Both are display only: the input value keeps the city's casing, and
the country is drawn over the input, not part of its value, so only the city can
be edited; editing it drops the pick. A hand-typed `Lagos, Nigeria` searches only the part
before the first comma.

A city that was typed but not picked has no country, so the form refuses it.
`buildFormSchema` adds the hidden `country` value to the schema whenever
`country` is required but has no rendered field, and reports a city without a
country on the `city` field. The form shows the `cityPickRequired` message
("Pick a city from the list.") under the city field. `country` stays in
`REQUIRED_FIELDS_BY_FORM` because the intake still requires it.

### Outage recovery

Set `NEXT_PUBLIC_FUNNEL_MANUAL_LOCATION=1` for `apps/web` before building to
replace city autocomplete with a plain city input and a country dropdown on all
three intake forms. The dropdown uses the existing `COUNTRY_OPTIONS` ids and
the country remains required. These forms make no cities API request in this
mode. hCaptcha, server validation and Notion writes remain enabled. The footer
newsletter form is unchanged, and newsletter opt-ins still depend on admin-acid.

After the cities API is healthy, remove the variable (or set it to `0`) and
rebuild the static site. The original autocomplete and picked-city validation
return without a code change. Removing the variable without rebuilding does
not change an already published export. Keep the steward webhook timeout as a
general intake safeguard, independently of this UI switch.

## Code layout

| Path                                                       | Role                                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `apps/api/src/app/api/public/afform-submit/route.ts`       | Orchestrator: validation, captcha, calls the destination libs                        |
| `apps/api/src/lib/intake-submit-flags.ts`                  | Reads the `FUNNEL_INTAKE_NOTION_DISABLED` env flag                                   |
| `apps/api/src/lib/notion/maps.ts`                          | `MVMT_STATUS_NEW_LEAD`, `BU_MOVEMENT`; re-exports the `@repo/funnel` maps            |
| `apps/api/src/lib/notion/build-notion-properties.ts`       | `buildNotionProperties` and `resolveHearAboutLabel`                                  |
| `apps/api/src/lib/notion/constants.ts`                     | Notion API base URL, version, 2000 char text limit                                   |
| `apps/api/src/lib/notion/evaluation-template.ts`           | Evaluation template blocks attached to every new page                                |
| `apps/api/src/lib/notion/submit.ts`                        | `submitToNotion`: resolves the data source, builds properties, POSTs the page        |
| `apps/api/src/lib/n8n/build-payload.ts`                    | `buildN8nPayload`: steward keys only, id-based answers merged with labels            |
| `apps/api/src/lib/n8n/constants.ts`                        | `N8N_STEWARD_WEBHOOK_URL`                                                            |
| `apps/api/src/lib/n8n/submit.ts`                           | `submitToN8n`: steward webhook POST                                                  |
| `packages/funnel/src/index.ts`                             | `@repo/funnel` entry point; re-exports the modules below                             |
| `packages/funnel/src/form-options.ts`                      | The shared option lists and the maps derived from them                               |
| `packages/funnel/src/required-fields.ts`                   | `REQUIRED_FIELDS_BY_FORM` / `findInvalidRequiredFields`                              |
| `apps/web/lib/funnel-newsletter-signup.ts`                 | Post-submit Ghost newsletter opt-ins                                                 |
| `apps/web/lib/city-search.ts`                              | `CITIES_ENDPOINTS`, `searchCities`                                                   |
| `apps/web/components/sections/connect/form/city-field.tsx` | `CityField`: the city input and its suggestion list                                  |
| `apps/web/lib/funnel-forms/afform-*.ts`                    | Hand-maintained field definitions per form; rendering only                           |
| `apps/web/lib/funnel-forms/afform-options.ts`              | `AFFORM_OPTIONS`: the `@repo/funnel` option lists keyed by `formKey`                 |
| `apps/web/lib/funnel-forms/contactFormSchema.ts`           | Builds the zod schema from the form definition and the required list                 |
| `apps/web/lib/funnel-forms/hear-about-field.ts`            | Hear-about field def plus `withHearAboutField`, which inserts it after `chatService` |
| `apps/web/lib/funnel-forms/types.ts`                       | The `Afform*` shapes those files satisfy                                             |

The Notion and n8n libs share nothing except the id to label maps. To drop a
destination, delete its folder and its one call in the orchestrator.

## Notion database schema

Intake writes to the "IFT BD CRM" database. The table lists the properties it
writes, exactly what `buildNotionProperties` produces; the database has other
properties that intake does not touch.

| Property                              | Notion type  | Notes                                                                                                                                         |
| ------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `Name`                                | title        | From form `name`; fallback `"Unknown"`                                                                                                        |
| `Email/Website`                       | email        | From `email`; omitted if empty                                                                                                                |
| `Profile`                             | select       | From `formName` via `getProfileForForm`; options are the three profile labels                                                                 |
| `Mvmt Organization`                   | rich_text    | From `affiliatedOrgs`, clamped to 2000 chars; omitted if empty                                                                                |
| `Website`                             | url          | First entry of `website[]`                                                                                                                    |
| `Website 2`                           | url          | Second entry of `website[]`; omitted if absent                                                                                                |
| `Website 3`                           | url          | Third entry; omitted if absent                                                                                                                |
| `Website 4`                           | url          | Fourth entry; omitted if absent                                                                                                               |
| `Website 5`                           | url          | Fifth entry; omitted if absent. The form caps the field at 5 rows (`MAX_WEBSITE_ROWS`)                                                        |
| `Phone or Social Handle`              | phone_number | `chat[]` + `chatService[]` joined as `handle (Service) \| ...`; an unknown service id leaves the handle without a service                      |
| `Mvmt Status`                         | select       | Always `New Lead`                                                                                                                             |
| `BU`                                  | multi_select | Always `Movement`                                                                                                                             |
| `City`                                | rich_text    | From `city`; omitted if empty                                                                                                                 |
| `Country`                             | rich_text    | From `country` (id mapped via `COUNTRY_MAP`; unknown ids are dropped)                                                                         |
| `Skills`                              | multi_select | From `skills[]` (ids mapped via `SKILLS_MAP`; unknown and repeated ids are dropped); options: see shared values                               |
| `Background`                          | rich_text    | First non-empty of `backgroundPartner`, `backgroundBuilder`, `backgroundLeader`                                                               |
| `Tech Vision`                         | rich_text    | From `techVision`; Activist Builder only                                                                                                      |
| `Activities Vision`                   | rich_text    | From `activitiesVision`; Activist Leader / Steward only                                                                                       |
| `Questions`                           | rich_text    | From `questions`; omitted if empty                                                                                                            |
| `Wants Events`                        | checkbox     | From `wantsEvents`                                                                                                                            |
| `Wants Newsletter`                    | checkbox     | From `wantsNewsletter`                                                                                                                        |
| `How did you first hear about Logos?` | select       | From `hearAbout` (id mapped via `HEAR_ABOUT_MAP`); unknown ids are dropped so tampering cannot create new options; options: see shared values |

## Newsletter opt-ins

After the intake POST succeeds, `apps/web` subscribes the submitted email to
each Ghost newsletter the visitor ticked, through `admin-acid.logos.co`, and
attaches a note to the member profile.

| Checkbox                                        | `formKey`         | Newsletter          | Ghost id                   |
| ----------------------------------------------- | ----------------- | ------------------- | -------------------------- |
| "I want to receive the Logos Newsletter"        | `wantsNewsletter` | Logos Newsletter    | `6913441fee2f120001cec90d` |
| "I want to be informed about events in my city" | `wantsEvents`     | Regional Newsletter | `6a672fa7d5b09400014fffa1` |

The Logos note is a `Profile:` line; the Regional note has `City:`,
`Country:` and `Profile:` lines. The profile is the same string the Notion
`Profile` select gets, from `getProfileForForm`. `country` arrives as a numeric
option id and is resolved against the form's own options before it goes into
the note; an id that resolves to nothing is dropped. The Regional request also
sends `city` and `country` as top-level fields, because the upstream reads
them from those fields, not from the note. The upstream rejects a
Regional signup that is missing either of them; the footer signup
(`submitDefaultNewsletterSignup`) therefore adds the Regional Newsletter only
when both a city and a country were given.

Each request also carries the submitted answers (the form values plus
`formName`) as top-level fields, without the captcha token. There is no
per-field allowlist, so a new form field needs no change here. Select values
go out as labels (`toLabelledFormFields`) because the subscribe endpoint has no
access to the option lists, and unresolvable ids are dropped. Text fields and
checkboxes pass through unchanged. The resolved keys (`email`, `type`,
`newsletter`, `note`, plus `city` and `country` on the Regional request) are
written last, so a form field with the same name cannot overwrite them.

A few constraints explain the shape of this code:

- It runs in the browser. `apps/web` is a static export with no route to proxy
  through, the same as the footer signup. `admin-acid.logos.co` only allows
  Logos-owned origins through CORS, so these calls always fail on `localhost`
  and the unit tests are how you verify them.
- It never throws. By the time it runs, the intake POST has succeeded and spent
  its captcha token, so a failed subscription is logged and swallowed. Surfacing
  it would show a network error after a successful submission, and on every
  local submit.
- The two subscriptions run one after the other, Logos first, so the
  upstream never handles two updates to the same member at once.

| Path                                       | Role                                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `apps/web/lib/funnel-newsletter-signup.ts` | Builds the notes, fires the subscriptions                                               |
| `apps/web/lib/newsletter-signup.ts`        | Shared transport; `NEWSLETTER_IDS`, optional verbatim `note`, `formFields` pass-through |

## One pager upload

When a candidate's Notion `Mvmt Status` becomes `One Pager`, admin-acid
(`admin-acid.logos.co`) emails them a signed link to `logos.co/one-pager`. They
attach a PDF there, and admin-acid attaches it to the candidate's Notion page.

`apps/web` is a static export with no API routes, so this repo has only the
page and its transport. Read admin-acid's
[docs/funnel.md](https://github.com/acid-info/admin-acid.logos.co/blob/develop/docs/funnel.md)
for the server side.

```
Notion: Mvmt Status -> "One Pager"
  -> admin-acid emails the candidate a signed link

candidate opens logos.co/one-pager?t=<signed token>          (this repo)
  -> GET  admin-acid /api/funnel/one-pager?t=...  -> { valid, used }
  -> POST admin-acid /api/funnel/one-pager        (multipart: token + file)
       -> admin-acid attaches the PDF to the candidate's Notion page
```

The link expires and is good for one upload. admin-acid enforces both; the page
only tells the candidate which case they hit.

### Page states

| State                                  | Reached by                                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Missing link                           | `/one-pager` opened with no `?t=`                                                                                               |
| No longer valid                        | `GET` answered `valid: false`: a forged or expired token; the upstream cannot tell them apart, so there is one message for both |
| Already submitted                      | `GET` answered `used: true`, or the `POST` 409'd and the follow-up status check confirmed the slot is spent                     |
| Checking / ready / uploading / success | the normal path                                                                                                                 |
| Error                                  | any other non-2xx; the upstream's own message is shown verbatim                                                                 |

If the status check fails, it resolves to `unknown` and the page shows the
ready state, not "no longer valid". The check can fail transiently, and CORS
blocks it outright unless the page comes from a Logos-owned origin, so the
`POST` has the final say.

### Constraints

- The page calls admin-acid straight from the browser, like the newsletter
  signup, and admin-acid only allows Logos-owned origins. Served from
  `localhost`, the page can only reach a local admin-acid dev server (`next dev`,
  port 3003), which `ONE_PAGER_ENDPOINTS.development` points at. Against the
  deployed hosts, the unit tests are the verification.
- Neither request triggers a CORS preflight. The `GET` is safelisted, and the
  `POST` sends `multipart/form-data` with the token as a form field. Moving the
  token into an `Authorization` header would need a change to the upstream's
  CORS allowlist.
- `useSearchParams` needs a `<Suspense>` boundary above it, or the static export
  build fails. The page provides one, and the upload section is the only client
  component.
- This side checks type and size, and `ONE_PAGER_MAX_BYTES` must stay equal to
  the upstream limit. The upstream also rejects PDFs it cannot accept, such as
  one over the page limit.
- The route is unlisted: it has `noindex` metadata and no sitemap entry, since
  the page does nothing without the emailed token.

| Path                                                             | Role                                                                             |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `apps/web/app/[locale]/one-pager/page.tsx`                       | Route, `noindex` metadata, the `<Suspense>` boundary                             |
| `apps/web/app/[locale]/one-pager/_sections/one-pager-upload.tsx` | The client flow and every state above                                            |
| `apps/web/lib/one-pager-upload.ts`                               | `ONE_PAGER_ENDPOINTS`, the status check, the upload, the client-side file checks |
| `apps/web/messages/en.json` (`pages.onePager`)                   | All page copy                                                                    |

## Testing

Run `pnpm --filter api test` and `pnpm --filter web test`. The tests that cover
the funnel:

| What                                 | Test file                                                                                                   |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Endpoint behaviour                   | `apps/api/src/app/api/public/afform-submit/__tests__/route.test.ts`                                         |
| Notion property mapping              | `apps/api/src/lib/notion/__tests__/build-notion-properties.test.ts`                                         |
| n8n payload                          | `apps/api/src/lib/n8n/__tests__/build-payload.test.ts`                                                      |
| Endpoint agrees with the form schema | `apps/web/lib/funnel-forms/__tests__/required-fields-parity.test.ts`                                        |
| Picked city and country validation   | `apps/web/lib/funnel-forms/__tests__/contactFormSchema.test.ts`                                             |
| Newsletter opt-ins                   | `apps/web/lib/__tests__/funnel-newsletter-signup.test.ts`                                                   |
| Subscribe payload                    | `apps/web/lib/__tests__/newsletter-signup.test.ts`                                                          |
| City search and country ISO codes    | `apps/web/lib/__tests__/city-search.test.ts`                                                                |
| City field in the funnel forms       | `apps/web/components/sections/connect/__tests__/connect-form-city.test.tsx`                                 |
| One pager                            | `apps/web/lib/__tests__/one-pager-upload.test.ts`, `apps/web/app/__tests__/one-pager-page-contract.test.ts` |
