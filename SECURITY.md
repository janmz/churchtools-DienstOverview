# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | yes |

## Reporting a vulnerability

Please report security issues privately to the repository maintainer. Do not
open public issues for credential leaks or exploit details.

## Design

- The extension has no credentials of its own: it runs inside ChurchTools with
  the session and permissions of the logged-in user. All values from
  ChurchTools are HTML-escaped before rendering.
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
