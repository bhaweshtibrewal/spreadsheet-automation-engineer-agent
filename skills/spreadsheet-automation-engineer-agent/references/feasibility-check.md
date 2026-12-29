# Feasibility check before promising automation

Spend a few minutes here. It saves a broken promise.

| Check | How | If found |
|---|---|---|
| Official API | search the vendor's developer docs | use it |
| Scheduled report by email | look in the app's report settings | parse the email |
| Export link that works without login | try it in a private window | fetch it on schedule |
| CAPTCHA on login | fetch the login page and look for a challenge widget | do not automate the login |
| One-time code or app approval | try a login or read the docs | do not automate the login |
| Terms forbid automated access | read the terms of use | do not automate |

## Offer wording

"I checked the login page: it uses a CAPTCHA, so a nightly login is not possible. The app can email a daily report. I
can read that email and fill the sheet instead."
