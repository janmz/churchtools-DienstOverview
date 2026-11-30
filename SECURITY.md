# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.0.x | yes |
| < 1.0 | no |

## Reporting a vulnerability

Please report security issues privately to the repository maintainer. Do not
open public issues for credential leaks or exploit details.

## Design

- The extension has no credentials of its own: it runs inside ChurchTools with
  the session and permissions of the logged-in user. All values from
  ChurchTools are HTML-escaped before rendering.
- The extension writes exactly one kind of change: assigning a person to a
  service slot (`PUT /events/{id}/servicerequests/{id}`, with CSRF token).
  ChurchTools decides by its permissions whether this is allowed.
- The dev proxy (`npm run dev`) only forwards requests of the dev page (host,
  origin incl. port and Sec-Fetch-Site are checked, only API paths without
  `..`), runs on localhost only and keeps credentials in the Node process;
  writes through it change production data. The dev server only serves
  `extension/` and the library, without CORS.
- Builds contain no instance address from `.env`; `npm run deploy` checks this.
- The CLI only reads data. Credentials in `config.json` are encrypted
  machine-bound (`janmz/sconfig`); the file and all exports are restricted to
  the current user. Only https is accepted (http only for localhost).
- Redirects to other hosts are refused; a central instance (`main_url`) is
  only contacted when configured explicitly.

## Handling secrets and personal data

- Never commit `config.json`, `.env`, exports (`*.csv`, `*.ics`, `*.html`) or
  `securityreport.md`.
- Use `--no-names` for exports that leave the team.
- Rotate ChurchTools login tokens if they may have been exposed.
